/**
 * dineIn.js
 * Flow 2: Dine-In Reservasi
 */

require('dotenv').config();
const path = require('path');
const MESSAGES = require('../config/messages');
const { getSession, startFlow, updateStep, clearSession } = require('../services/session');
const {
  saveOrUpdateLead,
  updateLeadStatus,
} = require('../services/sheets');
const { confirmDineInBooking } = require('../services/reservationService');
const { addDineInWaitlist } = require('../features/waitlist');
const { validateReservationInput } = require('../utils/validators');

const DENAH_LUDO_PATH = path.resolve(__dirname, '../../alur/Denah Ludo.jpeg');
const MAX_CAPACITY = parseInt(process.env.MAX_CAPACITY_PER_SLOT, 10) || 40;
const ADMIN_NUMBER = process.env.ADMIN_NUMBER || process.env.BOT_NUMBER;

/**
 * Parse input form dine-in dari satu pesan.
 * Format baru: "Tanggal, Jam, Jumlah orang, Nama Reservasi, Nomor Kursi, Request"
 */
function parseDineInForm(text) {
  const labeled = parseLabeledDineInForm(text);
  if (labeled) return labeled;

  const parts = text.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length < 5) return null;

  const tanggal = parts[0];
  const jam = parts[1];
  const kapasitas = parseInt(parts[2].replace(/\D/g, ''), 10);
  const nama = parts[3];
  const nomorKursi = parts[4];
  const request = parts.slice(5).join(', ') || '-';

  if (!tanggal || !jam || isNaN(kapasitas) || !nama || !nomorKursi) return null;
  return normalizeDineInData({ tanggal, jam, kapasitas, nama, nomorKursi, request });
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
      fields.kapasitas = parseInt(value.replace(/\D/g, ''), 10);
    } else if (key.includes('nama')) fields.nama = value;
    else if (key.includes('kursi') || key.includes('seat') || key.includes('meja')) fields.nomorKursi = value;
    else if (key.includes('request') || key.includes('catatan')) fields.request = value;
  }

  if (!fields.tanggal || !fields.jam || !fields.kapasitas || !fields.nama || !fields.nomorKursi) return null;
  return normalizeDineInData({
    tanggal: fields.tanggal,
    jam: fields.jam,
    kapasitas: fields.kapasitas,
    nama: fields.nama,
    nomorKursi: fields.nomorKursi,
    request: fields.request || '-',
  });
}

function normalizeDineInData(data) {
  const nomorKursi = data.nomorKursi || '-';
  const request = data.request || '-';
  return {
    ...data,
    nomorKursi,
    request,
    // Field kompatibilitas untuk reminder/copy lama. Di Sheets, kursi dan request disimpan terpisah.
    area: `Kursi: ${nomorKursi} | Request: ${request}`,
  };
}

/**
 * Parse alternatif tanggal + jam.
 * Format: "13/05, 18.00" atau "13/05 18.00"
 */
function parseAlternative(text) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const parts = cleaned.split(/[,\s]+/);
  if (parts.length < 2) return null;
  return { tanggal: parts[0], jam: parts[1] };
}

function parseSeatChoice(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return null;
  if (cleaned.includes(',') || /\s/.test(cleaned)) return null;
  if (/^(menu|bantuan|admin|ya|tidak|revisi|ubah)$/i.test(cleaned)) return null;
  return cleaned;
}

async function handleDineIn(sock, jid, phone, text, session) {
  const step = session?.step || 'START';

  if (step === 'START') {
    startFlow(phone, 'DINE_IN');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'DINE_IN', status: 'DINE_IN_LEAD' });
    await sendDenahLudo(sock, jid);
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_REQUEST });
    return;
  }

  if (step === 'WAITING_FORM') {
    const data = parseDineInForm(text);
    if (!data) {
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_INVALID });
      return;
    }

    const validation = validateReservationInput(data);
    if (!validation.ok) {
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_VALIDATION_ERROR(validation.errors) });
      return;
    }

    updateStep(phone, 'WAITING_CONFIRM', data);
    await saveOrUpdateLead({ phone, nama: data.nama, flow: 'DINE_IN', status: 'HOT_LEAD' });
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(data) });
    return;
  }

  if (step === 'WAITING_CONFIRM') {
    const lower = text.toLowerCase();

    if (text === '1' || lower.includes('benar') || lower.includes('ok') || lower.includes('ya')) {
      updateStep(phone, 'CHECKING');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_CHECKING });

      const currentSession = getSession(phone);
      const data = currentSession.data;

      if (data.kapasitas > MAX_CAPACITY) {
        updateStep(phone, 'WAITING_OVER_CAPACITY');
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_OVER_CAPACITY(data) });
        return;
      }

      const result = await confirmDineInBooking({ ...data, phone });

      if (result.status === 'CONFIRMED') {
        await updateLeadStatus(phone, 'CONFIRMED_BOOKING');
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_AVAILABLE(data) });
        clearSession(phone);
      } else if (result.status === 'DUPLICATE') {
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_DUPLICATE(data) });
        clearSession(phone);
      } else if (result.status === 'SEAT_TAKEN') {
        updateStep(phone, 'WAITING_SEAT_OR_ALT', {
          ...data,
          recommendedSeats: result.recommendedSeats,
          recommendedTimes: result.recommendedTimes,
        });
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_SEAT_TAKEN(data, result.recommendedSeats, result.recommendedTimes) });
      } else {
        updateStep(phone, 'NOT_AVAILABLE');
        await addDineInWaitlist(phone, data).catch(() => {});
        await sock.sendMessage(jid, { text: MESSAGES.DINEIN_NOT_AVAILABLE(data) });
      }
      return;
    }

    if (text === '2' || lower.includes('revisi') || lower.includes('ubah')) {
      updateStep(phone, 'WAITING_FORM');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_REVISION });
      return;
    }

    const currentSession = getSession(phone);
    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_CONFIRM_INVALID(currentSession.data) });
    return;
  }

  if (step === 'WAITING_OVER_CAPACITY') {
    const lower = text.toLowerCase();

    if (text === '1' || lower.includes('admin') || lower.includes('bantuan')) {
      const currentSession = getSession(phone);
      await saveOrUpdateLead({
        phone,
        nama: currentSession?.data?.nama,
        flow: 'DINE_IN',
        status: 'NEED_HUMAN',
        notes: `Over capacity dine-in: ${currentSession?.data?.kapasitas || '-'} pax`,
      });
      await notifyAdmin(sock, phone, currentSession?.data);
      clearSession(phone);
      await sock.sendMessage(jid, { text: MESSAGES.HUMAN_HANDOVER });
      return;
    }

    if (text === '2' || lower.includes('revisi') || lower.includes('ubah')) {
      updateStep(phone, 'WAITING_FORM');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_REVISION });
      return;
    }

    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_OVER_CAPACITY(getSession(phone).data) });
    return;
  }

  if (step === 'WAITING_SEAT_OR_ALT') {
    const currentSession = getSession(phone);
    const currentData = currentSession.data;
    const alt = parseAlternative(text);

    if (alt) {
      updateStep(phone, 'WAITING_CONFIRM', normalizeDineInData({ ...currentData, ...alt }));
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(getSession(phone).data) });
      return;
    }

    const seatChoice = parseSeatChoice(text);
    if (seatChoice) {
      updateStep(phone, 'WAITING_CONFIRM', normalizeDineInData({ ...currentData, nomorKursi: seatChoice }));
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(getSession(phone).data) });
      return;
    }

    await sock.sendMessage(jid, {
      text: MESSAGES.DINEIN_SEAT_TAKEN(currentData, currentData.recommendedSeats || [], currentData.recommendedTimes || []),
    });
    return;
  }

  if (step === 'NOT_AVAILABLE') {
    const lower = text.toLowerCase();

    if (text === '1' || lower.includes('hari yang sama') || lower.includes('jam lain')) {
      updateStep(phone, 'WAITING_ALT');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_SAME_DAY_ASK(getSession(phone).data) });
      return;
    }

    if (text === '2' || lower.includes('hari lain')) {
      updateStep(phone, 'WAITING_ALT');
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_ALTERNATIVE_OTHER_DAY_ASK });
      return;
    }

    const alt = parseAlternative(text);
    if (alt) {
      const currentSession = getSession(phone);
      updateStep(phone, 'WAITING_CONFIRM', { ...currentSession.data, ...alt });
      const updatedSession = getSession(phone);
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_RECAP(updatedSession.data) });
      return;
    }

    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_NOT_AVAILABLE_HELP(getSession(phone).data) });
    return;
  }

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

  clearSession(phone);
  await sock.sendMessage(jid, { text: MESSAGES.GREETING });
}

async function sendDenahLudo(sock, jid) {
  try {
    await sock.sendMessage(jid, {
      image: { url: DENAH_LUDO_PATH },
      caption: MESSAGES.DINEIN_SEAT_MAP_CAPTION,
    });
  } catch (err) {
    console.error('[DineIn] Gagal kirim denah:', err.message);
  }
}

async function notifyAdmin(sock, phone, data = {}) {
  if (!ADMIN_NUMBER) return;

  try {
    await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, {
      text: MESSAGES.ADMIN_NOTIFICATION(
        phone,
        `Dine-in butuh bantuan admin.\nTanggal: ${data.tanggal || '-'}\nJam: ${data.jam || '-'}\nJumlah: ${data.kapasitas || '-'} orang\nNama: ${data.nama || '-'}\nKursi: ${data.nomorKursi || '-'}\nRequest: ${data.request || '-'}`
      ),
    });
  } catch (err) {
    console.error('[DineIn] Gagal kirim notif admin:', err.message);
  }
}

module.exports = { handleDineIn };
