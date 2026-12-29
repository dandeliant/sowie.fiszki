// ═══════════════════════════════════════════════════════════════
//  Sowie Fiszki — Supabase Edge Function „payments” (💳 płatności za Premium, migracja #116)
//
//  Stripe Checkout (BLIK i karta), model „wpłata za okres” — bez automatycznego obciążania.
//  Kwotę liczy baza (pay_order_create według pay_plans); Premium dolicza pay_fulfill dopiero
//  po potwierdzeniu płatności przez Stripe (webhook albo zapytanie do Stripe przy powrocie).
//
//  Akcje (POST, body {"action": …}):
//    config                         → { ready, test, open, openFrom, plans[] }
//    checkout  { kind, plan, targets?, qty?, token?, consent:true }
//              kind: self | child | students | gift (zalogowany) albo link (bez logowania, token linku)
//              → { url } (strona płatności Stripe)
//    confirm   { order, sid? }      → stan zamówienia (sprawdza w Stripe, czy opłacone; strona powrotu)
//    link_info { token }            → { ok, login, nickname, until, permanent, plans, open, test }
//    check                          → 🩺 stan konfiguracji dla docs/wdrozenie.html (same „ok / brak / zly”, bez wartości)
//  Webhook Stripe: ten sam adres, nagłówek Stripe-Signature (zdarzenia checkout.session.* i charge.refunded).
//
//  Sekrety (Supabase → Edge Functions → Secrets):
//    STRIPE_SECRET_KEY      — sk_test_… (testy) / sk_live_… (sprzedaż). W trybie testowym kupuje TYLKO admin.
//    STRIPE_WEBHOOK_SECRET  — whsec_… (Stripe → Developers → Webhooks → endpoint tej funkcji)
//    SITE_URL               — https://sowiefiszki.com (bez ukośnika na końcu)
//  SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY Supabase podaje sam.
//  Wdrożenie: Verify JWT WYŁĄCZONE (webhook Stripe i rodzic z linku są bez logowania;
//  zalogowanie funkcja sprawdza sama). W logach tylko statusy — bez loginów i e-maili.
// ═══════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const STRIPE_KEY = (Deno.env.get('STRIPE_SECRET_KEY') ?? '').trim();
const WH_SECRET = (Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '').trim();
const SITE_URL = ((Deno.env.get('SITE_URL') ?? '').trim() || 'https://sowiefiszki.com').replace(/\/+$/, '');
const IS_TEST = /^(sk|rk)_test_/.test(STRIPE_KEY);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (code: string, message: string, status = 400) => json({ error: code, message }, status);

const db = createClient(SB_URL, SB_SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const enc = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function currentUser(req: Request): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt || jwt.split('.').length !== 3) return null;
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data?.user) return null;
  return data.user.id;
}

// ── Stripe ──
function form(obj: Record<string, unknown>, prefix = '', out: string[] = []): string[] {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v as Record<string, unknown>, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  }
  return out;
}
async function stripe(method: 'GET' | 'POST', path: string, params?: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: any }> {
  const body = params ? form(params).join('&') : undefined;
  const url = 'https://api.stripe.com/v1/' + path + (method === 'GET' && body ? '?' + body : '');
  const res = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + STRIPE_KEY, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: method === 'POST' ? body : undefined,
  });
  let data: any = null;
  try { data = await res.json(); } catch (_e) { /* pusta odpowiedź */ }
  return { ok: res.ok, status: res.status, data };
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
function safeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function verifySignature(raw: string, header: string): Promise<boolean> {
  if (!WH_SECRET) return false;
  let t = '';
  const sigs: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.split('=');
    if (k === 't') t = v;
    else if (k === 'v1' && v) sigs.push(v);
  }
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(WH_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = hex(await crypto.subtle.sign('HMAC', key, enc.encode(t + '.' + raw)));
  return sigs.some((s) => safeEq(s, mac));
}

// ── błędy z bazy → komunikaty ──
const fmtDate = (iso: string) => { try { return new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' }); } catch (_e) { return iso; } };
async function dbError(msg: string): Promise<Response> {
  const m = String(msg || '');
  const perm = /PERMANENT:([^\s"]+)/.exec(m);
  if (perm) return fail('permanent', 'Konto „' + perm[1] + '” ma już Premium bez limitu czasu — nie trzeba za nie płacić.');
  if (/SALES_CLOSED/.test(m)) {
    const { data } = await db.from('pay_settings').select('open_from').eq('id', 1).maybeSingle();
    return fail('closed', 'Sprzedaż Premium rusza ' + (data?.open_from ? fmtDate(data.open_from) : '1 lutego 2027') + '.', 403);
  }
  const map: Record<string, [string, string, number]> = {
    TEST_MODE: ['test', 'Płatności są w trybie testowym — na razie może je sprawdzać tylko administrator.', 403],
    DEMO_ACCOUNT: ['demo', 'To konto demonstracyjne — załóż własne konto, żeby kupić Premium.', 403],
    AUTH: ['auth', 'Zaloguj się ponownie.', 401],
    BAD_PLAN: ['plan', 'Ten plan jest niedostępny — odśwież stronę.', 400],
    BAD_QTY: ['qty', 'Można kupić od 1 do 50 kodów naraz.', 400],
    NO_TARGETS: ['targets', 'Wybierz, za kogo płacisz.', 400],
    TOO_MANY_TARGETS: ['targets', 'Za dużo kont w jednym zamówieniu (max 200 uczniów albo 20 dzieci).', 400],
    NOT_YOUR_CHILD: ['targets', 'Możesz płacić tylko za dzieci dodane w Twoim panelu opiekuna.', 403],
    NOT_YOUR_STUDENT: ['targets', 'Możesz płacić tylko za swoich uczniów.', 403],
    NOT_TEACHER: ['role', 'Płacenie za uczniów jest dla kont nauczyciela.', 403],
    NO_ACCOUNT: ['targets', 'Jednego z kont już nie ma — odśwież listę.', 400],
    BAD_LINK: ['link', 'Link do płatności wygasł albo jest nieprawidłowy — poproś ucznia o nowy (👤 Moje konto → 💳 Premium).', 400],
    TOO_MANY: ['rate', 'Za dużo rozpoczętych płatności — spróbuj za godzinę.', 429],
    BAD_KIND: ['kind', 'Nieznany rodzaj zakupu.', 400],
  };
  for (const [k, v] of Object.entries(map)) if (m.includes(k)) return fail(v[0], v[1], v[2]);
  console.warn('[payments] db', m.slice(0, 120));
  return fail('db', 'Nie udało się przygotować płatności — spróbuj za chwilę.', 500);
}

// ── opłacenie zamówienia na podstawie sesji Stripe ──
async function fulfillFromSession(s: any): Promise<string> {
  const orderId = String(s?.client_reference_id || s?.metadata?.order_id || '');
  if (!UUID.test(orderId)) return 'no_order';
  if (s.payment_status !== 'paid') return 'unpaid';
  const pi = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id ?? null;
  let method: string | null = null, fee: number | null = null;
  if (pi) {
    const r = await stripe('GET', 'payment_intents/' + pi, { expand: ['latest_charge.balance_transaction'] });
    const ch = r.ok ? r.data?.latest_charge : null;
    method = ch?.payment_method_details?.type ?? null;
    const bt = ch?.balance_transaction;
    if (bt && typeof bt === 'object' && typeof bt.fee === 'number') fee = bt.fee;
  }
  const { error } = await db.rpc('pay_fulfill', { p_order: orderId, p_session: s.id, p_payment: pi, p_amount: s.amount_total, p_method: method, p_fee: fee });
  if (error) {
    const m = String(error.message || '');
    if (/AMOUNT_MISMATCH|SESSION_MISMATCH|NOT_FOUND|REFUNDED/.test(m)) { console.warn('[payments] fulfill odrzucone', m.slice(0, 60)); return 'rejected'; }
    throw new Error('fulfill: ' + m.slice(0, 80));
  }
  return 'paid';
}

async function webhook(req: Request): Promise<Response> {
  const raw = await req.text();
  if (!(await verifySignature(raw, req.headers.get('stripe-signature') ?? ''))) return fail('signature', 'Zły podpis.', 400);
  let ev: any;
  try { ev = JSON.parse(raw); } catch (_e) { return fail('bad_json', 'Zły format.', 400); }
  const obj = ev?.data?.object ?? {};
  try {
    switch (ev?.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        console.log('[payments] webhook', ev.type, await fulfillFromSession(obj));
        break;
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired': {
        const id = String(obj.client_reference_id || obj.metadata?.order_id || '');
        if (UUID.test(id)) await db.rpc('pay_order_mark', { p_order: id, p_payment: null, p_status: ev.type.endsWith('expired') ? 'expired' : 'failed' });
        break;
      }
      case 'charge.refunded':
        if (obj.refunded === true && obj.payment_intent) {
          await db.rpc('pay_order_mark', { p_order: null, p_payment: String(obj.payment_intent), p_status: 'refunded' });
          console.log('[payments] webhook refund');
        }
        break;
      default:
        break;
    }
  } catch (e) {
    console.error('[payments] webhook error', String((e as Error).message).slice(0, 120));
    return fail('retry', 'Błąd — Stripe ponowi.', 500);   // Stripe ponawia przez kilka dni
  }
  return json({ received: true });
}

async function publicOrder(id: string) {
  const { data } = await db.rpc('pay_order_public', { p_order: id });
  return data as any;
}
async function plansAndSettings() {
  const [{ data: plans }, { data: st }] = await Promise.all([
    db.from('pay_plans').select('code, months, price_gr, label, sort').eq('active', true).order('sort'),
    db.from('pay_settings').select('open_from').eq('id', 1).maybeSingle(),
  ]);
  const openFrom = st?.open_from ?? '2027-02-01T00:00:00+01:00';
  return { plans: plans ?? [], openFrom, open: Date.now() >= Date.parse(openFrom) };
}

const KIND_DESC: Record<string, (q: number) => string> = {
  self: () => 'Premium dla Twojego konta',
  child: (q) => q === 1 ? 'Premium dla dziecka' : 'Premium dla ' + q + ' dzieci',
  students: (q) => 'Premium dla uczniów: ' + q,
  gift: (q) => q === 1 ? 'Kod podarunkowy Premium' : 'Kody podarunkowe Premium: ' + q,
  link: () => 'Premium dla konta ucznia',
};

// ── 🩺 samosprawdzenie (strona „Wdrożenie krok po kroku”) — tylko stany, nigdy wartości; do Stripe najwyżej raz na 20 s ──
const WH_EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired', 'charge.refunded'];
let checkMemo: { at: number; out: Record<string, unknown> } | null = null;
async function selfCheck(): Promise<Record<string, unknown>> {
  if (checkMemo && Date.now() - checkMemo.at < 20000) return checkMemo.out;
  const out: Record<string, unknown> = {
    key: !STRIPE_KEY ? 'brak' : /^(sk|rk)_(test|live)_/.test(STRIPE_KEY) ? 'ok' : 'zly',
    secret: !WH_SECRET ? 'brak' : /^whsec_/.test(WH_SECRET) ? 'ok' : 'zly',
    test: IS_TEST, stripe: null, hook: null, missing: [], db: false, testPaid: false,
  };
  try {
    const { data, error } = await db.from('pay_orders').select('id').eq('test', true).eq('status', 'paid').limit(1);
    out.db = !error;
    out.testPaid = !!data?.length;
  } catch (_e) { /* brak migracji #116 */ }
  if (out.key === 'ok') {
    try {
      const r = await stripe('GET', 'checkout/sessions', { limit: 1 });
      out.stripe = r.ok ? 'ok' : r.status === 401 ? 'klucz' : 'blad';
      const w = await stripe('GET', 'webhook_endpoints', { limit: 100 });
      if (w.ok) {   // klucz z ograniczeniami może nie mieć prawa do odczytu webhooków → hook zostaje null
        const host = new URL(SB_URL).host;
        const mine = (w.data?.data ?? []).filter((x: any) => String(x.url).includes(host + '/functions/v1/payments') && x.status === 'enabled');
        const ev = new Set(mine.flatMap((x: any) => x.enabled_events ?? []));
        out.hook = mine.length ? 'ok' : 'brak';
        out.missing = mine.length && !ev.has('*') ? WH_EVENTS.filter((e) => !ev.has(e)) : [];
      }
    } catch (_e) { out.stripe = 'blad'; }
  }
  checkMemo = { at: Date.now(), out };
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('method', 'Tylko POST.', 405);
  if (!SB_URL || !SB_SERVICE) return fail('config', 'Brak konfiguracji serwera.', 500);
  if (req.headers.get('stripe-signature')) return webhook(req);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch (_e) { return fail('bad_json', 'Zły format zapytania.'); }
  const action = String(body.action ?? '');

  try {
    if (action === 'config') {
      return json({ ready: !!STRIPE_KEY, test: IS_TEST, ...(await plansAndSettings()) });
    }

    if (action === 'check') return json(await selfCheck());

    if (action === 'link_info') {
      const token = String(body.token ?? '').trim().toLowerCase();
      if (!/^[0-9a-f]{24}$/.test(token)) return json({ ok: false, reason: 'not_found' });
      const { data } = await db.rpc('pay_link_info', { p_token: token });
      return json({ ...(data ?? { ok: false, reason: 'not_found' }), ready: !!STRIPE_KEY, test: IS_TEST, ...(await plansAndSettings()) });
    }

    if (action === 'checkout') {
      if (!STRIPE_KEY) return fail('not_ready', 'Płatności nie są jeszcze uruchomione.', 503);
      if (body.consent !== true) return fail('consent', 'Zaznacz zgodę na rozpoczęcie Premium od razu po opłaceniu.');
      const kind = String(body.kind ?? '');
      const uid = await currentUser(req);
      if (kind !== 'link' && !uid) return fail('auth', 'Zaloguj się ponownie.', 401);
      const targets = Array.isArray(body.targets) ? (body.targets as unknown[]).map(String).filter((x) => UUID.test(x)).slice(0, 250) : null;
      const { data: order, error } = await db.rpc('pay_order_create', {
        p_uid: uid, p_kind: kind, p_plan: String(body.plan ?? ''), p_targets: targets,
        p_qty: body.qty == null ? null : Math.floor(Number(body.qty)) || 0,
        p_link_token: kind === 'link' ? String(body.token ?? '') : null, p_test: IS_TEST,
      });
      if (error) return dbError(error.message);
      const o = order as any;
      const back = kind === 'link' ? '&l=' + encodeURIComponent(String(body.token ?? '').toLowerCase()) : '';
      const params: Record<string, unknown> = {
        mode: 'payment',
        locale: 'pl',
        submit_type: 'pay',
        client_reference_id: o.id,
        metadata: { order_id: o.id, kind },
        payment_intent_data: { metadata: { order_id: o.id }, description: 'Sowie Fiszki Premium — ' + o.label },
        line_items: { 0: { quantity: o.qty, price_data: { currency: 'pln', unit_amount: o.unit_gr,
          product_data: { name: 'Sowie Fiszki Premium — ' + o.label, description: (KIND_DESC[kind] || KIND_DESC.self)(o.qty) + '. Jednorazowa płatność, bez automatycznego odnawiania.' } } } },
        payment_method_types: { 0: 'blik', 1: 'card' },
        success_url: SITE_URL + '/platnosc.html?o=' + o.id + '&sid={CHECKOUT_SESSION_ID}' + back,
        cancel_url: SITE_URL + '/platnosc.html?o=' + o.id + '&cancel=1' + back,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        custom_text: { submit: { message: 'Premium zacznie działać od razu po opłaceniu. Nie pobieramy kolejnych płatności automatycznie.' } },
      };
      let r = await stripe('POST', 'checkout/sessions', params);
      if (!r.ok && /payment_method_types|blik/i.test(JSON.stringify(r.data?.error ?? ''))) {
        // BLIK niewłączony w Stripe → metody płatności z ustawień konta Stripe
        delete params.payment_method_types;
        r = await stripe('POST', 'checkout/sessions', params);
      }
      if (!r.ok || !r.data?.url) {
        console.error('[payments] stripe', r.status, String(r.data?.error?.code ?? r.data?.error?.type ?? '').slice(0, 60));
        await db.rpc('pay_order_mark', { p_order: o.id, p_payment: null, p_status: 'failed' });
        return fail('stripe', 'Nie udało się otworzyć płatności — spróbuj za chwilę.', 502);
      }
      await db.rpc('pay_order_set_session', { p_order: o.id, p_session: r.data.id });
      console.log('[payments] checkout', kind, o.qty, IS_TEST ? 'test' : 'live');
      return json({ url: r.data.url, order: o.id, amount_gr: o.amount_gr, test: IS_TEST });
    }

    if (action === 'confirm') {
      const id = String(body.order ?? '');
      if (!UUID.test(id)) return fail('order', 'Nie ma takiego zamówienia.', 404);
      let st = await publicOrder(id);
      if (!st) return fail('order', 'Nie ma takiego zamówienia.', 404);
      const sid = String(body.sid ?? '') || st.session || '';
      if (st.status === 'pending' && STRIPE_KEY && /^cs_[A-Za-z0-9_]{10,200}$/.test(sid)) {
        const r = await stripe('GET', 'checkout/sessions/' + sid);
        if (r.ok && String(r.data?.client_reference_id) === id) {
          if (r.data.payment_status === 'paid') await fulfillFromSession(r.data);
          else if (r.data.status === 'expired') await db.rpc('pay_order_mark', { p_order: id, p_payment: null, p_status: 'expired' });
          st = await publicOrder(id);
        }
      }
      delete st.session;
      return json(st);
    }

    return fail('action', 'Nieznana akcja.');
  } catch (e) {
    console.error('[payments] error', String((e as Error).message).slice(0, 120));
    return fail('server', 'Coś poszło nie tak — spróbuj za chwilę.', 500);
  }
});
