/**
 * bantuan.js
 * Flow 6: Bantuan / Pertanyaan Lainnya
 *
 * Steps:
 * START         → Minta user tulis pertanyaan
 * WAITING_QUERY → Deteksi keyword → auto jawab atau escalate ke admin
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { HELP_KEYWORDS } = require('../config/keywords');
const { startFlow, updateStep, clearSession } = require('../services/session');
const { saveOrUpdateLead } = require('../services/sheets');

const ADMIN_NUMBER = process.env.ADMIN_NUMBER || process.env.BOT_NUMBER;

/**
 * Deteksi intent dari pesan user
 * Return: key dari HELP_KEYWORDS, atau null
 */
function detectHelpIntent(text) {
  const lower = text.toLowerCase();
  for (const [intent, config] of Object.entries(HELP_KEYWORDS)) {
    for (const keyword of config.triggers) {
      if (lower.includes(keyword)) return intent;
    }
  }
  return null;
}

/**
 * Main handler flow Bantuan
 */
async function handleBantuan(sock, jid, phone, text, session) {
  const step = session?.step || 'START';

  // ── START: Minta pertanyaan ────────────────────────
  if (step === 'START') {
    startFlow(phone, 'BANTUAN');
    updateStep(phone, 'WAITING_QUERY');
    await saveOrUpdateLead({ phone, flow: 'HELP', status: 'NEW' });
    await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_PROMPT });
    return;
  }

  // ── WAITING_QUERY: Proses pertanyaan ──────────────
  if (step === 'WAITING_QUERY') {
    // Kirim buffer message dulu
    await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_BUFFER });

    // Cek keyword
    const intent = detectHelpIntent(text);

    if (intent && HELP_KEYWORDS[intent]) {
      // Auto response
      const answer = HELP_KEYWORDS[intent].response;
      await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_CLOSING(answer) });
      clearSession(phone);
    } else {
      // Tidak terdeteksi → escalate ke admin
      await sock.sendMessage(jid, { text: MESSAGES.BANTUAN_NOT_DETECTED });

      // Forward ke admin
      try {
        const adminJid = `${ADMIN_NUMBER}@s.whatsapp.net`;
        const notif = MESSAGES.ADMIN_NOTIFICATION(phone, text);
        await sock.sendMessage(adminJid, { text: notif });
      } catch (e) {
        console.error('[Bantuan] Gagal kirim notif ke admin:', e.message);
      }

      clearSession(phone);
    }
    return;
  }
}

module.exports = { handleBantuan };
