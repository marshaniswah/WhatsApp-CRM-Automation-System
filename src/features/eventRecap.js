const MESSAGES = require('../config/messages');
const { getOperatingHoursConfig } = require('../utils/operatingHours');
const { pickRandom } = require('../utils/randomMessage');

const FLEXIBLE_CLOSING_NOTES = [
  'Untuk event, jam selesai bisa menyesuaikan kebutuhan acara dan akan dikonfirmasi kembali oleh tim kami ya kak 🙌',
  'Untuk event, jam selesai bisa lebih fleksibel dan akan disesuaikan dengan kebutuhan acara ya kak 🙌',
  'Khusus event, durasi dan jam selesai akan kami bantu cek dan konfirmasi kembali sesuai kebutuhan acaranya 🙌',
  'Untuk acara tertentu, jam selesai bisa dibicarakan lebih lanjut dengan tim kami ya kak 🙌',
];

function buildEventRecap(data) {
  return MESSAGES.EVENT_RECAP(data, buildEventClosingNote());
}

function buildEventClosingNote() {
  const config = getOperatingHoursConfig();
  if (!config.eventClosingFlexible) {
    return 'Jam selesai akan mengikuti jam operasional normal, kecuali ada konfirmasi khusus dari tim kami ya kak.';
  }

  return pickRandom(FLEXIBLE_CLOSING_NOTES);
}

module.exports = {
  buildEventRecap,
  buildEventClosingNote,
};
