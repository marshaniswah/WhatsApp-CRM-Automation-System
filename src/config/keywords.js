/**
 * keywords.js
 * Map keyword untuk flow detection dan auto-response Bantuan.
 */

const { buildNormalClosingInfo } = require('../utils/operatingHours');

const FLOW_KEYWORDS = {
  DINE_IN: [
    'reservasi', 'booking', 'book', 'pesan', 'meja', 'tempat',
    'dine in', 'makan', 'dinner', 'lunch', 'malam', 'siang',
    'duduk', 'tempat duduk', 'mau datang', 'mau kesini',
  ],
  EVENT: [
    'event', 'evnt', 'acara', 'acar', 'function', 'fuction',
    'gathering', 'gath', 'collab', 'collabs', 'kolaborasi',
    'kerjasama', 'private event', 'privat event', 'birthday',
    'ulang tahun', 'ultah', 'corporate', 'meeting', 'komunitas',
    'komunitas event', 'booking event', 'reservasi event',
    'sewa tempat', 'pakai tempat', 'mau bikin acara', 'rapat',
    'anniversary', 'launching',
  ],
  NOBAR: [
    'nobar', 'nonton', 'nonton bareng', 'match', 'pertandingan',
    'bola', 'sepak bola', 'liga', 'champions', 'worldcup',
    'world cup', 'euro', 'piala',
  ],
  MENU: [
    'menu', 'makanan', 'minuman', 'food', 'drink', 'makan apa',
    'harga', 'price', 'daftar menu', 'minum', 'steak', 'coffee',
    'kopi', 'es', 'jus',
  ],
  BANTUAN: [
    'bantuan', 'admin', 'cs', 'customer service', 'help',
    'operator', 'manual', 'pertanyaan lain', 'tanya',
  ],
};

const HELP_KEYWORDS = {
  JAM_BUKA: {
    triggers: ['jam', 'buka', 'tutup', 'operasional', 'hour', 'open', 'close', 'berapa jam'],
    response: `Jam operasional Ludo Sports Kitchen & Coffee:

${buildNormalClosingInfo()}

Untuk event, jam selesai bisa menyesuaikan kebutuhan acara dan akan dikonfirmasi kembali oleh tim kami ya kak.

Ada yang bisa kami bantu lagi kak?`,
  },
  LOKASI: {
    triggers: ['lokasi', 'alamat', 'dimana', 'maps', 'google maps', 'tempat', 'where', 'address'],
    response: `Ludo Sports Kitchen & Coffee ada di:

Kiara Artha Park Bandung
Jl. Kiara Artha No.C23 Blok F&B 4, Kav C21, Kebonwaru, Kec. Batununggal, Kota Bandung, Jawa Barat 40272

Cek Google Maps di sini ya kak:
https://maps.app.goo.gl/XPw5TJcTKQC7Mef78

Ada yang bisa kami bantu lagi?`,
  },
  WIFI: {
    triggers: ['wifi', 'wi-fi', 'internet', 'password wifi'],
    response: `Ludo punya WiFi gratis untuk pelanggan ya kak.
Password bisa ditanyakan ke staff kami saat datang.

Ada yang lain yang bisa kami bantu?`,
  },
  PARKIR: {
    triggers: ['parkir', 'parking', 'parker'],
    response: `Ludo memiliki area parkir yang tersedia kak.

Ada yang lain yang bisa kami bantu?`,
  },
};

const MAIN_MENU_CHOICES = {
  '1': 'DINE_IN',
  '2': 'EVENT',
  '3': 'NOBAR',
  '4': 'MENU',
  '5': 'BANTUAN',
};

const RESET_KEYWORDS = ['menu', 'mulai', 'start', 'batal', 'cancel', 'kembali', 'back', 'halo', 'hi', 'hai', 'hello'];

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
  'batal aja',
];

module.exports = { FLOW_KEYWORDS, HELP_KEYWORDS, MAIN_MENU_CHOICES, RESET_KEYWORDS, CLOSING_KEYWORDS };
