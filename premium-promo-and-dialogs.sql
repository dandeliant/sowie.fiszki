-- ═══════════════════════════════════════════════════════════════
--  Migracja #126 — 🎁 promocja Premium także w bazie + 🎧 mini-dialogi tylko dla swoich uczniów
--
--  Powód (29.12.2026):
--  1) Do 31.01.2027 każda zalogowana osoba ma Premium za darmo, ale „Gramy wszyscy” (#x2,
--     add-live-games.sql) i przydzielanie podręczników dziecku (add-parent-role.sql) sprawdzały
--     tylko plan zapisany w profilu. Po 30-dniowym okresie próbnym plan wraca na „free”, więc
--     baza odmawiała, choć aplikacja pokazywała przycisk.
--  2) Mini-dialog dodany przez nauczyciela do wspólnego podręcznika widzieli wszyscy, także
--     bez logowania i bez niczyjego zatwierdzenia.
--
--  Co robi:
--  1) _has_premium() — czy ZALOGOWANY ma teraz Premium: administrator, plan bez końca albo
--     niewygasły, dawny plan „teacher”, promocja (data z pay_settings.promo_end, #116; bez tej
--     tabeli 1.02.2027). Bez parametru — nikt nie sprawdzi nią cudzego planu.
--     Używają jej: create_live_game, polityka „lg_insert_premium” i parent_assign_book_to_child.
--  2) parent_assign_book_to_child nie przydzieli podręcznika ukrytego przed opiekunem
--     (prywatny albo cudzego nauczyciela, #119).
--  3) dialogs.for_all — „widoczny dla wszystkich”. Nowy dialog administratora = tak, nauczyciela
--     = nie; zmienić to może tylko administrator (trigger _dialogs_guard). Gdy nauczyciel zmieni
--     treść dialogu pokazanego wszystkim, dialog wraca do „tylko moi uczniowie”.
--     Autora dialogu nie da się zmienić (dotąd zapis administratora przejmował cudzy dialog).
--  4) Dialog czyta: każdy, gdy for_all; poza tym autor, jego uczniowie (konto założone przez
--     niego albo uczeń w jego klasie), administrator i każdy, kto widzi własny podręcznik autora,
--     w którym ten dialog jest.
--  5) Istniejące dialogi: administratora i bez autora — dla wszystkich, nauczycieli — dla ich uczniów.
--
--  Bez migracji aplikacja działa jak dotąd. Wymaga: #20, #40, #117, #119, add-live-games.sql.
--  Ponowne add-live-games.sql, add-parent-role.sql albo add-dialogs.sql cofa zmiany — potem uruchom #126.
--  Idempotentna.
-- ═══════════════════════════════════════════════════════════════

do $$ begin
  if to_regclass('public.dialogs') is null then raise exception 'Najpierw uruchom migrację #40 (add-dialogs.sql).'; end if;
  if to_regclass('public.live_games') is null then raise exception 'Najpierw uruchom add-live-games.sql.'; end if;
  if to_regprocedure('public._is_my_teacher(uuid)') is null then raise exception 'Najpierw uruchom migrację #117 (dictionary-scenes.sql).'; end if;
  if to_regprocedure('public._admin_book_hidden(text)') is null then raise exception 'Najpierw uruchom migrację #119 (private-admin-books.sql).'; end if;
end $$;

-- ── 1. Czy zalogowany ma teraz Premium ──────────────────────────
create or replace function public._has_premium()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_end constant timestamptz := timestamptz '2027-02-01 00:00:00 Europe/Warsaw';   -- jak _PROMO_END w db.js
  v_promo timestamptz;
  p record;
begin
  if auth.uid() is null then return false; end if;
  select pr.is_admin, pr.plan, pr.plan_expires_at into p from public.profiles pr where pr.id = auth.uid();
  if not found then return false; end if;
  if coalesce(p.is_admin, false) or p.plan = 'teacher' then return true; end if;
  if p.plan = 'premium' and (p.plan_expires_at is null or p.plan_expires_at > now()) then return true; end if;
  if to_regclass('public.pay_settings') is not null then
    execute 'select promo_end from public.pay_settings where id = 1' into v_promo;
  end if;
  return now() < coalesce(v_promo, v_end);
end $$;
-- polityka „lg_insert_premium” liczy się z uprawnieniami osoby, która zapisuje, dlatego także anon (dla niego zawsze false)
revoke all on function public._has_premium() from public;
grant execute on function public._has_premium() to anon, authenticated;

-- ── 2. „Gramy wszyscy” ──────────────────────────────────────────
drop policy if exists "lg_insert_premium" on public.live_games;
create policy "lg_insert_premium" on public.live_games
  for insert with check (auth.uid() = host_id and public._has_premium());

create or replace function public.create_live_game(
  p_book_id   text,
  p_unit_key  text,
  p_game_type text default 'quiz'
) returns table(id uuid, pin text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_pin text;
  v_attempts int := 0;
  v_game_id uuid;
begin
  if v_caller is null then
    raise exception 'Musisz być zalogowany.';
  end if;
  if not public._has_premium() then
    raise exception 'Funkcja Premium — gospodarzowanie gry wymaga aktywnego planu.';
  end if;

  -- 6-cyfrowy PIN, którego nie używa żadna trwająca gra (do 20 prób)
  loop
    v_pin := lpad((floor(random() * 1000000))::text, 6, '0');
    exit when not exists (
      select 1 from public.live_games g
      where g.pin = v_pin and g.status != 'finished' and g.expires_at > now()
    );
    v_attempts := v_attempts + 1;
    if v_attempts > 20 then
      raise exception 'Nie udało się wygenerować unikalnego PIN-u.';
    end if;
  end loop;

  insert into public.live_games (pin, book_id, unit_key, game_type, host_id)
  values (v_pin, p_book_id, p_unit_key, p_game_type, v_caller)
  returning public.live_games.id into v_game_id;

  return query select v_game_id, v_pin;
end $$;
revoke all on function public.create_live_game(text, text, text) from public, anon;
grant execute on function public.create_live_game(text, text, text) to authenticated;

-- ── 3. Opiekun przydziela podręcznik dziecku ────────────────────
create or replace function public.parent_assign_book_to_child(p_child_id uuid, p_book_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_parent = true) then
    raise exception 'Tylko opiekun może przydzielać podręczniki dzieciom.';
  end if;
  if not public._has_premium() then
    raise exception 'Ta funkcja wymaga planu Premium (Opiekun Premium).';
  end if;
  if not exists (select 1 from public.parent_children where parent_id = auth.uid() and child_id = p_child_id) then
    raise exception 'To nie jest Twoje dziecko.';
  end if;
  if coalesce(btrim(p_book_id), '') = '' or public._admin_book_hidden(p_book_id) then
    raise exception 'Tego podręcznika nie możesz przydzielić.';
  end if;
  insert into public.user_books (user_id, book_id) values (p_child_id, p_book_id) on conflict do nothing;
end $$;
revoke all on function public.parent_assign_book_to_child(uuid, text) from public, anon;
grant execute on function public.parent_assign_book_to_child(uuid, text) to authenticated;

-- ── 4. Mini-dialogi: kto je widzi ───────────────────────────────
do $$ begin
  -- tylko przy pierwszym uruchomieniu: późniejsze decyzje administratora zostają
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'dialogs' and column_name = 'for_all') then
    alter table public.dialogs add column for_all boolean;
    alter table public.dialogs disable trigger user;   -- bez zmiany updated_at
    update public.dialogs d
       set for_all = d.created_by is null
                  or exists (select 1 from public.profiles p where p.id = d.created_by and p.is_admin);
    alter table public.dialogs enable trigger user;
  end if;
end $$;

-- Strażnik. SECURITY INVOKER: reguły dotyczą zapisu z aplikacji, nie funkcji bazy ani service_role.
create or replace function public._dialogs_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare v_admin boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    new.for_all := coalesce(new.for_all, false);
    return new;
  end if;
  v_admin := public._is_admin();
  if tg_op = 'INSERT' then
    new.for_all := v_admin and coalesce(new.for_all, true);
    return new;
  end if;
  new.created_by := old.created_by;
  if v_admin then
    new.for_all := coalesce(new.for_all, old.for_all, false);
  else
    new.for_all := coalesce(old.for_all, false)
      and (new.title, new.speakers, new.lines, new.questions, new.book_id, new.unit_key)
          is not distinct from (old.title, old.speakers, old.lines, old.questions, old.book_id, old.unit_key);
  end if;
  return new;
end $$;
revoke all on function public._dialogs_guard() from public, anon, authenticated;
drop trigger if exists dialogs_guard on public.dialogs;
create trigger dialogs_guard before insert or update on public.dialogs
  for each row execute function public._dialogs_guard();

-- Usuwamy wszystkie dotychczasowe polityki odczytu (także spoza repozytorium), a zapis ustawiamy
-- jak w #40. Ochrona prywatnych podręczników z #121 (restrykcyjna) zostaje.
do $$ declare r record; begin
  for r in select policyname from pg_policies
            where schemaname = 'public' and tablename = 'dialogs' and permissive = 'PERMISSIVE' loop
    execute format('drop policy %I on public.dialogs', r.policyname);
  end loop;
end $$;
create policy "dialogs: staff INSERT" on public.dialogs for insert
  with check (public._is_admin() or (public._is_teacher() and created_by = auth.uid()));
create policy "dialogs: staff UPDATE" on public.dialogs for update
  using      (public._is_admin() or (public._is_teacher() and created_by = auth.uid()))
  with check (public._is_admin() or (public._is_teacher() and created_by = auth.uid()));
create policy "dialogs: staff DELETE" on public.dialogs for delete
  using      (public._is_admin() or (public._is_teacher() and created_by = auth.uid()));
create policy "dialogs: guest SELECT" on public.dialogs for select to anon using (for_all);
create policy "dialogs: user SELECT" on public.dialogs for select to authenticated using (
  for_all
  or created_by = auth.uid()
  or public._is_admin()
  or public._is_my_teacher(created_by)
  or exists (select 1 from public.admin_books b
              where b.book_id = dialogs.book_id and b.created_by = dialogs.created_by));

-- ── 5. Kontrola ─────────────────────────────────────────────────
select 'OK — migracja #126' as stan,
       (select count(*) from public.dialogs where for_all)               as dialogi_dla_wszystkich,
       (select count(*) from public.dialogs where for_all is not true)   as dialogi_tylko_dla_uczniow_autora,
       (select string_agg(policyname, ', ' order by policyname) from pg_policies
         where schemaname = 'public' and tablename = 'dialogs' and cmd in ('SELECT', 'ALL')) as polityki_odczytu;
