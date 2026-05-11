/**
 * menu.js
 * Flow 5: Pilihan Menu
 * Kirim highlight menu + link menu lengkap
 */

const MESSAGES = require('../config/messages');
const { clearSession } = require('../services/session');
const { saveOrUpdateLead } = require('../services/sheets');

async function handleMenu(sock, jid, phone) {
  clearSession(phone);
  await saveOrUpdateLead({ phone, flow: 'MENU', status: 'NEW' });
  await sock.sendMessage(jid, { text: MESSAGES.MENU_HIGHLIGHT });
}

module.exports = { handleMenu };
