// 24 gemeinfreie Weihnachtslieder – eins pro Adventstag (Index = Tag - 1).
//
// Format von `notes`: Leerzeichen-getrennte Töne „Name[Vorzeichen]Oktave[:Dauer]“,
//   Dauer in Vierteln (Standard 1), z. B. „F#4:1.5“ = punktierte Viertel, „R:.5“ = Achtelpause.
//   „|“ sind nur Taktstriche zur Orientierung. Die Oktavlage wird beim Abspielen automatisch
//   in den Spieluhr-Bereich verschoben; die Begleitung (Bass + Akkord) wird automatisch erzeugt.
// meter = Viertel pro Takt (6/8 → 3), pickup = Auftakt in Vierteln, key = Tonart für die Begleitung.
//
// Quellen: Melodien ohne „own“-Markierung aus den LilyPond-Notensätzen der jeweiligen
// Wikipedia-Artikel (de/en), automatisch konvertiert. „own: true“ = selbst transkribiert.

export const SONGS = [
  { day: 1, title: "Macht hoch die Tür", bpm: 112, meter: 3, pickup: 1, key: 'G',
    notes: 'B4 | D5:2 C5 | B4:2 A4 | G4 A4 B4 | A4:2 D5 | C5:2 C5 | B4:2 B4 | A4 G4 A4 | G4:2 B4 | A4:2 A4 | B4 C#5 D5 | D5 E5 C#5 | D5:2 A4 | B4:2 A4 | B4 C#5 D5 | D5 E5 C#5 | D5:2 D5 | E5:2 D5 | E5:2 D5 | E5 D5 C5 | B4:2 D5 | E5:2 D5 | E5:2 D5 | E5 D5 C5 | B4:2 D5 | G4:2 G4 | C5:2 B4 | A4:5 D5 | C5:2 B4 | A4 G4 A4 | G4:5' },
  { day: 2, title: "Kling, Glöckchen", bpm: 96, meter: 2, key: 'F',
    notes: 'C5 A4:.5 Bb4:.5 | C5:.25 D5:.25 C5:.25 D5:.25 C5 | Bb4 G4:.5 C5:.5 | A4:2 | G4:.5 G4:.5 A4:.5 F4:.5 | A4 G4 | Bb4:.5 Bb4:.5 C5:.5 G4:.5 | Bb4 A4 | G4:.5 G4:.5 A4:.5 B4:.5 | C5 G4 | A4:.5 D5:.5 C5:.5 B4:.5 | D5 C5 | C5 A4:.5 Bb4:.5 | C5:.25 D5:.25 C5:.25 D5:.25 C5 | Bb4 G4:.5 C5:.5 | A4:2' },
  { day: 3, title: "Jingle Bells", bpm: 132, meter: 4, key: 'C', own: true,
    notes: 'G3 E4 D4 C4 | G3:3 G3:.5 G3:.5 | G3 E4 D4 C4 | A3:4 | A3 F4 E4 D4 | B3:4 | G4 G4 F4 D4 | E4:4 | G3 E4 D4 C4 | G3:4 | G3 E4 D4 C4 | A3:3 A3 | A3 F4 E4 D4 | G4 G4 G4 G4 | A4 G4 F4 D4 | C4:4 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4' },
  { day: 4, title: "Leise rieselt der Schnee", bpm: 84, meter: 3, key: 'G',
    notes: 'B4 B4:.5 A4:.5 B4:.5 A4:.5 | G4:2.5 R:.5 | G4 E4:.5 G4:.5 F#4:.5 E4:.5 | D4:2.5 R:.5 | A4:.5 Ab4:.5 A4:.5 C5:.5 B4:.5 A4:.5 | G4:2.5 R:.5 | A4:.75 E4:.25 E4:.5 F#4:.5 E4:.5 F#4:.5 | G4:2.5 R:.5' },
  { day: 5, title: "Deck the Halls", bpm: 120, meter: 4, key: 'C', own: true,
    notes: 'G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 | G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 | D4:1.5 E4:.5 F4 D4 | E4:1.5 F4:.5 G4 D4 | E4:.5 F#4:.5 G4 A4:.5 B4:.5 C5 | B4 A4 G4:2 | G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4 D4 C4:2' },
  { day: 6, title: "Lasst uns froh und munter sein", bpm: 128, meter: 4, key: 'C',
    notes: 'G4 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 E4 E4 R | F4 F4 F4:.5 G4:.5 F4:.5 E4:.5 | D4 D4 D4 R | C4 D4 E4 F4 | G4:.5 A4:.5 G4:.5 A4:.5 G4 R | C5 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 D4 G4 R | C5 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 D4 C4 R' },
  { day: 7, title: "Schneeflöckchen, Weißröckchen", bpm: 112, meter: 3, pickup: 1, key: 'C',
    notes: 'E4:.5 F4:.5 | G4 G4 A4 | D4 D4 D4:.5 E4:.5 | F4 F4 G4 | E4:2 E4:.5 F4:.5 | G4 G4 C5 | B4 A4 G4:.5 F4:.5 | E4 F4 D4 | C4:2' },
  { day: 8, title: "Away in a Manger", bpm: 92, meter: 3, pickup: 1, key: 'F',
    notes: 'C5 | C5:1.5 Bb4:.5 A4 | A4:1.5 G4:.5 F4 | F4 E4 D4 | C4:2 C4 | C4:1.5 D4:.5 C4 | C4 G4 E4 | D4 C4 F4 | A4:2 C5 | C5:1.5 Bb4:.5 A4 | A4:1.5 G4:.5 F4 | F4 E4 D4 | C4:2 C4 | Bb4:1.5 A4:.5 G4 | A4 G4 F4 | G4 D4 E4 | F4:2' },
  { day: 9, title: "Es ist ein Ros entsprungen", bpm: 84, meter: 4, pickup: 2, key: 'F',
    notes: 'C5:2 | C5 C5 D5 C5 | C5:2 A4:2 | Bb4:2 A4 G4:2 F4:2 E4 | F4:2 C5:2 | C5 C5 D5 C5 | C5:2 A4:2 | Bb4:2 A4 G4:2 F4:2 E4 | F4:2 R A4 | G4 E4 F4 D4 | C4:2 R C5 | C5 C5 D5 C5 | C5:2 A4:2 | Bb4:2 A4 G4:2 F4:2 E4 | F4:2' },
  { day: 10, title: "Morgen kommt der Weihnachtsmann", bpm: 108, meter: 4, key: 'D',
    notes: 'D4 D4 A4 A4 | B4 B4 A4:2 | G4 G4 F#4 F#4 | E4:2 D4:2 | A4 A4 G4 G4 | F#4 F#4 E4:2 | A4 A4 G4 G4 | F#4 F#4 E4:2 | D4 D4 A4 A4 | B4 B4 A4:2 | G4 G4 F#4 F#4 | E4:2 D4:2' },
  { day: 11, title: "Good King Wenceslas", bpm: 112, meter: 4, key: 'C', own: true,
    notes: 'C4 C4 C4 D4 | C4 C4 G3:2 | A3 G3 A3 B3 | C4:2 C4:2 | C4 C4 C4 D4 | C4 C4 G3:2 | A3 G3 A3 B3 | C4:2 C4:2 | G4 F4 E4 D4 | E4 D4 C4:2 | A3 G3 A3 B3 | C4:2 C4:2 | G3 G3 A3 B3 | C4 C4 D4:2 | G4 F4 E4 D4 | C4:2 F4:2 | C4:4' },
  { day: 12, title: "Ihr Kinderlein, kommet", bpm: 92, meter: 2, pickup: 0.5, key: 'D',
    notes: 'A4:.5 | A4 F#4:.5 A4:.5 | A4 F#4:.5 A4:.5 | G4 E4:.5 G4:.5 | F#4 R:.5 A4:.5 | A4 F#4:.5 A4:.5 | A4 F#4:.5 A4:.5 | G4 E4:.5 G4:.5 | F#4 R:.5 F#4:.5 | E4 E4:.5 E4:.5 | G4 G4:.5 G4:.5 | F#4 F#4:.5 F#4:.5 | B4 R:.5 B4:.5 | A4 A4:.5 A4:.5 | D5 A4:.5 F#4:.5 | G4 E4:.5 C#4:.5 | D4:1.5' },
  { day: 13, title: "The First Noel", bpm: 100, meter: 3, pickup: 1, key: 'C', own: true,
    notes: 'E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4 A4 B4 | C5 G4 F4 | E4:2 E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4 A4 B4 | C5 G4 F4 | E4:2 E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 C5:.5 B4:.5 | A4:2 A4 | G4:2 C5 | B4 A4 G4 | A4 B4 C5 | G4 F4 E4 | E4:2' },
  { day: 14, title: "Süßer die Glocken nie klingen", bpm: 92, meter: 3, key: 'F',
    notes: 'A4:.75 A4:.25 A4:.5 A4:.5 G4:.5 A4:.5 | C5 Bb4:.5 G4:1.5 | G4:.75 G4:.25 G4:.5 G4:.5 F4:.5 G4:.5 | A4:2.5 R:.5 | C5:.75 C5:.25 C5:.5 C5:.5 A4:.5 F4:.5 | F5 D5:.5 D5:1.5 | C5:.75 D5:.25 C5:.5 C5:.5 Bb4:.5 G4:.5 | F4:2.5 R:.5 | G4:.75 G4:.25 Bb4:.5 A4:.5 A4:.5 C5:.5 | C5:.75 Bb4:.25 A4:.5 G4:1.5 | G4:.75 G4:.25 Bb4:.5 A4:.5 A4:.5 C5:.5 | C5:.75 Bb4:.25 A4:.5 G4:1.5 | C5:.75 Bb4:.25 A4:.5 A4:.5 G4:.5 F4:.5 | F5:1.5 D5:1.5 | C5:.75 D5:.25 C5:.5 C5:.5 Bb4:.5 G4:.5 | F4:2.5 R:.5' },
  { day: 15, title: "We Wish You a Merry Christmas", bpm: 138, meter: 3, pickup: 1, key: 'C', own: true,
    notes: 'G4 | C5 C5:.5 D5:.5 C5:.5 B4:.5 | A4 A4 A4 | D5 D5:.5 E5:.5 D5:.5 C5:.5 | B4 G4 G4 | E5 E5:.5 F5:.5 E5:.5 D5:.5 | C5 A4 G4:.5 G4:.5 | A4 D5 B4 | C5:2 G4 | C5 C5 C5 | B4:2 B4 | C5 B4 A4 | G4:2 D5 | E5 D5 C5 | G5 G4 G4:.5 G4:.5 | A4 D5 B4 | C5:2' },
  { day: 16, title: "Tochter Zion, freue dich", bpm: 100, meter: 4, key: 'G',
    notes: 'D5:2 B4:1.5 C5:.5 | D5:2 G4:2 | A4:.5 B4:.5 C5:.5 D5:.5 C5 B4 | A4:4 | D5:.5 C5:.5 D5:.5 E5:.5 D5 D5 | G5:2 D5:2 | C5 B4 A4 A4 | G4:4 | B4:.5 A4:.5 B4:.5 C5:.5 B4 B4 | A4:2 G4:2 | C5 B4 A4 G4 | F#4:4 | G4:.5 F#4:.5 G4:.5 A4:.5 G4 G4 | E5:2 C#5:2 | D5 E5:.5 D5:.5 C#5:1.5 D5:.5 | D5:4 | D5:2 B4:1.5 C5:.5 | D5:2 G4:2 | A4:.5 B4:.5 C5:.5 D5:.5 C5 B4 | A4:4 | D5:.5 C5:.5 D5:.5 E5:.5 D5 D5 | G5:2 D5:2 | C5 B4 A4 A4 | G4:4' },
  { day: 17, title: "God Rest You Merry, Gentlemen", bpm: 120, meter: 4, pickup: 1, key: 'Em',
    notes: 'E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3 B4 | C5 A4 B4 C5 | D5 E5 B4 A4 | G4 E4 F#4 G4 | A4:2 G4 A4 | B4:2 C5 B4 | B4 A4 G4 F#4 | E4:2 G4:.5 F#4:.5 E4 | A4:2 G4 A4 | B4 C5 D5 E5 | B4 A4 G4 F#4 | E4:3' },
  { day: 18, title: "Alle Jahre wieder", bpm: 96, meter: 4, key: 'D',
    notes: 'A4:1.5 B4:.5 A4 G4 | F#4:2 E4:2 | D4 E4:.5 F#4:.5 G4 F#4 | E4:3 R | F#4 A4 B4 A4 | D5:2 C#5 B4 | A4 G4:.5 F#4:.5 G4 A4 | F#4:3 R' },
  { day: 19, title: "Joy to the World", bpm: 72, meter: 2, key: 'D',
    notes: 'D5 C#5:.75 B4:.25 | A4:1.5 G4:.5 | F#4 E4 | D4:1.5 A4:.5 | B4:1.5 B4:.5 | C#5:1.5 C#5:.5 | D5:3.5 D5:.5 | D5:.5 C#5:.5 B4:.5 A4:.5 | A4:.75 G4:.25 F#4:.5 D5:.5 | D5:.5 C#5:.5 B4:.5 A4:.5 | A4:.75 G4:.25 F#4:.5 F#4:.5 | F#4:.5 F#4:.5 F#4:.5 F#4:.25 G4:.25 | A4:1.5 G4:.25 F#4:.25 | E4:.5 E4:.5 E4:.5 E4:.25 F#4:.25 | G4:1.5 F#4:.25 E4:.25 | F#4:.5 D5 B4:.5 | A4:.75 G4:.25 F#4:.5 G4:.5 | F#4 E4 | D4:2' },
  { day: 20, title: "O Tannenbaum", bpm: 100, meter: 3, pickup: 0.5, key: 'G',
    notes: 'D4:.5 | G4:.75 G4:.25 G4 A4 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5 F#4 | A4 G4 R:.5 D5:.5 | D5:.5 B4:.5 E5:1.5 D5:.5 | D5:.5 C5:.5 C5:1.5 C5:.5 | C5:.5 A4:.5 D5:1.5 C5:.5 | C5:.5 B4:.5 B4 R:.5 D4:.5 | G4:.75 G4:.25 G4 A4 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5 F#4 | A4 G4 R:.5' },
  { day: 21, title: "Hark! The Herald Angels Sing", bpm: 104, meter: 4, key: 'F',
    notes: 'C4 F4 F4:1.5 E4:.5 | F4 A4 A4 G4 | C5 C5 C5:1.5 Bb4:.5 | A4 G4 A4:2 | C4 F4 F4:1.5 E4:.5 | F4 A4 A4 G4 | C5 G4 G4:1.5 E4:.5 | E4 D4 C4:2 | C5 C5 C5 F4 | Bb4 A4 A4 G4 | C5 C5 C5 F4 | Bb4 A4 A4 G4 | D5 D5 D5 C5 | Bb4 A4 Bb4:2 | G4 A4:.5 Bb4:.5 C5:1.5 F4:.5 | F4 G4 A4:2 | D5:1.5 D5:.5 D5 C5 | Bb4 A4 Bb4:2 | G4 A4:.5 Bb4:.5 C5:1.5 F4:.5 | F4 G4 F4:2' },
  { day: 22, title: "O du fröhliche", bpm: 112, meter: 4, key: 'C',
    notes: 'G4:2 A4:2 | G4:1.5 F4:.5 E4 F4 | G4:2 A4:2 | G4:1.5 F4:.5 E4 F4 | G4:2 G4:2 | A4:2 B4 C5 | B4:2 A4:2 | G4:4 | D4:1.5 E4:.5 D4 E4 | F4:1.5 G4:.5 F4:2 | E4:1.5 F4:.5 E4 F4 | G4:1.5 A4:.5 G4:2 | C5 B4 A4 G4 | C5 A4 G4 F4 | E4:2 D4:2 | C4:4' },
  { day: 23, title: "Morgen, Kinder, wird’s was geben", bpm: 88, meter: 2, key: 'G',
    notes: 'G4:.5 D4:.5 E4:.5 D4:.5 | E4:.25 G4:.25 F#4:.25 A4:.25 G4:.5 D4:.5 | B4:.5 B4:.25 C5:.25 D5:.5 B4:.5 | C5:.5 B4:.5 A4 | G4:.5 D4:.5 E4:.5 D4:.5 | E4:.25 G4:.25 F#4:.25 A4:.25 G4:.5 D4:.5 | B4:.5 B4:.25 C5:.25 D5:.5 B4:.5 | C5:.5 B4:.5 A4 | C5:.5 C5:.5 E5:.5 E5:.5 | A4:.5 A4:.5 D5 | G4:.5 G4:.5 C5:.5 C5:.5 | B4:.25 A4:.25 G4:.25 F#4:.25 G4' },
  { day: 24, title: "Stille Nacht, heilige Nacht", bpm: 72, meter: 3, key: 'C', own: true,
    notes: 'G4:.75 A4:.25 G4:.5 E4:1.5 | G4:.75 A4:.25 G4:.5 E4:1.5 | D5 D5:.5 B4:1.5 | C5 C5:.5 G4:1.5 | A4 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5 | A4 A4:.5 C5:.75 B4:.25 A4:.5 | G4:.75 A4:.25 G4:.5 E4:1.5 | D5 D5:.5 F5:.75 D5:.25 B4:.5 | C5:1.5 E5:1.5 | C5:.5 G4:.5 E4:.5 G4:.75 F4:.25 D4:.5 | C4:3' },
];
