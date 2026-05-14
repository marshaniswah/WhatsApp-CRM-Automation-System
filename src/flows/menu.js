/**
 * menu.js
 * Flow 5: Pilihan Menu
 * Kirim highlight menu + link menu lengkap
 */

const MESSAGES = require('../config/messages');
const { clearSession } = require('../services/session');
const { saveOrUpdateLead } = require('../services/sheets');
const { buildMenuRecommendation } = require('../features/menuRecommendation');

async function handleMenu(sock, jid, phone, intentResult = {}) {
  clearSession(phone);
  await saveOrUpdateLead({ phone, flow: 'MENU', status: 'NEW' });
  const text = intentResult.intent === 'MENU'
    ? buildMenuRecommendation(intentResult.language)
    : MESSAGES.MENU_HIGHLIGHT;
  await sock.sendMessage(jid, { text });
}

module.exports = { handleMenu };
