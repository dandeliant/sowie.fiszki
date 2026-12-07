-- ════════════════════════════════════════════════════════════════════
--  Migracja #111 — 📷 Test Skaner: testy na koncie (Kreator testów)
--  (07.12.2026, SW v1.294)
--
--  Kreator testów (test-skaner-kreator.html) zapisuje testy nauczyciela
--  na jego koncie — dostępne na komputerze i telefonie.
--
--  ts_tests — jeden wiersz = jeden test:
--    id         uuid  (nadawany w przeglądarce, żeby zapis offline / ponowny był upsertem);
--    owner_id   uuid  → auth.users (on delete cascade), domyślnie auth.uid();
--    title      text  ≤ 200 znaków (kopia data.title — lista testów bez wczytywania treści);
--    data       jsonb { v, title, lang, level, versions, seed, n,
--                       sections: [{ id, instr, text, items: [{ id, type: 'abc'|'open',
--                                    q, o: [...], a, ans, lines, fix, check }] }] };
--    created_at, updated_at (trigger).
--  RLS: tylko właściciel (odczyt i zapis). Zapisywać mogą konta nauczyciela,
--       opiekuna i admina (_ts_staff). Treść testów nie jest widoczna dla admina —
--       to materiały nauczyciela.
--  Limity: najwyżej 500 testów na konto (trigger → LIMIT_TESTS),
--          600 kB danych na test (check ts_tests_size).
--  Usunięcie konta usuwa testy (cascade).
--  Bez tej migracji Kreator działa, ale testy zapisuje tylko w przeglądarce.
--  Idempotentna — można uruchomić ponownie.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.ts_tests (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null default '',
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ts_tests drop constraint if exists ts_tests_size;
alter table public.ts_tests add constraint ts_tests_size check (octet_length(data::text) <= 600000);
alter table public.ts_tests drop constraint if exists ts_tests_data_object;
alter table public.ts_tests add constraint ts_tests_data_object check (jsonb_typeof(data) = 'object');
alter table public.ts_tests drop constraint if exists ts_tests_title_len;
alter table public.ts_tests add constraint ts_tests_title_len check (char_length(title) <= 200);
create index if not exists ts_tests_owner_idx on public.ts_tests (owner_id, updated_at desc);

-- Konto nauczyciela / opiekuna / admina (do polityki zapisu; SECURITY DEFINER — bez rekurencji RLS na profiles)
create or replace function public._ts_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin or is_teacher or coalesce(is_parent, false)
                     from public.profiles where id = auth.uid()), false)
$$;
revoke all on function public._ts_staff() from public, anon;
grant execute on function public._ts_staff() to authenticated;

-- updated_at; właściciela i daty utworzenia nie da się zmienić; tytuł z danych; limit liczby testów
create or replace function public._ts_tests_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- „insert … on conflict do update” też uruchamia trigger INSERT — istniejący test to nie nowy
    if not exists (select 1 from public.ts_tests where id = new.id)
       and (select count(*) from public.ts_tests where owner_id = new.owner_id) >= 500 then
      raise exception 'LIMIT_TESTS' using errcode = '22023';
    end if;
  else
    new.owner_id   := old.owner_id;
    new.created_at := old.created_at;
  end if;
  if jsonb_typeof(new.data) = 'object' and jsonb_typeof(new.data -> 'title') = 'string' then
    new.title := left(btrim(new.data ->> 'title'), 200);
  end if;
  new.title := left(coalesce(new.title, ''), 200);
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public._ts_tests_guard() from public, anon, authenticated;

drop trigger if exists ts_tests_guard on public.ts_tests;
create trigger ts_tests_guard
  before insert or update on public.ts_tests
  for each row execute function public._ts_tests_guard();

alter table public.ts_tests enable row level security;

drop policy if exists "ts_tests: select own" on public.ts_tests;
create policy "ts_tests: select own" on public.ts_tests
  for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists "ts_tests: insert own" on public.ts_tests;
create policy "ts_tests: insert own" on public.ts_tests
  for insert to authenticated
  with check (owner_id = auth.uid() and public._ts_staff());

drop policy if exists "ts_tests: update own" on public.ts_tests;
create policy "ts_tests: update own" on public.ts_tests
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public._ts_staff());

drop policy if exists "ts_tests: delete own" on public.ts_tests;
create policy "ts_tests: delete own" on public.ts_tests
  for delete to authenticated
  using (owner_id = auth.uid());

revoke all on public.ts_tests from anon;
grant select, insert, update, delete on public.ts_tests to authenticated;

select 'OK — migracja #111 (Test Skaner: testy na koncie) gotowa' as status;
