// Firebase-Konfiguration – aus der Firebase-Konsole kopieren:
// Projekteinstellungen → Allgemein → „Meine Apps“ → Web-App → SDK-Konfiguration (Option „Config“).
//
// Solange hier noch die Platzhalter stehen, läuft die App im lokalen Demo-Modus
// (Speicher nur in diesem Browser, kein Sync zwischen Handys).
// Die Werte sind nicht geheim – Firebase-Web-Configs sind öffentlich, geschützt wird über firestore.rules.

export const firebaseConfig = {
  apiKey: 'AIzaSyCkjYK3MivPkYPhAbfgAIgo4EhmT3Omhms',
  authDomain: 'wg-adventskalender.firebaseapp.com',
  projectId: 'wg-adventskalender',
  storageBucket: 'wg-adventskalender.firebasestorage.app',
  messagingSenderId: '422039122743',
  appId: '1:422039122743:web:5d24859145f4311758e0b2',
};
