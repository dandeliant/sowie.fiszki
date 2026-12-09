-- ═══════════════════════════════════════════════════════════════
--  SOWIE FISZKI — 📒 KOREPETYCJE: PROFIL UCZNIA DLA RODZICÓW (LINK)
--  Migracja #114 · idempotentna (można uruchomić ponownie) · 9.12.2026
--
--  Nauczyciel (Korepetycje) udostępnia profil ucznia pod prywatnym linkiem
--  sowiefiszki.com/nauka/uczen/<kod> (strona profil-ucznia.html). Rodzic i uczeń —
--  bez logowania — widzą raport: prace domowe, notatki z lekcji, oceny 1–6 i uwagi,
--  cele z postępem i materiały. Bez kwot, płatności, kontaktów i notatek prywatnych.
--
--  Dane w bazie to GOTOWA KOPIA (data jsonb), którą publikuje aplikacja nauczyciela
--  po każdej zmianie (tylko gdy coś się zmieniło — pole data->>'h' = skrót treści).
--  Strona publiczna nie ma dostępu do tutoring_data (#104).
--
--  1) tutoring_student_shares: owner (→ auth.users, kaskadowo) + student_ref (id ucznia
--     w Korepetycjach, unikalne w parze), token (20 znaków [0-9a-f], unikalny),
--     data jsonb (≤ 300 kB), published_at, last_viewed_at (ostatnie otwarcie linku —
--     zapis najwyżej raz na godzinę). RLS: odczyt własnych; zapis tylko przez RPC.
--  2) RPC nauczyciela (authenticated; admin albo nauczyciel — warunek Premium /
--     „tylko admin” sprawdza aplikacja, jak w #104 / #106):
--     student_share_list(), student_share_publish(ref, data), student_share_new_token(ref),
--     student_share_delete(ref). Limit: 300 udostępnionych profili na konto.
--  3) RPC publiczne (anon + authenticated): student_share_get(token) → kopia profilu.
--
--  Wymaga: #20 (_is_admin, _is_teacher).
--  Uruchom w Supabase → SQL Editor → Run.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. TABELA ──────────────────────────────────────────────────
create table if not exists public.tutoring_student_shares (
  owner          uuid not null references auth.users(id) on delete cascade,
  student_ref    text not null,
  token          text not null unique,
  data           jsonb not null default '{}'::jsonb,
  published_at   timestamptz not null default now(),
  last_viewed_at timestamptz,
  created_at     timestamptz not null default now(),
  primary key (owner, student_ref)
);

alter table public.tutoring_student_shares enable row level security;
drop policy if exists "student shares: select own" on public.tutoring_student_shares;
create policy "student shares: select own" on public.tutoring_student_shares
  for select to authenticated using (owner = auth.uid());
revoke all on public.tutoring_student_shares from anon;
revoke insert, update, delete on public.tutoring_student_shares from authenticated;
grant select on public.tutoring_student_shares to authenticated;

-- ── 2. POMOCNICZE ────────────────────────────────────────────────
-- 20 znaków [0-9a-f] (80 bitów) — krótki link, nie do odgadnięcia
create or replace function public._share_token()
returns text language plpgsql volatile set search_path = public as $$
declare v text;
begin
  loop
    v := substr(md5(gen_random_uuid()::text || clock_timestamp()::text || random()::text), 1, 20);
    exit when not exists (select 1 from public.tutoring_student_shares where token = v);
  end loop;
  return v;
end $$;

-- Czy może udostępniać (admin albo nauczyciel)
create or replace function public._share_can()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (public._is_admin() or public._is_teacher())
$$;

create or replace function public._share_ref_ok(p_ref text)
returns boolean language sql immutable as $$
  select p_ref is not null and length(p_ref) between 1 and 64 and p_ref ~ '^[A-Za-z0-9_.:-]+$'
$$;

-- ── 3. RPC NAUCZYCIELA ───────────────────────────────────────────
create or replace function public.student_share_list()
returns table(o_student_ref text, o_token text, o_published_at timestamptz, o_last_viewed_at timestamptz, o_hash text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public._share_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return query
    select s.student_ref, s.token, s.published_at, s.last_viewed_at, s.data->>'h'
      from public.tutoring_student_shares s
     where s.owner = auth.uid()
     order by s.created_at;
end $$;

create or replace function public.student_share_publish(p_student_ref text, p_data jsonb)
returns table(o_token text, o_published_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_tok text;
  v_at timestamptz := now();
begin
  if not public._share_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if not public._share_ref_ok(p_student_ref) then raise exception 'BAD_REF' using errcode = '22023'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'BAD_DATA' using errcode = '22023'; end if;
  if octet_length(p_data::text) > 300000 then raise exception 'TOO_BIG' using errcode = '22023'; end if;

  select s.token into v_tok from public.tutoring_student_shares s where s.owner = v_me and s.student_ref = p_student_ref;
  if v_tok is null then
    if (select count(*) from public.tutoring_student_shares s where s.owner = v_me) >= 300 then
      raise exception 'TOO_MANY' using errcode = '22023';
    end if;
    v_tok := public._share_token();
    insert into public.tutoring_student_shares (owner, student_ref, token, data, published_at)
    values (v_me, p_student_ref, v_tok, p_data, v_at);
  else
    update public.tutoring_student_shares s set data = p_data, published_at = v_at
     where s.owner = v_me and s.student_ref = p_student_ref;
  end if;
  return query select v_tok, v_at;
end $$;

-- Nowy link (stary przestaje działać)
create or replace function public.student_share_new_token(p_student_ref text)
returns text language plpgsql security definer set search_path = public as $$
declare v_tok text;
begin
  if not public._share_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  v_tok := public._share_token();
  update public.tutoring_student_shares s set token = v_tok, last_viewed_at = null
   where s.owner = auth.uid() and s.student_ref = p_student_ref;
  if not found then return null; end if;
  return v_tok;
end $$;

-- Wyłączenie udostępniania (link przestaje działać, kopia znika z bazy)
create or replace function public.student_share_delete(p_student_ref text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public._share_can() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  delete from public.tutoring_student_shares s where s.owner = auth.uid() and s.student_ref = p_student_ref;
  return found;
end $$;

-- ── 4. RPC PUBLICZNE (link dla rodzica) ──────────────────────────
create or replace function public.student_share_get(p_token text)
returns table(o_data jsonb, o_published_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare r public.tutoring_student_shares%rowtype;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{20}$' then return; end if;
  select * into r from public.tutoring_student_shares s where s.token = p_token;
  if not found then return; end if;
  if r.last_viewed_at is null or r.last_viewed_at < now() - interval '1 hour' then
    update public.tutoring_student_shares s set last_viewed_at = now() where s.owner = r.owner and s.student_ref = r.student_ref;
  end if;
  return query select r.data, r.published_at;
end $$;

-- ── 5. UPRAWNIENIA (migracja #84: domyślnie EXECUTE mają anon i authenticated) ──
revoke all on function public._share_token() from public, anon, authenticated;
revoke all on function public._share_can() from public, anon, authenticated;
revoke all on function public._share_ref_ok(text) from public, anon, authenticated;
revoke execute on function public.student_share_list() from public, anon;
revoke execute on function public.student_share_publish(text, jsonb) from public, anon;
revoke execute on function public.student_share_new_token(text) from public, anon;
revoke execute on function public.student_share_delete(text) from public, anon;
grant execute on function public.student_share_list() to authenticated;
grant execute on function public.student_share_publish(text, jsonb) to authenticated;
grant execute on function public.student_share_new_token(text) to authenticated;
grant execute on function public.student_share_delete(text) to authenticated;
grant execute on function public.student_share_get(text) to anon, authenticated;
