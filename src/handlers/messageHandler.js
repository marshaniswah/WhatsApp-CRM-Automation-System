/**
 * messageHandler.js
 * Router utama: semua pesan masuk diproses di sini
 * 
 * Logic:
 * 1. Skip pesan dari grup & dari bot sendiri
 * 2. Cek apakah ada session aktif → lanjutkan flow
 * 3. Jika tidak ada session → cek keyword/angka → arahkan ke flow
 * 4. Jika tidak dikenali → kirim greeting
 */

require('dotenv').config();
const { getSession, clearSession } = require('../services/session');
const { MAIN_MENU_CHOICES, RESET_KEYWORDS, CLOSING_KEYWORDS } = require('../config/keywords');
const MESSAGES = require('../config/messages');
const { saveOrUpdateLead } = require('../services/sheets');
const { detectIntent } = require('../nlp/intentDetector');
const { handoverToAdmin } = require('../features/humanFallback');

const { handleGreeting } = require('../flows/greeting');
const { handleDineIn } = require('../flows/dineIn');
const { handleEvent } = require('../flows/event');
const { handleNobar } = require('../flows/nobar');
const { handleMenu } = require('../flows/menu');
const { handleBantuan } = require('../flows/bantuan');

const BOT_NUMBER = process.env.BOT_NUMBER || '6282129447982';
const ADMIN_NUMBER = process.env.ADMIN_NUMBER || BOT_NUMBER;

/**
 * Ekstrak nomor HP dari JID Baileys
 * "6281234567890@s.whatsapp.net" → "6281234567890"
 */
function extractPhone(jid) {
  return jid.replace('@s.whatsapp.net', '').replace('@g.us', '');
}

function isClosingIntent(text) {
  const lower = text.toLowerCase().trim();
  const exactMatch = CLOSING_KEYWORDS.some(kw => lower === kw);
  const phraseMatch = ['terima kasih', 'makasih', 'thanks', 'thank you', 'ga jadi', 'gak jadi', 'batal aja']
    .some(phrase => lower.includes(phrase));
  return exactMatch || phraseMatch;
}

async function notifyAdmin(sock, phone, message) {
  if (!ADMIN_NUMBER) return;
  await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, { text: message });
}

/**
 * Main message handler
 */
async function handleMessage(sock, msg) {
  try {
    // Ambil JID pengirim
    const jid = msg.key.remoteJid;
    if (!jid) return;

    // Skip pesan dari grup
    if (jid.endsWith('@g.us')) return;

    // Skip pesan dari bot sendiri
    if (msg.key.fromMe) return;

    // Ambil teks pesan
    const text = (
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.imageMessage?.caption ||
      ''
    ).trim();

    if (!text) return;

    const phone = extractPhone(jid);
    const textLower = text.toLowerCase();
    const intentResult = detectIntent(text);

    console.log(`[MSG] ${phone}: "${text}" -> ${intentResult.intent} (${intentResult.confidence.toFixed(2)})`);

    if (isClosingIntent(text)) {
      clearSession(phone);
      const closingMessage = textLower.includes('jadi') || textLower.includes('batal')
        ? MESSAGES.CLOSING_CANCEL
        : MESSAGES.CLOSING_THANKS;
      await sock.sendMessage(jid, { text: closingMessage });
      return;
    }

    // ─────────────────────────────────────────────
    // Cek reset keywords (kembali ke main menu)
    // ─────────────────────────────────────────────
    const isReset = RESET_KEYWORDS.some(kw => textLower === kw || textLower.startsWith(kw + ' '));
    if (isReset) {
      await handleGreeting(sock, jid, phone);
      return;
    }

    if (intentResult.intent === 'HUMAN_SUPPORT') {
      clearSession(phone);
      await routeToFlow(sock, jid, phone, text, 'BANTUAN', null);
      return;
    }

    // ─────────────────────────────────────────────
    // Cek session aktif
    // ─────────────────────────────────────────────
    const session = getSession(phone);

    if (session) {
      // Lanjutkan flow yang sedang aktif
      switch (session.flow) {
        case 'DINE_IN':
          await handleDineIn(sock, jid, phone, text, session);
          return;
        case 'EVENT':
          await handleEvent(sock, jid, phone, text, session);
          return;
        case 'BANTUAN':
          await handleBantuan(sock, jid, phone, text, session);
          return;
        default:
          // Flow tidak dikenali, reset
          await handleGreeting(sock, jid, phone);
          return;
      }
    }

    // ─────────────────────────────────────────────
    // Tidak ada session — deteksi flow dari input
    // ─────────────────────────────────────────────

    // Cek pilihan angka 1-5
    const trimmed = text.trim();
    if (MAIN_MENU_CHOICES[trimmed]) {
      const flow = MAIN_MENU_CHOICES[trimmed];
      await routeToFlow(sock, jid, phone, text, flow, null);
      return;
    }

    // Cek intent dari teks bebas dengan fuzzy matching
    if (['DINE_IN', 'EVENT', 'NOBAR', 'MENU'].includes(intentResult.intent)) {
      await routeToFlow(sock, jid, phone, text, intentResult.intent, null, intentResult);
      return;
    }

    if (intentResult.intent === 'LOCATION' || intentResult.intent === 'OPENING_HOURS') {
      await handleBantuan(sock, jid, phone, text, { step: 'WAITING_QUERY' });
      return;
    }

    if (intentResult.intent === 'EDIT_BOOKING' || intentResult.intent === 'CANCEL_BOOKING') {
      await handoverToAdmin(sock, jid, phone, intentResult.intent, text);
      return;
    }

    if (intentResult.intent === 'GREETING') {
      await handleGreeting(sock, jid, phone);
      return;
    }

    // Tidak ada yang match, kirim fallback pilihan menu
    await sock.sendMessage(jid, { text: MESSAGES.INVALID_CHOICE });

  } catch (err) {
    console.error('[Handler] Error:', err);
    try {
      const jid = msg.key?.remoteJid;
      const phone = jid ? extractPhone(jid) : 'unknown';
      if (jid) await sock.sendMessage(jid, { text: MESSAGES.TECHNICAL_HANDOVER || MESSAGES.ERROR_GENERIC });
      await saveOrUpdateLead({
        phone,
        flow: 'ERROR',
        status: 'TECHNICAL_ERROR',
        notes: err?.message || String(err),
      }).catch(() => {});
      await notifyAdmin(sock, phone, MESSAGES.ADMIN_TECHNICAL_ERROR(phone, err?.stack || err?.message || String(err))).catch(() => {});
    } catch (_) {}
  }
}

/**
 * Route ke flow yang sesuai
 */
async function routeToFlow(sock, jid, phone, text, flow, session, intentResult = {}) {
  switch (flow) {
    case 'DINE_IN':
      await handleDineIn(sock, jid, phone, text, { step: 'START' });
      break;
    case 'EVENT':
      await handleEvent(sock, jid, phone, text, { step: 'START' });
      break;
    case 'NOBAR':
      await handleNobar(sock, jid, phone);
      break;
    case 'MENU':
      await handleMenu(sock, jid, phone, intentResult);
      break;
    case 'BANTUAN':
      await handleBantuan(sock, jid, phone, text, { step: 'START' });
      break;
    default:
      await handleGreeting(sock, jid, phone);
  }
}

module.exports = { handleMessage };
