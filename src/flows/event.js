/**
 * event.js
 * Flow 3: Event / Function / Gathering / Collabs
 *
 * Steps:
 * START           → Minta form isi (satu pesan)
 * WAITING_FORM    → Parse form → Recap
 * WAITING_CONFIRM → Konfirmasi 1/2
 * CHECKING        → Cek availability event di Sheets
 * NOT_AVAILABLE   → Tawarkan alternatif
 * WAITING_ALT     → User isi alternatif tanggal
 * DONE            → Booking tersimpan, link quotation dikirim
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { getSession, startFlow, updateStep, clearSession } = require('../services/session');
const {
  checkEventAvailability,
  saveEventBooking,
  saveOrUpdateLead,
  updateLeadStatus,
} = require('../services/sheets');

const ADMIN_NUMBER = process.env.ADMIN_NUMBER || process.env.BOT_NUMBER;

/**
 * Parse form event dari satu pesan
 * Format: "Gathering, 25/05, 18.00, 80 orang, Full Package, 15-20 juta, Riky, 0812-3456-7890, Setup projector"
 */
function parseEventForm(text) {
  const parts = text.split(',').map(p => p.trim());
  if (parts.length < 8) return null;

  const jenisAcara = parts[0];
  const tanggal = parts[1];
  const jam = parts[2];
  const estimasiRaw = parts[3].replace(/\D/g, '');
  const kebutuhan = parts[4];
  const budget = parts[5];
  const namaPic = parts[6];
  const nohpPic = parts[7];
  const request = parts.slice(8).join(', ') || '';

  const estimasiTamu = parseInt(estimasiRaw);
  if (!jenisAcara || !tanggal || !jam || isNaN(estimasiTamu) || !namaPic || !nohpPic) return null;

  return { jenisAcara, tanggal, jam, estimasiTamu, kebutuhan, budget, namaPic, nohpPic, request };
}

/**
 * Main handler flow Event
 */
async function handleEvent(sock, jid, phone, text, session) {
  const step = session?.step || 'START';

  // ── START ─────────────────────────────────────────
  if (step === 'START') {
    startFlow(phone, 'EVENT');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'EVENT', status: 'EVENT_LEAD' });
    await sock.sendMessage(jid, { text: MESSAGES.EVENT_FORM_REQUEST });
    return;
  }

  // ── WAITING_FORM ──────────────────────────────────
  if (step === 'WAITING_FORM') {
    const data = parseEventForm(text);
    if (!data) {
      await sock.sendMessage(jid, { text: MESSAGES.EVENT_FORM_INVALID });
      return;
    }

    updateStep(phone, 'WAITING_CONFIRM', data);
    await saveOrUpdateLead({ phone, nama: data.namaPic, flow: 'EVENT', status: 'HOT_LEAD' });
    await sock.sendMessage(jid, { text: MESSAGES.EVENT_RECAP(data) });
    return;
  }

  // ── WAITING_CONFIRM ───────────────────────────────
  if (step === 'WAITING_CONFIRM') {
    if (text === '1' || text.includes('benar') || text.includes('ok') || text.includes('ya')) {
      updateStep(phone, 'CHECKING');
      await sock.sendMessage(jid, { text: MESSAGES.EVENT_PROCESSING });

      const currentSession = getSession(phone);
      const data = currentSession.data;
      const isAvailable = await checkEventAvailability(data.tanggal);

      if (isAvailable) {
        await saveEventBooking({ ...data, phone });
        await updateLeadStatus(phone, 'CONFIRMED_EVENT');
        await notifyEventAdmin(sock, phone, data);
        await sock.sendMessage(jid, { text: MESSAGES.EVENT_AVAILABLE(data) });
        clearSession(phone);

        // Schedule follow-up messages (non-blocking)
        scheduleFollowUp(sock, jid, data, 30);   // +30 menit
        scheduleFollowUp(sock, jid, data, 1440); // +24 jam
      } else {
        updateStep(phone, 'NOT_AVAILABLE');
        await sock.sendMessage(jid, { text: MESSAGES.EVENT_NOT_AVAILABLE(data) });
      }
      return;
    }

    if (text === '2' || text.includes('revisi') || text.includes('ubah')) {
      updateStep(phone, 'WAITING_FORM');
      await sock.sendMessage(jid, { text: MESSAGES.EVENT_FORM_REQUEST });
      return;
    }

    const currentSession = getSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.EVENT_RECAP(currentSession.data) });
    return;
  }

  // ── NOT_AVAILABLE ─────────────────────────────────
  if (step === 'NOT_AVAILABLE') {
    updateStep(phone, 'WAITING_FORM');
    await sock.sendMessage(jid, { text: `Boleh infokan tanggal alternatif ya kak 😊\n\n` + MESSAGES.EVENT_FORM_REQUEST });
    return;
  }

  // ── DONE ──────────────────────────────────────────
  if (step === 'DONE') {
    clearSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.GREETING });
    return;
  }
}

async function notifyEventAdmin(sock, phone, data) {
  if (!ADMIN_NUMBER) return;

  const budgetText = String(data.budget || '');
  const budgetNumber = parseInt(budgetText.replace(/\D/g, '')) || 0;
  const budgetParts = budgetText.match(/\d+/g)?.map(Number) || [];
  const maxBudgetPart = budgetParts.length ? Math.max(...budgetParts) : 0;
  const isHighValue = budgetNumber >= 15000000 || (/(juta|jt)/i.test(budgetText) && maxBudgetPart >= 15);
  const title = isHighValue ? '🔥 HIGH_VALUE_EVENT' : '✅ EVENT_CONFIRMED';
  const message = `${title}

Dari: wa.me/${phone}
Jenis acara: ${data.jenisAcara}
Tanggal: ${data.tanggal}
Jam: ${data.jam}
Estimasi tamu: ${data.estimasiTamu}
Budget: ${data.budget}
PIC: ${data.namaPic}
No HP PIC: ${data.nohpPic}
Request: ${data.request || '-'}`;

  try {
    await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, { text: message });
  } catch (e) {
    console.error('[Event] Gagal kirim notif admin:', e.message);
  }
}

/**
 * Kirim follow-up setelah N menit (non-blocking timer)
 */
function scheduleFollowUp(sock, jid, data, delayMinutes) {
  setTimeout(async () => {
    try {
      const message = delayMinutes <= 60
        ? MESSAGES.EVENT_FOLLOWUP_30MIN(data)
        : MESSAGES.EVENT_FOLLOWUP_24H(data);
      await sock.sendMessage(jid, { text: message });
    } catch (e) {
      console.error(`[Event] Gagal kirim follow-up +${delayMinutes}m:`, e.message);
    }
  }, delayMinutes * 60 * 1000);
}

module.exports = { handleEvent };
