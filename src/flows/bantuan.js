/**
 * bantuan.js
 * Flow: Bantuan / Pertanyaan Lainnya
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { HELP_KEYWORDS } = require('../config/keywords');
const { startFlow, updateStep, clearSession } = require('../services/session');
const { saveOrUpdateLead } = require('../services/sheets');
const { sendAdminHandover } = require('../features/adminHandover');
const { sendHelpMenu } = require('../bot/helpMenu');

function detectHelpIntent(text) {
  const lower = String(text || '').toLowerCase();
  for (const [intent, config] of Object.entries(HELP_KEYWORDS)) {
    for (const keyword of config.triggers) {
      if (lower.includes(keyword)) return intent;
    }
  }
  return null;
}

async function handleBantuan(sock, jid, phone, text, session) {
  const step = session?.step || session?.lastStep || 'START';

  if (step === 'START') {
    startFlow(phone, 'BANTUAN');
    updateStep(phone, 'WAITING_QUERY');
    await saveOrUpdateLead({ phone, flow: 'HELP', status: 'NEW' });
    await sendHelpMenu(sock, jid);
    return;
  }

  if (step === 'WAITING_QUERY') {
    const choice = String(text || '').trim();
    if (choice === '1') {
      await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_CLOSING(HELP_KEYWORDS.LOKASI.response) });
      clearSession(phone);
      return;
    }
    if (choice === '2') {
      await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_CLOSING(HELP_KEYWORDS.JAM_BUKA.response) });
      clearSession(phone);
      return;
    }
    if (choice === '3') {
      await sock.sendMessage(jid, { text: MESSAGES.PROMO_INFO });
      return;
    }
    if (choice === '4') {
      await sendAdminHandover(sock, jid, 'Bantuan / Pertanyaan Lainnya', phone, { rawMessage: 'Hubungi admin' }, 'user_asked_admin');
      return;
    }

    const intent = detectHelpIntent(text);

    if (intent && HELP_KEYWORDS[intent]) {
      const answer = HELP_KEYWORDS[intent].response;
      await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_CLOSING(answer) });
      clearSession(phone);
      return;
    }

    await sendHelpMenu(sock, jid);
  }
}

module.exports = { handleBantuan };
