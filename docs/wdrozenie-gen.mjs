// Strona „Wdrożenie krok po kroku” (docs/wdrozenie.html) z szablonu + aktualny kod funkcji z supabase/functions,
// a przy okazji push-reminders-JEDEN-PLIK.ts (webpush.ts + index.ts w jednym pliku do wklejenia w Supabase).
// Uruchom po każdej zmianie w supabase/functions albo w szablonie: node docs/wdrozenie-gen.mjs   (--sprawdz = tylko porównaj)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');

// ── push-reminders w jednym pliku ──
const web = rd('supabase/functions/push-reminders/webpush.ts'), idx = rd('supabase/functions/push-reminders/index.ts');
const IMP = "import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';\n";
const idx2 = idx.replace(IMP, '').replace(/^import \{[^}]*\} from '\.\/webpush\.ts';\n/m, '');
if (/^import /m.test(idx2) || /^import /m.test(web)) throw new Error('nowy import w push-reminders — dopisz go w wdrozenie-gen.mjs');
const push = `// ═══════════════════════════════════════════════════════════════
//  JEDEN PLIK DO WKLEJENIA w Supabase → Edge Functions → Via Editor (funkcja „push-reminders”).
//  WYGENEROWANY z supabase/functions/push-reminders/webpush.ts + index.ts — nie edytuj tutaj;
//  po zmianach w tamtych plikach: node docs/wdrozenie-gen.mjs
// ═══════════════════════════════════════════════════════════════
${IMP}
// ─────────────── webpush.ts ───────────────
${web.trimEnd()}

// ─────────────── index.ts ───────────────
${idx2.trimStart()}`;

// ── zegar: szablon + jedno uruchomienie od razu, żeby „Zegar działa” było widać po minucie ──
const cronSrc = rd('push-cron-setup.sql'), from = cronSrc.search(/^create extension/m), to = cronSrc.indexOf('-- ── Sprawdzanie');
const cronBody = cronSrc.slice(from, to).trimEnd(), once = cronBody.match(/\$job\$\n([\s\S]*?)\$job\$/)[1].trim();
const cron = '-- Sowie Fiszki: zegar przypomnień (co godzinę)\n' + cronBody + '\n\n-- 3) Pierwsze uruchomienie od razu\n' + once + "\n\n-- 4) Napis na koniec\nselect 'Zegar włączony' as wynik;\n";
// (ten sam napis jest też w komentarzu na górze pliku — kiedyś wycinek zaczynał się od niego i baza odrzucała całość)
if (!/^--[^\n]*\ncreate extension if not exists pg_cron;\n/.test(cron)) throw new Error('zegar: SQL nie zaczyna się od „create extension … pg_cron;”');

const vapidPub = rd('app.html').match(/PUSH_VAPID_PUBLIC = '([^']+)'/)[1];
const data = { code: { push, account: rd('supabase/functions/account/index.ts'), payments: rd('supabase/functions/payments/index.ts') }, cron, vapidPub };
const html = rd('docs/wdrozenie.szablon.html').replace('/*DANE*/{}', () => JSON.stringify(data).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--'));

const out = [['push-reminders-JEDEN-PLIK.ts', push], ['docs/wdrozenie.html', html]];
if (process.argv.includes('--sprawdz')) {
  const old = out.filter(([f, t]) => !fs.existsSync(path.join(root, f)) || rd(f) !== t).map(x => x[0]);
  console.log(old.length ? '✗ nieaktualne: ' + old.join(', ') + ' → node docs/wdrozenie-gen.mjs' : '✓ strona wdrożenia aktualna'); process.exit(old.length ? 1 : 0);
}
for (const [f, t] of out) fs.writeFileSync(path.join(root, f), t);
console.log('✓ docs/wdrozenie.html ' + Math.round(html.length / 1024) + ' KB, push-reminders-JEDEN-PLIK.ts');
