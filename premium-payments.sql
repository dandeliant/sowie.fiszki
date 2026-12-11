-- ═══════════════════════════════════════════════════════════════
--  Migracja #116 — 💳 Płatności za Premium (Stripe: BLIK i karta)
--
--  Model „wpłata za okres”: jednorazowa płatność za 1 / 6 / 12 miesięcy (cennik w pay_plans),
--  bez automatycznego obciążania. Wpłata w trakcie aktywnego planu dolicza czas do obecnej
--  daty końca (także do końca triala i — do 31.01.2027 — do końca promocji).
--
--  Kto płaci (pay_orders.kind):
--    self      — zalogowany za siebie,
--    child     — opiekun za swoje dzieci (parent_children),
--    students  — nauczyciel za swoich uczniów (utworzonych przez niego albo z jego klas),
--    gift      — kody podarunkowe (premium_codes; wpisuje się je w „Moje konto”),
--    link      — rodzic bez konta przez link od ucznia (pay_links).
--
--  Zamówienia tworzy i opłaca WYŁĄCZNIE Edge Function „payments” (rola service_role):
--    pay_order_create → sesja Stripe Checkout → webhook / potwierdzenie → pay_fulfill.
--  Klient (authenticated) ma tylko odczyt swoich danych, kody, link dla rodzica i panel admina.
--
--  Bezpieczeństwo:
--    • kwotę liczy baza (cennik), Stripe musi potwierdzić tę samą kwotę (AMOUNT_MISMATCH);
--    • pay_fulfill jest idempotentne (drugi webhook nic nie zmienia);
--    • w trybie testowym Stripe (klucz sk_test_…) zamówienia może tworzyć tylko admin
--      — inaczej ktoś dostałby Premium „kartą testową”;
--    • sprzedaż od pay_settings.open_from (1.02.2027); wcześniej tylko admin (testy);
--    • kody: 40 bitów losowości + limit 10 błędnych prób na godzinę;
--    • konto demonstracyjne „uczen” (#112) nie kupuje, nie dostaje i nie wpisuje kodów.
--
--  Wymaga: #17 (parent_children), #20 (_is_admin, _is_parent_of), #74 (profiles_guard),
--          #75 (classes.admin_id / class_members), #112 (_is_demo_account).
--  Idempotentna — można uruchomić ponownie.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. CENNIK I USTAWIENIA ───────────────────────────────────────
create table if not exists public.pay_plans (
  code       text primary key check (code ~ '^[a-z0-9_]{1,20}$'),
  months     int  not null check (months between 1 and 36),
  price_gr   int  not null check (price_gr between 100 and 1000000),   -- grosze, brutto
  label      text not null check (char_length(label) between 1 and 60),
  sort       int  not null default 0,
  active     boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.pay_plans(code, months, price_gr, label, sort) values
  ('m1',  1,  2400, '1 miesiąc',   1),
  ('m6',  6, 11400, '6 miesięcy',  2),
  ('m12', 12, 18000, '12 miesięcy', 3)
on conflict (code) do nothing;

create table if not exists public.pay_settings (
  id         int primary key default 1 check (id = 1),
  open_from  timestamptz not null default '2027-02-01 00:00:00+01',   -- start sprzedaży
  promo_end  timestamptz not null default '2027-02-01 00:00:00+01',   -- koniec promocji (Premium dla wszystkich)
  updated_at timestamptz not null default now()
);
insert into public.pay_settings(id) values (1) on conflict (id) do nothing;

alter table public.pay_plans    enable row level security;
alter table public.pay_settings enable row level security;
drop policy if exists "pay_plans: read" on public.pay_plans;
create policy "pay_plans: read" on public.pay_plans for select using (true);
drop policy if exists "pay_settings: read" on public.pay_settings;
create policy "pay_settings: read" on public.pay_settings for select using (true);
revoke insert, update, delete, truncate on public.pay_plans, public.pay_settings from public, anon, authenticated;
grant select on public.pay_plans, public.pay_settings to anon, authenticated;

-- ── 2. LINKI DLA RODZICA ─────────────────────────────────────────
create table if not exists public.pay_links (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  token      text not null unique check (token ~ '^[0-9a-f]{24}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  revoked_at timestamptz
);
create index if not exists pay_links_student_idx on public.pay_links(student_id, created_at desc);

-- ── 3. ZAMÓWIENIA ────────────────────────────────────────────────
create table if not exists public.pay_orders (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  buyer_id       uuid references public.profiles(id) on delete set null,   -- null = rodzic z linku
  kind           text not null check (kind in ('self', 'child', 'students', 'gift', 'link')),
  plan_code      text not null,
  months         int  not null check (months between 1 and 36),
  qty            int  not null check (qty between 1 and 200),
  unit_gr        int  not null check (unit_gr > 0),
  amount_gr      int  not null check (amount_gr > 0),
  beneficiaries  uuid[] not null default '{}',
  link_id        uuid references public.pay_links(id) on delete set null,
  status         text not null default 'pending'
                 check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  test           boolean not null default false,
  stripe_session text unique,
  stripe_payment text,
  method         text,              -- 'blik' / 'card' / …
  fee_gr         int,               -- prowizja Stripe (jeśli znana)
  paid_at        timestamptz,
  fulfilled_at   timestamptz,
  refunded_at    timestamptz
);
create index if not exists pay_orders_buyer_idx  on public.pay_orders(buyer_id, created_at desc);
create index if not exists pay_orders_status_idx on public.pay_orders(status, created_at desc);
create index if not exists pay_orders_payment_idx on public.pay_orders(stripe_payment);

-- ── 4. KODY PODARUNKOWE ──────────────────────────────────────────
create table if not exists public.premium_codes (
  id          bigserial primary key,
  code        text not null unique check (code ~ '^SOWA-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  months      int  not null check (months between 1 and 36),
  order_id    uuid references public.pay_orders(id) on delete set null,
  created_by  uuid references public.profiles(id) on delete set null,
  note        text check (note is null or char_length(note) <= 120),
  created_at  timestamptz not null default now(),
  redeemed_by uuid references public.profiles(id) on delete set null,
  redeemed_at timestamptz
);
create index if not exists premium_codes_owner_idx on public.premium_codes(created_by, created_at desc);
create table if not exists public.premium_code_tries (
  id      bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists premium_code_tries_idx on public.premium_code_tries(user_id, at desc);

-- ── 5. HISTORIA PRZEDŁUŻEŃ ───────────────────────────────────────
create table if not exists public.premium_grants (
  id         bigserial primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  source     text not null check (source in ('order', 'code')),
  order_id   uuid references public.pay_orders(id) on delete set null,
  code_id    bigint references public.premium_codes(id) on delete set null,
  months     int  not null,
  from_at    timestamptz not null,
  until_at   timestamptz,          -- null = bez zmian (Premium bez końca / admin)
  created_at timestamptz not null default now()
);
create index if not exists premium_grants_user_idx on public.premium_grants(user_id, created_at desc);

-- RLS: bezpośredni odczyt tylko własnych wierszy (i admin); zapis wyłącznie przez funkcje.
alter table public.pay_links          enable row level security;
alter table public.pay_orders         enable row level security;
alter table public.premium_codes      enable row level security;
alter table public.premium_code_tries enable row level security;
alter table public.premium_grants     enable row level security;
drop policy if exists "pay_links: own" on public.pay_links;
create policy "pay_links: own" on public.pay_links for select using (student_id = auth.uid() or public._is_admin());
drop policy if exists "pay_orders: own" on public.pay_orders;
create policy "pay_orders: own" on public.pay_orders for select using (buyer_id = auth.uid() or public._is_admin());
drop policy if exists "premium_codes: own" on public.premium_codes;
create policy "premium_codes: own" on public.premium_codes for select
  using (created_by = auth.uid() or redeemed_by = auth.uid() or public._is_admin());
drop policy if exists "premium_grants: own" on public.premium_grants;
create policy "premium_grants: own" on public.premium_grants for select
  using (user_id = auth.uid() or public._is_admin() or public._is_parent_of(user_id));
revoke all on public.pay_links, public.pay_orders, public.premium_codes, public.premium_code_tries,
  public.premium_grants from public, anon, authenticated;
grant select on public.pay_links, public.pay_orders, public.premium_codes, public.premium_grants to authenticated;
revoke all on sequence public.premium_codes_id_seq, public.premium_code_tries_id_seq, public.premium_grants_id_seq
  from public, anon, authenticated;

-- ── 6. POMOCNICZE (bez wywołania z zewnątrz) ─────────────────────
-- Nowy kod: SOWA-XXXX-XXXX z alfabetu bez 0/O/1/I (32 znaki = 5 bitów, 8 znaków = 40 bitów).
create or replace function public._pay_new_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  a constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  h text; s text := ''; i int; c text;
begin
  loop
    h := md5(gen_random_uuid()::text || clock_timestamp()::text);
    s := '';
    for i in 0..7 loop
      s := s || substr(a, 1 + (('x' || substr(h, 1 + i * 2, 2))::bit(8)::int % 32), 1);
    end loop;
    c := 'SOWA-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
    exit when not exists (select 1 from public.premium_codes where code = c);
  end loop;
  return c;
end $$;

-- Czy p_user ma Premium „na stałe” (admin, plan teacher, premium bez daty)?
create or replace function public._pay_is_permanent(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin or p.plan = 'teacher' or (p.plan = 'premium' and p.plan_expires_at is null)
                     from public.profiles p where p.id = p_user), false)
$$;

-- Przedłuża Premium o p_months miesięcy. Zwraca nową datę końca (null = bez zmian).
create or replace function public._premium_extend(p_user uuid, p_months int, p_source text, p_order uuid, p_code bigint)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare
  p record; v_base timestamptz; v_until timestamptz; v_promo timestamptz;
begin
  select id, plan, plan_expires_at, is_admin into p from public.profiles where id = p_user for update;
  if not found then return null; end if;
  if public._pay_is_permanent(p_user) then
    insert into public.premium_grants(user_id, source, order_id, code_id, months, from_at, until_at)
      values (p_user, p_source, p_order, p_code, p_months, now(), null);
    return null;
  end if;
  select promo_end into v_promo from public.pay_settings where id = 1;
  v_base := greatest(now(), coalesce(v_promo, now()),
                     case when p.plan = 'premium' then coalesce(p.plan_expires_at, now()) else now() end);
  v_until := v_base + make_interval(months => p_months);
  update public.profiles set plan = 'premium', plan_expires_at = v_until where id = p_user;
  insert into public.premium_grants(user_id, source, order_id, code_id, months, from_at, until_at)
    values (p_user, p_source, p_order, p_code, p_months, v_base, v_until);
  return v_until;
end $$;

-- Czy p_teacher jest nauczycielem p_student (jak _is_teacher_of, ale dla podanego konta)?
create or replace function public._pay_teaches(p_teacher uuid, p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles s where s.id = p_student and s.created_by = p_teacher)
      or exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id
                  where m.user_id = p_student and c.admin_id = p_teacher)
$$;

revoke all on function public._pay_new_code()                                   from public, anon, authenticated;
revoke all on function public._pay_is_permanent(uuid)                           from public, anon, authenticated;
revoke all on function public._premium_extend(uuid, int, text, uuid, bigint)    from public, anon, authenticated;
revoke all on function public._pay_teaches(uuid, uuid)                          from public, anon, authenticated;

-- ── 7. FUNKCJE DLA EDGE FUNCTION „payments” (tylko service_role) ──
-- Tworzy zamówienie. p_uid = zalogowany (sprawdzony przez Edge Function), null dla linku rodzica.
create or replace function public.pay_order_create(p_uid uuid, p_kind text, p_plan text, p_targets uuid[],
                                                   p_qty int, p_link_token text, p_test boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  pl record; st record; me record; v_admin boolean := false; v_ben uuid[] := '{}'; v_qty int; v_link uuid;
  t uuid; v_id uuid; v_login text; v_pending int;
begin
  select * into pl from public.pay_plans where code = p_plan and active;
  if not found then raise exception 'BAD_PLAN' using errcode = '22023'; end if;
  select * into st from public.pay_settings where id = 1;
  if p_uid is not null then
    select id, username, is_admin, is_teacher, is_parent into me from public.profiles where id = p_uid;
    if not found then raise exception 'AUTH' using errcode = '42501'; end if;
    v_admin := coalesce(me.is_admin, false);
    if lower(btrim(coalesce(me.username, ''))) = 'uczen' then raise exception 'DEMO_ACCOUNT' using errcode = '42501'; end if;
  end if;
  if coalesce(p_test, false) and not v_admin then raise exception 'TEST_MODE' using errcode = '42501'; end if;
  if now() < st.open_from and not v_admin then raise exception 'SALES_CLOSED' using errcode = '42501'; end if;
  if p_uid is null and p_kind <> 'link' then raise exception 'AUTH' using errcode = '42501'; end if;

  -- limit: max 10 niedokończonych zamówień na godzinę (na konto / na link)
  select count(*) into v_pending from public.pay_orders o
   where o.status = 'pending' and o.created_at > now() - interval '1 hour'
     and ((p_uid is not null and o.buyer_id = p_uid)
       or (p_uid is null and o.link_id = (select id from public.pay_links where token = p_link_token)));
  if v_pending >= 10 then raise exception 'TOO_MANY' using errcode = '54000'; end if;

  if p_kind = 'self' then
    v_ben := array[p_uid];
  elsif p_kind = 'child' then
    if coalesce(array_length(p_targets, 1), 0) = 0 then raise exception 'NO_TARGETS' using errcode = '22023'; end if;
    foreach t in array p_targets loop
      if not (v_admin or exists (select 1 from public.parent_children c where c.parent_id = p_uid and c.child_id = t)) then
        raise exception 'NOT_YOUR_CHILD' using errcode = '42501';
      end if;
      if not t = any(v_ben) then v_ben := v_ben || t; end if;
    end loop;
    if array_length(v_ben, 1) > 20 then raise exception 'TOO_MANY_TARGETS' using errcode = '22023'; end if;
  elsif p_kind = 'students' then
    if not (v_admin or coalesce(me.is_teacher, false)) then raise exception 'NOT_TEACHER' using errcode = '42501'; end if;
    if coalesce(array_length(p_targets, 1), 0) = 0 then raise exception 'NO_TARGETS' using errcode = '22023'; end if;
    foreach t in array p_targets loop
      if not (v_admin or public._pay_teaches(p_uid, t)) then raise exception 'NOT_YOUR_STUDENT' using errcode = '42501'; end if;
      if not t = any(v_ben) then v_ben := v_ben || t; end if;
    end loop;
    if array_length(v_ben, 1) > 200 then raise exception 'TOO_MANY_TARGETS' using errcode = '22023'; end if;
  elsif p_kind = 'gift' then
    v_qty := coalesce(p_qty, 1);
    if v_qty < 1 or v_qty > 50 then raise exception 'BAD_QTY' using errcode = '22023'; end if;
  elsif p_kind = 'link' then
    select l.id, l.student_id into v_link, t from public.pay_links l
     where l.token = lower(btrim(coalesce(p_link_token, ''))) and l.revoked_at is null and l.expires_at > now();
    if not found then raise exception 'BAD_LINK' using errcode = '22023'; end if;
    v_ben := array[t];
  else
    raise exception 'BAD_KIND' using errcode = '22023';
  end if;

  -- odbiorcy: istnieją, nie demo, nie mają Premium na stałe (poza testem admina)
  foreach t in array v_ben loop
    select username into v_login from public.profiles where id = t;
    if not found then raise exception 'NO_ACCOUNT' using errcode = '22023'; end if;
    if lower(btrim(coalesce(v_login, ''))) = 'uczen' then raise exception 'DEMO_ACCOUNT' using errcode = '42501'; end if;
    if public._pay_is_permanent(t) and not v_admin then
      raise exception 'PERMANENT:%', v_login using errcode = '22023';
    end if;
  end loop;

  if p_kind <> 'gift' then v_qty := array_length(v_ben, 1); end if;
  insert into public.pay_orders(buyer_id, kind, plan_code, months, qty, unit_gr, amount_gr, beneficiaries, link_id, test)
  values (p_uid, p_kind, pl.code, pl.months, v_qty, pl.price_gr, pl.price_gr * v_qty, v_ben, v_link, coalesce(p_test, false))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'kind', p_kind, 'plan', pl.code, 'label', pl.label, 'months', pl.months,
    'qty', v_qty, 'unit_gr', pl.price_gr, 'amount_gr', pl.price_gr * v_qty, 'test', coalesce(p_test, false));
end $$;

create or replace function public.pay_order_set_session(p_order uuid, p_session text)
returns void language sql volatile security definer set search_path = public as $$
  update public.pay_orders set stripe_session = p_session where id = p_order and status = 'pending' and stripe_session is null;
$$;

-- Opłacenie zamówienia (webhook / potwierdzenie). Idempotentne.
create or replace function public.pay_fulfill(p_order uuid, p_session text, p_payment text, p_amount int,
                                              p_method text, p_fee int)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  o record; t uuid; i int; v_until timestamptz; v_out jsonb := '[]'::jsonb;
begin
  select * into o from public.pay_orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND' using errcode = '22023'; end if;
  if o.status = 'paid' then return jsonb_build_object('status', 'paid', 'already', true); end if;
  if o.status = 'refunded' then raise exception 'REFUNDED' using errcode = '22023'; end if;
  if o.stripe_session is not null and p_session is not null and o.stripe_session <> p_session then
    raise exception 'SESSION_MISMATCH' using errcode = '22023';
  end if;
  if p_amount is distinct from o.amount_gr then raise exception 'AMOUNT_MISMATCH' using errcode = '22023'; end if;
  update public.pay_orders set status = 'paid', paid_at = now(), stripe_session = coalesce(stripe_session, p_session),
         stripe_payment = p_payment, method = left(p_method, 20), fee_gr = p_fee
   where id = p_order;
  if o.kind = 'gift' then
    for i in 1..o.qty loop
      insert into public.premium_codes(code, months, order_id, created_by)
        values (public._pay_new_code(), o.months, o.id, o.buyer_id);
    end loop;
  else
    foreach t in array o.beneficiaries loop
      v_until := public._premium_extend(t, o.months, 'order', o.id, null);
      v_out := v_out || jsonb_build_object('user', t, 'until', v_until);
    end loop;
  end if;
  update public.pay_orders set fulfilled_at = now() where id = p_order;
  return jsonb_build_object('status', 'paid', 'already', false, 'grants', v_out);
end $$;

-- Wygasła / nieudana sesja albo zwrot (Stripe: charge.refunded). Nie cofa przyznanego Premium
-- (admin decyduje ręcznie — widzi zwrot w panelu i w Studio).
create or replace function public.pay_order_mark(p_order uuid, p_payment text, p_status text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if p_status not in ('expired', 'failed', 'refunded') then raise exception 'BAD_STATUS' using errcode = '22023'; end if;
  if p_status = 'refunded' then
    update public.pay_orders set status = 'refunded', refunded_at = now()
     where (id = p_order or (p_payment is not null and stripe_payment = p_payment)) and status = 'paid';
  else
    update public.pay_orders set status = p_status where id = p_order and status = 'pending';
  end if;
  get diagnostics n = row_count;
  return case when n > 0 then p_status end;
end $$;

-- Publiczny stan zamówienia (strona powrotu z płatności). Bez danych kupującego.
create or replace function public.pay_order_public(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o record; v_until timestamptz; v_login text;
begin
  select * into o from public.pay_orders where id = p_order;
  if not found then return null; end if;
  if array_length(o.beneficiaries, 1) = 1 then
    select plan_expires_at, username into v_until, v_login from public.profiles where id = o.beneficiaries[1];
  end if;
  return jsonb_build_object('id', o.id, 'status', o.status, 'kind', o.kind, 'months', o.months, 'qty', o.qty,
    'amount_gr', o.amount_gr, 'test', o.test, 'session', o.stripe_session,
    'until', case when o.status = 'paid' then v_until end,
    'login', case when o.kind in ('link', 'child') then v_login end);
end $$;

-- Informacja dla rodzica z linku (bez logowania).
create or replace function public.pay_link_info(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; p record;
begin
  select * into l from public.pay_links where token = lower(btrim(coalesce(p_token, '')));
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if l.revoked_at is not null or l.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select username, nickname, plan, plan_expires_at into p from public.profiles where id = l.student_id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'login', p.username, 'nickname', p.nickname,
    'permanent', public._pay_is_permanent(l.student_id),
    'until', case when p.plan = 'premium' then p.plan_expires_at end, 'expires_at', l.expires_at);
end $$;

revoke all on function public.pay_order_create(uuid, text, text, uuid[], int, text, boolean) from public, anon, authenticated;
revoke all on function public.pay_order_set_session(uuid, text)                       from public, anon, authenticated;
revoke all on function public.pay_fulfill(uuid, text, text, int, text, int)           from public, anon, authenticated;
revoke all on function public.pay_order_mark(uuid, text, text)                        from public, anon, authenticated;
revoke all on function public.pay_order_public(uuid)                                  from public, anon, authenticated;
revoke all on function public.pay_link_info(text)                                     from public, anon, authenticated;
grant execute on function public.pay_order_create(uuid, text, text, uuid[], int, text, boolean) to service_role;
grant execute on function public.pay_order_set_session(uuid, text)                     to service_role;
grant execute on function public.pay_fulfill(uuid, text, text, int, text, int)         to service_role;
grant execute on function public.pay_order_mark(uuid, text, text)                      to service_role;
grant execute on function public.pay_order_public(uuid)                                to service_role;
grant execute on function public.pay_link_info(text)                                   to service_role;

-- ── 8. FUNKCJE DLA APLIKACJI (zalogowani) ────────────────────────
-- Link dla rodzica: zwraca aktywny (≥ 7 dni ważności) albo tworzy nowy (max 5 na dobę).
create or replace function public.pay_link_create()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare l record; v_tok text; n int;
begin
  if auth.uid() is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if public._is_demo_account() then raise exception 'DEMO_ACCOUNT' using errcode = '42501'; end if;
  if public._pay_is_permanent(auth.uid()) then raise exception 'PERMANENT' using errcode = '22023'; end if;
  select * into l from public.pay_links where student_id = auth.uid() and revoked_at is null
     and expires_at > now() + interval '7 days' order by created_at desc limit 1;
  if found then return jsonb_build_object('token', l.token, 'expires_at', l.expires_at); end if;
  select count(*) into n from public.pay_links where student_id = auth.uid() and created_at > now() - interval '1 day';
  if n >= 5 then raise exception 'TOO_MANY' using errcode = '54000'; end if;
  v_tok := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 24);
  insert into public.pay_links(student_id, token) values (auth.uid(), v_tok) returning * into l;
  return jsonb_build_object('token', l.token, 'expires_at', l.expires_at);
end $$;

-- Wpisanie kodu podarunkowego. Wynik: { months, until } albo { error: 'BAD_CODE' | 'USED' | 'USED_BY_YOU' };
-- pozostałe błędy (AUTH, DEMO_ACCOUNT, TOO_MANY, PERMANENT) — wyjątek.
create or replace function public.redeem_premium_code(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_norm text; c record; n int; v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'AUTH' using errcode = '42501'; end if;
  if public._is_demo_account() then raise exception 'DEMO_ACCOUNT' using errcode = '42501'; end if;
  select count(*) into n from public.premium_code_tries where user_id = auth.uid() and at > now() - interval '1 hour';
  if n >= 10 then raise exception 'TOO_MANY' using errcode = '54000'; end if;
  v_norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_norm like 'SOWA%' then v_norm := substr(v_norm, 5); end if;
  v_norm := 'SOWA-' || substr(v_norm, 1, 4) || '-' || substr(v_norm, 5, 4);
  select * into c from public.premium_codes where code = v_norm for update;
  -- zły / zużyty kod: zapisujemy próbę i zwracamy błąd BEZ wyjątku (wyjątek cofnąłby zapis próby)
  if not found then
    insert into public.premium_code_tries(user_id) values (auth.uid());
    return jsonb_build_object('error', 'BAD_CODE');
  end if;
  if c.redeemed_at is not null then
    insert into public.premium_code_tries(user_id) values (auth.uid());
    return jsonb_build_object('error', case when c.redeemed_by = auth.uid() then 'USED_BY_YOU' else 'USED' end);
  end if;
  if public._pay_is_permanent(auth.uid()) then raise exception 'PERMANENT' using errcode = '22023'; end if;
  update public.premium_codes set redeemed_by = auth.uid(), redeemed_at = now() where id = c.id;
  v_until := public._premium_extend(auth.uid(), c.months, 'code', null, c.id);
  return jsonb_build_object('months', c.months, 'until', v_until);
end $$;

-- Moje zakupy (z kodami podarunkowymi) i moja historia przedłużeń.
create or replace function public.pay_my_orders()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', o.id, 'created_at', o.created_at, 'kind', o.kind, 'months', o.months, 'qty', o.qty,
      'amount_gr', o.amount_gr, 'status', o.status, 'test', o.test, 'paid_at', o.paid_at, 'method', o.method,
      'who', (select coalesce(jsonb_agg(p.username order by p.username), '[]'::jsonb) from public.profiles p where p.id = any(o.beneficiaries)),
      'codes', (select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'used', c.redeemed_at is not null) order by c.id), '[]'::jsonb)
                  from public.premium_codes c where c.order_id = o.id)) as x
      from public.pay_orders o
     where o.buyer_id = auth.uid() and (o.status <> 'pending' or o.created_at > now() - interval '2 hours')
     order by o.created_at desc limit 50) s
$$;

create or replace function public.my_premium_history()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', g.created_at, 'source', g.source, 'months', g.months,
           'from', g.from_at, 'until', g.until_at,
           'by', case when g.source = 'order' then (select case when o.buyer_id = g.user_id then 'self'
                                                               when o.kind = 'link' then 'link' else o.kind end
                                                      from public.pay_orders o where o.id = g.order_id) end)
           order by g.created_at desc), '[]'::jsonb)
    from (select * from public.premium_grants where user_id = auth.uid() order by created_at desc limit 50) g
$$;

-- Powrót na Free po końcu Premium — według czasu serwera (zegar urządzenia może się spieszyć
-- i zabrać opłacone Premium). Zwraca true, gdy plan został zmieniony.
create or replace function public.expire_my_plan()
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  update public.profiles set plan = 'free', plan_expires_at = null
   where id = auth.uid() and plan = 'premium' and plan_expires_at is not null and plan_expires_at <= now();
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke execute on function public.expire_my_plan()           from public, anon;
grant execute on function public.expire_my_plan()            to authenticated;
revoke execute on function public.pay_link_create()          from public, anon;
revoke execute on function public.redeem_premium_code(text)  from public, anon;
revoke execute on function public.pay_my_orders()            from public, anon;
revoke execute on function public.my_premium_history()       from public, anon;
grant execute on function public.pay_link_create()           to authenticated;
grant execute on function public.redeem_premium_code(text)   to authenticated;
grant execute on function public.pay_my_orders()             to authenticated;
grant execute on function public.my_premium_history()        to authenticated;

-- ── 9. PANEL ADMINA (i 💼 Studio) ────────────────────────────────
create or replace function public.pay_admin_orders(p_from timestamptz, p_to timestamptz, p_limit int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', o.id, 'created_at', o.created_at, 'paid_at', o.paid_at, 'refunded_at', o.refunded_at,
      'kind', o.kind, 'plan', o.plan_code, 'months', o.months, 'qty', o.qty, 'amount_gr', o.amount_gr, 'fee_gr', o.fee_gr,
      'status', o.status, 'test', o.test, 'method', o.method, 'payment', o.stripe_payment,
      'buyer', (select username from public.profiles where id = o.buyer_id),
      'who', (select coalesce(jsonb_agg(p.username order by p.username), '[]'::jsonb) from public.profiles p where p.id = any(o.beneficiaries))) as x
      from public.pay_orders o
     where o.created_at >= coalesce(p_from, '-infinity') and o.created_at < coalesce(p_to, 'infinity')
       and (o.status <> 'pending' or o.created_at > now() - interval '1 day')
     order by o.created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 2000)) s);
end $$;

create or replace function public.pay_admin_set_plan(p_code text, p_price_gr int, p_active boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  update public.pay_plans set price_gr = coalesce(p_price_gr, price_gr), active = coalesce(p_active, active), updated_at = now()
   where code = p_code;
  if not found then raise exception 'BAD_PLAN' using errcode = '22023'; end if;
end $$;

create or replace function public.pay_admin_set_open_from(p_open_from timestamptz)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_open_from is null then raise exception 'BAD_DATE' using errcode = '22023'; end if;
  update public.pay_settings set open_from = p_open_from, updated_at = now() where id = 1;
end $$;

create or replace function public.pay_admin_create_codes(p_months int, p_n int, p_note text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare i int; v jsonb := '[]'::jsonb; c text;
begin
  if not public._is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_months is null or p_months < 1 or p_months > 36 then raise exception 'BAD_MONTHS' using errcode = '22023'; end if;
  if p_n is null or p_n < 1 or p_n > 100 then raise exception 'BAD_QTY' using errcode = '22023'; end if;
  for i in 1..p_n loop
    c := public._pay_new_code();
    insert into public.premium_codes(code, months, created_by, note) values (c, p_months, auth.uid(), nullif(left(btrim(coalesce(p_note, '')), 120), ''));
    v := v || to_jsonb(c);
  end loop;
  return v;
end $$;

create or replace function public.pay_admin_codes(p_limit int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by (x->>'id')::bigint desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'code', c.code, 'months', c.months, 'note', c.note, 'created_at', c.created_at,
      'paid', c.order_id is not null, 'buyer', (select username from public.profiles where id = c.created_by),
      'redeemed_at', c.redeemed_at, 'redeemed_by', (select username from public.profiles where id = c.redeemed_by)) as x
      from public.premium_codes c order by c.id desc limit least(greatest(coalesce(p_limit, 100), 1), 1000)) s);
end $$;

revoke execute on function public.pay_admin_orders(timestamptz, timestamptz, int) from public, anon;
revoke execute on function public.pay_admin_set_plan(text, int, boolean)          from public, anon;
revoke execute on function public.pay_admin_set_open_from(timestamptz)           from public, anon;
revoke execute on function public.pay_admin_create_codes(int, int, text)          from public, anon;
revoke execute on function public.pay_admin_codes(int)                            from public, anon;
grant execute on function public.pay_admin_orders(timestamptz, timestamptz, int)  to authenticated;
grant execute on function public.pay_admin_set_plan(text, int, boolean)           to authenticated;
grant execute on function public.pay_admin_set_open_from(timestamptz)            to authenticated;
grant execute on function public.pay_admin_create_codes(int, int, text)           to authenticated;
grant execute on function public.pay_admin_codes(int)                             to authenticated;

select 'OK — #116 płatności za Premium (pay_plans, pay_orders, premium_codes, pay_links, premium_grants)' as status;
