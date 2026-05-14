const { bestMatch, normalizeText } = require('./fuzzyMatcher');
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
      'event', 'gathering', 'function', 'acara', 'meeting', 'ulang tahun',
      'birthday', 'corporate', 'collab', 'kolaborasi', 'komunitas'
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
    phrases: ['halo', 'hai', 'hi', 'hello', 'p', 'permisi', 'selamat pagi', 'selamat malam'],
  },
];

function detectIntent(text) {
  const normalized = normalizeText(text);
  const language = detectLanguage(text);

  if (/^[1-5]$/.test(normalized)) {
    return { intent: 'MENU_CHOICE', confidence: 1, language, normalized };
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

module.exports = {
  detectIntent,
  INTENTS,
};
