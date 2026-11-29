-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 🎭 ACTOMIND (nauka roli na pamięć) — DANE NA KONCIE
--  Migracja #105 · idempotentna (można uruchomić ponownie) · 29.11.2026
--
--  actomind.html — aplikacja do nauki roli na pamięć (osobna PWA) dla każdego konta
--  z Premium albo w darmowym miesiącu ActoMind. ActoMind zapisuje pojedyncze rekordy
--  (scenariusz, postępy, sesja nauki, raport próby, meta: notatki / plan premiery /
--  profile tempa / grywalizacja / wznowienie) + ustawienia — w bazie każdy rekord to
--  jeden wiersz. Nagrania mikrofonu i pliki audio zostają na urządzeniu (nie tutaj).
--
--  1) actomind_items (user_id → auth.users cascade, store, id, data jsonb, deleted,
--     ct — czas zmiany na urządzeniu [ms], rev — numer zmiany z sekwencji
--     actomind_rev_seq, bytes, updated_at; PK (user_id, store, id); indeks (user_id, rev)).
--     Usunięcie = „nagrobek” (deleted = true, data = null) — inne urządzenia też go dostaną.
--     RLS: odczyt tylko własnych wierszy; zapis wyłącznie przez RPC.
--  2) actomind_access (user_id PK → auth.users cascade, trial_started_at, created_at) —
--     początek darmowego miesiąca (30 dni). Zapisuje go baza, nie przeglądarka.
--  3) actomind_status() → (o_allowed, o_premium, o_reason, o_trial_started_at,
--     o_trial_ends_at, o_now, o_items, o_bytes, o_max_rev). Premium (o_reason): 'admin',
--     'plan' (plan 'premium' bez daty albo z datą w przyszłości), 'teacher' (dawny plan),
--     'promo' (promocja do 31.01.2027). Bez Premium: przy pierwszym wywołaniu startuje
--     darmowy miesiąc; w czasie promocji i przy Premium licznik nie rusza.
--  4) actomind_push(p_items jsonb) → jsonb (wynik dla każdego elementu). Element:
--     {store, id, data, deleted, ct}. Tylko z dostępem (NOT_ALLOWED); store z białej listy
--     (BAD_STORE), id ≤ 200 znaków (BAD_ID), data = obiekt (BAD_DATA), rekord ≤ 3 MB
--     (TOO_BIG), konto ≤ 30 MB i 20 000 rekordów (LIMIT; usuwanie zawsze można);
--     najwyżej 500 elementów / 8 MB na wywołanie. „Ostatni zapis wygrywa” wg ct:
--     starszy zapis nie nadpisze nowszego — wynik OLDER z wersją z bazy.
--  5) actomind_pull(p_since bigint, p_limit int) → zmiany po kursorze rev (z nagrobkami),
--     po kolei, najwyżej p_limit (≤ 500) i ok. 6 MB — zawsze dla własnych danych (także
--     po końcu darmowego miesiąca: kopia danych).
--  6) actomind_clear(p_before bigint) → int — „Usuń wszystkie dane”: nagrobki dla
--     wszystkich własnych rekordów zmienionych nie później niż p_before (ms).
--  Pomocnicze (bez EXECUTE dla klientów): _actomind_now(), _actomind_premium(uuid),
--  _actomind_access(uuid, boolean). Usunięcie konta → dane znikają (cascade).
--
--  ⚠️ Data końca promocji (2027-02-01 00:00 czasu polskiego) w _actomind_premium MUSI być
--     taka sama jak PROMO_END w actomind/actomind-cloud.js i _PROMO_END w db.js.
--
--  Wymaga: tabeli profiles z kolumnami is_admin, plan, plan_expires_at (#20, add-plan.sql,
--  add-premium-expiry.sql).
--  Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. TABELE ────────────────────────────────────────────────────
create sequence if not exists public.actomind_rev_seq;

create table if not exists public.actomind_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  store      text not null,
  id         text not null,
  data       jsonb,
  deleted    boolean not null default false,
  ct         bigint not null default 0,
  rev        bigint not null default nextval('public.actomind_rev_seq'),
  bytes      int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, store, id)
);
create index if not exists actomind_items_user_rev on public.actomind_items(user_id, rev);

create table if not exists public.actomind_access (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  trial_started_at timestamptz,
  created_at       timestamptz not null default now()
);

alter table public.actomind_items  enable row level security;
alter table public.actomind_access enable row level security;
drop policy if exists "actomind_items: select own" on public.actomind_items;
create policy "actomind_items: select own" on public.actomind_items
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "actomind_access: select own" on public.actomind_access;
create policy "actomind_access: select own" on public.actomind_access
  for select to authenticated using (user_id = auth.uid());
revoke all on public.actomind_items  from anon;
revoke all on public.actomind_access from anon;
revoke insert, update, delete on public.actomind_items  from authenticated;
revoke insert, update, delete on public.actomind_access from authenticated;
grant select on public.actomind_items  to authenticated;
grant select on public.actomind_access to authenticated;
revoke all on sequence public.actomind_rev_seq from public, anon, authenticated;

-- ── 2. POMOCNICZE (wołane tylko przez funkcje poniżej) ──────────
-- Czas „teraz” w jednym miejscu (test PGlite podmienia tę funkcję, żeby sprawdzić trial i promocję).
create or replace function public._actomind_now()
returns timestamptz language sql stable set search_path = public as $$ select now() $$;

-- Powód Premium albo null. ⚠️ Data promocji = PROMO_END w actomind/actomind-cloud.js i db.js.
create or replace function public._actomind_premium(p_user uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_now   timestamptz := public._actomind_now();
  v_admin boolean;
  v_plan  text;
  v_exp   timestamptz;
begin
  select coalesce(p.is_admin, false), p.plan, p.plan_expires_at into v_admin, v_plan, v_exp
    from public.profiles p where p.id = p_user;
  if coalesce(v_admin, false) then return 'admin'; end if;
  if v_plan = 'premium' and (v_exp is null or v_exp > v_now) then return 'plan'; end if;
  if v_plan = 'teacher' then return 'teacher'; end if;   -- dawny typ konta nauczyciela
  if v_now < timestamptz '2027-02-01 00:00:00 Europe/Warsaw' then return 'promo'; end if;
  return null;
end $$;

-- Dostęp do ActoMind; p_start = true → bez Premium i bez trialu startuje darmowy miesiąc (30 dni).
create or replace function public._actomind_access(p_user uuid, p_start boolean)
returns table(o_allowed boolean, o_premium boolean, o_reason text, o_trial_started_at timestamptz, o_trial_ends_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_now    timestamptz := public._actomind_now();
  v_reason text := public._actomind_premium(p_user);
  v_start  timestamptz;
begin
  select a.trial_started_at into v_start from public.actomind_access a where a.user_id = p_user;
  if v_reason is not null then
    return query select true, true, v_reason, v_start, v_start + interval '30 days';
    return;
  end if;
  if v_start is null and coalesce(p_start, false) then
    insert into public.actomind_access as a (user_id, trial_started_at)
    values (p_user, v_now)
    on conflict (user_id) do update set trial_started_at = coalesce(a.trial_started_at, excluded.trial_started_at)
    returning a.trial_started_at into v_start;
  end if;
  return query select (v_start is not null and v_now < v_start + interval '30 days'), false, null::text,
    v_start, v_start + interval '30 days';
end $$;

-- ── 3. STATUS (tu startuje darmowy miesiąc) ─────────────────────
create or replace function public.actomind_status()
returns table(o_allowed boolean, o_premium boolean, o_reason text, o_trial_started_at timestamptz,
              o_trial_ends_at timestamptz, o_now timestamptz, o_items int, o_bytes bigint, o_max_rev bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  a    record;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  select * into a from public._actomind_access(v_me, true);
  return query select a.o_allowed, a.o_premium, a.o_reason, a.o_trial_started_at, a.o_trial_ends_at,
    public._actomind_now(),
    (select count(*)::int from public.actomind_items t where t.user_id = v_me and not t.deleted),
    (select coalesce(sum(t.bytes), 0)::bigint from public.actomind_items t where t.user_id = v_me and not t.deleted),
    (select coalesce(max(t.rev), 0)::bigint from public.actomind_items t where t.user_id = v_me);
end $$;

-- ── 4. ZAPIS ZMIAN (partia rekordów) ─────────────────────────────
create or replace function public.actomind_push(p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c_item  constant int    := 3000000;    -- jeden rekord
  c_bytes constant bigint := 30000000;   -- wszystkie rekordy konta
  c_rows  constant int    := 20000;
  v_me    uuid := auth.uid();
  v_ok    boolean;
  v_cnt   int;
  v_sum   bigint;
  v_res   jsonb := '[]'::jsonb;
  v_it    jsonb;
  v_store text;
  v_id    text;
  v_del   boolean;
  v_data  jsonb;
  v_ct    bigint;
  v_bytes int;
  v_old   record;
  v_live  boolean;
  v_rev   bigint;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  select a.o_allowed into v_ok from public._actomind_access(v_me, true) a;
  if not coalesce(v_ok, false) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'BAD_DATA' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'TOO_MANY' using errcode = '22023';
  end if;
  if octet_length(p_items::text) > 8000000 then
    raise exception 'TOO_BIG' using errcode = '22023';
  end if;

  select count(*) filter (where not t.deleted), coalesce(sum(t.bytes) filter (where not t.deleted), 0)
    into v_cnt, v_sum from public.actomind_items t where t.user_id = v_me;

  for v_it in select e.value from jsonb_array_elements(p_items) e loop
    v_store := v_it->>'store';
    v_id    := v_it->>'id';
    if jsonb_typeof(v_it) <> 'object' or v_store is null
       or v_store not in ('scripts', 'progress', 'sessions', 'rehearsals', 'meta', 'settings') then
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'BAD_STORE');
      continue;
    end if;
    if v_id is null or v_id = '' or length(v_id) > 200 then
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'BAD_ID');
      continue;
    end if;
    v_del  := coalesce(v_it->'deleted' = 'true'::jsonb, false);
    v_data := case when v_del then null else v_it->'data' end;
    if jsonb_typeof(v_it->'ct') is distinct from 'number' or (not v_del and jsonb_typeof(v_data) is distinct from 'object') then
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'BAD_DATA');
      continue;
    end if;
    v_ct    := greatest(floor((v_it->>'ct')::numeric), 0)::bigint;
    v_bytes := case when v_del then 0 else octet_length(v_data::text) end;
    if v_bytes > c_item then
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'TOO_BIG');
      continue;
    end if;

    select t.deleted, t.bytes, t.ct, t.rev, t.data into v_old
      from public.actomind_items t
     where t.user_id = v_me and t.store = v_store and t.id = v_id
     for update;
    v_live := found and not v_old.deleted;   -- istniejący (nieusunięty) rekord — do liczników limitu
    if found and v_old.ct > v_ct then
      -- na koncie jest nowsza zmiana (z innego urządzenia) — oddajemy ją, nic nie zmieniamy
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'OLDER',
        'rev', v_old.rev, 'ct', v_old.ct, 'deleted', v_old.deleted, 'data', v_old.data);
      continue;
    end if;
    if not v_del then
      if (v_cnt + case when v_live then 0 else 1 end) > c_rows
         or (v_sum - case when v_live then v_old.bytes else 0 end + v_bytes) > c_bytes then
        v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'LIMIT');
        continue;
      end if;
    end if;

    insert into public.actomind_items as t (user_id, store, id, data, deleted, ct, rev, bytes, updated_at)
    values (v_me, v_store, v_id, v_data, v_del, v_ct, nextval('public.actomind_rev_seq'), v_bytes, now())
    on conflict (user_id, store, id) do update
       set data = excluded.data, deleted = excluded.deleted, ct = excluded.ct, rev = excluded.rev,
           bytes = excluded.bytes, updated_at = excluded.updated_at
     where t.ct <= excluded.ct
    returning t.rev into v_rev;

    if v_rev is null then   -- równoczesny nowszy zapis z innego urządzenia
      select t.deleted, t.bytes, t.ct, t.rev, t.data into v_old
        from public.actomind_items t where t.user_id = v_me and t.store = v_store and t.id = v_id;
      v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', false, 'err', 'OLDER',
        'rev', v_old.rev, 'ct', v_old.ct, 'deleted', v_old.deleted, 'data', v_old.data);
      continue;
    end if;

    -- liczniki limitu konta
    if v_live then
      v_sum := v_sum - coalesce(v_old.bytes, 0);
      if v_del then v_cnt := v_cnt - 1; end if;
    elsif not v_del then
      v_cnt := v_cnt + 1;
    end if;
    v_sum := v_sum + v_bytes;
    v_res := v_res || jsonb_build_object('store', v_store, 'id', v_id, 'ok', true, 'rev', v_rev);
  end loop;
  return v_res;
end $$;

-- ── 5. POBIERANIE ZMIAN PO KURSORZE ─────────────────────────────
create or replace function public.actomind_pull(p_since bigint default 0, p_limit int default 200)
returns table(o_store text, o_id text, o_data jsonb, o_deleted boolean, o_ct bigint, o_rev bigint)
language plpgsql stable security definer set search_path = public as $$
declare
  v_me  uuid := auth.uid();
  v_lim int := least(greatest(coalesce(p_limit, 200), 1), 500);
  v_sum bigint := 0;
  r     record;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  for r in
    select t.store, t.id, t.data, t.deleted, t.ct, t.rev, t.bytes
      from public.actomind_items t
     where t.user_id = v_me and t.rev > coalesce(p_since, 0)
     order by t.rev
     limit v_lim
  loop
    o_store := r.store; o_id := r.id; o_data := r.data; o_deleted := r.deleted; o_ct := r.ct; o_rev := r.rev;
    return next;
    v_sum := v_sum + r.bytes;
    exit when v_sum >= 6000000;   -- reszta w następnym wywołaniu
  end loop;
end $$;

-- ── 6. „USUŃ WSZYSTKIE DANE” ────────────────────────────────────
create or replace function public.actomind_clear(p_before bigint default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_ct bigint;
  v_n  int;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  v_ct := coalesce(p_before, floor(extract(epoch from public._actomind_now()) * 1000)::bigint);
  update public.actomind_items t
     set data = null, deleted = true, bytes = 0, ct = v_ct,
         rev = nextval('public.actomind_rev_seq'), updated_at = now()
   where t.user_id = v_me and not t.deleted and t.ct <= v_ct;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ── 7. UPRAWNIENIA (zasady z #84) ───────────────────────────────
revoke all on function public._actomind_now()                    from public, anon, authenticated;
revoke all on function public._actomind_premium(uuid)            from public, anon, authenticated;
revoke all on function public._actomind_access(uuid, boolean)    from public, anon, authenticated;
revoke all on function public.actomind_status()                  from public, anon;
revoke all on function public.actomind_push(jsonb)               from public, anon;
revoke all on function public.actomind_pull(bigint, int)         from public, anon;
revoke all on function public.actomind_clear(bigint)             from public, anon;
grant execute on function public.actomind_status()               to authenticated;
grant execute on function public.actomind_push(jsonb)            to authenticated;
grant execute on function public.actomind_pull(bigint, int)      to authenticated;
grant execute on function public.actomind_clear(bigint)          to authenticated;

select 'OK — migracja #105 (🎭 ActoMind — dane na koncie) gotowa' as status;
