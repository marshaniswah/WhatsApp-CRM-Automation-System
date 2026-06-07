/**
 * keywords.js
 * Keyword map for flow detection and Bantuan auto-responses.
 * Location and business details are driven by environment variables.
 */

const { buildNormalClosingInfo } = require('../utils/operatingHours');

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'Your Business';
const BUSINESS_ADDRESS = process.env.BUSINESS_ADDRESS || '[Your Business Address]';
const GOOGLE_MAPS_LINK = process.env.GOOGLE_MAPS_LINK || '#';

const FLOW_KEYWORDS = {
  DINE_IN: [
    'reservation', 'reservasi', 'booking', 'book', 'order', 'table',
    'seat', 'dine in', 'eat', 'dinner', 'lunch', 'night out',
    'coming over', 'visiting', 'meja', 'tempat', 'makan',
  ],
  EVENT: [
    'event', 'function', 'gathering', 'collab', 'collaboration',
    'private event', 'birthday', 'anniversary', 'corporate',
    'meeting', 'community', 'venue hire', 'launch', 'launching',
    'acara', 'ultah', 'ulang tahun', 'rapat', 'kerjasama',
  ],
  NOBAR: [
    'watch party', 'nobar', 'nonton', 'match', 'game',
    'football', 'soccer', 'league', 'champions', 'world cup',
    'euro', 'cup', 'bola', 'pertandingan',
  ],
  MENU: [
    'menu', 'food', 'drink', 'beverage', 'price', 'what to eat',
    'makanan', 'minuman', 'harga', 'daftar menu', 'steak', 'coffee', 'kopi',
  ],
  BANTUAN: [
    'help', 'admin', 'cs', 'customer service', 'operator',
    'question', 'bantuan', 'tanya', 'pertanyaan',
  ],
};

const HELP_KEYWORDS = {
  JAM_BUKA: {
    triggers: ['hours', 'open', 'close', 'jam', 'buka', 'tutup', 'operasional', 'when'],
    response: `Operating hours for ${BUSINESS_NAME}:

${buildNormalClosingInfo()}

For events, the end time can be flexible based on your event needs and will be confirmed by our team.

Is there anything else we can help you with?`,
  },
  LOKASI: {
    triggers: ['location', 'address', 'where', 'maps', 'google maps', 'lokasi', 'alamat', 'dimana'],
    response: `${BUSINESS_NAME} is located at:

${BUSINESS_ADDRESS}

Check us out on Google Maps:
${GOOGLE_MAPS_LINK}

Is there anything else we can help you with?`,
  },
  WIFI: {
    triggers: ['wifi', 'wi-fi', 'internet', 'wifi password'],
    response: `We offer free WiFi for our customers.
Ask our staff for the password when you arrive.

Is there anything else we can help you with?`,
  },
  PARKIR: {
    triggers: ['parking', 'park', 'parkir'],
    response: `We have a parking area available for our guests.

Is there anything else we can help you with?`,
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
  'no',
  'nope',
  'tidak',
  'nggak',
  'enggak',
  'ga dulu',
  'gak dulu',
  'no thank you',
  'no thanks',
  'thanks',
  'thank you',
  'terima kasih',
  'makasih',
  'done',
  'sudah',
  'cukup',
  'cancel',
  'batal',
  'ga jadi',
  'gak jadi',
];

module.exports = { FLOW_KEYWORDS, HELP_KEYWORDS, MAIN_MENU_CHOICES, RESET_KEYWORDS, CLOSING_KEYWORDS };
