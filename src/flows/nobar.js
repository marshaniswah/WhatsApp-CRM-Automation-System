/**
 * nobar.js
 * Flow 4: Nobar (Nonton Bareng)
 * Kirim panduan booking website + simpan lead NOBAR_INTEREST ke Sheets
 */

const MESSAGES = require('../config/messages');
const { clearSession } = require('../services/session');
const { saveOrUpdateLead } = require('../services/sheets');

async function handleNobar(sock, jid, phone) {
  clearSession(phone);
  await saveOrUpdateLead({ phone, flow: 'NOBAR', status: 'NOBAR_INTEREST' });
  await sock.sendMessage(jid, { text: MESSAGES.NOBAR_INFO });
}

module.exports = { handleNobar };
