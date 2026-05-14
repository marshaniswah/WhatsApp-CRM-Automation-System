const { normalizeText } = require('./fuzzyMatcher');

function detectLanguage(text) {
  const normalized = normalizeText(text);
  const englishHints = ['hello', 'hi', 'what', 'your', 'please', 'book', 'booking', 'reservation', 'open', 'close', 'location', 'thanks'];
  const indonesianHints = ['halo', 'hai', 'mau', 'reservasi', 'pesan', 'buka', 'tutup', 'lokasi', 'makasih'];

  const enScore = englishHints.filter(word => normalized.includes(word)).length;
  const idScore = indonesianHints.filter(word => normalized.includes(word)).length;

  return enScore > idScore ? 'en' : 'id';
}

module.exports = { detectLanguage };
