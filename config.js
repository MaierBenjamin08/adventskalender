// Firebase-Konfiguration – aus der Firebase-Konsole kopieren:
// Projekteinstellungen → Allgemein → „Meine Apps“ → Web-App → SDK-Konfiguration (Option „Config“).
//
// Solange hier noch die Platzhalter stehen, läuft die App im lokalen Demo-Modus
// (Speicher nur in diesem Browser, kein Sync zwischen Handys).
// Die Werte sind nicht geheim – Firebase-Web-Configs sind öffentlich, geschützt wird über firestore.rules.

export const firebaseConfig = {
  apiKey: 'DEIN_API_KEY',
  authDomain: 'DEIN_PROJEKT.firebaseapp.com',
  projectId: 'DEIN_PROJEKT',
  storageBucket: 'DEIN_PROJEKT.firebasestorage.app',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000',
};
