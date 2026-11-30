-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 📅 KOREPETYCJE: REZERWACJA TERMINÓW PRZEZ LINK
--  Migracja #106 · idempotentna (można uruchomić ponownie) · 30.11.2026
--
--  Nauczyciel (Korepetycje) publikuje swoje WOLNE OKNA na kilka tygodni i wysyła
--  rodzicowi prywatny link (rezerwacja.html?t=…). Rodzic — bez logowania — wybiera
--  godzinę i wysyła prośbę (jednorazowo albo „co tydzień o tej porze”). Prośba trafia
--  do kalendarza nauczyciela jako propozycja; nauczyciel ją akceptuje (i edytuje) albo
--  odrzuca. Strona publiczna NIE widzi lekcji ani uczniów — tylko wolne okna i zajęte
--  przez oczekujące prośby godziny (bez danych osobowych).
--
--  1) tutoring_booking_pages (user_id PK → auth.users, kaskadowo): token (64 znaki hex,
--     z gen_random_uuid), enabled, title, intro, durations int[], allow_weekly,
--     min_notice_h, weeks, slots jsonb [{ "d": "RRRR-MM-DD", "w": [[od_min, do_min], …] }],
--     published_at. RLS: odczyt własnego wiersza; zapis tylko RPC.
--  2) tutoring_booking_requests: prośby rodziców (owner → auth.users, kaskadowo; data,
--     godzina, czas, weekly, imię i nazwisko ucznia, kontakt, poziom, wiadomość, status
--     pending/accepted/rejected/cancelled, handled_at, lesson_ref). RLS: odczyt własnych.
--     Prośby rozpatrzone > 30 dni temu i nierozpatrzone z terminem > 30 dni temu
--     usuwa booking_list_requests() (dane osobowe nie leżą bez potrzeby).
--  3) RPC nauczyciela (authenticated, admin albo nauczyciel — warunek Premium sprawdza
--     aplikacja, jak w #104): booking_publish(…), booking_new_token(), booking_list_requests(),
--     booking_set_status(id, status, lesson_ref), booking_delete_request(id).
--  4) RPC publiczne (anon + authenticated): booking_get(token) → strona bez danych
--     osobowych; booking_request(token, …) → prośba (walidacja okna, zgoda, limity:
--     ≤ 10 prośb na stronę na godzinę, ≤ 40 oczekujących na stronę, ≤ 3 oczekujące
--     z tego samego kontaktu, bez nakładania na inną oczekującą prośbę).
--
--  Wymaga: #20 (_is_admin, _is_teacher).
--  Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. TABELE ────────────────────────────────────────────────────
create table if not exists public.tutoring_booking_pages (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  token        text not null unique,
  enabled      boolean not null default true,
  title        text not null default '',
  intro        text not null default '',
  durations    int[] not null default '{60}',
  allow_weekly boolean not null default true,
  min_notice_h int not null default 24,
  weeks        int not null default 4,
  slots        jsonb not null default '[]'::jsonb,
  published_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create table if not exists public.tutoring_booking_requests (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null references auth.users(id) on delete cascade,
  date         date not null,
  start_min    int not null,
  duration     int not null,
  weekly       boolean not null default false,
  student_name text not null,
  contact      text not null,
  level        text not null default '',
  note         text not null default '',
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  lesson_ref   text,
  created_at   timestamptz not null default now(),
  handled_at   timestamptz
);
create index if not exists tutoring_booking_requests_owner on public.tutoring_booking_requests(owner, status, date);

alter table public.tutoring_booking_pages    enable row level security;
alter table public.tutoring_booking_requests enable row level security;
drop policy if exists "booking pages: select own" on public.tutoring_booking_pages;
create policy "booking pages: select own" on public.tutoring_booking_pages
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "booking requests: select own" on public.tutoring_booking_requests;
create policy "booking requests: select own" on public.tutoring_booking_requests
  for select to authenticated using (owner = auth.uid());
revoke all on public.tutoring_booking_pages    from anon;
revoke all on public.tutoring_booking_requests from anon;
revoke insert, update, delete on public.tutoring_booking_pages    from authenticated;
revoke insert, update, delete on public.tutoring_booking_requests from authenticated;
grant select on public.tutoring_booking_pages    to authenticated;
grant select on public.tutoring_booking_requests to authenticated;

-- ── 2. POMOCNICZE ────────────────────────────────────────────────
create or replace function public._booking_token()
returns text language sql volatile set search_path = public as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
$$;

-- Czy nauczyciel może korzystać z rezerwacji (admin albo nauczyciel)
create or replace function public._booking_can()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (public._is_admin() or public._is_teacher())
$$;

-- ── 3. PUBLIKACJA WOLNYCH OKIEN (nauczyciel) ─────────────────────
create or replace function public.booking_publish(
  p_enabled boolean, p_title text, p_intro text, p_durations int[], p_allow_weekly boolean,
  p_min_notice_h int, p_weeks int, p_slots jsonb)
returns table(o_token text, o_published_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_tok text;
  v_at timestamptz := now();
  e jsonb;
  w jsonb;
begin
  if not public._booking_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then raise exception 'BAD_DATA' using errcode = '22023'; end if;
  if octet_length(p_slots::text) > 200000 then raise exception 'TOO_BIG' using errcode = '22023'; end if;
  if coalesce(array_length(p_durations, 1), 0) = 0 or array_length(p_durations, 1) > 6 then raise exception 'BAD_DURATIONS' using errcode = '22023'; end if;
  if exists (select 1 from unnest(p_durations) d where d < 15 or d > 240) then raise exception 'BAD_DURATIONS' using errcode = '22023'; end if;
  -- kształt slotów: [{d: 'RRRR-MM-DD', w: [[a,b],…]}], 0 ≤ a < b ≤ 1440
  for e in select * from jsonb_array_elements(p_slots) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'d') <> 'string' or (e->>'d') !~ '^\d{4}-\d{2}-\d{2}$'
       or jsonb_typeof(e->'w') <> 'array' then
      raise exception 'BAD_DATA' using errcode = '22023';
    end if;
    for w in select * from jsonb_array_elements(e->'w') loop
      if jsonb_typeof(w) <> 'array' or jsonb_array_length(w) <> 2
         or jsonb_typeof(w->0) <> 'number' or jsonb_typeof(w->1) <> 'number'
         or (w->>0)::int < 0 or (w->>1)::int > 1440 or (w->>0)::int >= (w->>1)::int then
        raise exception 'BAD_DATA' using errcode = '22023';
      end if;
    end loop;
  end loop;

  select p.token into v_tok from public.tutoring_booking_pages p where p.user_id = v_me;
  if v_tok is null then
    v_tok := public._booking_token();
    insert into public.tutoring_booking_pages (user_id, token) values (v_me, v_tok);
  end if;
  update public.tutoring_booking_pages set
    enabled = coalesce(p_enabled, true),
    title = left(coalesce(p_title, ''), 120),
    intro = left(coalesce(p_intro, ''), 600),
    durations = p_durations,
    allow_weekly = coalesce(p_allow_weekly, true),
    min_notice_h = greatest(0, least(coalesce(p_min_notice_h, 24), 336)),
    weeks = greatest(1, least(coalesce(p_weeks, 4), 12)),
    slots = p_slots,
    published_at = v_at
  where user_id = v_me;
  return query select v_tok, v_at;
end $$;

-- Nowy link (stary przestaje działać)
create or replace function public.booking_new_token()
returns text language plpgsql security definer set search_path = public as $$
declare v_tok text := public._booking_token();
begin
  if not public._booking_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  update public.tutoring_booking_pages set token = v_tok where user_id = auth.uid();
  if not found then return null; end if;
  return v_tok;
end $$;

-- ── 4. PROŚBY — STRONA NAUCZYCIELA ───────────────────────────────
create or replace function public.booking_list_requests()
returns table(o_id uuid, o_date date, o_start_min int, o_duration int, o_weekly boolean,
              o_student_name text, o_contact text, o_level text, o_note text,
              o_status text, o_lesson_ref text, o_created_at timestamptz, o_handled_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public._booking_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  -- porządki: rozpatrzone > 30 dni temu i nierozpatrzone, których termin minął > 30 dni temu
  delete from public.tutoring_booking_requests r
   where r.owner = auth.uid()
     and ((r.status <> 'pending' and r.handled_at < now() - interval '30 days')
       or (r.status = 'pending' and r.date < current_date - 30));
  return query
    select r.id, r.date, r.start_min, r.duration, r.weekly, r.student_name, r.contact, r.level, r.note,
           r.status, r.lesson_ref, r.created_at, r.handled_at
      from public.tutoring_booking_requests r
     where r.owner = auth.uid()
     order by (r.status = 'pending') desc, r.date, r.start_min;
end $$;

create or replace function public.booking_set_status(p_id uuid, p_status text, p_lesson_ref text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public._booking_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_status not in ('pending', 'accepted', 'rejected', 'cancelled') then raise exception 'BAD_STATUS' using errcode = '22023'; end if;
  update public.tutoring_booking_requests
     set status = p_status,
         lesson_ref = left(coalesce(p_lesson_ref, lesson_ref), 80),
         handled_at = case when p_status = 'pending' then null else now() end
   where id = p_id and owner = auth.uid();
  return found;
end $$;

create or replace function public.booking_delete_request(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public._booking_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  delete from public.tutoring_booking_requests where id = p_id and owner = auth.uid();
  return found;
end $$;

-- ── 5. STRONA PUBLICZNA (bez logowania) ──────────────────────────
-- Zwraca wolne okna i godziny zajęte przez oczekujące prośby — bez danych osobowych.
create or replace function public.booking_get(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p record;
  v_taken jsonb;
begin
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[0-9a-f]+$' then return null; end if;
  select * into p from public.tutoring_booking_pages b where b.token = p_token;
  if not found or not p.enabled then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_array(to_char(r.date, 'YYYY-MM-DD'), r.start_min, r.duration, r.weekly)), '[]'::jsonb)
    into v_taken
    from public.tutoring_booking_requests r
   where r.owner = p.user_id and r.status = 'pending' and r.date >= current_date;
  return jsonb_build_object(
    'title', p.title, 'intro', p.intro, 'durations', to_jsonb(p.durations),
    'allow_weekly', p.allow_weekly, 'min_notice_h', p.min_notice_h, 'weeks', p.weeks,
    'slots', p.slots, 'taken', v_taken, 'published_at', p.published_at, 'today', to_char(current_date, 'YYYY-MM-DD'));
end $$;

create or replace function public.booking_request(
  p_token text, p_date date, p_start_min int, p_duration int, p_weekly boolean,
  p_student_name text, p_contact text, p_level text, p_note text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  p record;
  v_ok boolean := false;
  e jsonb;
  w jsonb;
  v_name text := btrim(coalesce(p_student_name, ''));
  v_contact text := btrim(coalesce(p_contact, ''));
begin
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[0-9a-f]+$' then return 'NOT_FOUND'; end if;
  select * into p from public.tutoring_booking_pages b where b.token = p_token;
  if not found or not p.enabled then return 'NOT_FOUND'; end if;
  if not coalesce(p_consent, false) then return 'CONSENT'; end if;
  if length(v_name) < 2 or length(v_name) > 80 then return 'BAD_NAME'; end if;
  if length(v_contact) < 5 or length(v_contact) > 120 then return 'BAD_CONTACT'; end if;
  if length(coalesce(p_note, '')) > 500 or length(coalesce(p_level, '')) > 60 then return 'TOO_LONG'; end if;
  if p_duration is null or not (p_duration = any(p.durations)) then return 'BAD_DURATION'; end if;
  if p_weekly and not p.allow_weekly then return 'NO_WEEKLY'; end if;
  if p_date is null or p_start_min is null or p_start_min < 0 or p_start_min + p_duration > 1440 then return 'BAD_SLOT'; end if;
  -- wyprzedzenie (czas polski) i horyzont publikacji
  if (p_date + make_interval(mins => p_start_min)) < ((now() at time zone 'Europe/Warsaw') + make_interval(hours => p.min_notice_h)) then
    return 'TOO_SOON';
  end if;
  -- termin musi mieścić się w opublikowanym wolnym oknie tego dnia
  for e in select * from jsonb_array_elements(p.slots) loop
    if e->>'d' = to_char(p_date, 'YYYY-MM-DD') then
      for w in select * from jsonb_array_elements(e->'w') loop
        if (w->>0)::int <= p_start_min and p_start_min + p_duration <= (w->>1)::int then v_ok := true; end if;
      end loop;
    end if;
  end loop;
  if not v_ok then return 'NOT_FREE'; end if;
  -- nie nakłada się na inną oczekującą prośbę
  if exists (select 1 from public.tutoring_booking_requests r
              where r.owner = p.user_id and r.status = 'pending' and r.date = p_date
                and r.start_min < p_start_min + p_duration and p_start_min < r.start_min + r.duration) then
    return 'TAKEN';
  end if;
  -- limity przeciw zalewaniu prośbami
  if (select count(*) from public.tutoring_booking_requests r where r.owner = p.user_id and r.created_at > now() - interval '1 hour') >= 10 then
    return 'RATE';
  end if;
  if (select count(*) from public.tutoring_booking_requests r where r.owner = p.user_id and r.status = 'pending') >= 40 then
    return 'RATE';
  end if;
  if (select count(*) from public.tutoring_booking_requests r
       where r.owner = p.user_id and r.status = 'pending' and lower(r.contact) = lower(v_contact)) >= 3 then
    return 'RATE_CONTACT';
  end if;
  insert into public.tutoring_booking_requests (owner, date, start_min, duration, weekly, student_name, contact, level, note)
  values (p.user_id, p_date, p_start_min, p_duration, coalesce(p_weekly, false), v_name, v_contact,
          btrim(coalesce(p_level, '')), btrim(coalesce(p_note, '')));
  return 'OK';
end $$;

-- ── 6. UPRAWNIENIA (zasady z #84) ───────────────────────────────
revoke all on function public._booking_token() from public, anon, authenticated;
revoke all on function public._booking_can()   from public, anon, authenticated;
revoke all on function public.booking_publish(boolean, text, text, int[], boolean, int, int, jsonb) from public, anon;
revoke all on function public.booking_new_token()                     from public, anon;
revoke all on function public.booking_list_requests()                 from public, anon;
revoke all on function public.booking_set_status(uuid, text, text)    from public, anon;
revoke all on function public.booking_delete_request(uuid)            from public, anon;
grant execute on function public.booking_publish(boolean, text, text, int[], boolean, int, int, jsonb) to authenticated;
grant execute on function public.booking_new_token()                  to authenticated;
grant execute on function public.booking_list_requests()              to authenticated;
grant execute on function public.booking_set_status(uuid, text, text) to authenticated;
grant execute on function public.booking_delete_request(uuid)         to authenticated;
-- strona publiczna rezerwacji (rodzic bez konta)
revoke all on function public.booking_get(text) from public;
revoke all on function public.booking_request(text, date, int, int, boolean, text, text, text, text, boolean) from public;
grant execute on function public.booking_get(text) to anon, authenticated;
grant execute on function public.booking_request(text, date, int, int, boolean, text, text, text, text, boolean) to anon, authenticated;

select 'OK — migracja #106 (📅 rezerwacja terminów przez link) gotowa' as status;
