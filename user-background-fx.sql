-- ═══════════════════════════════════════════════════════════════
--  #115 — 🖼️ Ustawienia własnego tła (suwaki): rozmycie, widoczność, kolory, jasność
--  (11.12.2026, SW v1.305; wymaga #103 user-backgrounds.sql)
--
--  Prośba właściciela: „czasem zdjęcie jest zbyt rozmyte” — w oknie 🎨 Motyw → 🖼️ Moje tło
--  pod wybranym obrazkiem są suwaki. Ustawienia osobno dla każdego tła, na koncie (te same
--  na telefonie i komputerze).
--
--  1) profiles.bg_fx jsonb — mapa { "<id tła>": { "b": …, "o": …, "s": …, "l": … } }
--     (liczby całkowite): b = rozmycie 0–20 px, o = widoczność 5–80 %,
--     s = kolory (nasycenie) 0–150 %, l = jasność 50–150 %. Brak wpisu = ustawienia
--     domyślne motywu. Zmienia ją tylko RPC set_my_background_fx — strażnik
--     profiles_bg_guard z #103 rozszerzony o bg_fx (zapis profilu z aplikacji jej nie zmienia).
--  2) RPC set_my_background_fx(p_id uuid, p_fx jsonb) → jsonb (cała mapa po zmianie):
--     p_fx = null / {} → ustawienia domyślne (wpis znika); tylko własne tło (NOT_FOUND),
--     wartości przycięte do zakresów, brakujące → domyślne; wpisy usuniętych teł znikają;
--     konto demonstracyjne (#112) — DEMO_ACCOUNT.
--
--  Ponowne uruchomienie #103 przywraca strażnika bez bg_fx — potem uruchom #115 jeszcze raz.
--  Kod klienta działa bez tej migracji (ustawienia zapisują się wtedy tylko na urządzeniu).
--  Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.user_backgrounds') is null then
    raise exception 'Najpierw uruchom migrację #103 (user-backgrounds.sql) — brak tabeli user_backgrounds.';
  end if;
end $$;

-- ── 1. KOLUMNA ───────────────────────────────────────────────────
alter table public.profiles add column if not exists bg_fx jsonb not null default '{}'::jsonb;

-- ── 2. STRAŻNIK (ten sam co w #103 + bg_fx) ─────────────────────
create or replace function public._profiles_bg_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.bg_active := null;
      new.bg_removed_at := null;
      new.bg_fx := '{}'::jsonb;
    else
      new.bg_active := old.bg_active;
      new.bg_removed_at := old.bg_removed_at;
      new.bg_fx := old.bg_fx;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_bg_guard on public.profiles;
create trigger profiles_bg_guard
  before insert or update of bg_active, bg_removed_at, bg_fx on public.profiles
  for each row execute function public._profiles_bg_guard();

-- ── 3. RPC ───────────────────────────────────────────────────────
create or replace function public.set_my_background_fx(p_id uuid, p_fx jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me   uuid := auth.uid();
  v_demo boolean := false;
  v_map  jsonb;
  v_one  jsonb;
begin
  if v_me is null then
    raise exception 'AUTH' using errcode = '42501';
  end if;
  if to_regprocedure('public._is_demo_account()') is not null then
    execute 'select public._is_demo_account()' into v_demo;
    if v_demo then
      raise exception 'DEMO_ACCOUNT' using errcode = '42501';
    end if;
  end if;
  if p_id is null or not exists (select 1 from public.user_backgrounds where id = p_id and user_id = v_me) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select bg_fx into v_map from public.profiles where id = v_me for update;
  if v_map is null or jsonb_typeof(v_map) <> 'object' then
    v_map := '{}'::jsonb;
  end if;
  -- tylko wpisy istniejących teł tego użytkownika
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_map
    from jsonb_each(v_map) e
   where exists (select 1 from public.user_backgrounds b where b.user_id = v_me and b.id::text = e.key);

  if p_fx is null or jsonb_typeof(p_fx) <> 'object' or p_fx = '{}'::jsonb then
    v_map := v_map - p_id::text;
  else
    select jsonb_object_agg(d.k, least(d.hi, greatest(d.lo, round(
             case when jsonb_typeof(p_fx -> d.k) = 'number' then (p_fx ->> d.k)::numeric else d.def end)))::int)
      into v_one
      from (values ('b', 0, 20, 10), ('o', 5, 80, 28), ('s', 0, 150, 60), ('l', 50, 150, 100)) as d(k, lo, hi, def);
    v_map := v_map || jsonb_build_object(p_id::text, v_one);
  end if;

  update public.profiles set bg_fx = v_map where id = v_me;
  return v_map;
end $$;

revoke execute on function public.set_my_background_fx(uuid, jsonb) from public, anon;
grant execute on function public.set_my_background_fx(uuid, jsonb) to authenticated;
