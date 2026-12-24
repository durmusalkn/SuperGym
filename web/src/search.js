// Hareket arama: büyük/küçük harf, Türkçe karakter ve tire farkı gözetmez; ad, kas, kas grubu
// ve yaygın diğer adlarda arar. Yazılan her kelime geçmelidir ("omuz makine").
const ALIASES = {
  Barfiks: 'pull up pullup',
  'Chin-up': 'barfiks ters tutuş',
  'Assisted Pull-up (Makine)': 'barfiks destekli',
  Şınav: 'push up pushup',
  Dips: 'paralel bar',
  'Overhead Press': 'military press ohp',
  'Biceps Curl': 'dumbbell curl pazu',
  'Barbell Curl': 'pazu',
  'Triceps Pushdown': 'arka kol',
  'Rope Pushdown': 'arka kol halat',
  Crunch: 'mekik sit up',
  Squat: 'çömelme',
  'Walking Lunge': 'hamle',
  'Lateral Raise': 'yana açış',
  'Pec Deck': 'kelebek butterfly',
  'Dumbbell Fly': 'kelebek',
  'Calf Raise': 'kalf',
  'Koşu Bandı': 'treadmill koşma',
  Bisiklet: 'bike',
  'Kürek Makinesi': 'rowing',
  'İp Atlama': 'jump rope',
}
const plain = (s) =>
  s
    .toLocaleLowerCase('tr')
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export function searchExercises(list, query) {
  const words = plain(query).split(' ').filter(Boolean)
  if (!words.length) return list
  return list.filter((e) => {
    const text = plain([e.name, e.muscle || '', e.group, ALIASES[e.name] || ''].join(' '))
    return words.every((w) => text.includes(w))
  })
}
