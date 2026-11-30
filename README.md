# WG-Adventskalender 2026 🎄

- **Kalender:** <https://maierbenjamin08.github.io/adventskalender/>
- **Testmodus:** <https://maierbenjamin08.github.io/adventskalender/?test=1> (schreibt nur in `test_doors`)

Adventskalender-Web-App für Tina, Lydia und Benjamin. Vom 1. bis 24.12.2026 lost ein Spielautomat jeden Tag aus,
**wer** ein Geschenk öffnen darf, **von wem** es ist und ob es ein **großes oder kleines** ist.
Alle Handys sehen live denselben Stand (Firebase Firestore).

Reines HTML/CSS/JS ohne Build-Schritt, läuft auf GitHub Pages.

---

## Schnellstart (ohne Firebase)

1. Ordner in VS Code öffnen, `index.html` mit **Live Server** starten.
2. Solange `config.js` noch die Platzhalter enthält, läuft die App im **Demo-Modus**:
   Türchen werden nur im localStorage dieses Browsers gespeichert.
3. Zum Ausprobieren vor dem 1.12.: `…/index.html?test=1` öffnen (siehe [Testmodus](#testmodus)).

---

## 1. Firebase einrichten

1. Auf <https://console.firebase.google.com> **Projekt hinzufügen** (Name z. B. `wg-adventskalender`).
   Google Analytics wird nicht gebraucht. Der kostenlose **Spark-Tarif** reicht locker
   (pro Drehung ca. 25 Lesezugriffe, das Limit liegt bei 50.000 pro Tag).
2. Links **Build → Firestore Database → Datenbank erstellen**
   - Standort: `europe-west3 (Frankfurt)`. Der Standort lässt sich später nicht mehr ändern.
   - Modus: **Produktionsmodus** (die passenden Regeln kommen im nächsten Schritt).
3. In Firestore den Tab **Regeln** öffnen, den Inhalt durch den kompletten Inhalt von
   [`firestore.rules`](firestore.rules) ersetzen und **Veröffentlichen** klicken.
4. **Projekteinstellungen** (Zahnrad) → **Allgemein** → unten bei „Meine Apps“ das Web-Symbol `</>` wählen,
   einen Namen vergeben (Firebase Hosting **nicht** aktivieren) und **App registrieren**.
5. Das angezeigte `firebaseConfig`-Objekt in [`config.js`](config.js) übernehmen
   (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

Ein Login ist nicht nötig. Die Web-Config ist kein Geheimnis und darf öffentlich im Repo stehen,
geschützt wird über die Rules.

**Was die Rules erlauben**

| Collection   | Lesen | Anlegen | Ändern | Löschen |
|--------------|-------|---------|--------|---------|
| `doors`      | ✅    | nur wenn noch nicht vorhanden, Türchen 1–24, Vorgänger existiert, gültige Daten, Serverzeit | ❌ | ❌ |
| `test_doors` | ✅    | wie oben | ❌ | ✅ (zum Zurücksetzen) |

Zusätzlich lehnen die Rules große Geschenke nach Türchen 21 und zwei große hintereinander ab.

> **Notfall:** Ist in `doors` etwas schiefgelaufen, kannst du ein Dokument in der Firebase-Konsole
> unter *Firestore Database → Daten* von Hand löschen. Die Konsole ist von den Rules nicht betroffen.

---

## 2. Auf GitHub Pages veröffentlichen

1. Neues GitHub-Repository anlegen (öffentlich, wenn Pages kostenlos sein soll), dann:
   ```bash
   git init
   git add .
   git commit -m "Adventskalender"
   git branch -M main
   git remote add origin https://github.com/<dein-name>/<repo>.git
   git push -u origin main
   ```
   `node_modules/` wird durch `.gitignore` nicht hochgeladen.
2. Im Repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   Branch `main`, Ordner `/ (root)` → **Save**.
3. Nach ein bis zwei Minuten läuft die App unter `https://<dein-name>.github.io/<repo>/`.
4. Link an Tina und Lydia schicken, am besten zum Home-Bildschirm hinzufügen
   (iPhone: Teilen → „Zum Home-Bildschirm“; Android: Menü → „App installieren“ bzw. „Zum Startbildschirm“).

Optional, aber sinnvoll: In der [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
den „Browser key“ des Projekts auf **HTTP-Referrer** beschränken
(`https://<dein-name>.github.io/*` und für lokale Tests `http://127.0.0.1:5500/*`).

---

## Testmodus

Erreichbar über **`?test=1`** an der URL, z. B. `https://<dein-name>.github.io/<repo>/?test=1`.

- Ein rot gestreiftes Banner **TESTMODUS** und ein roter Rahmen zeigen, dass du im Testmodus bist.
- Er schreibt nur in die Collection **`test_doors`**. Die echten Türchen in `doors` bleiben unberührt.
- **Datum:** Mit dem Datumswähler simulierst du einen beliebigen Tag. Freischaltung, Kerzen, Countdown
  und das Lied des Tages richten sich danach. „echtes Datum“ schaltet die Simulation wieder ab.
- **Zurücksetzen** löscht alle Test-Türchen.
- **Wetter** (echt / kein / leichter / starker Schnee) und **Tageszeit** (echt / Tag / Abend) lassen sich vorgeben.
- **Schütteln ❄️** löst den Schneesturm aus, ohne dass du das Handy schütteln musst.
- Mit zwei Handys im Testmodus kannst du Live-Sync und gleichzeitiges Drehen ausprobieren.

Ohne `?test=1` wird ein simuliertes Datum ignoriert. Die normale Seite nutzt immer die echte Gerätezeit.

---

## Fotos

Quadratische Fotos (z. B. 400 × 400 px) unter diesen Namen ablegen:

```
img/tina.jpg   img/lydia.jpg   img/benjamin.jpg
```

Fehlt ein Foto, erscheinen stattdessen die Initialen im Kreis. Die Weihnachtsmütze wird automatisch darübergelegt.

---

## Wie die Auslosung funktioniert

- Jede Person bekommt von jeder der beiden anderen **3 kleine + 1 großes** Geschenk (8 pro Person, 24 insgesamt).
- Große Geschenke gibt es nur in Türchen 1–21 und nie zwei hintereinander.
- Nach jedem Türchen liegen höchstens 2 Geschenke zwischen der Person mit den meisten und der mit den wenigsten.
  Niemand wird öfter als 2× direkt hintereinander gezogen.
- Gezogen wird erst beim Drehen, es gibt keinen festen Plan vorab. Zur Wahl stehen nur Kombinationen, nach denen
  sich der Rest der Saison noch regelkonform füllen lässt. Das prüft eine Tiefensuche mit Memoisierung in
  [`js/draw.js`](js/draw.js), deshalb gibt es nie eine Sackgasse.
- Gezogen und gespeichert wird in einer **Firestore-Transaktion**. Drehen zwei Handys gleichzeitig,
  zählt nur eine Ziehung, das andere Handy zeigt dasselbe Ergebnis.
- Türchen werden der Reihe nach geöffnet. Verpasste Türchen lassen sich jederzeit nachholen, auch nach dem 24.12.

---

## Extras

- **Live-Ziehung:** Dreht jemand, laufen Walze und Enthüllung auf allen gerade geöffneten Geräten mit
  (Kennzeichnung „● LIVE“). Das gilt nur für frisch geöffnete Türchen und nur, wenn die Seite im Vordergrund ist.
  Sonst erscheint wie bisher ein Hinweis mit „Ansehen“.
- **Echter Schnee:** Die Schneemenge richtet sich nach dem aktuellen Wetter in **Regensburg**
  ([Open-Meteo](https://open-meteo.com), ohne API-Schlüssel, alle 15 Minuten). Unter dem Countdown steht das Wetter.
- **Schneekugel:** Handy schütteln, dann gibt es Schneesturm mit Windgeräusch. Das iPhone fragt beim ersten
  Antippen einmal nach der Bewegungs-Erlaubnis. Das funktioniert nur über HTTPS, also auf GitHub Pages
  und nicht über die IP von Live Server.
- **Rentierschlitten:** 5× schnell auf Türchen 24 tippen 🦌
- **Kerzenmodus:** Von 16:30 bis 7:00 Uhr wird die Seite wärmer und dunkler, mit flackerndem Kerzenlicht.
- **Meme bei großen Geschenken:** Bei einer frischen Ziehung (eigenes Handy und live) erscheint nach dem Öffnen
  der Box zuerst ein überraschtes Tier mit Bass-Schlag, danach „GROSSES GESCHENK!“. Das n-te große Geschenk
  bekommt Bild n, so sehen alle Geräte dasselbe. Bei „Nochmal ansehen“ gibt es kein Meme.

### Bildquellen (Memes)

Alle Fotos stammen von Wikimedia Commons, sind gemeinfrei oder CC0 (keine Namensnennung nötig) und wurden
für die App zugeschnitten und verkleinert (`img/memes/`).

| Bild | Quelle | Urheber | Lizenz |
|---|---|---|---|
| Katze | [Shocked tortoiseshell cat in somerset](https://commons.wikimedia.org/wiki/File:Shocked_tortoiseshell_cat_in_somerset.jpg) | Jinyu26 | CC0 |
| Seehund | [WHATTTTT?!](https://commons.wikimedia.org/wiki/File:WHATTTTT%3F!_(16851828572).jpg) | U.S. Geological Survey | Public Domain |
| Alpaka | [Calico brown and white alpaca](https://commons.wikimedia.org/wiki/File:Calico_brown_and_white_alpaca_at_Cougar_Mountain_Zoological_Park.jpg) | Dcoetzee | CC0 |
| Waschbär | [Raccoon face close up](https://commons.wikimedia.org/wiki/File:Raccoon_face_close_up_procyon_lotor.jpg) | Bill Buchanan, U.S. Fish and Wildlife Service | Public Domain |
| Lemur | [Look in my eyes](https://commons.wikimedia.org/wiki/File:Look_in_my_eyes_(25419442300).jpg) | Mathias Appel | CC0 |
| Eulen | [Baby burrowing owls!](https://commons.wikimedia.org/wiki/File:Baby_burrowing_owls!.Jpg) | Katie McVey, U.S. Fish and Wildlife Service | Public Domain |

## Musik

- Jeden Tag ein anderes gemeinfreies Weihnachtslied (1.–24.12. = Lied Nr. 1–24), live mit der Web Audio API
  als Spieluhr synthetisiert. Es werden keine Audiodateien geladen.
- Die Melodien stehen in [`js/songs.js`](js/songs.js) in einem lesbaren Format. Ein falscher Ton ist schnell
  korrigiert (Formatbeschreibung oben in der Datei). Die Begleitung wird automatisch erzeugt.
- Der Musik-Knopf oben rechts schaltet **allen** Ton an oder aus und merkt sich die Einstellung.
- Browser erlauben Ton erst nach einem Antippen. Deshalb gibt es den Start-Screen „Tippen zum Starten“.
- Alle 24 Lieder kannst du im Testmodus über den Datumswähler durchhören.

---

## Dateistruktur

```
index.html            Seite
config.js             Firebase-Konfiguration (hier eintragen)
firestore.rules       Security Rules (in die Firebase-Konsole kopieren)
css/style.css         Gestaltung
img/                  Fotos (tina.jpg, lydia.jpg, benjamin.jpg), img/memes/ für die Memes
js/
  main.js             Start, Live-Sync, Spin-Ablauf, Testmodus
  draw.js             Auslosung + Machbarkeitsprüfung
  store.js            Firestore (Transaktion, onSnapshot) bzw. Demo-Speicher
  dates.js            Freischaltung, Adventskerzen, Countdown, simuliertes Datum
  ui.js               Türchen, Rangliste, Verlauf, Sprüche, Toasts
  slot.js             Spielautomat, Enthüllung, Konfetti
  people.js           Namen, Farben, Avatare, Mütze
  snow.js             Schnee (Stärke + Sturm)
  weather.js          Wetter Regensburg → Schneemenge
  fun.js              Schütteln, Rentierschlitten
  evening.js          Kerzenmodus
  memes.js            Meme-Zuordnung für große Geschenke
  music.js            Noten, automatische Begleitung, Lied des Tages
  songs.js            Die 24 Lieder
  audio.js            Klang-Engine (Spieluhr, Trommelwirbel, Fanfaren)
test/
  test-draw.mjs       10.000 simulierte Saisons (Node)
  test-draw.html      dasselbe im Browser
  test-songs.mjs      Prüft alle Lieder
  test-firestore.mjs  Rules + Transaktionen gegen den Firestore-Emulator
  test-firebase.html  Manueller Test gegen test_doors im Browser
firebase.json         Nur für den Emulator-Test
package.json          Nur für die Tests (die App selbst braucht kein npm)
```

---

## Tests

```bash
npm test                  # Auslosung (10.000 Saisons) + alle Lieder – braucht nur Node
npm install               # einmalig für den Emulator-Test
npm run test:firestore    # Rules & Transaktionen im Firestore-Emulator (braucht Java)
```

`test:firestore` lädt die Firebase-CLI per `npx` samt passendem Node 22. Der erste Start dauert deshalb etwas.

Den Algorithmus kannst du auch im Browser testen: `test/test-draw.html` über Live Server öffnen.
