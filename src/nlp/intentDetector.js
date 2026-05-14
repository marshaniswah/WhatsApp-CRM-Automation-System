const { bestMatch, normalizeText, similarity } = require('./fuzzyMatcher');
const { detectLanguage } = require('./languageDetector');

const INTENTS = [
  {
    name: 'DINE_IN',
    phrases: [
      'reservasi', 'reserve', 'reservation', 'booking', 'buking', 'book meja',
      'rsrvsi', 'dine in', 'dne in', 'mau makan', 'mau datang', 'ada tempat',
      'meja untuk', 'tempat buat', 'pesan meja', 'booking meja'
    ],
  },
  {
    name: 'EVENT',
    phrases: [
      'event', 'evnt', 'acara', 'acar', 'function', 'fuction',
      'gathering', 'gath', 'collab', 'collabs', 'kolaborasi',
      'kerjasama', 'nobar', 'nonton bareng', 'private event',
      'privat event', 'birthday', 'ulang tahun', 'ultah', 'corporate',
      'meeting', 'komunitas', 'komunitas event', 'booking event',
      'reservasi event', 'sewa tempat', 'pakai tempat', 'mau bikin acara',
      'function room', 'private dining', 'community event', 'corporate event'
    ],
  },
  {
    name: 'NOBAR',
    phrases: ['nobar', 'nonton bareng', 'bola', 'match', 'pertandingan', 'champions', 'world cup'],
  },
  {
    name: 'MENU',
    phrases: [
      'menu', 'menu favorit', 'makanan', 'minuman', 'food', 'drink', 'rekomendasi',
      'menu rekomendasi', 'harga', 'coffee', 'kopi', 'steak', 'pizza'
    ],
  },
  {
    name: 'LOCATION',
    phrases: ['lokasi', 'alamat', 'maps', 'google maps', 'where', 'address', 'dimana'],
  },
  {
    name: 'OPENING_HOURS',
    phrases: ['jam buka', 'buka jam', 'tutup jam', 'operasional', 'opening hours', 'open now'],
  },
  {
    name: 'CANCEL_BOOKING',
    phrases: ['cancel booking', 'batalkan booking', 'batal reservasi', 'cancel reservasi'],
  },
  {
    name: 'EDIT_BOOKING',
    phrases: ['ubah booking', 'edit booking', 'ganti jam', 'ubah reservasi', 'revisi reservasi'],
  },
  {
    name: 'HUMAN_SUPPORT',
    phrases: ['admin', 'cs', 'customer service', 'bantuan', 'operator', 'human', 'staff'],
  },
  {
    name: 'CLOSING',
    phrases: ['terima kasih', 'makasih', 'thanks', 'thank you', 'tidak', 'cukup', 'sudah', 'ga jadi'],
  },
  {
    name: 'GREETING',
    phrases: [
      'halo', 'hallo', 'holla', 'hollaa', 'helo', 'hai', 'hi', 'hello',
      'p', 'permisi', 'selamat pagi', 'selamat siang', 'selamat sore', 'selamat malam'
    ],
  },
];

function detectIntent(text) {
  const normalized = normalizeText(text);
  const language = detectLanguage(text);

  if (/^[1-5]$/.test(normalized)) {
    return { intent: 'MENU_CHOICE', confidence: 1, language, normalized };
  }

  const greetingIntent = INTENTS.find(item => item.name === 'GREETING');
  const exactGreetingPhrase = greetingIntent.phrases.find(phrase => {
    const normalizedPhrase = normalizeText(phrase);
    if (normalizedPhrase.length <= 2) return normalized === normalizedPhrase;
    return normalized === normalizedPhrase || normalized.includes(normalizedPhrase);
  });
  const greetingScore = exactGreetingPhrase
    ? 1
    : getSingleWordGreetingScore(normalized, greetingIntent.phrases);
  if (greetingScore >= 0.72) {
    return {
      intent: 'GREETING',
      confidence: greetingScore,
      language,
      normalized,
      matchedIntent: 'GREETING',
    };
  }

  const eventIntent = INTENTS.find(item => item.name === 'EVENT');
  const exactEventPhrase = eventIntent.phrases.find(phrase => {
    const normalizedPhrase = normalizeText(phrase);
    return normalizedPhrase && normalized.includes(normalizedPhrase);
  });
  if (exactEventPhrase) {
    return {
      intent: 'EVENT',
      confidence: 1,
      language,
      normalized,
      matchedIntent: 'EVENT',
    };
  }

  const match = bestMatch(normalized, INTENTS);
  const confidence = match.score;
  const intent = confidence >= 0.55 ? match.item.name : 'UNKNOWN';

  return {
    intent,
    confidence,
    language,
    normalized,
    matchedIntent: match.item?.name,
  };
}

function getSingleWordGreetingScore(normalized, phrases) {
  if (normalized.includes(' ')) return 0;
  return Math.max(...phrases
    .filter(phrase => !normalizeText(phrase).includes(' '))
    .map(phrase => similarity(normalized, phrase)));
}

module.exports = {
  detectIntent,
  INTENTS,
};
