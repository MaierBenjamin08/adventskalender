# Projekt: WG-Adventskalender 2026 (Web-App)

Baue eine weihnachtliche Adventskalender-Web-App für unsere 3er-WG (Tina, Lydia, Benjamin).
Vom 1.12. bis 24.12.2026 wird jeden Tag per Spielautomat ausgelost, wer ein Geschenk öffnen darf,
von wem es ist und ob es ein großes oder kleines Geschenk ist. Die Geschenke sind schon gekauft und
verpackt – die App bestimmt nur, WER WANN WELCHES (groß/klein, von wem) öffnet.

Ich studiere KI, also erklär nicht jede Zeile – kurze Kommentare an den wichtigen Stellen reichen
(v. a. beim Auslosungs-Algorithmus und bei der Firebase-Logik).

## Tech-Stack
- Reines HTML, CSS, JavaScript (ES-Module), kein Build-Schritt, kein Framework.
- Muss auf **GitHub Pages** laufen (statisch).
- Gemeinsamer Zustand über **Firebase Firestore** (Gratis-Tarif „Spark“), Firebase JS SDK (modular) per CDN.
- Firebase-Konfiguration in eigener Datei `config.js`, damit ich sie leicht eintragen kann.
- Mobile first (wird fast nur am Handy genutzt), aber auch am Laptop schön.
- Ich teste lokal mit der VS-Code-Extension „Live Server“.

## Geschenk-Regeln (wichtigster Teil!)
- 3 Personen, 24 Türchen = 24 Geschenke.
- Jede Person bekommt von JEDER der beiden anderen Personen genau **3 kleine + 1 großes** Geschenk
  → jede Person bekommt genau 8 Geschenke (6 klein, 2 groß). Insgesamt 6 große, 18 kleine.
- Niemand beschenkt sich selbst.
- Alle 6 großen Geschenke liegen in den Türchen **1–21** (danach ist keiner mehr in der Wohnung).
- **Nie zwei große Geschenke in direkt aufeinanderfolgenden Türchen.**
- Die Auslosung soll sich wirklich zufällig anfühlen, aber:
  - Der Abstand zwischen der Person mit den meisten und der mit den wenigsten erhaltenen Geschenken
    soll nach jedem Türchen höchstens 2 betragen (damit nicht jemand alles am Ende bekommt).
  - Dieselbe Person soll nicht öfter als 2× direkt hintereinander gezogen werden.
- Umsetzung: **Ziehung zum Zeitpunkt des Drehens** (nicht vorab fester Plan). Beim Drehen wird aus allen
  gültigen Kombinationen (Empfänger, Schenker, groß/klein) zufällig gewählt – aber nur aus solchen, nach
  denen sich die restlichen Türchen noch regelkonform füllen lassen (Machbarkeitsprüfung per
  Backtracking/DFS über die verbleibenden Kontingente). Es darf nie in eine Sackgasse laufen.
- Schreib dafür eine kleine Testdatei (z. B. `test-draw.html` oder Node-Skript), die 10.000 komplette
  Saisons simuliert und prüft, dass alle Regeln immer eingehalten werden.

## Öffnen-Regeln
- Türchen N ist ab dem N.12.2026, 00:00 Uhr (Gerätezeit, Europe/Berlin) freigeschaltet. Kein Öffnen im Voraus.
- Pro Türchen kann **genau einmal insgesamt** gedreht werden – egal von welchem Handy. Danach steht das
  Ergebnis für alle fest und ist überall gleich sichtbar.
- Verpasste Türchen können **beliebig später nachgeholt werden, auch nach dem 24.12.** Man darf also an
  einem Tag mehrere Türchen öffnen (alle bis einschließlich heute).
- Türchen werden in Reihenfolge geöffnet: Man kann immer nur das älteste noch ungeöffnete Türchen drehen
  (damit die Regeln „große bis 21“ und „nicht zwei große hintereinander“ sauber funktionieren).
- Gleichzeitiges Drehen auf zwei Handys: per **Firestore-Transaktion** absichern – nur eine Ziehung zählt,
  das andere Handy zeigt einfach das gespeicherte Ergebnis.
- Ablauf beim Drehen: Erst Ergebnis per Transaktion ziehen und speichern, dann die Animation abspielen,
  die auf genau dieses Ergebnis ausläuft. Bei Netzwerkfehler freundliche Fehlermeldung.
- Live-Sync: Alle Handys aktualisieren sich automatisch (onSnapshot), wenn jemand ein Türchen öffnet.
- Kein Schutz gegen Datum-Verstellen nötig, wir vertrauen uns.

## Firestore
- Collection `doors` (Dokument-ID = Türchennummer) mit: recipient, giver, size ("gross"/"klein"), openedAt.
- Security Rules mitliefern: Lesen erlaubt, Anlegen nur wenn das Dokument noch nicht existiert,
  kein Ändern/Löschen. Für den Testmodus eigene Collection `test_doors`, dort Löschen erlaubt.

## Testmodus (wichtig, heute ist erst der 29.11.)
- Versteckt erreichbar, z. B. über `?test=1` in der URL.
- Datum simulieren (Datumswähler), alles zurücksetzen, schreibt nur in `test_doors`.
- Deutlich sichtbares Banner „TESTMODUS“, damit man es nicht verwechselt.

## Auslosung & Animation
- Spielautomat-Walze: Fotos/Namen rattern durch, werden langsamer, bleiben beim Empfänger stehen.
- Danach spannende Enthüllung nacheinander: **wer** bekommt es → **von wem** → **GROSSES oder kleines Geschenk**
  (großes Geschenk mit extra großer Animation).
- Zum Schluss Konfetti (z. B. canvas-confetti per CDN).
- Gewinner-Foto mit Weihnachtsmütze: Fotos liegen in `img/tina.jpg`, `img/lydia.jpg`, `img/benjamin.jpg`,
  die Mütze als SVG drübergelegt. Fallback, solange Fotos fehlen: Initialen im Kreis.
- Ergebnis eines bereits geöffneten Türchens kann man jederzeit wieder antippen und ansehen.

## Gesperrte Türchen
- Antippen eines noch nicht freigeschalteten Türchens: Türchen wackelt + zufälliger frecher/lustiger Spruch
  aus einer Liste von ~15 Sprüchen (ohne Namen), z. B. „Nicht schummeln!“, „Der Weihnachtsmann sieht alles 👀“.

## Musik (Web Audio API, selbst erzeugt, keine MP3s)
- Melodien selbst synthetisieren (Spieluhr-/Glockenklang), nur gemeinfreie traditionelle Weihnachtslieder
  (z. B. Jingle Bells, Stille Nacht, O Tannenbaum, Alle Jahre wieder, Kling Glöckchen, O du fröhliche,
  We Wish You a Merry Christmas, Deck the Halls, Joy to the World, The First Noel, Tochter Zion, …).
- **Jeden Tag ein anderes Lied** (24 verschiedene, abhängig vom aktuellen Datum), läuft dauerhaft in Schleife.
- Browser blockieren Autoplay → beim ersten Besuch schöner Start-Screen „Tippen zum Starten 🎄“.
- Beim Drehen: Hintergrundmusik ausblenden, kurzer Trommelwirbel / Spannungs-Sound, bei der Enthüllung eine
  kleine Fanfare, danach Melodie wieder einblenden.
- Musik-an/aus-Knopf, Einstellung in localStorage merken.

## Atmosphäre
- Fallender Schnee (Canvas, performant am Handy).
- Countdown bis Heiligabend (24.12.).
- 4 Adventskerzen, die je nach Adventssonntag brennen (automatisch berechnen; 2026: 29.11., 6.12., 13.12., 20.12.).
- 24 Türchen im Raster, geöffnete Türchen sehen anders aus (z. B. aufgeklappt mit Mini-Foto des Empfängers),
  das aktuell drehbare Türchen hebt sich deutlich hervor (z. B. leuchtet/pulsiert).
- Design überlasse ich dir: soll richtig schön weihnachtlich und hochwertig aussehen, nicht kitschig-billig.
  Animationen flüssig; prefers-reduced-motion respektieren.

## Übersicht / Rangliste
- Pro Person: Anzahl erhaltener großer und kleiner Geschenke (z. B. „🎁 1/2 groß · 🎀 3/6 klein“) mit Fortschrittsbalken.
- Verlauf: Liste aller geöffneten Türchen mit Türchennummer, Datum/Uhrzeit, Empfänger, Schenker, groß/klein.
- Optional: wie viele Geschenke jede Person schon verschenkt hat.

## Lieferumfang
- Saubere Dateistruktur (index.html, css/, js/, img/, config.js, firestore.rules, Testdatei).
- `README.md` mit kurzer Anleitung: Firebase-Projekt anlegen, Firestore aktivieren, Rules einfügen,
  Config eintragen, auf GitHub Pages veröffentlichen, Testmodus benutzen.

## Vorgehen
Schlag mir zuerst kurz die Dateistruktur und den Auslosungs-Algorithmus vor und warte auf mein Okay.
Dann setz es Schritt für Schritt um: zuerst Auslosungslogik + Test, dann Firebase, dann UI/Animationen, dann Musik.
