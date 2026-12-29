-- ═══════════════════════════════════════════════════════════════
--  Migracja #119 — 🔒 prywatne podręczniki (admina i nauczycieli)
--
--  Powód (13.12.2026): prywatne listy słówek dla pojedynczych uczniów były
--  w data.js — a data.js jest publiczny (każdy może go pobrać, także bez
--  logowania), więc „prywatne” słówka widzieli wszyscy. Prywatne listy
--  mają być TYLKO w bazie, chronione RLS.
--
--  Przy pierwszej próbie (13.12.2026) okazało się, że w bazie są też starsze
--  polityki spoza repozytorium („Wszyscy czytają admin_books”, „admin_books:
--  SELECT all”, „Admin zarządza admin_books”, „admin_books: admin ALL”) —
--  pozwalały każdemu (także bez logowania) czytać WSZYSTKIE podręczniki z bazy,
--  również własne podręczniki nauczycieli, które wg #33 miały być prywatne.
--
--  Co robi migracja (wszystko w jednej transakcji; błąd = nic się nie zmienia):
--    1. admin_books.is_private (domyślnie false — istniejące podręczniki bez zmian);
--       admin_words.sentence_pl / sentence_target — zdania przy słówku (tabela
--       word_sentences jest publiczna, więc zdania prywatnych słówek są tutaj).
--    2. _admin_book_hidden(book_id) — czy zalogowany NIE może widzieć podręcznika
--       z bazy. Widzą go:
--         • administrator i twórca podręcznika,
--         • osoby, którym go przydzielono (user_books),
--         • podręcznik admina bez 🔒 (także dawny, bez twórcy) — wszyscy (także bez logowania),
--         • podręcznik nauczyciela (bez 🔒) — także uczniowie tego nauczyciela
--           (konto założone przez niego albo uczeń w jego klasie).
--       Słówka i rozdziały podręczników z data.js (poprawki admina — w bazie nie
--       ma wiersza admin_books) są dalej widoczne dla wszystkich.
--    3. Polityki zapisu z #33 (insert / update / delete) na nowo — identyczne.
--    4. Usuwa WSZYSTKIE inne polityki odczytu (SELECT / ALL) tabel admin_books,
--       admin_units i admin_words — także te spoza repozytorium (ich zapis dla
--       admina zastępują polityki z punktu 3).
--    5. Nowe polityki odczytu: wiersz widoczny, gdy NOT _admin_book_hidden(book_id).
--    6. Kontrola na końcu.
--
--  Aplikacja (db.js _applyAdminData) traktuje prywatny podręcznik jak adminOnly
--  (widoczny tylko po przydzieleniu), a okno „✏️ Edytuj podręcznik” ma pole
--  „🔒 Prywatny” (tylko admin). Bez migracji wszystko działa jak dawniej.
--
--  Wymaga: _is_admin() / _is_teacher() (#20). Ponowne #33 (add-teacher-books.sql)
--  cofa ochronę — po nim uruchom #119. Idempotentna.
-- ═══════════════════════════════════════════════════════════════

alter table public.admin_books add column if not exists is_private boolean not null default false;
alter table public.admin_words add column if not exists sentence_pl text;
alter table public.admin_words add column if not exists sentence_target text;

alter table public.admin_books enable row level security;
alter table public.admin_units enable row level security;
alter table public.admin_words enable row level security;

-- ── 2. pomocnik widoczności (SECURITY DEFINER — czyta profile, klasy i przydziały) ──
create or replace function public._admin_book_hidden(p_book text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_books b
    where b.book_id = p_book
      and not coalesce((   -- coalesce: bez logowania auth.uid() = NULL, a NULL w warunku nie może znaczyć „widoczny”
        public._is_admin()
        or b.created_by = auth.uid()
        or exists (select 1 from public.user_books ub where ub.book_id = b.book_id and ub.user_id = auth.uid())
        or (not b.is_private and (
          b.created_by is null   -- dawne podręczniki admina sprzed kolumny created_by — publiczne jak dotąd
          or exists (select 1 from public.profiles p where p.id = b.created_by and p.is_admin = true)
          or exists (select 1 from public.profiles me where me.id = auth.uid() and me.created_by = b.created_by)
          or exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id
                     where m.user_id = auth.uid() and c.admin_id = b.created_by)
        ))
      ), false)
  );
$$;
-- używany w politykach RLS — musi go wykonać każdy, także anon (polityki liczą się z jego uprawnieniami)
grant execute on function public._admin_book_hidden(text) to anon, authenticated;

-- ── 3. polityki zapisu (jak w #33) ──
drop policy if exists admin_books_insert on public.admin_books;
create policy admin_books_insert on public.admin_books for insert
  with check (public._is_admin() or (public._is_teacher() and created_by = auth.uid()));
drop policy if exists admin_books_update on public.admin_books;
create policy admin_books_update on public.admin_books for update
  using (public._is_admin() or created_by = auth.uid())
  with check (public._is_admin() or created_by = auth.uid());
drop policy if exists admin_books_delete on public.admin_books;
create policy admin_books_delete on public.admin_books for delete
  using (public._is_admin() or created_by = auth.uid());

drop policy if exists admin_units_insert on public.admin_units;
create policy admin_units_insert on public.admin_units for insert
  with check (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_units.book_id and ab.created_by = auth.uid()));
drop policy if exists admin_units_update on public.admin_units;
create policy admin_units_update on public.admin_units for update
  using (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_units.book_id and ab.created_by = auth.uid()))
  with check (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_units.book_id and ab.created_by = auth.uid()));
drop policy if exists admin_units_delete on public.admin_units;
create policy admin_units_delete on public.admin_units for delete
  using (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_units.book_id and ab.created_by = auth.uid()));

drop policy if exists admin_words_insert on public.admin_words;
create policy admin_words_insert on public.admin_words for insert
  with check (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_words.book_id and ab.created_by = auth.uid()));
drop policy if exists admin_words_update on public.admin_words;
create policy admin_words_update on public.admin_words for update
  using (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_words.book_id and ab.created_by = auth.uid()))
  with check (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_words.book_id and ab.created_by = auth.uid()));
drop policy if exists admin_words_delete on public.admin_words;
create policy admin_words_delete on public.admin_words for delete
  using (public._is_admin() or exists (select 1 from public.admin_books ab where ab.book_id = admin_words.book_id and ab.created_by = auth.uid()));

-- ── 4. usuń wszystkie inne polityki odczytu (SELECT / ALL) — także spoza repozytorium ──
do $$
declare r record;
begin
  for r in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('admin_books', 'admin_units', 'admin_words')
      and cmd in ('SELECT', 'ALL')
  loop
    raise notice 'Migracja #119: usuwam politykę odczytu %.%', r.tablename, r.policyname;
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- ── 5. nowe polityki odczytu ──
create policy admin_books_select on public.admin_books for select using (not public._admin_book_hidden(book_id));
create policy admin_units_select on public.admin_units for select using (not public._admin_book_hidden(book_id));
create policy admin_words_select on public.admin_words for select using (not public._admin_book_hidden(book_id));

-- ── 6. kontrola ──
do $$
declare v_bad text;
begin
  select string_agg(tablename || '.' || policyname, ', ') into v_bad from pg_policies
  where schemaname = 'public' and tablename in ('admin_books', 'admin_units', 'admin_words')
    and cmd in ('SELECT', 'ALL')
    and not (policyname = tablename || '_select' and qual ilike '%_admin_book_hidden%');
  if v_bad is not null then
    raise exception 'Migracja #119: nieoczekiwane polityki odczytu: %', v_bad;
  end if;
end $$;

-- Wynik: lista polityk tabel podręczników (powinny być tylko *_select, *_insert, *_update, *_delete)
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and tablename in ('admin_books', 'admin_units', 'admin_words')
order by tablename, cmd, policyname;
