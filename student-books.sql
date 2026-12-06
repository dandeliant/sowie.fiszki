-- ════════════════════════════════════════════════════════════════════
--  Migracja #109 — ✏️ Moje podręczniki: własne fiszki ucznia
--  (06.12.2026, SW v1.288)
--
--  Każdy zalogowany użytkownik (przede wszystkim uczeń) tworzy własne
--  podręczniki: rozdziały ze słówkami — słówko w języku obcym, tłumaczenie,
--  opcjonalnie zdanie przykładowe — i uczy się ich wszystkimi trybami
--  aplikacji, tak jak gotowych podręczników.
--
--  my_books — jeden wiersz = jeden podręcznik:
--    id         text  'my_' + 6–32 znaki [a-z0-9] — to samo id jest kluczem
--               podręcznika w aplikacji (BOOKS) i w unit_progress.book_key,
--               więc postęp, powtórki i XP działają jak w zwykłych podręcznikach;
--    owner_id   uuid  → auth.users (on delete cascade), domyślnie auth.uid();
--    data       jsonb { name, icon, color, language, lang,
--                       units: [{ k, n, i, w: [{ t, p, s, sp }] }], next };
--    created_at, updated_at (trigger).
--  RLS: właściciel — odczyt i zapis; nauczyciel ucznia (_is_teacher_of, #74),
--       opiekun (_is_parent_of, #20) i admin — tylko odczyt; admin może usunąć.
--  Limity: najwyżej 30 podręczników na konto (trigger → LIMIT_BOOKS),
--          400 kB danych na podręcznik (check my_books_size).
--  Usunięcie konta usuwa podręczniki (cascade).
--  Wymaga: _is_admin() i _is_parent_of(uuid) (#20 fix-rls-recursion.sql),
--          _is_teacher_of(uuid) (#74 teacher-scope-rls.sql).
--  Idempotentna — można uruchomić ponownie.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.my_books (
  id         text primary key,
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.my_books drop constraint if exists my_books_id_format;
alter table public.my_books add constraint my_books_id_format check (id ~ '^my_[a-z0-9]{6,32}$');
alter table public.my_books drop constraint if exists my_books_size;
alter table public.my_books add constraint my_books_size check (octet_length(data::text) <= 400000);
create index if not exists my_books_owner_idx on public.my_books (owner_id, created_at);

-- updated_at; właściciela i daty utworzenia nie da się zmienić; limit liczby podręczników
create or replace function public._my_books_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- przy zapisie „insert … on conflict do update” trigger INSERT też się uruchamia — istniejący podręcznik to nie nowy
    if not exists (select 1 from public.my_books where id = new.id)
       and (select count(*) from public.my_books where owner_id = new.owner_id) >= 30 then
      raise exception 'LIMIT_BOOKS' using errcode = '22023';
    end if;
  else
    new.owner_id   := old.owner_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public._my_books_guard() from public, anon, authenticated;

drop trigger if exists my_books_guard on public.my_books;
create trigger my_books_guard
  before insert or update on public.my_books
  for each row execute function public._my_books_guard();

alter table public.my_books enable row level security;

drop policy if exists "my_books: select" on public.my_books;
create policy "my_books: select" on public.my_books
  for select to authenticated
  using (owner_id = auth.uid() or public._is_admin() or public._is_teacher_of(owner_id) or public._is_parent_of(owner_id));

drop policy if exists "my_books: insert own" on public.my_books;
create policy "my_books: insert own" on public.my_books
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "my_books: update own" on public.my_books;
create policy "my_books: update own" on public.my_books
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "my_books: delete" on public.my_books;
create policy "my_books: delete" on public.my_books
  for delete to authenticated
  using (owner_id = auth.uid() or public._is_admin());

revoke all on public.my_books from anon;
grant select, insert, update, delete on public.my_books to authenticated;

select 'OK — migracja #109 (moje podręczniki) gotowa' as status;
