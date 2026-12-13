-- ═══════════════════════════════════════════════════════════════
--  Migracja #119 — 🔒 prywatne podręczniki administratora
--
--  Powód (13.12.2026): prywatne listy słówek dla pojedynczych uczniów były
--  w data.js — a data.js jest publiczny (każdy może go pobrać, także bez
--  logowania), więc „prywatne” słówka widzieli wszyscy. Prywatne listy
--  mają być TYLKO w bazie, chronione RLS.
--
--  Do tej pory podręcznik dodany przez administratora (admin_books) widzieli
--  wszyscy (także anon) — tak działają publiczne podręczniki admina (#33).
--
--  Co robi migracja:
--    1. admin_books.is_private (domyślnie false — istniejące podręczniki bez zmian);
--    2. polityka SELECT admin_books: podręcznik admina z is_private = true widzi
--       tylko administrator, jego twórca i osoby, którym go przydzielono
--       (user_books). admin_units i admin_words dziedziczą widoczność po
--       podręczniku (EXISTS na admin_books z #33) — bez zmian;
--    3. admin_words.sentence_pl / sentence_target — zdania przykładowe przy
--       słówkach dodanych w bazie (prywatne listy miały zdania w data.js;
--       tabela word_sentences jest publiczna, więc zdania prywatnych słówek
--       zapisujemy przy samym słówku).
--
--  Aplikacja (db.js _applyAdminData) traktuje prywatny podręcznik jak adminOnly
--  (widoczny tylko po przydzieleniu), a okno „✏️ Edytuj podręcznik” ma pole
--  „🔒 Prywatny” (tylko admin). Bez migracji: wszystko działa jak dawniej,
--  a zapis „🔒 Prywatny” pokazuje komunikat „uruchom migrację #119”.
--
--  Wymaga: #33 (add-teacher-books.sql — polityki admin_books / units / words).
--  Idempotentna.
-- ═══════════════════════════════════════════════════════════════

alter table public.admin_books add column if not exists is_private boolean not null default false;
alter table public.admin_words add column if not exists sentence_pl text;
alter table public.admin_words add column if not exists sentence_target text;

alter table public.admin_books enable row level security;

-- dawne nazwy polityk SELECT (jak w #33) — żadna stara polityka nie może przepuszczać prywatnych podręczników
drop policy if exists admin_books_select_all on public.admin_books;
drop policy if exists "admin_books: select all" on public.admin_books;
drop policy if exists admin_books_select on public.admin_books;
create policy admin_books_select on public.admin_books for select
  using (
    public._is_admin()
    or created_by = auth.uid()
    or (
      not is_private
      and exists (
        select 1 from public.profiles p
        where p.id = admin_books.created_by and p.is_admin = true
      )
    )
    or exists (
      select 1 from public.user_books ub
      where ub.book_id = admin_books.book_id and ub.user_id = auth.uid()
    )
  );

-- Kontrola: polityka zawiera warunek is_private i nie ma innych polityk odczytu
do $$
declare v_other text;
begin
  select string_agg(policyname, ', ') into v_other from pg_policies
  where schemaname = 'public' and tablename = 'admin_books'
    and cmd in ('SELECT', 'ALL') and policyname <> 'admin_books_select' and permissive = 'PERMISSIVE';
  if v_other is not null then
    raise exception 'Migracja #119: inne polityki odczytu admin_books (%) — usuń je, inaczej prywatne podręczniki byłyby widoczne', v_other;
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'admin_books' and policyname = 'admin_books_select'
      and qual ilike '%is_private%'
  ) then
    raise exception 'Migracja #119: polityka admin_books_select bez warunku is_private';
  end if;
end $$;
