-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 🖼️ SCENY W SŁOWNICZKU OBRAZKOWYM (tryb B)
--  Migracja #117 · idempotentna (można uruchomić ponownie) · 12.12.2026
--
--  Scena = obrazek całej strony / sceny z klikalnymi miejscami (prostokąty
--  w ułamkach 0–1 szerokości i wysokości obrazka). Kliknięcie miejsca pokazuje
--  i wymawia słówko. Strona: slownik-obrazkowy.html → zakładka „🖼️ Sceny”.
--
--  Dwa rodzaje obrazków (decyzja właściciela — prawa autorskie):
--   • 'own'      — własny obrazek (rysunek, własne zdjęcie, obraz z AI, obraz na
--                  darmowej licencji pozwalającej na takie użycie),
--   • 'textbook' — zdjęcie strony podręcznika (chronione prawem autorskim
--                  wydawnictwa — NIGDY publiczne).
--  Widoczność:
--   • scena admina z własnym obrazkiem ('own') → publiczna (każdy, kto otworzy
--     słowniczek tego podręcznika, także bez logowania),
--   • każda inna scena (wszystkie sceny nauczycieli i każde zdjęcie strony
--     podręcznika, także admina) → tylko właściciel + jego uczniowie
--     (profiles.created_by albo członkostwo w jego klasie) + admin.
--  is_public liczy baza przy tworzeniu sceny; rodzaj, właściciel, podręcznik
--  i widoczność potem się nie zmieniają (inny rodzaj = nowa scena).
--
--  1) Tabela dict_scenes + trigger _dict_scene_before: właściciel = zalogowany,
--     is_public, sprawdzenie ścieżki pliku, porządkowanie miejsc (max 80,
--     {x, y, w, h, en, pl, u}), limit 300 scen na nauczyciela, blokada konta
--     demonstracyjnego „uczen” (#112).
--  2) _is_my_teacher(owner) — czy zalogowany jest uczniem właściciela sceny.
--  3) RLS: publiczne sceny czyta każdy; pozostałe — właściciel / jego uczniowie /
--     admin. Zapis: nauczyciel — tylko własne sceny (dowolny podręcznik), admin — wszystkie.
--  4) Storage: bucket „dict-scenes” (PUBLICZNY — tylko sceny publiczne) i
--     „dict-scenes-private” (PRYWATNY — podgląd przez createSignedUrl).
--     Plik: <owner_id>/<scene_id>-<znacznik>.jpg (JPEG, max 2 MB). Wgrać / podmienić
--     plik może właściciel (nauczyciel) albo admin — tylko do bucketu zgodnego
--     z widocznością sceny; usunąć — właściciel (własny folder) albo admin.
--  5) Uprawnienia funkcji (zasady z #84).
--
--  Po usunięciu konta nauczyciela jego sceny znikają (on delete cascade), a pliki
--  zostają w Storage bez dostępu dla nikogo poza adminem (może je usunąć ręcznie).
--
--  Wymaga: #20 (_is_admin, _is_teacher), tabel classes / class_members i
--  profiles.created_by. Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

do $$
begin
  if to_regprocedure('public._is_admin()') is null or to_regprocedure('public._is_teacher()') is null then
    raise exception 'Najpierw uruchom migrację #20 (fix-rls-recursion.sql) — brak funkcji _is_admin / _is_teacher.';
  end if;
end $$;

-- ── 1. TABELA SCEN ──────────────────────────────────────────────
create table if not exists public.dict_scenes (
  id          uuid primary key default gen_random_uuid(),
  book_id     text not null,
  unit_key    text,
  title       text not null default '',
  kind        text not null,
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  is_public   boolean not null default false,
  image_path  text,
  img_w       int,
  img_h       int,
  rights_ack  boolean not null default false,
  rights_at   timestamptz not null default now(),
  spots       jsonb not null default '[]'::jsonb,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.dict_scenes drop constraint if exists dict_scenes_kind_chk;
alter table public.dict_scenes add constraint dict_scenes_kind_chk check (kind in ('own', 'textbook'));
-- oświadczenie o prawach do obrazka jest obowiązkowe
alter table public.dict_scenes drop constraint if exists dict_scenes_rights_chk;
alter table public.dict_scenes add constraint dict_scenes_rights_chk check (rights_ack);
alter table public.dict_scenes drop constraint if exists dict_scenes_spots_chk;
alter table public.dict_scenes add constraint dict_scenes_spots_chk check (
  case when jsonb_typeof(spots) = 'array'
       then jsonb_array_length(spots) <= 80 and octet_length(spots::text) <= 40000
       else false end);
alter table public.dict_scenes drop constraint if exists dict_scenes_text_chk;
alter table public.dict_scenes add constraint dict_scenes_text_chk check (
  char_length(book_id) between 1 and 80
  and (unit_key is null or char_length(unit_key) between 1 and 80)
  and char_length(title) <= 80
  and (image_path is null or char_length(image_path) <= 120));
alter table public.dict_scenes drop constraint if exists dict_scenes_img_chk;
alter table public.dict_scenes add constraint dict_scenes_img_chk check (
  (img_w is null or img_w between 1 and 10000) and (img_h is null or img_h between 1 and 10000));

create index if not exists dict_scenes_book_idx  on public.dict_scenes(book_id, sort, created_at);
create index if not exists dict_scenes_owner_idx on public.dict_scenes(owner_id);

-- ── 2. TRIGGER: WŁAŚCICIEL, WIDOCZNOŚĆ, MIEJSCA ─────────────────
create or replace function public._dict_scene_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_out  jsonb := '[]'::jsonb;
  e      jsonb;
  v_spot jsonb;
  sx numeric; sy numeric; sw numeric; sh numeric;
  v_en text; v_pl text; v_u text;
  v_n int;
begin
  -- konto demonstracyjne „uczen” (#112) niczego tu nie zapisuje
  if v_uid is not null and exists (select 1 from public.profiles p
                                    where p.id = v_uid and lower(btrim(coalesce(p.username, ''))) = 'uczen') then
    raise exception 'To konto demonstracyjne — załóż własne konto, żeby to zmienić.'
      using errcode = '42501', hint = 'DEMO_ACCOUNT';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'INSERT' then
    if v_uid is not null then
      new.owner_id := v_uid;            -- scenę zawsze tworzy zalogowany dla siebie
    end if;
    if new.id is null then
      new.id := gen_random_uuid();
    end if;
    -- publiczna tylko scena admina z własnym obrazkiem
    new.is_public := new.kind = 'own'
                     and coalesce((select p.is_admin from public.profiles p where p.id = new.owner_id), false);
    new.created_at := now();
    new.rights_at  := now();
    if not coalesce((select p.is_admin from public.profiles p where p.id = new.owner_id), false) then
      select count(*) into v_n from public.dict_scenes s where s.owner_id = new.owner_id;
      if v_n >= 300 then
        raise exception 'Masz już 300 scen — usuń starsze, żeby dodać nowe.'
          using errcode = '54000', hint = 'TOO_MANY_SCENES';
      end if;
    end if;
  else
    -- rodzaj, właściciel, podręcznik i widoczność są ustalone przy tworzeniu
    new.id         := old.id;
    new.owner_id   := old.owner_id;
    new.kind       := old.kind;
    new.is_public  := old.is_public;
    new.book_id    := old.book_id;
    new.created_at := old.created_at;
    -- nowy obrazek = nowe oświadczenie (strona pyta o nie ponownie)
    new.rights_at  := case when new.image_path is distinct from old.image_path then now() else old.rights_at end;
  end if;
  new.updated_at := now();

  new.title    := left(btrim(regexp_replace(coalesce(new.title, ''), '[[:cntrl:]]', ' ', 'g')), 80);
  new.unit_key := nullif(btrim(coalesce(new.unit_key, '')), '');

  if new.image_path is not null
     and new.image_path !~ ('^' || new.owner_id::text || '/' || new.id::text || '(-[0-9a-z]{1,20})?\.jpg$') then
    raise exception 'Zła ścieżka obrazka sceny.' using errcode = '22023', hint = 'BAD_IMAGE_PATH';
  end if;

  -- miejsca: {x, y, w, h} w ułamkach 0–1, słówko en / pl (max 120 znaków), opcjonalnie rozdział u
  if new.spots is null or jsonb_typeof(new.spots) <> 'array' then
    raise exception 'Miejsca sceny muszą być listą.' using errcode = '22023', hint = 'BAD_SPOTS';
  end if;
  if jsonb_array_length(new.spots) > 80 then
    raise exception 'Scena może mieć najwyżej 80 miejsc.' using errcode = '22023', hint = 'TOO_MANY_SPOTS';
  end if;
  for e in select value from jsonb_array_elements(new.spots) loop
    if jsonb_typeof(e) <> 'object'
       or coalesce(jsonb_typeof(e -> 'x'), '') <> 'number' or coalesce(jsonb_typeof(e -> 'y'), '') <> 'number'
       or coalesce(jsonb_typeof(e -> 'w'), '') <> 'number' or coalesce(jsonb_typeof(e -> 'h'), '') <> 'number' then
      raise exception 'Złe miejsce na scenie.' using errcode = '22023', hint = 'BAD_SPOTS';
    end if;
    sx := least(greatest((e ->> 'x')::numeric, 0), 1);
    sy := least(greatest((e ->> 'y')::numeric, 0), 1);
    sw := least(greatest((e ->> 'w')::numeric, 0), 1 - sx);
    sh := least(greatest((e ->> 'h')::numeric, 0), 1 - sy);
    if sw < 0.005 or sh < 0.005 then
      raise exception 'Miejsce na scenie jest za małe.' using errcode = '22023', hint = 'BAD_SPOTS';
    end if;
    v_en := left(btrim(regexp_replace(coalesce(e ->> 'en', ''), '[[:cntrl:]]', ' ', 'g')), 120);
    v_pl := left(btrim(regexp_replace(coalesce(e ->> 'pl', ''), '[[:cntrl:]]', ' ', 'g')), 120);
    v_u  := nullif(left(btrim(coalesce(e ->> 'u', '')), 80), '');
    if v_en = '' and v_pl = '' then
      raise exception 'Każde miejsce musi mieć słówko.' using errcode = '22023', hint = 'EMPTY_SPOT';
    end if;
    v_spot := jsonb_build_object('x', round(sx, 4), 'y', round(sy, 4), 'w', round(sw, 4), 'h', round(sh, 4),
                                 'en', v_en, 'pl', v_pl);
    if v_u is not null then
      v_spot := v_spot || jsonb_build_object('u', v_u);
    end if;
    v_out := v_out || jsonb_build_array(v_spot);
  end loop;
  new.spots := v_out;
  return new;
end $$;

drop trigger if exists dict_scenes_before on public.dict_scenes;
create trigger dict_scenes_before
  before insert or update or delete on public.dict_scenes
  for each row execute function public._dict_scene_before();

-- ── 3. CZY ZALOGOWANY JEST UCZNIEM WŁAŚCICIELA SCENY ────────────
-- Uczeń nauczyciela = profiles.created_by = nauczyciel albo członkostwo w jego klasie
-- (jak _pay_teaches w #116, ale dla auth.uid()).
create or replace function public._is_my_teacher(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and p_owner is not null and auth.uid() <> p_owner and (
         exists (select 1 from public.profiles s where s.id = auth.uid() and s.created_by = p_owner)
      or exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id
                  where m.user_id = auth.uid() and c.admin_id = p_owner))
$$;

-- ── 4. RLS ──────────────────────────────────────────────────────
alter table public.dict_scenes enable row level security;

drop policy if exists "dsc: select public" on public.dict_scenes;
create policy "dsc: select public" on public.dict_scenes
  for select to anon, authenticated
  using (is_public);

drop policy if exists "dsc: select own students admin" on public.dict_scenes;
create policy "dsc: select own students admin" on public.dict_scenes
  for select to authenticated
  using (owner_id = auth.uid() or public._is_admin() or public._is_my_teacher(owner_id));

drop policy if exists "dsc: insert staff" on public.dict_scenes;
create policy "dsc: insert staff" on public.dict_scenes
  for insert to authenticated
  with check (owner_id = auth.uid() and public._is_teacher());

drop policy if exists "dsc: update own admin" on public.dict_scenes;
create policy "dsc: update own admin" on public.dict_scenes
  for update to authenticated
  using (public._is_admin() or (owner_id = auth.uid() and public._is_teacher()))
  with check (public._is_admin() or (owner_id = auth.uid() and public._is_teacher()));

drop policy if exists "dsc: delete own admin" on public.dict_scenes;
create policy "dsc: delete own admin" on public.dict_scenes
  for delete to authenticated
  using (public._is_admin() or (owner_id = auth.uid() and public._is_teacher()));

revoke all on public.dict_scenes from anon;
grant select on public.dict_scenes to anon;
grant select, insert, update, delete on public.dict_scenes to authenticated;

-- ── 5. STORAGE: DWA BUCKETY + POLITYKI ──────────────────────────
-- Czy zalogowany może czytać (p_write = false) / wgrać plik (p_write = true) sceny
-- o ścieżce <owner_id>/<scene_id>-<znacznik>.jpg w danym buckecie. Bucket musi
-- zgadzać się z widocznością sceny — zdjęcie strony podręcznika nigdy nie trafi
-- do publicznego bucketu.
create or replace function public._dict_scene_file_ok(p_bucket text, p_name text, p_write boolean)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dict_scenes s
     where s.id::text = substring(p_name from '^[0-9a-f-]{36}/([0-9a-f-]{36})(-[0-9a-z]{1,20})?\.jpg$')
       and s.owner_id::text = split_part(p_name, '/', 1)
       and s.is_public = (p_bucket = 'dict-scenes')
       and (public._is_admin()
            or (s.owner_id = auth.uid() and (not coalesce(p_write, true) or public._is_teacher()))
            or (not coalesce(p_write, true) and public._is_my_teacher(s.owner_id))))
$$;

do $$
begin
  if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
    raise notice 'Brak schematu storage — pomijam buckety i polityki Storage.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('dict-scenes', 'dict-scenes', true, 2097152, array['image/jpeg'])
  on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('dict-scenes-private', 'dict-scenes-private', false, 2097152, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

  execute 'drop policy if exists "dsc_storage_select_public" on storage.objects';
  execute 'drop policy if exists "dsc_storage_select_private" on storage.objects';
  execute 'drop policy if exists "dsc_storage_insert" on storage.objects';
  execute 'drop policy if exists "dsc_storage_update" on storage.objects';
  execute 'drop policy if exists "dsc_storage_delete" on storage.objects';

  -- publiczny bucket: i tak publiczny (sceny admina z własnym obrazkiem)
  execute $p$create policy "dsc_storage_select_public" on storage.objects
    for select using (bucket_id = 'dict-scenes')$p$;
  -- prywatny bucket: właściciel, jego uczniowie, admin (także pliki bez sceny)
  execute $p$create policy "dsc_storage_select_private" on storage.objects
    for select to authenticated
    using (bucket_id = 'dict-scenes-private'
           and (public._is_admin() or public._dict_scene_file_ok(bucket_id, name, false)))$p$;
  execute $p$create policy "dsc_storage_insert" on storage.objects
    for insert to authenticated
    with check (bucket_id in ('dict-scenes', 'dict-scenes-private')
                and public._dict_scene_file_ok(bucket_id, name, true))$p$;
  execute $p$create policy "dsc_storage_update" on storage.objects
    for update to authenticated
    using (bucket_id in ('dict-scenes', 'dict-scenes-private')
           and public._dict_scene_file_ok(bucket_id, name, true))
    with check (bucket_id in ('dict-scenes', 'dict-scenes-private')
                and public._dict_scene_file_ok(bucket_id, name, true))$p$;
  -- usuwanie: właściciel (własny folder — także plik po usuniętej scenie) albo admin
  execute $p$create policy "dsc_storage_delete" on storage.objects
    for delete to authenticated
    using (bucket_id in ('dict-scenes', 'dict-scenes-private')
           and (public._is_admin() or split_part(name, '/', 1) = auth.uid()::text))$p$;
end $$;

-- ── 6. UPRAWNIENIA FUNKCJI (zasady z #84) ───────────────────────
-- Pomocniki z polityk „to authenticated” → tylko authenticated (gość ich nie potrzebuje —
-- jego polityka to samo „is_public”). Trigger → nikt.
revoke all on function public._is_my_teacher(uuid)                        from public, anon;
grant execute on function public._is_my_teacher(uuid)                     to authenticated;
revoke all on function public._dict_scene_file_ok(text, text, boolean)    from public, anon;
grant execute on function public._dict_scene_file_ok(text, text, boolean) to authenticated;
revoke all on function public._dict_scene_before()                        from public, anon, authenticated;

select 'OK — migracja #117 (🖼️ sceny w słowniczku obrazkowym) gotowa' as status,
       (select count(*) from public.dict_scenes) as scen,
       (select count(*) from public.dict_scenes where is_public) as publicznych;
