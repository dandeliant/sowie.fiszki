-- ═══════════════════════════════════════════════════════════════
--  Migracja #118 — ❄️ ochrona serii + 📅 kalendarz nauki
--
--  Prośba właściciela: „raz w tygodniu dzień przerwy nie zrywa serii 🔥”
--  oraz kalendarz nauki dla ucznia, opiekuna i nauczyciela.
--
--  Dzień nauki (bez zmian względem aplikacji): dzień, w którym uczeń rozpoczął
--  naukę rozdziału (DB.updateStreak przy wejściu do nauki → profiles.last_study_date).
--  Do tej pory baza pamiętała tylko ostatni dzień i liczbę dni serii — teraz
--  każdy dzień nauki trafia do tabeli study_days (dzień wg czasu polskiego).
--
--  Reguła serii (ta sama w aplikacji — sfStreakCalc w app.html):
--    • dzień nauki: seria +1;
--    • w każdym tygodniu (pon–nd) JEDEN dzień bez nauki jest chroniony ❄️ —
--      seria w nim nie rośnie, ale się nie zrywa;
--    • drugi dzień bez nauki w tym samym tygodniu albo dwa dni z rzędu bez
--      nauki zrywają serię;
--    • dzisiejszy dzień liczy się dopiero po jego końcu (do północy seria trwa);
--    • ochrona „zużywa się” tylko wtedy, gdy naprawdę uratowała serię.
--
--  Co robi migracja:
--    1. tabela study_days (user_id, day) + RLS (odczyt: właściciel, nauczyciel
--       ucznia, opiekun dziecka, admin; zapis tylko przez funkcje);
--    2. uzupełnienie historii: dla kont bez wpisów — dni obecnej serii z profilu
--       (last_study_date i streak; dawna seria nie miała przerw);
--    3. _sf_streak(dni, dziś) — liczenie serii z ochroną (czysta funkcja);
--    4. trigger profiles_streak_guard — zapis profilu z aplikacji (także ze
--       starej wersji) zapisuje dzień nauki, a streak / longest_streak liczy
--       baza (aplikacja nie ustawi dowolnej serii); last_study_date się nie cofa;
--    5. RPC: mark_study_day() (uczeń — dzień nauki + seria), study_calendar(uczeń)
--       (kalendarz: XP z daily_xp_log + dni nauki + seria), class_study_grid(klasa)
--       (nauczyciel / admin — 14 dni całej klasy jednym zapytaniem);
--    6. 🔔 przypomnienia (#91, jeśli są): seria uratowana ochroną też się liczy.
--
--  Wymaga: #20 (_is_admin, _is_parent_of), #21 (daily_xp_log), #75 (_is_teacher_of,
--          _owns_class). Korzysta z #91 (push_due_now / push_test_targets), jeśli jest.
--  Idempotentna — można uruchomić ponownie. UWAGA: ponowne uruchomienie #91
--  przywraca w przypomnieniach dawne liczenie serii — potem uruchom #118 jeszcze raz.
-- ═══════════════════════════════════════════════════════════════

do $$
begin
  if to_regprocedure('public._is_teacher_of(uuid)') is null then
    raise exception 'Najpierw uruchom migrację #75 (teacher-scope-rls.sql).';
  end if;
  if to_regclass('public.daily_xp_log') is null then
    raise exception 'Najpierw uruchom migrację #21 (add-daily-xp-history.sql).';
  end if;
end $$;

-- ── 1. TABELA DNI NAUKI ──────────────────────────────────────────
create table if not exists public.study_days (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.study_days enable row level security;
drop policy if exists "study_days: read" on public.study_days;
create policy "study_days: read" on public.study_days for select
  using (user_id = auth.uid() or public._is_teacher_of(user_id) or public._is_parent_of(user_id));
-- zapis wyłącznie przez funkcje (mark_study_day, trigger profilu)
revoke all on public.study_days from public, anon, authenticated;
grant select on public.study_days to authenticated;

-- ── 2. POMOCNICZE ────────────────────────────────────────────────
-- Dzisiejszy dzień wg czasu polskiego.
create or replace function public._sf_today()
returns date language sql stable set search_path = public as $$
  select (now() at time zone 'Europe/Warsaw')::date;
$$;

-- last_study_date z aplikacji: 'Sun Dec 13 2026' (toDateString) albo 'YYYY-MM-DD'.
create or replace function public._sf_day(p text)
returns date language plpgsql stable set search_path = public as $$
begin
  if p is null or btrim(p) = '' then return null; end if;
  if p ~ '^[A-Z][a-z]{2} [A-Z][a-z]{2} [0-9]{2} [0-9]{4}$' then
    return to_date(substr(p, 5), 'Mon DD YYYY');
  end if;
  return left(btrim(p), 10)::date;
exception when others then
  return null;
end $$;

-- ❄️ Seria z ochroną. p_days — dni nauki (dowolna kolejność, duplikaty bez znaczenia),
-- p_today — „dziś” (dzień polski). Zwraca:
--   cur          — seria teraz (0 = zerwana),     best — najdłuższa seria w tych danych,
--   last         — ostatni dzień nauki,           frozen — dni ❄️ (rosnąco),
--   yday_frozen  — wczoraj chroniła ochrona,      week_used — ochrona w tym tygodniu wykorzystana,
--   studied_today, today.
create or replace function public._sf_streak(p_days date[], p_today date)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  d      date;
  prev   date;
  cur    int := 0;
  best   int := 0;
  lastfz date;
  fz     date[] := '{}';
  wk     date;
begin
  if p_today is null then return null; end if;
  wk := p_today - (extract(isodow from p_today)::int - 1);           -- poniedziałek tego tygodnia
  for d in select distinct x from unnest(coalesce(p_days, '{}'::date[])) x
            where x is not null and x <= p_today order by 1 loop
    if prev is null then
      cur := 1;
    elsif d = prev + 1 then
      cur := cur + 1;
    elsif d = prev + 2 and (lastfz is null
          or (prev + 1) - (extract(isodow from prev + 1)::int - 1) <> lastfz - (extract(isodow from lastfz)::int - 1)) then
      fz := fz || (prev + 1);                                          -- ❄️ jeden dzień przerwy w tym tygodniu
      lastfz := prev + 1;
      cur := cur + 1;
    else
      cur := 1;                                                        -- seria zerwana — nowa od tego dnia
    end if;
    best := greatest(best, cur);
    prev := d;
  end loop;
  -- ogon: dzisiejszy dzień jeszcze trwa (nie zrywa); wczoraj bez nauki → ❄️, jeśli wolno
  if prev is not null and p_today - prev >= 2 then
    if p_today - prev = 2 and (lastfz is null
       or (p_today - 1) - (extract(isodow from p_today - 1)::int - 1) <> lastfz - (extract(isodow from lastfz)::int - 1)) then
      fz := fz || (p_today - 1);
      lastfz := p_today - 1;
    else
      cur := 0;
    end if;
  end if;
  return jsonb_build_object(
    'cur', cur, 'best', best, 'last', prev, 'frozen', to_jsonb(fz),
    'yday_frozen', (p_today - 1) = any(fz),
    'week_used', exists (select 1 from unnest(fz) f where f >= wk),
    'studied_today', prev is not distinct from p_today,
    'today', p_today);
end $$;

-- Seria wybranego ucznia (do przypomnień i widoku klasy) — tylko wewnątrz innych funkcji.
create or replace function public._sf_streak_of(p_user uuid, p_today date)
returns jsonb language sql stable security definer set search_path = public as $$
  select public._sf_streak(array(select s.day from public.study_days s where s.user_id = p_user), p_today);
$$;

-- Zalogowany: zapisz dzień nauki (dziś albo wczoraj — przełom północy) i policz serię.
-- null = brak dni nauki na koncie. Używa jej trigger profilu (działa jako „authenticated”).
create or replace function public._sf_sync_me(p_day date)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t  date := public._sf_today();
begin
  if me is null then return null; end if;
  if p_day is not null and p_day between t - 1 and t + 1
     and exists (select 1 from public.profiles where id = me) then
    insert into public.study_days(user_id, day) values (me, least(p_day, t))
      on conflict (user_id, day) do nothing;
  end if;
  if not exists (select 1 from public.study_days where user_id = me) then return null; end if;
  return public._sf_streak(array(select s.day from public.study_days s where s.user_id = me), t);
end $$;

-- ── 3. UZUPEŁNIENIE HISTORII ─────────────────────────────────────
-- Dawna seria nie miała przerw: dni (last_study_date − streak + 1) … last_study_date.
-- Tylko konta bez wpisów w study_days (ponowne uruchomienie niczego nie zmienia).
insert into public.study_days(user_id, day)
select p.id, g.d::date
  from public.profiles p
  cross join lateral (select public._sf_day(p.last_study_date::text) as last) l
  cross join lateral generate_series(l.last - (least(greatest(coalesce(p.streak, 0), 1), 2000) - 1), l.last, interval '1 day') g(d)
 where l.last is not null
   and l.last <= public._sf_today() + 1
   and not exists (select 1 from public.study_days s where s.user_id = p.id)
on conflict (user_id, day) do nothing;

-- ── 4. STRAŻNIK PROFILU ──────────────────────────────────────────
-- Zapis profilu z aplikacji (rola authenticated, własny profil):
--   • nowa data last_study_date → dzień nauki do study_days; data nie cofa się
--     (stara karta) i nie wybiega w przyszłość;
--   • streak / longest_streak liczy baza (_sf_streak) — aplikacja (także stara
--     wersja bez ochrony) nie ustawi innej serii; najdłuższa seria nie maleje.
-- Funkcje SECURITY DEFINER (mark_study_day) i panel Supabase — bez zmian.
create or replace function public._profiles_streak_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  t  date;
  d  date;
  o  date;
  st jsonb;
begin
  if current_user not in ('authenticated', 'anon') or auth.uid() is distinct from new.id then
    return new;
  end if;
  t := public._sf_today();
  if new.last_study_date is distinct from old.last_study_date then
    d := public._sf_day(new.last_study_date::text);
    o := public._sf_day(old.last_study_date::text);
    if d is null or d > t + 1 or (o is not null and o <= t + 1 and d < o) then
      new.last_study_date := old.last_study_date;
      d := null;
    end if;
  end if;
  if d is not null or new.streak is distinct from old.streak
     or new.longest_streak is distinct from old.longest_streak then
    st := public._sf_sync_me(d);
    if st is not null then
      new.streak := (st ->> 'cur')::int;
      new.longest_streak := greatest(coalesce(old.longest_streak, 0), (st ->> 'best')::int, (st ->> 'cur')::int);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_streak_guard on public.profiles;
create trigger profiles_streak_guard before update on public.profiles
  for each row execute function public._profiles_streak_guard();

-- ── 5. RPC ───────────────────────────────────────────────────────
-- Uczeń rozpoczyna naukę: dzisiejszy dzień nauki + seria do profilu.
-- → _sf_streak(…) + fresh (pierwszy raz dziś), longest (z profilu), last_study_date (jak toDateString).
create or replace function public.mark_study_day()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me    uuid := auth.uid();
  t     date := public._sf_today();
  n     int;
  st    jsonb;
  lg    int;
  lastd text := to_char(public._sf_today(), 'Dy Mon DD YYYY');
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'NO_PROFILE' using errcode = '22023'; end if;
  insert into public.study_days(user_id, day) values (me, t) on conflict (user_id, day) do nothing;
  get diagnostics n = row_count;
  st := public._sf_streak(array(select s.day from public.study_days s where s.user_id = me), t);
  update public.profiles p
     set streak = (st ->> 'cur')::int,
         longest_streak = greatest(coalesce(p.longest_streak, 0), (st ->> 'best')::int, (st ->> 'cur')::int),
         last_study_date = lastd
   where p.id = me
  returning p.longest_streak into lg;
  return st || jsonb_build_object('fresh', n > 0, 'longest', coalesce(lg, 0), 'last_study_date', lastd);
end $$;

-- 📅 Kalendarz nauki: własny albo ucznia (nauczyciel ucznia, opiekun dziecka, admin).
-- → { today, rows: [{d, xp, m, w, t}] (daily_xp_log z p_days dni), studied: [wszystkie dni nauki],
--     longest (z profilu), streak: _sf_streak(…) }
create or replace function public.study_calendar(p_user uuid default null, p_days int default 400)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  u  uuid := coalesce(p_user, auth.uid());
  t  date := public._sf_today();
  n  int  := least(greatest(coalesce(p_days, 400), 7), 800);
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if u <> me and not (public._is_teacher_of(u) or public._is_parent_of(u) or public._is_admin()) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'today', t,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'd',  x.day,
               'xp', coalesce(x.xp, 0),
               'm',  coalesce((to_jsonb(x) ->> 'minutes')::int, 0),
               'w',  coalesce((to_jsonb(x) ->> 'words')::int, 0),
               't',  coalesce((to_jsonb(x) ->> 'typed')::boolean, false)) order by x.day)
        from public.daily_xp_log x
       where x.user_id = u and x.day > t - n and x.day <= t + 1), '[]'::jsonb),
    'studied', coalesce((select jsonb_agg(s.day order by s.day) from public.study_days s where s.user_id = u), '[]'::jsonb),
    'longest', (select coalesce(p.longest_streak, 0) from public.profiles p where p.id = u),
    'streak', public._sf_streak(array(select s.day from public.study_days s where s.user_id = u), t));
end $$;

-- 📅 Klasa: ostatnie p_days dni (7–31, domyślnie 14) wszystkich uczniów jednym zapytaniem.
-- Nauczyciel — tylko własnej klasy (classes.admin_id), admin — dowolnej.
-- → { today, from, students: [{id, u, n, xp: {dzień: XP}, ty: [dni Wpisz], s: [dni nauki],
--     fz: [dni ❄️], cur, week_used }] }
create or replace function public.class_study_grid(p_class uuid, p_days int default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  t  date := public._sf_today();
  n  int  := least(greatest(coalesce(p_days, 14), 7), 31);
  f  date;
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if p_class is null or not (public._is_admin() or (public._is_teacher() and public._owns_class(p_class))) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  f := t - n + 1;
  return jsonb_build_object('today', t, 'from', f, 'students', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', q.user_id, 'u', q.username, 'n', nullif(btrim(coalesce(q.nickname, '')), ''),
             'xp', q.xp, 'ty', q.ty, 's', q.s,
             'fz', coalesce((select jsonb_agg(z) from jsonb_array_elements_text(q.st -> 'frozen') z where z::date >= f), '[]'::jsonb),
             'cur', coalesce((q.st ->> 'cur')::int, 0),
             'week_used', coalesce((q.st ->> 'week_used')::boolean, false)) order by q.username)
      from (
        select m.user_id, p.username, (to_jsonb(p) ->> 'nickname') as nickname,
               coalesce((select jsonb_object_agg(x.day::text, coalesce(x.xp, 0)) from public.daily_xp_log x
                          where x.user_id = m.user_id and x.day >= f and x.day <= t), '{}'::jsonb) as xp,
               coalesce((select jsonb_agg(x.day order by x.day) from public.daily_xp_log x
                          where x.user_id = m.user_id and x.day >= f and x.day <= t
                            and coalesce((to_jsonb(x) ->> 'typed')::boolean, false)), '[]'::jsonb) as ty,
               coalesce((select jsonb_agg(s.day order by s.day) from public.study_days s
                          where s.user_id = m.user_id and s.day >= f), '[]'::jsonb) as s,
               public._sf_streak(array(select s.day from public.study_days s where s.user_id = m.user_id), t) as st
          from (select distinct cm.user_id from public.class_members cm where cm.class_id = p_class) m
          join public.profiles p on p.id = m.user_id
      ) q), '[]'::jsonb));
end $$;

-- ── 6. 🔔 PRZYPOMNIENIA (#91) — seria uratowana ochroną ❄️ też się liczy ──
-- Treść jak w push-reminders.sql; zmienione tylko wyrażenie „streak”.
do $mig$
begin
  if to_regprocedure('public.push_due_now(timestamptz,int)') is not null then
    execute $f$
create or replace function public.push_due_now(p_now timestamptz default now(), p_limit int default 5000)
returns table (id uuid, endpoint text, p256dh text, auth text, tz text, remind_hour int,
               due_count int, pet jsonb, streak int)
language sql
volatile
security definer
set search_path = public
as $$
  insert into public.push_status as st (id, last_run_at) values (1, now())
  on conflict on constraint push_status_pkey do update set last_run_at = excluded.last_run_at;

  with z as (
    select distinct s.tz from public.push_subscriptions s
  ), zh as (
    select z.tz,
           extract(hour from (p_now at time zone z.tz))::int as h,
           (p_now at time zone z.tz)::date as d
      from z
  )
  select s.id, s.endpoint, s.p256dh, s.auth, s.tz, s.remind_hour::int,
         public._push_due(s.due_count, s.due_ahead, s.due_on, zh.d) as due_count,
         s.pet,
         case when public._push_date(p.last_study_date::text) >= zh.d - 2
              then coalesce((public._sf_streak_of(p.id, zh.d) ->> 'cur')::int, 0) else 0 end as streak
    from zh
    join public.push_subscriptions s on s.tz = zh.tz and s.remind_hour = zh.h
    join public.profiles p on p.id = s.user_id
   where (s.last_sent_on is null or s.last_sent_on < zh.d)
     and s.seen_at > p_now - interval '30 days'
     -- dziś już była nauka → bez przypomnienia
     and coalesce(public._push_date(p.last_study_date::text), date '1900-01-01') < zh.d
     and not (coalesce(p.daily_xp, 0) > 0 and coalesce(public._push_date(p.daily_xp_date::text), date '1900-01-01') >= zh.d)
   limit greatest(1, least(coalesce(p_limit, 5000), 20000));
$$;
$f$;
  end if;
  if to_regprocedure('public.push_test_targets(uuid)') is not null then
    execute $f$
create or replace function public.push_test_targets(p_user uuid)
returns table (id uuid, endpoint text, p256dh text, auth text, tz text, remind_hour int,
               due_count int, pet jsonb, streak int)
language sql
volatile
security definer
set search_path = public
as $$
  with t as (
    update public.push_subscriptions s
       set last_test_at = now()
     where s.user_id = p_user
       and (s.last_test_at is null or s.last_test_at < now() - interval '30 seconds')
    returning s.*
  )
  select t.id, t.endpoint, t.p256dh, t.auth, t.tz, t.remind_hour::int,
         public._push_due(t.due_count, t.due_ahead, t.due_on, (now() at time zone t.tz)::date),
         t.pet,
         case when public._push_date(p.last_study_date::text) >= (now() at time zone t.tz)::date - 2
              then coalesce((public._sf_streak_of(p.id, (now() at time zone t.tz)::date) ->> 'cur')::int, 0) else 0 end
    from t
    left join public.profiles p on p.id = t.user_id;
$$;
$f$;
  end if;
end $mig$;

-- ── 7. UPRAWNIENIA (zasady z #84) ────────────────────────────────
-- czyste funkcje i _sf_sync_me (działa tylko na koncie wołającego) — potrzebne triggerowi
-- profilu, który działa z uprawnieniami zalogowanego
revoke all on function public._sf_today()                 from public, anon;
revoke all on function public._sf_day(text)               from public, anon;
revoke all on function public._sf_streak(date[], date)    from public, anon;
revoke all on function public._sf_sync_me(date)           from public, anon;
grant execute on function public._sf_today()              to authenticated;
grant execute on function public._sf_day(text)            to authenticated;
grant execute on function public._sf_streak(date[], date) to authenticated;
grant execute on function public._sf_sync_me(date)        to authenticated;
-- czyta dni nauki dowolnego ucznia — tylko wewnątrz funkcji powyżej
revoke all on function public._sf_streak_of(uuid, date)   from public, anon, authenticated;
revoke all on function public._profiles_streak_guard()    from public, anon, authenticated;
-- RPC tylko dla zalogowanych (sprawdzają uprawnienia same)
revoke all on function public.mark_study_day()                 from public, anon;
revoke all on function public.study_calendar(uuid, int)        from public, anon;
revoke all on function public.class_study_grid(uuid, int)      from public, anon;
grant execute on function public.mark_study_day()              to authenticated;
grant execute on function public.study_calendar(uuid, int)     to authenticated;
grant execute on function public.class_study_grid(uuid, int)   to authenticated;
