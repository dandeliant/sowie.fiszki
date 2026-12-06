-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 🎓 E8 ENGLISH (trener egzaminu ósmoklasisty) — POSTĘPY I PLAN E8 PREMIUM
--  Migracja #110 · idempotentna (można uruchomić ponownie) · 6.12.2026
--
--  e8english.html (/E8English) — trener E8 z angielskiego. Postęp ucznia (stan aplikacji)
--  zapisuje się na koncie Sowie Fiszki; osobny, płatny plan „E8 Premium” / „E8 Family”
--  (NIEZALEŻNY od Premium Sowich Fiszek i od promocji do 31.01.2027) włącza administrator
--  po prośbie użytkownika. Każde konto dostaje raz 7 dni E8 Premium gratis (od 1. wejścia).
--
--  1) e8_progress (user_id PK → auth.users cascade, data jsonb ≤ 1,5 MB — stan aplikacji,
--     summary jsonb ≤ 300 kB — skrót do paneli rodzica / nauczyciela, rev — numer wersji,
--     bytes, updated_at). Odczyt: tylko własny wiersz; zapis wyłącznie przez RPC.
--  2) e8_access (user_id PK, trial_started_at) — początek 7 dni gratis (raz na konto).
--  3) e8_plans (user_id PK, plan 'premium' | 'family', expires_at — null = bezterminowo,
--     note, updated_at, updated_by) — plany włączone przez administratora.
--     E8 Family na koncie rodzica = E8 Premium dla jego pierwszych 3 dzieci (parent_children).
--  4) e8_plan_requests (id, user_id, username, plan, note, status 'open' | 'done' |
--     'rejected', created_at, closed_at, closed_by) — prośby o plan; jedna otwarta na konto.
--     Nowa prośba trafia też do 💬 Wiadomości administratora (conversations).
--
--  RPC (zalogowani):
--   • e8_status() → jsonb: plan ('free' | 'premium' | 'family'), reason ('admin' | 'plan' |
--     'family' | 'trial' | null), expires_at, trial_started_at, trial_ends_at, now, rev,
--     updated_at, is_admin / is_teacher / is_parent, login, request (otwarta prośba).
--     Przy pierwszym wywołaniu bez planu startuje 7 dni gratis.
--   • e8_load() → {data, rev, updated_at} | null.
--   • e8_save(p_data, p_summary, p_base_rev) → {ok, rev} | {ok:false, err:'CONFLICT', rev, data}
--     (zapis z innego urządzenia — klient scala i zapisuje ponownie) | {ok:false, err:'TOO_BIG'}.
--   • e8_delete_my_data() — „Wyczyść dane”.
--   • e8_request_plan(p_plan, p_note) → {ok, id, existing}.
--   • e8_people() → {children, students, classes, total_students} — skróty postępów dzieci
--     opiekuna (parent_children) i uczniów nauczyciela (created_by / jego klasy; admin —
--     ostatnie 150 kont z danymi). Tylko odczyt.
--   • e8_admin_overview(), e8_admin_set_plan(p_login, p_plan, p_until, p_note),
--     e8_admin_close_request(p_id, p_status) — tylko administrator.
--  Pomocnicze (bez EXECUTE dla klientów): _e8_now(), _e8_plan(uuid, boolean).
--  Usunięcie konta → dane znikają (cascade).
--
--  Wymaga: profiles (is_admin, is_teacher, is_parent, username, created_by), parent_children,
--  classes / class_members, helperów _is_admin() / _is_teacher() (#20, #74).
--  Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. TABELE ────────────────────────────────────────────────────
create table if not exists public.e8_progress (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  summary    jsonb,
  rev        bigint not null default 1,
  bytes      int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists e8_progress_updated on public.e8_progress(updated_at desc);

create table if not exists public.e8_access (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  trial_started_at timestamptz,
  created_at       timestamptz not null default now()
);

create table if not exists public.e8_plans (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  plan       text not null,
  expires_at timestamptz,
  note       text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.e8_plans drop constraint if exists e8_plans_plan_check;
alter table public.e8_plans add constraint e8_plans_plan_check check (plan in ('premium', 'family'));

create table if not exists public.e8_plan_requests (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  username   text,
  plan       text not null,
  note       text,
  status     text not null default 'open',
  created_at timestamptz not null default now(),
  closed_at  timestamptz,
  closed_by  uuid
);
alter table public.e8_plan_requests drop constraint if exists e8_plan_requests_plan_check;
alter table public.e8_plan_requests add constraint e8_plan_requests_plan_check check (plan in ('premium', 'family'));
alter table public.e8_plan_requests drop constraint if exists e8_plan_requests_status_check;
alter table public.e8_plan_requests add constraint e8_plan_requests_status_check check (status in ('open', 'done', 'rejected'));
alter table public.e8_plan_requests drop constraint if exists e8_plan_requests_note_len;
alter table public.e8_plan_requests add constraint e8_plan_requests_note_len check (note is null or length(note) <= 500);
create unique index if not exists e8_plan_requests_one_open on public.e8_plan_requests(user_id) where status = 'open';

alter table public.e8_progress      enable row level security;
alter table public.e8_access        enable row level security;
alter table public.e8_plans         enable row level security;
alter table public.e8_plan_requests enable row level security;

drop policy if exists "e8_progress: select own" on public.e8_progress;
create policy "e8_progress: select own" on public.e8_progress
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "e8_access: select own" on public.e8_access;
create policy "e8_access: select own" on public.e8_access
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "e8_plans: select own or admin" on public.e8_plans;
create policy "e8_plans: select own or admin" on public.e8_plans
  for select to authenticated using (user_id = auth.uid() or public._is_admin());
drop policy if exists "e8_plan_requests: select own or admin" on public.e8_plan_requests;
create policy "e8_plan_requests: select own or admin" on public.e8_plan_requests
  for select to authenticated using (user_id = auth.uid() or public._is_admin());

revoke all on public.e8_progress, public.e8_access, public.e8_plans, public.e8_plan_requests from anon;
revoke insert, update, delete on public.e8_progress, public.e8_access, public.e8_plans, public.e8_plan_requests from authenticated;
grant select on public.e8_progress, public.e8_access, public.e8_plans, public.e8_plan_requests to authenticated;
revoke all on sequence public.e8_plan_requests_id_seq from public, anon, authenticated;

-- ── 2. POMOCNICZE (wołane tylko przez funkcje poniżej) ──────────
-- Czas „teraz” w jednym miejscu (test PGlite podmienia tę funkcję, żeby sprawdzić 7 dni gratis).
create or replace function public._e8_now()
returns timestamptz language sql stable set search_path = public as $$ select now() $$;

-- Plan E8 konta. p_start = true → bez planu i bez wykorzystanej próby startuje 7 dni gratis.
create or replace function public._e8_plan(p_user uuid, p_start boolean)
returns table(o_plan text, o_reason text, o_expires_at timestamptz, o_trial_started_at timestamptz, o_trial_ends_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_now   timestamptz := public._e8_now();
  v_admin boolean;
  v_plan  text;
  v_exp   timestamptz;
  v_start timestamptz;
begin
  select coalesce(p.is_admin, false) into v_admin from public.profiles p where p.id = p_user;
  select a.trial_started_at into v_start from public.e8_access a where a.user_id = p_user;
  if coalesce(v_admin, false) then
    return query select 'family'::text, 'admin'::text, null::timestamptz, v_start, v_start + interval '7 days';
    return;
  end if;
  -- plan włączony przez administratora
  select e.plan, e.expires_at into v_plan, v_exp
    from public.e8_plans e
   where e.user_id = p_user and (e.expires_at is null or e.expires_at > v_now);
  if v_plan is not null then
    return query select v_plan, 'plan'::text, v_exp, v_start, v_start + interval '7 days';
    return;
  end if;
  -- E8 Family rodzica: Premium dla pierwszych 3 dzieci (kolejność dodania)
  select e.expires_at into v_exp
    from public.parent_children pc
    join public.e8_plans e on e.user_id = pc.parent_id and e.plan = 'family'
                          and (e.expires_at is null or e.expires_at > v_now)
   where pc.child_id = p_user
     and (select count(*) from public.parent_children pc2
           where pc2.parent_id = pc.parent_id
             and (coalesce(pc2.created_at, '-infinity'::timestamptz), pc2.id)
               < (coalesce(pc.created_at, '-infinity'::timestamptz), pc.id)) < 3
   order by e.expires_at desc nulls first
   limit 1;
  if found then
    return query select 'premium'::text, 'family'::text, v_exp, v_start, v_start + interval '7 days';
    return;
  end if;
  -- 7 dni gratis (raz na konto)
  if v_start is null and coalesce(p_start, false) then
    insert into public.e8_access as a (user_id, trial_started_at)
    values (p_user, v_now)
    on conflict (user_id) do update set trial_started_at = coalesce(a.trial_started_at, excluded.trial_started_at)
    returning a.trial_started_at into v_start;
  end if;
  if v_start is not null and v_now < v_start + interval '7 days' then
    return query select 'premium'::text, 'trial'::text, v_start + interval '7 days', v_start, v_start + interval '7 days';
    return;
  end if;
  return query select 'free'::text, null::text, null::timestamptz, v_start, v_start + interval '7 days';
end $$;

-- ── 3. STATUS (tu startuje 7 dni gratis) ────────────────────────
create or replace function public.e8_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  p    record;
  pr   record;
  g    record;
  q    record;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  select * into p from public._e8_plan(v_me, true);
  select coalesce(x.is_admin, false) as a, coalesce(x.is_teacher, false) as t,
         coalesce(x.is_parent, false) as pa, x.username as login
    into pr from public.profiles x where x.id = v_me;
  select e.rev, e.updated_at into g from public.e8_progress e where e.user_id = v_me;
  select r.plan, r.created_at into q from public.e8_plan_requests r where r.user_id = v_me and r.status = 'open' limit 1;
  return jsonb_build_object(
    'plan', p.o_plan, 'reason', p.o_reason, 'expires_at', p.o_expires_at,
    'trial_started_at', p.o_trial_started_at, 'trial_ends_at', p.o_trial_ends_at,
    'now', public._e8_now(),
    'rev', coalesce(g.rev, 0), 'updated_at', g.updated_at,
    'is_admin', coalesce(pr.a, false), 'is_teacher', coalesce(pr.t, false), 'is_parent', coalesce(pr.pa, false),
    'login', pr.login,
    'request', case when q.plan is null then null else jsonb_build_object('plan', q.plan, 'created_at', q.created_at) end);
end $$;

-- ── 4. ODCZYT / ZAPIS POSTĘPU ───────────────────────────────────
create or replace function public.e8_load()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v    jsonb;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  select jsonb_build_object('data', e.data, 'rev', e.rev, 'updated_at', e.updated_at) into v
    from public.e8_progress e where e.user_id = v_me;
  return v;
end $$;

-- Zapis całego stanu. p_base_rev = wersja, od której klient zaczynał (0 = brak danych na koncie).
-- Inna wersja na koncie (zapis z innego urządzenia) → CONFLICT z danymi z konta — klient scala.
create or replace function public.e8_save(p_data jsonb, p_summary jsonb, p_base_rev bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c_data constant int := 1500000;
  c_sum  constant int := 300000;
  v_me    uuid := auth.uid();
  v_bytes int;
  v_old   record;
  v_rev   bigint;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object'
     or (p_summary is not null and jsonb_typeof(p_summary) <> 'object') then
    raise exception 'BAD_DATA' using errcode = '22023';
  end if;
  v_bytes := octet_length(p_data::text);
  if v_bytes > c_data or coalesce(octet_length(p_summary::text), 0) > c_sum then
    return jsonb_build_object('ok', false, 'err', 'TOO_BIG', 'bytes', v_bytes);
  end if;

  select e.rev, e.data, e.updated_at into v_old from public.e8_progress e where e.user_id = v_me for update;
  if found then
    if v_old.rev <> coalesce(p_base_rev, 0) then
      return jsonb_build_object('ok', false, 'err', 'CONFLICT', 'rev', v_old.rev, 'data', v_old.data, 'updated_at', v_old.updated_at);
    end if;
    update public.e8_progress e
       set data = p_data, summary = p_summary, rev = v_old.rev + 1, bytes = v_bytes, updated_at = now()
     where e.user_id = v_me
    returning e.rev into v_rev;
  else
    insert into public.e8_progress (user_id, data, summary, rev, bytes)
    values (v_me, p_data, p_summary, 1, v_bytes)
    on conflict (user_id) do nothing
    returning rev into v_rev;
    if v_rev is null then   -- równoczesny pierwszy zapis z innego urządzenia
      select e.rev, e.data, e.updated_at into v_old from public.e8_progress e where e.user_id = v_me;
      return jsonb_build_object('ok', false, 'err', 'CONFLICT', 'rev', v_old.rev, 'data', v_old.data, 'updated_at', v_old.updated_at);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'rev', v_rev, 'updated_at', now());
end $$;

create or replace function public.e8_delete_my_data()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  delete from public.e8_progress where user_id = v_me;
  return true;
end $$;

-- ── 5. PROŚBA O PLAN (płatność później — plan włącza administrator) ──
create or replace function public.e8_request_plan(p_plan text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me    uuid := auth.uid();
  v_note  text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_login text;
  v_id    bigint;
  v_conv  bigint;
  v_label text;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  if p_plan is null or p_plan not in ('premium', 'family') then
    raise exception 'BAD_PLAN' using errcode = '22023';
  end if;
  v_label := case when p_plan = 'family' then 'E8 Family (34,90 zł/mies.)' else 'E8 Premium (24,90 zł/mies.)' end;
  select p.username into v_login from public.profiles p where p.id = v_me;

  update public.e8_plan_requests r set plan = p_plan, note = v_note
   where r.user_id = v_me and r.status = 'open'
  returning r.id into v_id;
  if v_id is not null then
    return jsonb_build_object('ok', true, 'id', v_id, 'existing', true);
  end if;

  insert into public.e8_plan_requests (user_id, username, plan, note)
  values (v_me, v_login, p_plan, v_note)
  returning id into v_id;

  -- 💬 wiadomość do administratora (jak „Wyślij prośbę” przy Premium Sowich Fiszek)
  if to_regclass('public.conversations') is not null and to_regclass('public.conversation_messages') is not null then
    insert into public.conversations (user_id, username, subject)
    values (v_me, v_login, 'Prośba o ' || v_label)
    returning id into v_conv;
    insert into public.conversation_messages (conversation_id, sender_id, sender_is_admin, body)
    values (v_conv, v_me, false,
      'Cześć, chciał(a)bym wykupić plan ' || v_label || ' w E8 English. Proszę o informacje dotyczące płatności.'
      || case when v_note is not null then E'\n\n' || v_note else '' end);
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'existing', false);
end $$;

-- ── 6. PANELE RODZICA I NAUCZYCIELA (tylko odczyt skrótów) ──────
create or replace function public.e8_people()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me      uuid := auth.uid();
  v_admin   boolean := public._is_admin();
  v_teacher boolean := public._is_teacher();
  v_kids    jsonb := '[]'::jsonb;
  v_studs   jsonb := '[]'::jsonb;
  v_classes jsonb := '[]'::jsonb;
  v_total   int := 0;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;

  -- dzieci opiekuna (także bez danych E8 — panel podpowie, co zrobić)
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'login', p.username, 'summary', g.summary, 'updated_at', g.updated_at,
           'plan', (select x.o_plan from public._e8_plan(p.id, false) x))
         order by pc.created_at, pc.id), '[]'::jsonb)
    into v_kids
    from public.parent_children pc
    join public.profiles p on p.id = pc.child_id
    left join public.e8_progress g on g.user_id = p.id
   where pc.parent_id = v_me;

  if v_teacher or v_admin then
    -- uczniowie nauczyciela: utworzeni przez niego albo w jego klasach — tylko z danymi E8
    with s as (
      select p.id, p.username from public.profiles p where p.created_by = v_me and p.id <> v_me
      union
      select p.id, p.username
        from public.class_members m
        join public.classes c on c.id = m.class_id
        join public.profiles p on p.id = m.user_id
       where c.admin_id = v_me and p.id <> v_me
    )
    select count(*)::int,
           coalesce(jsonb_agg(jsonb_build_object(
             'id', s.id, 'login', s.username, 'summary', g.summary, 'updated_at', g.updated_at,
             'classes', (select coalesce(jsonb_agg(distinct c.id::text), '[]'::jsonb)
                           from public.class_members m join public.classes c on c.id = m.class_id
                          where m.user_id = s.id and c.admin_id = v_me))
             order by s.username) filter (where g.user_id is not null), '[]'::jsonb)
      into v_total, v_studs
      from s left join public.e8_progress g on g.user_id = s.id;

    select coalesce(jsonb_agg(jsonb_build_object('id', c.id::text, 'name', c.name) order by c.name), '[]'::jsonb)
      into v_classes from public.classes c where c.admin_id = v_me;

    -- administrator bez własnych uczniów: ostatnio aktywne konta z danymi E8
    if v_admin and jsonb_array_length(v_studs) = 0 then
      select count(*)::int into v_total from public.e8_progress g where g.user_id <> v_me;
      select coalesce(jsonb_agg(t.o order by t.u desc), '[]'::jsonb) into v_studs
        from (select jsonb_build_object('id', g.user_id, 'login', p.username, 'summary', g.summary,
                                        'updated_at', g.updated_at, 'classes', '[]'::jsonb) as o,
                     g.updated_at as u
                from public.e8_progress g
                left join public.profiles p on p.id = g.user_id
               where g.user_id <> v_me
               order by g.updated_at desc
               limit 150) t;
    end if;
  end if;

  return jsonb_build_object('children', v_kids, 'students', v_studs, 'classes', v_classes,
                            'total_students', v_total);
end $$;

-- ── 7. ADMINISTRATOR: prośby i plany ────────────────────────────
create or replace function public.e8_admin_overview()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_now timestamptz := public._e8_now();
begin
  if not public._is_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', r.id, 'user_id', r.user_id, 'login', coalesce(p.username, r.username),
                   'plan', r.plan, 'note', r.note, 'created_at', r.created_at) order by r.created_at), '[]'::jsonb)
                   from public.e8_plan_requests r left join public.profiles p on p.id = r.user_id
                  where r.status = 'open'),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object(
                'user_id', e.user_id, 'login', p.username, 'plan', e.plan, 'expires_at', e.expires_at,
                'note', e.note, 'updated_at', e.updated_at,
                'active', (e.expires_at is null or e.expires_at > v_now)) order by e.updated_at desc), '[]'::jsonb)
                from public.e8_plans e left join public.profiles p on p.id = e.user_id),
    'stats', jsonb_build_object(
      'users', (select count(*) from public.e8_progress),
      'active7', (select count(*) from public.e8_progress g where g.updated_at > v_now - interval '7 days'),
      'trials', (select count(*) from public.e8_access a where a.trial_started_at > v_now - interval '7 days')));
end $$;

-- p_plan: 'premium' | 'family' — włącza (do p_until; null = bezterminowo); null / 'free' — wyłącza.
create or replace function public.e8_admin_set_plan(p_login text, p_plan text, p_until timestamptz default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid;
  v_login text;
  v_plan  text := nullif(lower(btrim(coalesce(p_plan, ''))), '');
begin
  if not public._is_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  select p.id, p.username into v_user, v_login
    from public.profiles p where lower(p.username) = lower(btrim(coalesce(p_login, ''))) limit 1;
  if v_user is null then
    return jsonb_build_object('ok', false, 'err', 'NO_USER');
  end if;
  if v_plan is null or v_plan = 'free' then
    delete from public.e8_plans where user_id = v_user;
    return jsonb_build_object('ok', true, 'user_id', v_user, 'login', v_login, 'plan', 'free');
  end if;
  if v_plan not in ('premium', 'family') then
    raise exception 'BAD_PLAN' using errcode = '22023';
  end if;
  insert into public.e8_plans as e (user_id, plan, expires_at, note, updated_at, updated_by)
  values (v_user, v_plan, p_until, nullif(left(btrim(coalesce(p_note, '')), 300), ''), now(), auth.uid())
  on conflict (user_id) do update
     set plan = excluded.plan, expires_at = excluded.expires_at, note = excluded.note,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  update public.e8_plan_requests r set status = 'done', closed_at = now(), closed_by = auth.uid()
   where r.user_id = v_user and r.status = 'open';
  return jsonb_build_object('ok', true, 'user_id', v_user, 'login', v_login, 'plan', v_plan, 'expires_at', p_until);
end $$;

create or replace function public.e8_admin_close_request(p_id bigint, p_status text default 'rejected')
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_n int;
begin
  if not public._is_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  if p_status not in ('done', 'rejected') then
    raise exception 'BAD_STATUS' using errcode = '22023';
  end if;
  update public.e8_plan_requests r set status = p_status, closed_at = now(), closed_by = auth.uid()
   where r.id = p_id and r.status = 'open';
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- ── 8. UPRAWNIENIA (zasady z #84) ───────────────────────────────
revoke all on function public._e8_now()                                         from public, anon, authenticated;
revoke all on function public._e8_plan(uuid, boolean)                           from public, anon, authenticated;
revoke all on function public.e8_status()                                       from public, anon;
revoke all on function public.e8_load()                                         from public, anon;
revoke all on function public.e8_save(jsonb, jsonb, bigint)                     from public, anon;
revoke all on function public.e8_delete_my_data()                               from public, anon;
revoke all on function public.e8_request_plan(text, text)                       from public, anon;
revoke all on function public.e8_people()                                       from public, anon;
revoke all on function public.e8_admin_overview()                               from public, anon;
revoke all on function public.e8_admin_set_plan(text, text, timestamptz, text)  from public, anon;
revoke all on function public.e8_admin_close_request(bigint, text)              from public, anon;
grant execute on function public.e8_status()                                    to authenticated;
grant execute on function public.e8_load()                                      to authenticated;
grant execute on function public.e8_save(jsonb, jsonb, bigint)                  to authenticated;
grant execute on function public.e8_delete_my_data()                            to authenticated;
grant execute on function public.e8_request_plan(text, text)                    to authenticated;
grant execute on function public.e8_people()                                    to authenticated;
grant execute on function public.e8_admin_overview()                            to authenticated;
grant execute on function public.e8_admin_set_plan(text, text, timestamptz, text) to authenticated;
grant execute on function public.e8_admin_close_request(bigint, text)           to authenticated;

select 'OK — migracja #110 (🎓 E8 English — postępy i plan E8 Premium) gotowa' as status;
