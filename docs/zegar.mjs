// 🔔 Zegar przypomnień — skrót dla właściciela: wkłada gotowy SQL do schowka i otwiera SQL Editor w Supabase.
// Uruchom: node docs/zegar.mjs   (--schowek = bez otwierania strony)
// Sekret bierze z push-keys.local.txt (tylko na dysku właściciela) i nigdy go nie wypisuje.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stop = t => { console.log('\n  ✗ ' + t + '\n'); process.exit(1); };
const keys = path.join(root, 'push-keys.local.txt');
if (!fs.existsSync(keys)) stop('Nie widzę pliku push-keys.local.txt w folderze projektu. Napisz mi o tym w czacie.');
const secret = (fs.readFileSync(keys, 'utf8').match(/^\s*CRON_SECRET\s*=\s*(\S.*?)\s*$/m) || [])[1];
if (!secret) stop('W pliku push-keys.local.txt nie ma linii CRON_SECRET. Napisz mi o tym w czacie.');
const page = fs.readFileSync(path.join(root, 'docs/wdrozenie.html'), 'utf8');
const cron = JSON.parse(page.match(/<script>const D=(\{[\s\S]*?\});<\/script>/)[1].replace(/<\\!--/g, '<!--')).cron;
const sql = cron.split('<CRON_SECRET>').join(secret.replace(/'/g, "''"));
const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
  '$t=[Console]::OpenStandardInput(); $r=New-Object IO.StreamReader($t,[Text.Encoding]::UTF8); Set-Clipboard -Value $r.ReadToEnd()'], { input: sql });
if (r.status !== 0) stop('Nie udało się skopiować. Spróbuj jeszcze raz.');
if (!process.argv.includes('--schowek')) spawnSync('cmd.exe', ['/c', 'start', '', 'https://supabase.com/dashboard/project/kofenaaeleyhwhbkytcz/sql/new']);
console.log(`
  ✓ Gotowe. Polecenie dla bazy jest w schowku, a w przeglądarce otwiera się Supabase.

  Teraz trzy ruchy:
    1. Kliknij w duże puste pole na środku strony.
    2. Naciśnij Ctrl + V. Pojawi się dużo tekstu, nic w nim nie zmieniaj.
    3. Kliknij zielony przycisk Run (na dole po prawej).

  Na dole ma się pokazać: „Zegar włączony”.
`);
