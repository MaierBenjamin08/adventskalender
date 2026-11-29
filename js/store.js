// Datenhaltung: Firestore (echt) oder localStorage (Demo, solange config.js leer ist).
// Beide Varianten haben dieselbe Schnittstelle:
//   store.subscribe(onDoors, onError) → unsubscribe     onDoors(doors: DoorRecord[] sortiert)
//   store.spin(door, date?)           → Promise<DoorRecord & { drawnByMe: boolean }>
//   store.reset()                     → nur Testmodus
// DoorRecord = { door, recipient, giver, size: 'gross'|'klein', openedAt: Date|null }

import { firebaseConfig } from '../config.js';
import { drawNext, DOORS } from './draw.js';
import { isUnlocked, now } from './dates.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
const SPIN_TIMEOUT_MS = 15000;

export class SpinError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function isFirebaseConfigured(config = firebaseConfig) {
  return !!config.apiKey && !config.apiKey.startsWith('DEIN');
}

/**
 * opts.sdk / opts.config / opts.emulator nur für Tests (Node + Firestore-Emulator).
 * Im Browser reicht createStore({ testMode }).
 */
export async function createStore({ testMode = false, config = firebaseConfig, sdk = null, emulator = null } = {}) {
  const collectionName = testMode ? 'test_doors' : 'doors';
  const store = isFirebaseConfigured(config)
    ? await createFirebaseStore(collectionName, config, sdk, emulator)
    : createLocalStore(collectionName);
  return Object.assign(store, { testMode, collectionName });
}

async function loadSdk() {
  try {
    const [app, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]);
    return { app, fs };
  } catch {
    throw new SpinError('offline', 'Firebase konnte nicht geladen werden – bist du online?');
  }
}

function checkSpinPreconditions(door, date) {
  if (!Number.isInteger(door) || door < 1 || door > DOORS) throw new SpinError('invalid', 'Dieses Türchen gibt es nicht.');
  if (!isUnlocked(door, date)) throw new SpinError('locked', 'Dieses Türchen ist noch nicht dran.');
}

function sortDoors(list) {
  return list.sort((a, b) => a.door - b.door);
}

// ---------------------------------------------------------------------------
// Firestore
// ---------------------------------------------------------------------------

async function createFirebaseStore(collectionName, config, sdk, emulator) {
  const { app, fs } = sdk || await loadSdk();
  const { initializeApp } = app;
  const { getFirestore, connectFirestoreEmulator, collection, doc, onSnapshot, runTransaction, serverTimestamp, getDoc, getDocs, writeBatch } = fs;

  // Eigener App-Name pro Store, damit Tests mehrere „Handys“ parallel simulieren können
  const db = getFirestore(initializeApp(config, `advent-${Math.random().toString(36).slice(2)}`));
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port);
  const col = collection(db, collectionName);
  const ref = (n) => doc(db, collectionName, String(n));

  const toRecord = (snap) => {
    // 'estimate': eigene, noch nicht bestätigte Schreibvorgänge haben sofort eine Uhrzeit
    const d = snap.data({ serverTimestamps: 'estimate' });
    return { door: Number(snap.id), recipient: d.recipient, giver: d.giver, size: d.size, openedAt: d.openedAt?.toDate?.() ?? null };
  };

  function friendlyError(e) {
    if (e instanceof SpinError) return e;
    switch (e?.code) {
      case 'unavailable':
      case 'deadline-exceeded':
      case 'failed-precondition':
        return new SpinError('offline', 'Keine Verbindung zum Weihnachtsmann-Server 📡 – bitte gleich nochmal versuchen.');
      case 'permission-denied':
        return new SpinError('denied', 'Firestore hat das Speichern abgelehnt. Sind die Security Rules eingetragen?');
      default:
        return new SpinError('unknown', 'Da ist was schiefgelaufen: ' + (e?.message || e));
    }
  }

  async function existingRecord(door) {
    try {
      const s = await getDoc(ref(door));
      return s.exists() ? { ...toRecord(s), drawnByMe: false } : null;
    } catch { return null; }
  }

  return {
    mode: 'firebase',

    subscribe(onDoors, onError) {
      return onSnapshot(col,
        (qs) => onDoors(sortDoors(qs.docs.map(toRecord))),
        (e) => onError?.(friendlyError(e)));
    },

    // Ziehen + Speichern in EINER Transaktion. Firestore-Transaktionen sind optimistisch:
    // ändert sich eines der gelesenen Dokumente vor dem Commit (anderes Handy war schneller),
    // wird die Funktion automatisch neu ausgeführt – sie sieht dann Türchen N als vorhanden
    // und gibt dessen Ergebnis zurück, statt neu zu ziehen.
    async spin(door, date = now()) {
      checkSpinPreconditions(door, date);
      if (globalThis.navigator?.onLine === false) throw friendlyError({ code: 'unavailable' });

      const refs = Array.from({ length: door }, (_, i) => ref(i + 1));
      const txn = runTransaction(db, async (tx) => {
        // Transaktionen erlauben keine Queries → Türchen 1..N einzeln lesen (alle Reads vor dem Write).
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));
        const target = snaps[door - 1];
        if (target.exists()) return { ...toRecord(target), drawnByMe: false };

        const history = snaps.slice(0, -1).map((s, i) => {
          if (!s.exists()) throw new SpinError('order', `Erst Türchen ${i + 1} öffnen!`);
          const { recipient, giver, size } = s.data();
          return { recipient, giver, size };
        });
        const result = drawNext(history); // Ziehung mit Machbarkeitsprüfung, s. draw.js
        tx.set(refs[door - 1], { ...result, openedAt: serverTimestamp() });
        return { door, ...result, openedAt: new Date(), drawnByMe: true };
      });

      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new SpinError('offline', 'Der Server antwortet nicht 🐌 – bitte gleich nochmal versuchen.')), SPIN_TIMEOUT_MS);
      });
      try {
        return await Promise.race([txn, timeout]);
      } catch (e) {
        // Rules lehnen „create“ ab, wenn das Dokument inzwischen existiert → dann einfach anzeigen
        if (e?.code === 'permission-denied') {
          const existing = await existingRecord(door);
          if (existing) return existing;
        }
        throw friendlyError(e);
      } finally {
        clearTimeout(timer);
      }
    },

    async reset() {
      if (collectionName !== 'test_doors') throw new Error('Zurücksetzen nur im Testmodus!');
      try {
        const qs = await getDocs(col);
        const batch = writeBatch(db);
        qs.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      } catch (e) { throw friendlyError(e); }
    },
  };
}

// ---------------------------------------------------------------------------
// Lokaler Demo-Modus (localStorage) – zum Ausprobieren ohne Firebase.
// Sync nur zwischen Tabs desselben Browsers (storage-Event).
// ---------------------------------------------------------------------------

function createLocalStore(collectionName) {
  const key = `advent.local.${collectionName}`;
  const listeners = new Set();
  const read = () => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  const records = () => sortDoors(Object.entries(read()).map(([id, d]) =>
    ({ door: Number(id), ...d, openedAt: d.openedAt ? new Date(d.openedAt) : null })));
  const emit = () => { const r = records(); listeners.forEach((fn) => fn(r)); };
  window.addEventListener('storage', (e) => { if (e.key === key) emit(); });

  return {
    mode: 'local',

    subscribe(onDoors) {
      listeners.add(onDoors);
      onDoors(records());
      return () => listeners.delete(onDoors);
    },

    async spin(door, date = now()) {
      checkSpinPreconditions(door, date);
      await new Promise((r) => setTimeout(r, 250)); // Netzwerk-Gefühl
      const data = read();
      if (data[door]) { emit(); return { ...records().find((d) => d.door === door), drawnByMe: false }; }
      const history = [];
      for (let i = 1; i < door; i++) {
        if (!data[i]) throw new SpinError('order', `Erst Türchen ${i} öffnen!`);
        const { recipient, giver, size } = data[i];
        history.push({ recipient, giver, size });
      }
      const result = drawNext(history);
      const openedAt = new Date();
      data[door] = { ...result, openedAt: openedAt.toISOString() };
      localStorage.setItem(key, JSON.stringify(data));
      emit();
      return { door, ...result, openedAt, drawnByMe: true };
    },

    async reset() {
      if (collectionName !== 'test_doors') throw new Error('Zurücksetzen nur im Testmodus!');
      localStorage.removeItem(key);
      emit();
    },
  };
}
