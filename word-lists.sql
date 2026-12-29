-- ════════════════════════════════════════════════════════════════════
--  Migracja #120 — 📌 Moje listy: zapisane zaznaczenia słówek
--  (16.12.2026, SW v1.317)
--
--  Prośba ucznia: zaznaczone słówka z rozdziału można zapisać jako własną
--  listę („Do sprawdzianu”), wrócić do niej innego dnia i na innym
--  urządzeniu, uczyć się z niej i grać nią w gry.
--
--  word_lists — jeden wiersz = jedna lista:
--    id         text  'lst_' + 6–32 znaki [a-z0-9] — to samo id jest kluczem
--               „rozdziału” w aplikacji i w adresie gry (?unit=lst_…);
--    owner_id   uuid  → auth.users (on delete cascade), domyślnie auth.uid();
--    book_id, unit_key — skąd są słówka ('all' = „🌍 Wszystkie”);
--    name       text  1–40 znaków;
--    words      jsonb [[słówko po polsku, słówko obce], …] — 1–300 par;
--               postęp nauki zostaje w oryginalnym rozdziale (unit_progress);
--    created_at, updated_at (trigger).
--  RLS: listę widzi i zmienia tylko właściciel (nikt inny — także nauczyciel
--       i admin); bez logowania brak dostępu.
--  Limit: najwyżej 60 list na konto (trigger → LIMIT_LISTS).
--  Konto demonstracyjne (#112) niczego nie zapisuje — wspólne konto, więc
--       nazwę listy widziałby każdy (w aplikacji listy zostają na urządzeniu).
--  Usunięcie konta usuwa listy (cascade).
--  Bez migracji listy działają na jednym urządzeniu (localStorage).
--  Idempotentna — można uruchomić ponownie.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.word_lists (
  id         text primary key,
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id    text not null,
  unit_key   text not null,
  name       text not null,
  words      jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.word_lists drop constraint if exists word_lists_id_format;
alter table public.word_lists add constraint word_lists_id_format check (id ~ '^lst_[a-z0-9]{6,32}$');
alter table public.word_lists drop constraint if exists word_lists_fields;
alter table public.word_lists add constraint word_lists_fields check (
  char_length(book_id) between 1 and 80 and char_length(unit_key) between 1 and 80
  and char_length(btrim(name)) between 1 and 40);
alter table public.word_lists drop constraint if exists word_lists_words;
alter table public.word_lists add constraint word_lists_words check (
  case when jsonb_typeof(words) = 'array' then jsonb_array_length(words) between 1 and 300 else false end
  and octet_length(words::text) <= 120000);
create index if not exists word_lists_owner_idx on public.word_lists (owner_id, created_at);

-- updated_at; właściciela i daty utworzenia nie da się zmienić; limit liczby list; konto demo
create or replace function public._word_lists_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_demo boolean := false;
begin
  if to_regprocedure('public._is_demo_account()') is not null then
    execute 'select public._is_demo_account()' into v_demo;
  end if;
  if auth.uid() is not null and coalesce(v_demo, false) then
    raise exception 'DEMO_ACCOUNT' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    -- przy „insert … on conflict do update” trigger INSERT też się uruchamia — istniejąca lista to nie nowa
    if not exists (select 1 from public.word_lists where id = new.id)
       and (select count(*) from public.word_lists where owner_id = new.owner_id) >= 60 then
      raise exception 'LIMIT_LISTS' using errcode = '22023';
    end if;
  else
    new.owner_id   := old.owner_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public._word_lists_guard() from public, anon, authenticated;

drop trigger if exists word_lists_guard on public.word_lists;
create trigger word_lists_guard
  before insert or update on public.word_lists
  for each row execute function public._word_lists_guard();

alter table public.word_lists enable row level security;

drop policy if exists "word_lists: own" on public.word_lists;
create policy "word_lists: own" on public.word_lists
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on public.word_lists from anon;
grant select, insert, update, delete on public.word_lists to authenticated;

select 'OK — migracja #120 (moje listy słówek) gotowa' as status;
