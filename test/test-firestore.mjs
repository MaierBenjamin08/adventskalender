// Test gegen den lokalen Firestore-Emulator (echte Rules, echte Transaktionen).
// Aufruf: npm run test:firestore   (braucht einmalig: npm install, Java)
import * as app from 'firebase/app';
import * as fs from 'firebase/firestore';
import { createStore, SpinError } from '../js/store.js';
import { checkSeason } from '../js/draw.js';

fs.setLogLevel('silent'); // Rules-Ablehnungen sind hier erwartet
const PROJECT = 'demo-advent';
const emulator = { host: '127.0.0.1', port: 8080 };
const config = { apiKey: 'demo-key', projectId: PROJECT };
const sdk = { app, fs };
const DEC31 = new Date(2026, 11, 31);

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) failures++; };

async function clearEmulator() {
  await fetch(`http://${emulator.host}:${emulator.port}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
}

// Rohzugriff am Client vorbei – um die Rules direkt zu testen
const rawApp = app.initializeApp(config, 'raw');
const raw = fs.getFirestore(rawApp);
fs.connectFirestoreEmulator(raw, emulator.host, emulator.port);
const R = (col, id) => fs.doc(raw, col, String(id));
const door = (recipient, giver, size) => ({ recipient, giver, size, openedAt: fs.serverTimestamp() });

async function denied(promise) {
  try { await promise; return false; } catch (e) { return e.code === 'permission-denied'; }
}
async function allowed(promise) {
  try { await promise; return true; } catch (e) { console.log('    →', e.code, e.message); return false; }
}

await clearEmulator();

console.log('1) Zwei Handys drehen jedes Türchen gleichzeitig (test_doors)');
const phoneA = await createStore({ testMode: true, config, sdk, emulator });
const phoneB = await createStore({ testMode: true, config, sdk, emulator });
let seenByB = [];
const unsub = phoneB.subscribe((d) => { seenByB = d; });
let raceOk = true;
for (let n = 1; n <= 24; n++) {
  const [a, b] = await Promise.all([phoneA.spin(n, DEC31), phoneB.spin(n, DEC31)]);
  const same = a.recipient === b.recipient && a.giver === b.giver && a.size === b.size;
  if (!same || a.drawnByMe === b.drawnByMe) { raceOk = false; console.log('    Türchen', n, a, b); }
}
ok(raceOk, 'pro Türchen genau eine Ziehung, beide Handys sehen dasselbe Ergebnis');
await new Promise((r) => setTimeout(r, 500));
ok(seenByB.length === 24, `Live-Sync: Handy B sieht ${seenByB.length}/24 Türchen`);
const errs = checkSeason(seenByB, { complete: true });
ok(errs.length === 0, 'gespeicherte Saison hält alle Regeln ein' + (errs.length ? ': ' + errs.join('; ') : ''));
ok(seenByB.every((d) => d.openedAt instanceof Date), 'openedAt ist überall gesetzt');
unsub();

console.log('2) Client-Prüfungen');
try { await phoneA.spin(25, DEC31); ok(false, 'Türchen 25 abgelehnt'); } catch (e) { ok(e instanceof SpinError && e.code === 'invalid', 'Türchen 25 abgelehnt'); }
await phoneA.reset();
try { await phoneA.spin(1, new Date(2026, 10, 29)); ok(false, 'gesperrtes Türchen abgelehnt'); } catch (e) { ok(e.code === 'locked', 'gesperrtes Türchen (29.11.) abgelehnt'); }
try { await phoneA.spin(3, DEC31); ok(false, 'Reihenfolge'); } catch (e) { ok(e.code === 'order', 'Türchen 3 vor 1 abgelehnt'); }
const real = await createStore({ testMode: false, config, sdk, emulator });
try { await real.reset(); ok(false, 'Reset im echten Modus verboten'); } catch { ok(true, 'Reset im echten Modus verboten'); }

console.log('3) Security Rules (Rohzugriff)');
await clearEmulator();
ok(await denied(fs.setDoc(R('doors', 2), door('tina', 'lydia', 'klein'))), 'Türchen 2 ohne Türchen 1 → verweigert');
ok(await denied(fs.setDoc(R('doors', 1), door('tina', 'tina', 'klein'))), 'Selbstbeschenkung → verweigert');
ok(await denied(fs.setDoc(R('doors', 1), door('tina', 'weihnachtsmann', 'klein'))), 'unbekannte Person → verweigert');
ok(await denied(fs.setDoc(R('doors', 1), door('tina', 'lydia', 'riesig'))), 'ungültige Größe → verweigert');
ok(await denied(fs.setDoc(R('doors', 1), { ...door('tina', 'lydia', 'klein'), extra: 1 })), 'Zusatzfeld → verweigert');
ok(await denied(fs.setDoc(R('doors', 1), { recipient: 'tina', giver: 'lydia', size: 'klein', openedAt: new Date(2020, 0, 1) })), 'Client-Zeitstempel → verweigert');
ok(await denied(fs.setDoc(R('doors', 0), door('tina', 'lydia', 'klein'))), 'Türchen 0 → verweigert');
ok(await allowed(fs.setDoc(R('doors', 1), door('tina', 'lydia', 'gross'))), 'gültiges Türchen 1 → erlaubt');
ok(await denied(fs.setDoc(R('doors', 1), door('lydia', 'tina', 'klein'))), 'Türchen 1 überschreiben → verweigert');
ok(await denied(fs.updateDoc(R('doors', 1), { size: 'klein' })), 'Türchen 1 ändern → verweigert');
ok(await denied(fs.deleteDoc(R('doors', 1))), 'Türchen 1 löschen (doors) → verweigert');
ok(await denied(fs.setDoc(R('doors', 2), door('lydia', 'tina', 'gross'))), 'zwei große hintereinander → verweigert');
ok(await allowed(fs.setDoc(R('doors', 2), door('lydia', 'tina', 'klein'))), 'kleines nach großem → erlaubt');
ok(await allowed(fs.getDoc(R('doors', 1))), 'lesen → erlaubt');
ok(await denied(fs.setDoc(fs.doc(raw, 'anderes', 'x'), { a: 1 })), 'fremde Collection → verweigert');
// Türchen 22 groß: Kette 3..21 mit kleinen auffüllen (Rules prüfen keine Kontingente)
for (let n = 1; n <= 21; n++) await fs.setDoc(R('test_doors', n), door('tina', 'lydia', 'klein'));
ok(await denied(fs.setDoc(R('test_doors', 22), door('tina', 'lydia', 'gross'))), 'großes in Türchen 22 → verweigert');
ok(await allowed(fs.deleteDoc(R('test_doors', 21))), 'löschen in test_doors → erlaubt');

await clearEmulator();
console.log(failures ? `\n❌ ${failures} Fehler` : '\n✅ Alle Firestore-Tests bestanden');
process.exit(failures ? 1 : 0);
