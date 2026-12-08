-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 🔒 KONTO DEMONSTRACYJNE „uczen” ZABEZPIECZONE
--  Migracja #112 · idempotentna (można uruchomić ponownie) · 08.12.2026, SW v1.297
--
--  Login „uczen” z hasłem „uczen123” jest podany publicznie na ekranie logowania
--  (decyzja właściciela z 8.12.2026: konto zostaje, ale ma być zabezpieczone).
--  Nauka, XP, rankingi, pupil, gry — działają normalnie (demo pokazuje aplikację).
--  Samo konto demo NIE może już (bez względu na drogę: aplikacja, REST, RPC):
--   • zmienić loginu, ksywki, grafiki profilowej ani aktywnego tła,
--   • nadać imienia pupilowi (imię widzą koledzy — baza je pomija),
--   • dodać / usunąć własnego tła (tabela user_backgrounds) ani wgrać / zmienić /
--     skasować plików w bucketach „avatars” i „user-backgrounds”,
--   • usunąć konta (delete_own_account i każde inne DELETE profilu przez samo konto),
--   • pisać do administratora (conversations / conversation_messages),
--     wysyłać próśb o dostęp (book_access_requests) ani zgłoszeń błędów w słówkach
--     (word_error_reports).
--  Admin (i nauczyciel przy moderacji) nadal może konto zmienić, wyczyścić albo usunąć —
--  blokada działa tylko wtedy, gdy zmienia je ono samo (auth.uid() = konto demo).
--
--  Hasła baza nie zablokuje (zmienia je Supabase Auth — auth.updateUser). Aplikacja
--  nie ma dla ucznia przycisku zmiany hasła, a odzyskiwanie e-mailem (#98) jest tylko
--  dla kont dorosłych. Gdyby ktoś zmienił hasło ręcznie (API), admin resetuje je
--  w panelu (🔑) — patrz docs/MIGRACJE.md #112.
--
--  1) _is_demo_account() — czy zalogowany to konto demo (profiles.username = 'uczen').
--     SECURITY DEFINER; EXECUTE tylko authenticated (używa jej polityka Storage).
--  2) Trigger profiles_demo_guard (BEFORE UPDATE OR DELETE na profiles).
--  3) Trigger user_backgrounds_demo_lock (BEFORE INSERT OR DELETE).
--  4) Triggery *_demo_lock (BEFORE INSERT OR UPDATE) na conversations,
--     conversation_messages, book_access_requests, word_error_reports — tylko jeśli
--     tabele istnieją (#18, #10, #15).
--  5) Polityki RESTRICTIVE na storage.objects (insert / update / delete) dla
--     bucketów avatars i user-backgrounds.
--  Błąd ma treść „To konto demonstracyjne — załóż własne konto, żeby to zmienić.”
--  (errcode 42501, hint DEMO_ACCOUNT).
--
--  Wymaga: profiles.username. Uruchom w Supabase → SQL Editor → Run.
--  Na końcu wynik pokazuje stan konta demo (ksywka, grafika, tło, imię pupila) —
--  jeśli coś tam zostawili odwiedzający, wyczyść to jako admin (🧹 w panelu).
-- ═══════════════════════════════════════════════════════════════

-- ── 1. CZY ZALOGOWANY TO KONTO DEMO ─────────────────────────────
create or replace function public._is_demo_account()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select lower(btrim(p.username)) = 'uczen' from public.profiles p where p.id = auth.uid()),
    false)
$$;

-- Wspólny błąd (tylko dla triggerów poniżej).
create or replace function public._demo_account_error()
returns void
language plpgsql
as $$
begin
  raise exception 'To konto demonstracyjne — załóż własne konto, żeby to zmienić.'
    using errcode = '42501', hint = 'DEMO_ACCOUNT';
end $$;

-- ── 2. PROFIL KONTA DEMO ─────────────────────────────────────────
-- Zmiana loginu / ksywki / grafiki / tła przez samo konto demo → błąd. Imię pupila
-- (profiles.pet → pet.name) baza po cichu pomija, żeby zapis pupila (karmienie,
-- nastrój) dalej działał. Usunięcie profilu przez samo konto → błąd (cała transakcja
-- delete_own_account się cofa). Kolumny sprawdzane przez to_jsonb — trigger działa
-- także bez migracji, które je dodają (#61, #62, #70, #103).
create or replace function public._profiles_demo_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n jsonb; o jsonb; k text; v_pet jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from old.id or not public._is_demo_account() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    perform public._demo_account_error();
  end if;
  n := to_jsonb(new);
  o := to_jsonb(old);
  foreach k in array array['username', 'nickname', 'avatar_url', 'avatar_path', 'bg_active'] loop
    if n ? k and (n -> k) is distinct from (o -> k) then
      perform public._demo_account_error();
    end if;
  end loop;
  v_pet := n -> 'pet';
  if v_pet is not null and jsonb_typeof(v_pet) = 'object'
     and jsonb_typeof(v_pet -> 'pet') = 'object' and (v_pet -> 'pet') ? 'name' then
    new := jsonb_populate_record(new, jsonb_build_object('pet', v_pet #- '{pet,name}'));
  end if;
  return new;
end $$;

drop trigger if exists profiles_demo_guard on public.profiles;
create trigger profiles_demo_guard
  before update or delete on public.profiles
  for each row execute function public._profiles_demo_guard();

-- ── 3. ZAPISY ZABRONIONE DLA KONTA DEMO ─────────────────────────
create or replace function public._demo_no_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and public._is_demo_account() then
    perform public._demo_account_error();
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

do $$
declare
  t text;
  ev text;
begin
  foreach t in array array['user_backgrounds', 'conversations', 'conversation_messages',
                           'book_access_requests', 'word_error_reports'] loop
    if to_regclass('public.' || t) is null then
      raise notice 'Brak tabeli public.% — pomijam blokadę konta demo dla niej.', t;
      continue;
    end if;
    -- tła: dodanie i usunięcie; wiadomości / prośby / zgłoszenia: dodanie i zmiana
    ev := case when t = 'user_backgrounds' then 'insert or delete' else 'insert or update' end;
    execute format('drop trigger if exists %I on public.%I', t || '_demo_lock', t);
    execute format('create trigger %I before %s on public.%I for each row execute function public._demo_no_write()',
                   t || '_demo_lock', ev, t);
  end loop;
end $$;

-- ── 4. STORAGE: PLIKI GRAFIKI PROFILOWEJ I TEŁ ─────────────────
-- RESTRICTIVE = dodatkowy warunek do istniejących polityk (#62, #103): konto demo
-- nie wgra, nie podmieni i nie skasuje plików w tych dwóch bucketach.
do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'Brak storage.objects — pomijam polityki Storage.';
    return;
  end if;
  execute 'drop policy if exists "demo_lock_files_insert" on storage.objects';
  execute 'drop policy if exists "demo_lock_files_update" on storage.objects';
  execute 'drop policy if exists "demo_lock_files_delete" on storage.objects';
  execute $p$create policy "demo_lock_files_insert" on storage.objects
    as restrictive for insert to authenticated
    with check (bucket_id not in ('avatars', 'user-backgrounds') or not public._is_demo_account())$p$;
  execute $p$create policy "demo_lock_files_update" on storage.objects
    as restrictive for update to authenticated
    using (bucket_id not in ('avatars', 'user-backgrounds') or not public._is_demo_account())
    with check (bucket_id not in ('avatars', 'user-backgrounds') or not public._is_demo_account())$p$;
  execute $p$create policy "demo_lock_files_delete" on storage.objects
    as restrictive for delete to authenticated
    using (bucket_id not in ('avatars', 'user-backgrounds') or not public._is_demo_account())$p$;
end $$;

-- ── 5. UPRAWNIENIA (zasady z #84) ───────────────────────────────
-- _is_demo_account: polityka Storage sprawdzana z uprawnieniami zalogowanego → authenticated.
-- Gość (anon) jej nie potrzebuje (polityki są „to authenticated”, triggery to SECURITY DEFINER).
revoke all on function public._is_demo_account()      from public, anon;
grant execute on function public._is_demo_account()   to authenticated;
revoke all on function public._demo_account_error()   from public, anon, authenticated;
revoke all on function public._profiles_demo_guard()  from public, anon, authenticated;
revoke all on function public._demo_no_write()        from public, anon, authenticated;

-- ── 6. STAN KONTA DEMO (tylko odczyt) ───────────────────────────
-- Wszystko, co tu zobaczysz, zostawili odwiedzający PRZED tą migracją — od teraz konto
-- samo tego nie zmieni. Ksywkę i grafikę admin czyści w panelu (🧹 / ✕), tło —
-- „🖼️ Tła uczniów”; imię pupila baza usunie przy najbliższym zapisie profilu demo.
-- (to_jsonb — działa także bez kolumn z #61 / #62 / #70 / #103.)
select 'OK — migracja #112 (🔒 konto demonstracyjne „uczen”) gotowa' as status,
       case when d.j is null then 'BRAK konta „uczen”' else d.j->>'username' end as demo_login,
       coalesce(nullif(d.j->>'nickname', ''), '—')                              as demo_ksywka,
       case when d.j->>'avatar_url' is null then '—' else 'JEST' end           as demo_grafika,
       coalesce(d.j->>'bg_active', '—')                                         as demo_aktywne_tlo,
       coalesce(d.j->'pet'->'pet'->>'name', '—')                                as demo_imie_pupila
  from (select 1) x
  left join lateral (select to_jsonb(p) as j from public.profiles p
                      where lower(btrim(p.username)) = 'uczen' limit 1) d on true;
