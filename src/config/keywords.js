/**
 * keywords.js
 * Map keyword untuk flow detection dan auto-response Bantuan
 */

const FLOW_KEYWORDS = {
  DINE_IN: [
    'reservasi', 'booking', 'book', 'pesan', 'meja', 'tempat',
    'dine in', 'makan', 'dinner', 'lunch', 'malam', 'siang',
    'duduk', 'tempat duduk', 'mau datang', 'mau kesini'
  ],
  EVENT: [
    'event', 'gathering', 'function', 'ulang tahun', 'birthday',
    'corporate', 'meeting', 'acara', 'rapat', 'anniversary',
    'collabs', 'kolaborasi', 'komunitas', 'launching'
  ],
  NOBAR: [
    'nobar', 'nonton', 'nonton bareng', 'match', 'pertandingan',
    'bola', 'sepak bola', 'liga', 'champions', 'worldcup',
    'world cup', 'euro', 'piala'
  ],
  MENU: [
    'menu', 'makanan', 'minuman', 'food', 'drink', 'makan apa',
    'harga', 'price', 'daftar menu', 'minum', 'steak', 'coffee',
    'kopi', 'es', 'jus'
  ],
  BANTUAN: [
    'bantuan', 'admin', 'cs', 'customer service', 'help',
    'operator', 'manual', 'pertanyaan lain', 'tanya'
  ]
};

// Keyword untuk auto-response di flow Bantuan
const HELP_KEYWORDS = {
  JAM_BUKA: {
    triggers: ['jam', 'buka', 'tutup', 'operasional', 'hour', 'open', 'close', 'berapa jam'],
    response: `Jam operasional Ludo Sports Kitchen & Coffee:\n\n🕐 *Setiap hari Senin - Minggu*\n⏰ Pukul *11.00 - 23.00 WIB*\n\nAda yang bisa kami bantu lagi kak? 😊`
  },
  LOKASI: {
    triggers: ['lokasi', 'alamat', 'dimana', 'maps', 'google maps', 'tempat', 'where', 'address'],
    response: `📍 Ludo Sports Kitchen & Coffee ada di:\n\n*[Alamat Ludo - isi sesuai lokasi asli]*\n\nCek Google Maps di sini ya kak 🗺️\n[Link Maps]\n\nAda yang bisa kami bantu lagi? 😊`
  },
  WIFI: {
    triggers: ['wifi', 'wi-fi', 'internet', 'password wifi'],
    response: `📶 Ludo punya WiFi gratis untuk pelanggan ya kak!\nPassword bisa ditanyakan ke staff kami saat datang 😊\n\nAda yang lain yang bisa kami bantu?`
  },
  PARKIR: {
    triggers: ['parkir', 'parking', 'parker'],
    response: `🚗 Ludo memiliki area parkir yang tersedia kak!\n\nAda yang lain yang bisa kami bantu? 😊`
  }
};

// Angka 1-5 untuk pilihan menu utama
const MAIN_MENU_CHOICES = {
  '1': 'DINE_IN',
  '2': 'EVENT',
  '3': 'NOBAR',
  '4': 'MENU',
  '5': 'BANTUAN'
};

// Keyword untuk kembali ke main menu
const RESET_KEYWORDS = ['menu', 'mulai', 'start', 'batal', 'cancel', 'kembali', 'back', 'halo', 'hi', 'hai', 'hello'];

// Keyword untuk closing percakapan
const CLOSING_KEYWORDS = [
  'tidak',
  'nggak',
  'enggak',
  'ga dulu',
  'gak dulu',
  'tidak terima kasih',
  'thanks',
  'thank you',
  'terima kasih',
  'makasih',
  'cukup',
  'sudah',
  'ga jadi',
  'gak jadi',
  'batal aja'
];

module.exports = { FLOW_KEYWORDS, HELP_KEYWORDS, MAIN_MENU_CHOICES, RESET_KEYWORDS, CLOSING_KEYWORDS };
