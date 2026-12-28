// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — Konfiguracja Supabase
//
//  UZUPEŁNIJ poniższe dane z Supabase Dashboard:
//    Project Settings → API → Project URL & anon/public key
// ═══════════════════════════════════════════════════════════════

const SUPABASE_URL      = 'https://kofenaaeleyhwhbkytcz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtvZmVuYWFlbGV5aHdoYmt5dGN6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5MzM0NzMsImV4cCI6MjA5MTUwOTQ3M30.z0pzToDoK8NAEiyuKxeXhXnMvzEr5pfJjU7n6ActTU0';

// Adres i klucz publiczny dla stron bez klienta Supabase (gry — presence.js, migracja #83)
try { localStorage.setItem('fiszki_sb_cfg', JSON.stringify({ u: SUPABASE_URL, k: SUPABASE_ANON_KEY })); } catch (e) {}

// Klient Supabase (używany przez db.js oraz strony logowania/rejestracji)
// Nadpisujemy window.supabase (bibliotekę) klientem — standardowa technika przy CDN
window.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    // Supabase przechowuje sesję w localStorage pod kluczem sb-*
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});

// Baza zwraca najwyżej 1000 wierszy na zapytanie i nie mówi, że to nie wszystko — zapytanie, które może
// zwrócić więcej, idzie przez sfAllRows (kolejne porcje po 1000). q = funkcja, która za każdym razem buduje
// zapytanie od nowa; kolejność musi być jednoznaczna (na końcu .order('id') albo cały klucz).
async function sfAllRows(q) {
  const out = [];
  for (;;) {
    const r = await q().range(out.length, out.length + 999);
    if (r.error) return { data: null, error: r.error };
    out.push(...(r.data || []));
    if ((r.data || []).length < 1000) return { data: out, error: null };
  }
}
