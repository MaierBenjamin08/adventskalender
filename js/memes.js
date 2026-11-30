// Memes für große Geschenke: das n-te große Geschenk der Saison bekommt Bild n.
// Alle Geräte kennen dieselbe Türchen-Historie → überall dasselbe Meme, keine Wiederholung.
// Alle Fotos: Wikimedia Commons, Public Domain bzw. CC0 (keine Namensnennung nötig), Quellen im README.

export const MEMES = [
  'img/memes/meme1-katze.jpg',
  'img/memes/meme2-seehund.jpg',
  'img/memes/meme3-alpaka.jpg',
  'img/memes/meme4-waschbaer.jpg',
  'img/memes/meme5-lemur.jpg',
  'img/memes/meme6-eulen.jpg',
];

/** Meme-URL für ein großes Geschenk – Index = Anzahl großer Geschenke in früheren Türchen. */
export function memeFor(rec, doors) {
  if (rec.size !== 'gross') return null;
  const before = doors.filter((d) => d.door < rec.door && d.size === 'gross').length;
  return MEMES[before % MEMES.length];
}
