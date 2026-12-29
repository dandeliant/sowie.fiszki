-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — PRACE DOMOWE ZE SŁÓWEK, RAPORT KLASY, KOD KLASY, PLAN SPRAWDZIANU, HASŁA
--  Migracja #125 · idempotentna (można uruchomić ponownie)
--
--  1) 📚 Praca domowa ze słówek (student_notes, task_kind = 'words', task = lista słówek):
--     zalicza się sama, gdy uczeń wpisze słówka poprawnie za 1. razem (typed_answers, #51/#94);
--     słówka „🙈 znam to doskonale” liczą się od razu. homework_sync(ids) — przeliczenie,
--     class_homework(klasa) — lista prac klasy: kto zrobił i kiedy. Opiekun widzi prace dziecka.
--  2) 📊 class_report(klasa, od, do) — czas, dni, nowe słówka, celność, prace domowe.
--  3) 💪 class_hard_words(klasa, dni) — słówka, które sprawiają klasie najwięcej kłopotu.
--  4) 🔑 Kod klasy: classes.join_code; uczeń z własnym kontem dołącza sam (class_join) i może
--     wyjść (class_leave). Taki uczeń ma class_members.via_code = true: nauczyciel widzi postępy
--     i zadaje prace, ale NIE zmieni mu hasła i nie usunie konta. classes.daily_goal — 🎯 cel dnia.
--  5) 🔐 Konta: naprawa zmiany hasła ucznia przez nauczyciela i usuwania własnego konta przez
--     nauczyciela (obie funkcje używały nieistniejącej kolumny classes.teacher_id — zawsze był
--     błąd); czytelne hasło znika po 30 dniach; zgoda na samodzielną zmianę hasła (pass_self).
--  6) 🗓️ exam_plans — „Mam sprawdzian”; ✅ unit_selfcheck — „Potrafię…” po rozdziale.
--  7) 🩺 app_errors — lista błędów aplikacji bez danych osobowych (czyta tylko admin).
--  8) 🛡️ Nicki w „Gramy wszyscy” — tylko litery, cyfry i kilka znaków.
--
--  Wymaga: #20, #51, #69, #75, #88, #94, #112. Uruchom w Supabase → SQL Editor → Run.
--  Ponowne uruchomienie #88 albo add-generated-passwords.sql / fix-delete-own-account.sql cofa
--  część tych zmian — po nim uruchom jeszcze raz ten plik.
-- ═══════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.student_notes') is null then raise exception 'Najpierw uruchom migrację #69 (student-notes.sql).'; end if;
  if to_regprocedure('public._student_notes_task_guard()') is null then raise exception 'Najpierw uruchom migrację #88 (homework-tasks.sql).'; end if;
  if to_regclass('public.typed_answers') is null then raise exception 'Najpierw uruchom migrację #51 (typed-answers-schema.sql).'; end if;
  if to_regprocedure('public._is_teacher_of(uuid)') is null then raise exception 'Najpierw uruchom migrację #75 (teacher-scope-rls.sql).'; end if;
  if to_regprocedure('public._is_demo_account()') is null then raise exception 'Najpierw uruchom migrację #112 (demo-account-lock.sql).'; end if;
end $$;

-- ═══ 1. PRACA DOMOWA ZE SŁÓWEK ═══════════════════════════════════

alter table public.typed_answers add column if not exists first_try boolean;
alter table public.student_notes add column if not exists task jsonb;   -- { words: [{u: rozdział, w: polskie słówko}], need: ile zaliczyć }

alter table public.student_notes drop constraint if exists student_notes_task_check;
alter table public.student_notes add constraint student_notes_task_check check (
  (task_kind is null and task_id is null)
  or (task_kind in ('grammar', 'reading') and task_id is not null and kind = 'homework')
  or (task_kind = 'words' and task_id is not null and kind = 'homework' and task is not null));
alter table public.student_notes drop constraint if exists student_notes_task_json_check;
alter table public.student_notes add constraint student_notes_task_json_check
  check (task is null or (jsonb_typeof(task) = 'object' and octet_length(task::text) < 60000));

-- Strażnik z #88 + zadanie ze słówek (task_id = wspólny numer pracy zadanej wielu uczniom naraz).
create or replace function public._student_notes_task_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_book   text;
  v_unit   text;
  v_title  text;
  v_status text;
  v_words  jsonb;
  v_n      int;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.student_id := old.student_id;
    new.author_id  := old.author_id;
    new.task_kind  := old.task_kind;
    new.task_id    := old.task_id;
    new.task_title := old.task_title;
    new.task       := old.task;
    new.result     := old.result;
    new.result_at  := old.result_at;
    new.attempts   := old.attempts;
    new.seen_at    := old.seen_at;
    if old.task_kind is not null then
      new.kind     := 'homework';
      new.book_id  := old.book_id;
      new.unit_key := old.unit_key;
      new.done_at  := old.done_at;          -- zalicza zrobione ćwiczenie
      new.created_at := old.created_at;
    end if;
    return new;
  end if;

  -- INSERT
  new.result := null; new.result_at := null; new.attempts := 0; new.seen_at := null; new.created_at := now();
  if new.task_kind is null then
    new.task_id := null; new.task_title := null; new.task := null;
    return new;
  end if;
  if new.task_id is null or new.task_kind not in ('grammar', 'reading', 'words') then
    raise exception 'TASK_REQUIRED' using hint = 'Wybierz zestaw zadań albo czytankę.';
  end if;

  if new.task_kind = 'words' then
    if jsonb_typeof(new.task -> 'words') is distinct from 'array' then raise exception 'TASK_WORDS'; end if;
    -- tylko poprawne pozycje, bez powtórek, najwyżej 300 słówek
    select jsonb_agg(jsonb_build_object('u', q.u, 'w', q.w) order by q.o) into v_words from (
      select left(coalesce(x.v ->> 'u', ''), 80) as u, left(btrim(x.v ->> 'w'), 300) as w, min(x.o) as o
        from jsonb_array_elements(new.task -> 'words') with ordinality x(v, o)
       where jsonb_typeof(x.v) = 'object' and btrim(coalesce(x.v ->> 'w', '')) <> ''
       group by 1, 2 order by 3 limit 300) q;
    v_n := coalesce(jsonb_array_length(v_words), 0);
    if v_n = 0 then raise exception 'TASK_WORDS' using hint = 'Wybierz co najmniej jedno słówko.'; end if;
    new.task := jsonb_build_object('words', v_words, 'need',
      greatest(1, least(v_n, case when (new.task ->> 'need') ~ '^\d{1,4}$' then (new.task ->> 'need')::int else v_n end)));
    new.task_title := left(coalesce(nullif(btrim(new.task_title), ''), 'Słówka'), 120);
    new.kind := 'homework'; new.done_at := null;
    return new;
  end if;

  new.task := null;
  if new.task_kind = 'grammar' then
    select g.book_id, g.unit_key, g.topic, coalesce(to_jsonb(g) ->> 'status', 'published')
      into v_book, v_unit, v_title, v_status
      from public.grammar_sets g where g.id = new.task_id;
  else
    select r.book_id, r.unit_key, r.title, r.status
      into v_book, v_unit, v_title, v_status
      from public.reading_sets r where r.id = new.task_id;
  end if;
  if v_book is null then
    raise exception 'TASK_NOT_FOUND' using hint = 'Nie znaleziono zestawu — mógł zostać usunięty.';
  end if;
  if v_status <> 'published' then
    raise exception 'TASK_NOT_PUBLISHED' using hint = 'Zadać można tylko zestaw opublikowany (zatwierdzony).';
  end if;
  new.kind       := 'homework';
  new.book_id    := v_book;
  new.unit_key   := v_unit;
  new.task_title := left(v_title, 120);
  new.done_at    := null;
  return new;
end;
$$;

-- Wynik podejścia (#88) dotyczy tylko zestawów i czytanek — prac ze słówek uczeń nie zaliczy ręcznie.
create or replace function public._student_notes_words_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.task_kind = 'words' and coalesce(current_setting('sf.hw_sync', true), '') <> '1' then
    new.result := old.result; new.result_at := old.result_at; new.attempts := old.attempts; new.done_at := old.done_at;
  end if;
  return new;
end $$;
drop trigger if exists student_notes_words_guard on public.student_notes;
create trigger student_notes_words_guard before update on public.student_notes
  for each row execute function public._student_notes_words_guard();

-- Opiekun widzi prace domowe dziecka (bez prywatnych notatek nauczyciela).
drop policy if exists "student_notes: parent homework" on public.student_notes;
create policy "student_notes: parent homework" on public.student_notes for select using (
  kind = 'homework' and public._is_parent_of(student_id));

create index if not exists student_notes_author_time on public.student_notes (author_id, created_at desc);

-- Które słówka pracy są zaliczone i kiedy (at = null → jeszcze nie).
create or replace function public._hw_words(p_note public.student_notes)
returns table(o_u text, o_w text, o_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with w as (
    select x.v ->> 'u' as u, x.v ->> 'w' as w, lower(btrim(x.v ->> 'w')) as k, x.o
      from jsonb_array_elements(p_note.task -> 'words') with ordinality x(v, o)),
  t as (
    select lower(btrim(a.word_pl)) as k, min(a.created_at) as at
      from public.typed_answers a
     where a.user_id = p_note.student_id and a.created_at >= p_note.created_at
       and a.book_id = p_note.book_id and a.correct and coalesce(a.first_try, true)
     group by 1),
  i as (   -- 🙈 „znam to doskonale”: słówko nie pojawia się w nauce, więc nie może blokować pracy
    select distinct lower(btrim(e.value ->> 'w')) as k
      from public.unit_progress p
      cross join lateral jsonb_each(case when jsonb_typeof(p.word_states) = 'object' then p.word_states else '{}'::jsonb end) e
     where p.user_id = p_note.student_id and p.book_key = p_note.book_id
       and jsonb_typeof(e.value) = 'object' and e.value ->> 'ignored' = 'true')
  select w.u, w.w, coalesce(t.at, case when i.k is not null then p_note.created_at end)
    from w left join t on t.k = w.k left join i on i.k = w.k
   order by w.o;
$$;

-- Przelicza jedną niezaliczoną pracę ze słówek; done_at = chwila, w której padło ostatnie potrzebne słówko.
create or replace function public._hw_sync_one(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n public.student_notes;
  v_total int; v_need int; v_done int; v_at timestamptz;
begin
  select * into n from public.student_notes where id = p_id and task_kind = 'words' and done_at is null;
  if not found then return; end if;
  select count(*), count(h.o_at) into v_total, v_done from public._hw_words(n) h;
  if v_total = 0 then return; end if;
  v_need := greatest(1, least(v_total, coalesce((n.task ->> 'need')::int, v_total)));
  if v_done >= v_need then
    select q.o_at into v_at from (select h.o_at from public._hw_words(n) h where h.o_at is not null order by h.o_at limit v_need) q order by q.o_at desc limit 1;
  end if;
  if v_at is null and coalesce((n.result ->> 'score')::int, 0) = v_done then return; end if;   -- nic nowego
  perform set_config('sf.hw_sync', '1', true);
  update public.student_notes set
    result = jsonb_build_object('score', v_done, 'total', v_total, 'need', v_need,
                                'pct', round(least(v_done, v_total) * 100.0 / v_total)::int, 'at', now()),
    result_at = now(), done_at = v_at
   where id = p_id;
  perform set_config('sf.hw_sync', '', true);
end $$;

-- Uczeń: przelicz swoje prace ze słówek (p_ids null = wszystkie otwarte) i podaj, co zostało.
-- Autor pracy: przelicz wskazane. → [{id, score, total, need, done_at, left: [{u, w}]}] (left tylko dla ucznia)
create or replace function public.homework_sync(p_ids uuid[] default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  r  record;
  v_out jsonb := '[]'::jsonb;
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  for r in
    select n.id from public.student_notes n
     where n.task_kind = 'words' and n.done_at is null
       and (n.student_id = me or (p_ids is not null and (n.author_id = me or public._is_admin())))
       and (p_ids is null or n.id = any (p_ids[1:200]))
     order by n.created_at desc limit 200
  loop
    perform public._hw_sync_one(r.id);
    v_out := v_out || (select jsonb_build_object('id', n.id, 'score', coalesce((n.result ->> 'score')::int, 0),
        'total', jsonb_array_length(n.task -> 'words'), 'need', (n.task ->> 'need')::int, 'done_at', n.done_at,
        'result', n.result,
        'left', case when n.student_id = me and n.done_at is null then
          coalesce((select jsonb_agg(jsonb_build_object('u', h.o_u, 'w', h.o_w)) from public._hw_words(n) h where h.o_at is null), '[]'::jsonb) end)
      from public.student_notes n where n.id = r.id);
  end loop;
  return v_out;
end $$;

-- Nauczyciel klasy (albo admin): czy to jego klasa?
create or replace function public._class_staff(p_class uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_class is not null and (public._is_admin() or (public._is_teacher() and public._owns_class(p_class)));
$$;

-- 📚 Prace domowe klasy z ostatnich p_days dni, zebrane po zadaniu.
-- → [{ key, kind, task_id, title, content, book, unit, due, at, total, done, students: [{ id, note, done_at, score, total, pct }] }]
create or replace function public.class_homework(p_class uuid, p_days int default 60)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_from timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 60), 7), 366));
  r record;
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not public._class_staff(p_class) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  for r in
    select n.id from public.student_notes n
     where n.task_kind = 'words' and n.done_at is null and n.created_at >= v_from
       and (n.author_id = me or public._is_admin())
       and n.student_id in (select m.user_id from public.class_members m where m.class_id = p_class)
     order by n.created_at desc limit 600
  loop
    perform public._hw_sync_one(r.id);
  end loop;
  return coalesce((
    select jsonb_agg(to_jsonb(g) order by g.at desc) from (
      select coalesce(n.task_id::text, md5(concat_ws('|', n.book_id, n.unit_key, n.content, n.due_date::text, date_trunc('minute', n.created_at)::text))) as key,
             min(coalesce(n.task_kind, 'text')) as kind, min(n.task_id::text) as task_id, min(n.task_title) as title,
             min(n.content) as content, min(n.book_id) as book, min(n.unit_key) as unit,
             max(n.due_date) as due, min(n.created_at) as at,
             count(*)::int as total, count(n.done_at)::int as done,
             jsonb_agg(jsonb_build_object('id', n.student_id, 'note', n.id, 'done_at', n.done_at,
               'score', (n.result ->> 'score')::int, 'total', (n.result ->> 'total')::int, 'pct', (n.result ->> 'pct')::int)) as students
        from public.student_notes n
       where n.kind = 'homework' and n.created_at >= v_from
         and (n.author_id = me or public._is_admin())
         and n.student_id in (select m.user_id from public.class_members m where m.class_id = p_class)
       group by 1
       order by min(n.created_at) desc limit 80) g), '[]'::jsonb);
end $$;

-- ═══ 2. RAPORT KLASY ═════════════════════════════════════════════
-- → { from, to, students: [{ id, u, n, days, min, words, xp, typed, good, bad, hw, hw_done, hw_late, last }] }
create or replace function public.class_report(p_class uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  t date := (now() at time zone 'Europe/Warsaw')::date;
  b date := least(coalesce(p_to, t), t);
  a date := least(coalesce(p_from, b - 6), b);
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not public._class_staff(p_class) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  a := greatest(a, b - 366);
  return jsonb_build_object('from', a, 'to', b, 'students', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', m.user_id, 'u', p.username, 'n', nullif(btrim(coalesce(to_jsonb(p) ->> 'nickname', '')), ''),
             'days', coalesce(d.days, 0), 'min', coalesce(d.mins, 0), 'words', coalesce(d.words, 0), 'xp', coalesce(d.xp, 0),
             'typed', coalesce(d.typed, 0), 'good', coalesce(q.good, 0), 'bad', coalesce(q.bad, 0),
             'hw', coalesce(h.n, 0), 'hw_done', coalesce(h.done, 0), 'hw_late', coalesce(h.late, 0), 'last', d.last) order by p.username)
      from (select distinct cm.user_id from public.class_members cm where cm.class_id = p_class) m
      join public.profiles p on p.id = m.user_id
      left join lateral (
        select count(*) filter (where coalesce(x.xp, 0) > 0 or coalesce((to_jsonb(x) ->> 'minutes')::int, 0) > 0)::int as days,
               sum(coalesce((to_jsonb(x) ->> 'minutes')::int, 0))::int as mins,
               sum(coalesce((to_jsonb(x) ->> 'words')::int, 0))::int as words,
               sum(coalesce(x.xp, 0))::int as xp,
               count(*) filter (where coalesce((to_jsonb(x) ->> 'typed')::boolean, false))::int as typed,
               max(x.day) filter (where coalesce(x.xp, 0) > 0) as last
          from public.daily_xp_log x where x.user_id = m.user_id and x.day between a and b) d on true
      left join lateral (
        select count(*) filter (where t1.correct and coalesce(t1.first_try, true))::int as good,
               count(*) filter (where not t1.correct)::int as bad
          from public.typed_answers t1
         where t1.user_id = m.user_id
           and t1.created_at >= (a::timestamp at time zone 'Europe/Warsaw')
           and t1.created_at < ((b + 1)::timestamp at time zone 'Europe/Warsaw')) q on true
      left join lateral (
        select count(*)::int as n, count(s.done_at)::int as done,
               count(*) filter (where s.due_date is not null
                 and coalesce((s.done_at at time zone 'Europe/Warsaw')::date, t) > s.due_date)::int as late
          from public.student_notes s
         where s.student_id = m.user_id and s.kind = 'homework' and (s.author_id = me or public._is_admin())
           and coalesce(s.due_date, (s.created_at at time zone 'Europe/Warsaw')::date) between a and b) h on true
  ), '[]'::jsonb));
end $$;

-- ═══ 3. NAJTRUDNIEJSZE SŁÓWKA KLASY ══════════════════════════════
-- → [{ book, unit, pl, en, kids: ilu uczniów się pomyliło, errs: pomyłki, ok: dobre za 1. razem }]
create or replace function public.class_hard_words(p_class uuid, p_days int default 30, p_limit int default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not public._class_staff(p_class) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(z) order by z.kids desc, z.errs desc, z.pl) from (
      select a.book_id as book,
             mode() within group (order by a.unit_key) filter (where a.unit_key not in ('all') and a.unit_key !~ '^(__|lst_)') as unit,
             mode() within group (order by btrim(a.word_pl)) as pl, mode() within group (order by btrim(a.word_en)) as en,
             count(distinct a.user_id) filter (where not a.correct)::int as kids,
             count(*) filter (where not a.correct)::int as errs,
             count(*) filter (where a.correct and coalesce(a.first_try, true))::int as ok
        from public.typed_answers a
       where a.user_id in (select m.user_id from public.class_members m where m.class_id = p_class)
         and a.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 7), 60))
         and a.book_id is not null and a.book_id not like 'my\_%' and btrim(coalesce(a.word_pl, '')) <> ''
       group by a.book_id, lower(btrim(a.word_pl))
      having count(*) filter (where not a.correct) > 0
       order by kids desc, errs desc
       limit least(greatest(coalesce(p_limit, 60), 5), 200)) z), '[]'::jsonb);
end $$;

-- ═══ 4. KOD KLASY I CEL DNIA ═════════════════════════════════════

alter table public.classes add column if not exists join_code  text;
alter table public.classes add column if not exists daily_goal int;
alter table public.classes drop constraint if exists classes_daily_goal_check;
alter table public.classes add constraint classes_daily_goal_check check (daily_goal is null or daily_goal in (50, 100, 200));
create unique index if not exists classes_join_code on public.classes (join_code) where join_code is not null;
alter table public.class_members add column if not exists via_code boolean not null default false;

-- Kod ustawia tylko class_code(); „dołączył kodem” nie da się zmienić z aplikacji — od tego zależy,
-- czy nauczyciel może zmienić uczniowi hasło.
create or replace function public._classes_code_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.join_code := case when tg_op = 'UPDATE' then old.join_code end;
  end if;
  return new;
end $$;
drop trigger if exists classes_code_guard on public.classes;
create trigger classes_code_guard before insert or update on public.classes for each row execute function public._classes_code_guard();

create or replace function public._class_members_code_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'UPDATE' then new.via_code := old.via_code;
    else   -- uczeń, którego konta nauczyciel nie zakładał, zawsze jest „z kodu”
      new.via_code := not (public._is_admin() or exists (select 1 from public.profiles p where p.id = new.user_id and p.created_by = auth.uid()));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists class_members_code_guard on public.class_members;
create trigger class_members_code_guard before insert or update on public.class_members for each row execute function public._class_members_code_guard();

create table if not exists public.class_join_tries (user_id uuid not null, at timestamptz not null default now());
create index if not exists class_join_tries_user on public.class_join_tries (user_id, at desc);
alter table public.class_join_tries enable row level security;
revoke all on public.class_join_tries from anon, authenticated;

-- Ilu uczniów mieści klasa: bez Premium 30 (jak w aplikacji), z Premium 200.
create or replace function public._class_limit(p_teacher uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare v_promo timestamptz := timestamptz '2027-02-01 00:00:00 Europe/Warsaw'; j jsonb;
begin
  if to_regclass('public.pay_settings') is not null then
    execute 'select promo_end from public.pay_settings where id = 1' into v_promo;
  end if;
  select to_jsonb(p) into j from public.profiles p where p.id = p_teacher;
  if (j ->> 'is_admin')::boolean or now() < coalesce(v_promo, timestamptz '2027-02-01 00:00:00 Europe/Warsaw')
     or (j ->> 'plan' = 'premium' and (j ->> 'plan_expires_at' is null or (j ->> 'plan_expires_at')::timestamptz > now())) then
    return 200;
  end if;
  return 30;
end $$;

-- Nauczyciel: 'get' (utwórz, gdy nie ma) · 'new' (nowy kod, stary przestaje działać) · 'off' (wyłącz). → kod albo null
create or replace function public.class_code(p_class uuid, p_action text default 'get')
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare v text; k int := 0; abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not public._class_staff(p_class) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_action = 'off' then update public.classes set join_code = null where id = p_class; return null; end if;
  select c.join_code into v from public.classes c where c.id = p_class;
  if v is not null and p_action <> 'new' then return v; end if;
  loop
    k := k + 1;
    select string_agg(substr(abc, 1 + (get_byte(b.r, g.i) % 32), 1), '') into v
      from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as r) b,
           (values (0), (1), (2), (3), (4), (5)) g(i);   -- 6 znaków; bajty 0–5 uuid v4 są losowe
    begin
      update public.classes set join_code = v where id = p_class;
      return v;
    exception when unique_violation then
      if k > 5 then raise; end if;
    end;
  end loop;
end $$;

-- Kto jest właścicielem kodu (do pytania „Dołączyć do klasy…?”) + limit prób na konto.
create or replace function public._class_by_code(p_code text)
returns public.classes
language plpgsql
volatile
security definer
set search_path = public
as $$
declare me uuid := auth.uid(); c public.classes; v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if public._is_demo_account() then raise exception 'DEMO_ACCOUNT'; end if;
  delete from public.class_join_tries where at < now() - interval '1 day';
  if (select count(*) from public.class_join_tries t where t.user_id = me and t.at > now() - interval '10 minutes') >= 12 then
    raise exception 'TOO_MANY';
  end if;
  if exists (select 1 from public.profiles p where p.id = me and (p.is_admin or p.is_teacher or coalesce((to_jsonb(p) ->> 'is_parent')::boolean, false))) then
    raise exception 'NOT_STUDENT';
  end if;
  select * into c from public.classes x where x.join_code = v and length(v) = 6;
  if c.id is null then insert into public.class_join_tries(user_id) values (me); end if;   -- liczymy tylko nietrafione kody
  return c;   -- bez wyjątku: raise cofnąłby wpis z licznikiem prób
end $$;

create or replace function public.class_code_info(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c public.classes;
begin
  c := public._class_by_code(p_code);
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'BAD_CODE'); end if;
  return jsonb_build_object('ok', true, 'class', c.id, 'name', c.name,
    'teacher', (select p.username from public.profiles p where p.id = c.admin_id),
    'member', exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = auth.uid()));
end $$;

create or replace function public.class_join(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c public.classes; me uuid := auth.uid();
begin
  c := public._class_by_code(p_code);
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'BAD_CODE'); end if;
  if not exists (select 1 from public.class_members m where m.class_id = c.id and m.user_id = me) then
    perform 1 from public.classes x where x.id = c.id for update;   -- limit miejsc bez wyścigu
    if (select count(*) from public.class_members m where m.class_id = c.id) >= public._class_limit(c.admin_id) then
      return jsonb_build_object('ok', false, 'error', 'FULL');
    end if;
    if (select count(*) from public.class_members m where m.user_id = me) >= 10 then
      return jsonb_build_object('ok', false, 'error', 'TOO_MANY_CLASSES');
    end if;
    insert into public.class_members(class_id, user_id, via_code)
    values (c.id, me, not exists (select 1 from public.profiles p where p.id = me and p.created_by = c.admin_id));
  end if;
  return jsonb_build_object('ok', true, 'class', c.id, 'name', c.name);
end $$;

-- Uczeń wychodzi z klasy, do której dołączył kodem (z klasy szkolnej usuwa tylko nauczyciel).
create or replace function public.class_leave(p_class uuid)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'AUTH' using errcode = '42501'; end if;
  delete from public.class_members where class_id = p_class and user_id = auth.uid() and via_code;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Moje klasy: [{ id, name, teacher, goal, via_code }]
create or replace function public.my_classes()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'teacher', p.username,
           'goal', c.daily_goal, 'via_code', m.via_code) order by c.name), '[]'::jsonb)
    from public.class_members m join public.classes c on c.id = m.class_id left join public.profiles p on p.id = c.admin_id
   where m.user_id = auth.uid();
$$;

-- ═══ 5. HASŁA I KONTA ════════════════════════════════════════════

alter table public.profiles add column if not exists generated_password    text;
alter table public.profiles add column if not exists generated_password_at timestamptz;
alter table public.profiles add column if not exists pass_self             boolean not null default false;   -- 🔑 uczeń może sam zmienić hasło
update public.profiles set generated_password_at = now() where generated_password is not null and generated_password_at is null;

create or replace function public._profiles_pass_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.generated_password is distinct from old.generated_password then
    new.generated_password_at := case when new.generated_password is null then null else now() end;
  end if;
  if tg_op = 'UPDATE' and current_user in ('authenticated', 'anon') then new.pass_self := old.pass_self; end if;   -- zgodę daje tylko nauczyciel (RPC)
  return new;
end $$;
drop trigger if exists profiles_pass_stamp on public.profiles;
create trigger profiles_pass_stamp before insert or update on public.profiles for each row execute function public._profiles_pass_stamp();

-- Czytelne hasła starsze niż 30 dni znikają (codziennie z pg_cron i przy otwarciu klasy przez nauczyciela).
create or replace function public._purge_generated_passwords()
returns int language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  update public.profiles set generated_password = null
   where generated_password is not null and coalesce(generated_password_at, now()) < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.purge_old_passwords()
returns int language plpgsql volatile security definer set search_path = public as $$
begin
  if not (public._is_admin() or public._is_teacher()) then return 0; end if;
  return public._purge_generated_passwords();
end $$;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin perform cron.unschedule('sowie-old-passwords'); exception when others then null; end;
    perform cron.schedule('sowie-old-passwords', '40 3 * * *', 'select public._purge_generated_passwords()');
  end if;
exception when others then raise notice 'pg_cron: %', sqlerrm;
end $$;

-- Zmiana hasła ucznia: admin albo nauczyciel, który założył konto, albo nauczyciel jego klasy szkolnej
-- (nie z kodu). Dotąd funkcja pytała o nieistniejącą kolumnę classes.teacher_id i nauczyciel dostawał błąd.
create or replace function public.admin_reset_user_password(p_user_id uuid, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_admin boolean := public._is_admin(); v_teacher boolean := public._is_teacher(); t public.profiles;
begin
  if auth.uid() is null then raise exception 'Musisz być zalogowany.'; end if;
  if p_new_password is null or length(p_new_password) < 6 then raise exception 'Hasło musi mieć co najmniej 6 znaków.'; end if;
  if not (v_admin or v_teacher) then raise exception 'Brak uprawnień — wymagana rola administratora lub nauczyciela.'; end if;
  select * into t from public.profiles where id = p_user_id;
  if not found then raise exception 'Nie znaleziono użytkownika o podanym ID.'; end if;
  if t.is_admin then raise exception 'Nie można zresetować hasła administratora.'; end if;
  if not v_admin then
    if t.is_teacher then raise exception 'Nie można zresetować hasła innego nauczyciela.'; end if;
    if t.created_by is distinct from auth.uid() and not exists (
         select 1 from public.class_members m join public.classes c on c.id = m.class_id
          where m.user_id = p_user_id and c.admin_id = auth.uid() and not m.via_code) then
      if exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id where m.user_id = p_user_id and c.admin_id = auth.uid()) then
        raise exception 'Ten uczeń założył konto sam i dołączył kodem klasy — hasło może zmienić tylko on albo administrator.';
      end if;
      raise exception 'Możesz zmieniać hasła tylko swoich uczniów.';
    end if;
  end if;
  update auth.users set encrypted_password = crypt(p_new_password, gen_salt('bf')) where id = p_user_id;
  if not found then raise exception 'Nie udało się zaktualizować hasła.'; end if;
  update public.profiles set generated_password = p_new_password where id = p_user_id;
end $$;

-- Usunięcie własnego konta (RODO): ta sama pomyłka z classes.teacher_id zatrzymywała całą funkcję.
create or replace function public.delete_own_account()
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Musisz być zalogowany.'; end if;
  if public._is_admin() then
    raise exception 'Konta administratora nie można usunąć samodzielnie. Skontaktuj się z innym administratorem.';
  end if;
  delete from public.class_members where class_id in (select c.id from public.classes c where c.admin_id = me);
  delete from public.classes where admin_id = me;   -- uczniowie zostają, tracą tylko przynależność do klas
  delete from public.class_members where user_id = me;
  delete from public.user_books    where user_id = me;
  delete from public.unit_progress where user_id = me;
  if to_regclass('public.admin_requests') is not null then
    delete from public.admin_requests where username = (select p.username from public.profiles p where p.id = me);
  end if;
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
  return 'ok';
end $$;

-- 🔑 Zgoda na samodzielną zmianę hasła (tylko konta uczniów założone przez tego nauczyciela; admin — dowolne).
create or replace function public.set_students_pass_self(p_student_ids uuid[], p_on boolean)
returns int language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if not (public._is_admin() or public._is_teacher()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if coalesce(array_length(p_student_ids, 1), 0) > 200 then raise exception 'TOO_MANY'; end if;
  update public.profiles p set pass_self = coalesce(p_on, false)
   where p.id = any (p_student_ids) and not coalesce(p.is_admin, false) and not coalesce(p.is_teacher, false)
     and lower(btrim(p.username)) <> 'uczen'
     and (public._is_admin() or p.created_by = auth.uid());
  get diagnostics n = row_count;
  return n;
end $$;

-- Po własnej zmianie hasła czytelna kopia u nauczyciela jest nieaktualna — znika.
create or replace function public.my_password_changed()
returns void language sql volatile security definer set search_path = public as $$
  update public.profiles set generated_password = null where id = auth.uid();
$$;

-- ═══ 6. PLAN SPRAWDZIANU I „POTRAFIĘ…” ═══════════════════════════

create table if not exists public.exam_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id     text not null check (char_length(book_id) <= 120),
  units       text[] not null check (array_length(units, 1) between 1 and 12),
  exam_day    date not null,
  words       jsonb not null default '[]'::jsonb check (jsonb_typeof(words) = 'array' and octet_length(words::text) < 60000),   -- [{u, w}] w kolejności dni
  result      jsonb check (result is null or (jsonb_typeof(result) = 'object' and octet_length(result::text) < 20000)),          -- próbny sprawdzian
  created_at  timestamptz not null default now()
);
create index if not exists exam_plans_user on public.exam_plans (user_id, exam_day desc);

create table if not exists public.unit_selfcheck (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id     text not null check (char_length(book_id) <= 120),
  unit_key    text not null check (char_length(unit_key) <= 80),
  marks       jsonb not null check (jsonb_typeof(marks) = 'object' and octet_length(marks::text) < 2000),   -- { klucz zdania: 0 / 1 / 2 }
  updated_at  timestamptz not null default now(),
  primary key (user_id, book_id, unit_key)
);

do $$
declare t text;
begin
  foreach t in array array['exam_plans', 'unit_selfcheck'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s: own" on public.%I', t, t);
    execute format('create policy "%s: own" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
    execute format('drop policy if exists "%s: teacher and parent read" on public.%I', t, t);
    execute format('create policy "%s: teacher and parent read" on public.%I for select using (public._is_teacher_of(user_id) or public._is_parent_of(user_id))', t, t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- najwyżej 20 planów na konto (stare znikają)
create or replace function public._exam_plans_trim()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.exam_plans e where e.user_id = new.user_id and e.id in (
    select x.id from public.exam_plans x where x.user_id = new.user_id order by x.created_at desc offset 20);
  return null;
end $$;
drop trigger if exists exam_plans_trim on public.exam_plans;
create trigger exam_plans_trim after insert on public.exam_plans for each row execute function public._exam_plans_trim();

-- ═══ 7. BŁĘDY APLIKACJI (bez danych osobowych) ═══════════════════

create table if not exists public.app_errors (
  key       text primary key,
  msg       text not null,
  src       text,
  page      text,
  ver       text,
  n         int not null default 1,
  first_at  timestamptz not null default now(),
  last_at   timestamptz not null default now()
);
alter table public.app_errors enable row level security;
drop policy if exists "app_errors: admin" on public.app_errors;
create policy "app_errors: admin" on public.app_errors for all using (public._is_admin()) with check (public._is_admin());
revoke all on public.app_errors from anon;
grant select, delete on public.app_errors to authenticated;

create or replace function public.log_app_error(p_msg text, p_src text default null, p_page text default null, p_ver text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  m text := left(regexp_replace(regexp_replace(coalesce(p_msg, ''), '[^[:space:]]+@[^[:space:]]+', '(e-mail)', 'g'),
                                '[0-9a-fA-F-]{16,}|\d{6,}', '#', 'g'), 300);
  s text := left(regexp_replace(coalesce(p_src, ''), '[?#].*$', ''), 120);
  g text := left(regexp_replace(coalesce(p_page, ''), '[?#].*$', ''), 80);
  k text := md5(m || '|' || s || '|' || g);
begin
  if auth.uid() is null or btrim(m) = '' then return; end if;
  update public.app_errors set n = n + 1, last_at = now(), ver = left(p_ver, 20) where key = k;
  if found then return; end if;
  delete from public.app_errors where last_at < now() - interval '90 days';
  if (select count(*) from public.app_errors) >= 500 then return; end if;
  insert into public.app_errors(key, msg, src, page, ver) values (k, m, s, g, left(p_ver, 20)) on conflict (key) do nothing;
end $$;

-- ═══ 8. NICKI W „GRAMY WSZYSCY” ══════════════════════════════════

create or replace function public._live_nick_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.nickname !~ '^[[:alnum:]ĄĆĘŁŃÓŚŹŻąćęłńóśźżÄÖÜäöüßÁÉÍÓÚÑáéíóúñÀÈÙàèù ._!-]+$' then
    raise exception 'Nick może mieć tylko litery, cyfry, spację i znaki . _ - !';
  end if;
  return new;
end $$;
do $$
begin
  if to_regclass('public.live_game_players') is not null then
    drop trigger if exists live_nick_guard on public.live_game_players;
    create trigger live_nick_guard before insert or update of nickname on public.live_game_players
      for each row execute function public._live_nick_guard();
  end if;
end $$;

-- ═══ 9. UPRAWNIENIA (zasady z #84) ═══════════════════════════════
do $$
declare f text;
begin
  foreach f in array array[
    '_student_notes_task_guard()', '_student_notes_words_guard()', '_hw_words(public.student_notes)', '_hw_sync_one(uuid)', '_class_staff(uuid)',
    '_classes_code_guard()', '_class_members_code_guard()', '_class_limit(uuid)', '_class_by_code(text)', '_profiles_pass_stamp()',
    '_purge_generated_passwords()', '_exam_plans_trim()', '_live_nick_guard()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array[
    'homework_sync(uuid[])', 'class_homework(uuid,int)', 'class_report(uuid,date,date)', 'class_hard_words(uuid,int,int)', 'class_code(uuid,text)',
    'class_code_info(text)', 'class_join(text)', 'class_leave(uuid)', 'my_classes()', 'purge_old_passwords()', 'admin_reset_user_password(uuid,text)',
    'delete_own_account()', 'set_students_pass_self(uuid[],boolean)', 'my_password_changed()', 'log_app_error(text,text,text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

notify pgrst, 'reload schema';
select 'OK — migracja #125 (prace domowe ze słówek, raport i kod klasy, plan sprawdzianu, hasła) gotowa' as status;
