-- ════════════════════════════════════════════════════════════════════
--  Migracja #108 — ↩️ nauczyciel przywraca słówka z „🙈 Ignoruj” ucznia
--  (03.12.2026, SW v1.281)
--
--  Uczeń może ukryć słówko przyciskiem „🙈 Ignoruj — znałem to słowo wcześniej”
--  (flaga ignored w stanie słówka, unit_progress.word_states). Dotąd nauczyciel
--  widział tylko listę takich słówek (📜 Przebieg nauki → 🙈 Ignoruj), a przywrócić
--  je mógł wyłącznie uczeń. Teraz nauczyciel ucznia (albo admin) też może.
--
--  teacher_unignore_words(p_user, p_rows) → liczba przywróconych słówek
--    p_rows: [{ "book": "klasa4", "unit": "unit1",
--               "items": [{ "k": "12", "w": "pies", "pl": "pies" }, …] }, …]
--      k  — numer słówka w word_states (tak jak w bazie),
--      w  — podpis stanu (word_states[k].w) albo null — gdy się nie zgadza, słówko
--           jest pomijane (uczeń w międzyczasie coś zmienił),
--      pl — nazwa słówka do 📜 Przebiegu nauki ucznia.
--    Dla każdego słówka: ignored = false, known = knownBefore (stan sprzed ukrycia),
--    bez knownBefore / ignAt, ut = teraz (wygrywa przy scalaniu zapisów ucznia, #100).
--    known_count liczy baza; last_studied i completed_at — bez zmian.
--    Gdy jest #96 — wpis „↩️ przywrócone do nauki (nauczyciel)” w Przebiegu nauki ucznia.
--
--  RLS pozwala nauczycielowi tylko czytać unit_progress ucznia, dlatego funkcja
--  SECURITY DEFINER sprawdza uprawnienia sama (_is_teacher_of — #74 / teacher-scope-rls.sql).
--  Uprawnienia jak w #84. Idempotentna — można uruchomić ponownie.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.teacher_unignore_words(p_user uuid, p_rows jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  me     uuid := auth.uid();
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  r      jsonb;
  it     jsonb;
  b      text;
  u      text;
  k      text;
  w      text;
  pl     text;
  cur    jsonb;
  s      jsonb;
  tot    int;
  kn     int;
  ch     int;
  items  int := 0;
  n      int := 0;
  ev     jsonb := '[]'::jsonb;
begin
  if me is null then raise exception 'Musisz być zalogowany.' using errcode = '42501'; end if;
  if p_user is null or not public._is_teacher_of(p_user) then
    raise exception 'Brak uprawnień do tego ucznia.' using errcode = '42501';
  end if;
  if p_user = me and not public._is_admin() then
    raise exception 'To Twoje konto — przywróć słówka na liście słówek rozdziału.' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Nie wybrano słówek.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 300 or length(p_rows::text) > 1000000 then
    raise exception 'Za dużo słówek naraz.' using errcode = '22023';
  end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(r) <> 'object' then
      raise exception 'Nieprawidłowe dane rozdziału.' using errcode = '22023';
    end if;
    b := btrim(coalesce(r ->> 'book', ''));
    u := btrim(coalesce(r ->> 'unit', ''));
    if b = '' or u = '' or char_length(b) > 80 or char_length(u) > 80
       or jsonb_typeof(r -> 'items') is distinct from 'array' then
      raise exception 'Nieprawidłowe dane rozdziału.' using errcode = '22023';
    end if;
    items := items + jsonb_array_length(r -> 'items');
    if items > 5000 then raise exception 'Za dużo słówek naraz.' using errcode = '22023'; end if;

    select up.word_states, up.total into cur, tot
      from public.unit_progress up
     where up.user_id = p_user and up.book_key = b and up.unit_key = u
     for update;
    if not found or cur is null or jsonb_typeof(cur) <> 'object' then continue; end if;

    ch := 0;
    for it in select value from jsonb_array_elements(r -> 'items') loop
      if jsonb_typeof(it) <> 'object' then continue; end if;
      k  := it ->> 'k';
      w  := nullif(it ->> 'w', '');
      pl := left(btrim(coalesce(it ->> 'pl', '')), 120);
      if k is null or k !~ '^[0-9]{1,5}$' then continue; end if;
      s := cur -> k;
      if s is null or jsonb_typeof(s) <> 'object' or coalesce(s ->> 'ignored', '') <> 'true' then continue; end if;
      if w is not null and jsonb_typeof(s -> 'w') = 'string' and (s ->> 'w') <> w then continue; end if;
      s := (s - 'knownBefore' - 'ignAt')
           || jsonb_build_object('ignored', false,
                                 'known', coalesce(s ->> 'knownBefore', '') = 'true',
                                 'ut', now_ms);
      cur := jsonb_set(cur, array[k], s);
      ch := ch + 1;
      if jsonb_array_length(ev) < 300 then
        ev := ev || jsonb_build_array(jsonb_build_object(
          't', now_ms, 'k', 'unignore', 'by', 't', 'b', b, 'u', u,
          'w', coalesce(nullif(pl, ''), s ->> 'w', '#' || k)));
      end if;
    end loop;

    if ch > 0 then
      select count(*)::int into kn
        from jsonb_each(cur) e
       where e.key ~ '^[0-9]{1,5}$' and e.key::int < greatest(coalesce(tot, 0), 0)
         and jsonb_typeof(e.value) = 'object' and (e.value ->> 'known') = 'true';
      update public.unit_progress up
         set word_states = cur, known_count = kn
       where up.user_id = p_user and up.book_key = b and up.unit_key = u;
      n := n + ch;
    end if;
  end loop;

  -- 📜 Przebieg nauki ucznia (#96) — bez tej migracji po prostu bez wpisu
  if n > 0 and to_regclass('public.study_actions') is not null then
    execute 'insert into public.study_actions (user_id, day, n, events) values ($1, (now() at time zone ''Europe/Warsaw'')::date, $2, $3)'
      using p_user, jsonb_array_length(ev), ev;
  end if;
  return n;
end;
$$;

revoke all on function public.teacher_unignore_words(uuid, jsonb) from public, anon;
grant execute on function public.teacher_unignore_words(uuid, jsonb) to authenticated;

select 'OK — migracja #108 (↩️ nauczyciel przywraca słówka z „🙈 Ignoruj” ucznia) gotowa' as status;
