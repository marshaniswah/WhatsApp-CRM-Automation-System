/**
 * dineIn.js
 * Flow 2: Dine-In Reservasi
 * 
 * Steps:
 * START           → Minta form isi
 * WAITING_FORM    → User isi form 1 pesan → Parse → Recap
 * WAITING_CONFIRM → User konfirmasi (1=benar / 2=revisi)
 * CHECKING        → Cek availability di Sheets
 * NOT_AVAILABLE   → Tawarkan alternatif
 * WAITING_ALT     → User isi alternatif tanggal+jam
 * DONE            → Booking terkonfirmasi
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { getSession, setSession, startFlow, updateStep, clearSession } = require('../services/session');
const {
  checkDineInAvailability,
  saveDineInBooking,
  saveOrUpdateLead,
  updateLeadStatus,
} = require('../services/sheets');

/**
 * Parse input form dine-in dari satu pesan
 * Format: "12/05, 19.00, 4 orang, Riky, Indoor"
 */
function parseDineInForm(text) {
  const labeled = parseLabeledDineInForm(text);
  if (labeled) return labeled;

  // Split berdasarkan koma
  const parts = text.split(',').map(p => p.trim());
  if (parts.length < 4) return null;

  const tanggal = parts[0];                          // "12/05"
  const jam = parts[1];                              // "19.00"
  const kapasitasRaw = parts[2].replace(/\D/g, ''); // Ambil angka dari "4 orang"
  const nama = parts[3];                             // "Riky"

  const area = parts.slice(4).join(', ') || '-';

  const kapasitas = parseInt(kapasitasRaw);
  if (!tanggal || !jam || isNaN(kapasitas) || !nama) return null;

  return { tanggal, jam, kapasitas, nama, area };
}

function parseLabeledDineInForm(text) {
  const fields = {};
  const lines = text
    .split(/\n|,/)
    .map(line => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!match) continue;
    const key = match[1].toLowerCase().replace(/\s+/g, ' ');
    const value = match[2].trim();

    if (key.includes('tanggal')) fields.tanggal = value;
    else if (key.includes('jam')) fields.jam = value;
    else if (key.includes('pax') || key.includes('jumlah') || key.includes('kapasitas') || key.includes('orang')) {
      fields.kapasitas = parseInt(value.replace(/\D/g, ''));
    } else if (key.includes('nama')) fields.nama = value;
    else if (key.includes('area') || key.includes('request')) fields.area = value;
  }

  if (!fields.tanggal || !fields.jam || !fields.kapasitas || !fields.nama) return null;
  return {
    tanggal: fields.tanggal,
    jam: fields.jam,
    kapasitas: fields.kapasitas,
    nama: fields.nama,
    area: fields.area || '-',
  };
}

/**
 * Parse alternatif tanggal + jam
 * Format: "13/05, 18.00" atau "13/05 18.00"
 */
function parseAlternative(text) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const parts = cleaned.split(/[,\s]+/);
  if (parts.length < 2) return null;
  return { tanggal: parts[0], jam: parts[1] };
}

/**
 * Main handler untuk flow Dine-In
 */
async function handleDineIn(sock, jid, phone, text, session) {
  const step = session?.step || 'START';

  // ── START: Minta form ──────────────────────────────
  if (step === 'START') {
    startFlow(phone, 'DINE_IN');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'DINE_IN', status: 'DINE_IN_LEAD' });
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_REQUEST });
    return;
  }

  // ── WAITING_FORM: Terima & parse form ─────────────
  if (step === 'WAITING_FORM') {
    const data = parseDineInForm(text);
    if (!data) {
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_INVALID });
      return;
    }

    // Simpan data ke session
    updateStep(phone, 'WAITING_CONFIRM', data);
    await saveOrUpdateLead({ phone, nama: data.nama, flow: 'DINE_IN', status: 'HOT_LEAD' });

    // Kirim recap
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(data) });
    return;
  }

  // ── WAITING_CONFIRM: Konfirmasi atau revisi ────────
  if (step === 'WAITING_CONFIRM') {
    if (text === '1' || text.includes('benar') || text.includes('ok') || text.includes('ya')) {
      // Cek availability
      updateStep(phone, 'CHECKING');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_CHECKING });

      const currentSession = getSession(phone);
      const data = currentSession.data;
      const isAvailable = await checkDineInAvailability(data.tanggal, data.jam, data.kapasitas);

      if (isAvailable) {
        // TERSEDIA — simpan booking
        await saveDineInBooking({ ...data, phone });
        await updateLeadStatus(phone, 'CONFIRMED_BOOKING');
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_AVAILABLE(data) });
        clearSession(phone);
      } else {
        // TIDAK TERSEDIA — tawarkan alternatif
        updateStep(phone, 'NOT_AVAILABLE');
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_NOT_AVAILABLE(data) });
      }
      return;
    }

    if (text === '2' || text.includes('revisi') || text.includes('ubah')) {
      // Revisi — minta isi ulang form
      updateStep(phone, 'WAITING_FORM');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_REVISION });
      return;
    }

    // Input tidak dikenali
    const currentSession = getSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(currentSession.data) });
    return;
  }

  // ── NOT_AVAILABLE: User pilih alternatif ──────────
  if (step === 'NOT_AVAILABLE') {
    if (text === '1' || text.includes('hari yang sama') || text.includes('jam lain')) {
      updateStep(phone, 'WAITING_ALT');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_ASK });
      return;
    }
    if (text === '2' || text.includes('hari lain')) {
      updateStep(phone, 'WAITING_ALT');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_ASK });
      return;
    }
    // Coba parse langsung sebagai tanggal+jam baru
    const alt = parseAlternative(text);
    if (alt) {
      const currentSession = getSession(phone);
      updateStep(phone, 'WAITING_CONFIRM', { ...currentSession.data, ...alt });
      const updatedSession = getSession(phone);
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(updatedSession.data) });
      return;
    }
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_ASK });
    return;
  }

  // ── WAITING_ALT: User isi alternatif ──────────────
  if (step === 'WAITING_ALT') {
    const alt = parseAlternative(text);
    if (!alt) {
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_ASK });
      return;
    }
    const currentSession = getSession(phone);
    updateStep(phone, 'WAITING_CONFIRM', { ...currentSession.data, ...alt });
    const updatedSession = getSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(updatedSession.data) });
    return;
  }

  // ── DONE ──────────────────────────────────────────
  if (step === 'DONE') {
    clearSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.GREETING });
    return;
  }
}

module.exports = { handleDineIn };
