/**
 * sheets.js
 * Google Sheets API integration
 * Handles: save lead, save booking, check availability, update status
 */

require('dotenv').config();
const { google } = require('googleapis');
const path = require('path');

const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const CREDENTIALS_PATH = path.resolve(process.env.GOOGLE_CREDENTIALS_PATH || './credentials/google-service-account.json');
const MAX_CAPACITY = parseInt(process.env.MAX_CAPACITY_PER_SLOT) || 40;
const DEFAULT_SEATS = Array.from({ length: 30 }, (_, index) => String(index + 1));
const SEAT_LIST = (process.env.LUDO_SEATS || '')
  .split(',')
  .map(seat => seat.trim())
  .filter(Boolean);
const AVAILABLE_SEATS = SEAT_LIST.length > 0 ? SEAT_LIST : DEFAULT_SEATS;
const RECOMMENDATION_TIMES = (process.env.RESERVATION_TIME_SLOTS || '11.00,12.00,13.00,14.00,15.00,16.00,17.00,18.00,19.00,20.00,21.00,22.00')
  .split(',')
  .map(time => time.trim())
  .filter(Boolean);

// Tab names
const TAB = {
  LEADS: process.env.SHEET_LEADS || 'Leads_Data',
  DINEIN: process.env.SHEET_DINEIN || 'DineInReservations',
  EVENT: process.env.SHEET_EVENT || 'Events',
  SETTINGS: process.env.SHEET_SETTINGS || 'chatbot_settings',
};

// =============================================
// Auth
// =============================================
let sheetsClient = null;

async function getClient() {
  if (sheetsClient) return sheetsClient;

  const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const authClient = await auth.getClient();
  sheetsClient = google.sheets({ version: 'v4', auth: authClient });
  return sheetsClient;
}

// =============================================
// Helpers
// =============================================

function nowString() {
  return new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
}

/**
 * Ambil semua rows dari sebuah tab
 */
async function getRows(tabName) {
  const sheets = await getClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${quoteTab(tabName)}!A:Z`,
  });
  return res.data.values || [];
}

/**
 * Append baris baru ke tab
 */
async function appendRow(tabName, row) {
  const sheets = await getClient();
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${quoteTab(tabName)}!A:A`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [row] },
  });
}

async function ensureTabExists(tabName, headers = []) {
  const sheets = await getClient();
  const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
  const exists = (spreadsheet.data.sheets || [])
    .some(sheet => sheet.properties?.title === tabName);

  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: {
        requests: [
          {
            addSheet: {
              properties: { title: tabName },
            },
          },
        ],
      },
    });
  }

  if (headers.length > 0) {
    const rows = await getRows(tabName).catch(() => []);
    if (rows.length === 0) await appendRow(tabName, headers);
  }
}

/**
 * Update baris tertentu (berdasarkan nomor baris, 1-indexed)
 */
async function updateRow(tabName, rowIndex, row) {
  const sheets = await getClient();
  const totalCols = row.length;
  const lastCol = String.fromCharCode(64 + totalCols);
  await sheets.spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range: `${quoteTab(tabName)}!A${rowIndex}:${lastCol}${rowIndex}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [row] },
  });
}

function quoteTab(tabName) {
  return `'${String(tabName).replace(/'/g, "''")}'`;
}

function normalizeSeat(seat) {
  return String(seat || '').trim().toLowerCase();
}

// =============================================
// LEADS DATA
// =============================================

/**
 * Cek apakah nomor sudah ada di Leads_Data
 * Return: { rowIndex, row } atau null
 */
async function findLeadByPhone(phone) {
  const rows = await getRows(TAB.LEADS);
  for (let i = 1; i < rows.length; i++) { // skip header row (i=0)
    if (rows[i][2] === phone) {
      return { rowIndex: i + 1, row: rows[i] };
    }
  }
  return null;
}

/**
 * Simpan atau update lead ke Leads_Data
 * Kolom: Tanggal | Nama | No HP | Source | Flow | Status | Revenue | Notes
 */
async function saveOrUpdateLead({ phone, nama, flow, status = 'NEW', notes = '' }) {
  const existing = await findLeadByPhone(phone);
  const row = [
    nowString(),       // A: Tanggal
    nama || '',        // B: Nama
    phone,             // C: No HP
    'WA_BOT',          // D: Source
    flow,              // E: Flow
    status,            // F: Status
    0,                 // G: Revenue
    notes,             // H: Notes
  ];

  if (existing) {
    // Update data yang ada
    row[0] = existing.row[0]; // Pertahankan tanggal pertama masuk
    row[1] = nama || existing.row[1]; // Update nama jika ada baru
    row[4] = flow;     // Update flow
    row[5] = status;   // Update status
    row[7] = notes;    // Update notes
    await updateRow(TAB.LEADS, existing.rowIndex, row);
  } else {
    await appendRow(TAB.LEADS, row);
  }
}

/**
 * Update status lead berdasarkan nomor HP
 */
async function updateLeadStatus(phone, status) {
  const existing = await findLeadByPhone(phone);
  if (!existing) return;
  const row = [...existing.row];
  row[5] = status; // Kolom F: Status
  await updateRow(TAB.LEADS, existing.rowIndex, row);
}

// =============================================
// DINE-IN BOOKINGS
// =============================================

/**
 * Cek ketersediaan slot dine-in
 * Logic: hitung total pax yang sudah booking untuk tanggal+jam yang sama
 * Jika total + pax_baru > MAX_CAPACITY → tidak tersedia
 */
async function checkDineInAvailability(tanggal, jam, paxBaru) {
  const rows = await getRows(TAB.DINEIN);
  let totalPax = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowTanggal = row[0] || '';
    const rowJam = row[1] || '';
    const rowStatus = row[7] || '';

    // Hanya hitung yang statusnya bukan CANCELLED
    if (rowTanggal === tanggal && rowJam === jam && rowStatus !== 'CANCELLED') {
      const pax = parseInt(row[2]) || 0;
      totalPax += pax;
    }
  }

  return (totalPax + paxBaru) <= MAX_CAPACITY;
}

async function getDineInBookingsBySlot(tanggal, jam) {
  const rows = await getRows(TAB.DINEIN);
  const bookings = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowTanggal = row[0] || '';
    const rowJam = row[1] || '';
    const rowStatus = row[7] || '';

    if (rowTanggal === tanggal && rowJam === jam && rowStatus !== 'CANCELLED') {
      bookings.push({
        rowIndex: i + 1,
        tanggal: rowTanggal,
        jam: rowJam,
        kapasitas: parseInt(row[2], 10) || 0,
        nama: row[3] || '',
        phone: row[4] || '',
        nomorKursi: row[5] || '',
        request: row[6] || '',
        status: rowStatus,
      });
    }
  }

  return bookings;
}

async function findSeatConflict(tanggal, jam, nomorKursi) {
  if (!nomorKursi || normalizeSeat(nomorKursi) === 'bebas') return null;
  const bookings = await getDineInBookingsBySlot(tanggal, jam);
  return bookings.find(booking => normalizeSeat(booking.nomorKursi) === normalizeSeat(nomorKursi)) || null;
}

async function getAvailableSeats(tanggal, jam, limit = 5) {
  const bookings = await getDineInBookingsBySlot(tanggal, jam);
  const bookedSeats = new Set(bookings.map(booking => normalizeSeat(booking.nomorKursi)).filter(Boolean));
  return AVAILABLE_SEATS
    .filter(seat => !bookedSeats.has(normalizeSeat(seat)))
    .slice(0, limit);
}

async function getAvailableTimesForSeat(tanggal, nomorKursi, pax, limit = 5) {
  const results = [];

  for (const jam of RECOMMENDATION_TIMES) {
    const seatConflict = await findSeatConflict(tanggal, jam, nomorKursi);
    const capacityAvailable = await checkDineInAvailability(tanggal, jam, pax);
    if (!seatConflict && capacityAvailable) {
      results.push(jam);
    }
    if (results.length >= limit) break;
  }

  return results;
}

/**
 * Simpan request dine-in.
 * Kolom: reservation_id | created_at | customer_jid | tanggal | jam | jumlah_orang |
 * nama | kursi | request | status | admin_notes
 */
async function saveDineInBooking(data) {
  const row = [
    data.reservationId || createReservationId(),
    nowString(),
    data.customerJid || data.phone || '',
    data.tanggal,
    data.jam,
    data.jumlahOrang || data.kapasitas,
    data.nama,
    data.nomorKursi || '',
    data.request || '',
    data.status || 'pending_admin_confirmation',
    data.adminNotes || '',
  ];
  await appendRow(TAB.DINEIN, row);
}

async function findDuplicateDineInBooking(phone, tanggal, jam, nama = '') {
  const rows = await getRows(TAB.DINEIN);
  const targetName = String(nama || '').trim().toLowerCase();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowTanggal = row[0] || '';
    const rowJam = row[1] || '';
    const rowNama = String(row[3] || '').trim().toLowerCase();
    const rowPhone = row[4] || '';
    const rowStatus = row[7] || '';

    if (
      rowPhone === phone &&
      rowTanggal === tanggal &&
      rowJam === jam &&
      (!targetName || rowNama === targetName) &&
      rowStatus !== 'CANCELLED'
    ) {
      return { rowIndex: i + 1, row };
    }
  }
  return null;
}

/**
 * Ambil semua booking dine-in yang belum dikirim reminder
 * dan waktunya H-3 jam dari sekarang
 */
async function getPendingDineInReminders() {
  const rows = await getRows(TAB.DINEIN);
  const now = new Date();
  const results = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const reminderSent = row[8] || 'NO';
    const status = row[7] || '';

    if (reminderSent === 'YES' || status === 'CANCELLED') continue;

    try {
      // Parse tanggal & jam dari sheet (format: DD/MM, HH.mm)
      const [day, month] = (row[0] || '').split('/');
      const [hour, minute] = (row[1] || '').split('.');
      const year = now.getFullYear();
      const bookingTime = new Date(year, parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute) || 0);

      const diffMs = bookingTime - now;
      const diffHours = diffMs / (1000 * 60 * 60);

      // Kirim reminder jika H-3 jam (±15 menit tolerance)
      if (diffHours > 2.75 && diffHours <= 3.25) {
        results.push({
          rowIndex: i + 1,
          phone: row[4],
          nama: row[3],
          tanggal: row[0],
          jam: row[1],
          kapasitas: row[2],
          nomorKursi: row[5],
          request: row[6],
          area: `Kursi: ${row[5] || '-'} | Request: ${row[6] || '-'}`,
        });
      }
    } catch (e) {
      // Skip baris yang gagal di-parse
    }
  }

  return results;
}

/**
 * Mark reminder sebagai sudah dikirim
 */
async function markReminderSent(rowIndex) {
  const rows = await getRows(TAB.DINEIN);
  const row = [...(rows[rowIndex - 1] || [])];
  row[8] = 'YES';
  await updateRow(TAB.DINEIN, rowIndex, row);
}

// =============================================
// EVENT BOOKINGS
// =============================================

/**
 * Simpan request event.
 * Kolom: event_id | created_at | customer_jid | tanggal_acara | jam_mulai | durasi_acara |
 * jumlah_orang | nama_pic | nomor_whatsapp | kategori_acara | area_tempat |
 * nobar_match | request_khusus | status | admin_notes
 */
async function saveEventBooking(data) {
  const row = [
    data.eventId || createEventId(),
    nowString(),
    data.customerJid || data.phone || '',
    data.tanggalAcara,
    data.jamMulai,
    data.durasiAcara,
    data.jumlahOrang,
    data.namaPic,
    data.nomorWhatsapp,
    data.kategoriAcara || data.jenisAcara,
    data.areaTempat || data.areaDiinginkan,
    data.nobarMatch || '',
    data.requestKhusus || '',
    data.status || 'pending_admin_confirmation',
    data.adminNotes || '',
  ];
  await appendRow(TAB.EVENT, row);
}

/**
 * Cek ketersediaan event berdasarkan tanggal dan area.
 * Jika sheet masih memakai struktur lama, fallback ke pengecekan tanggal lama.
 */
async function checkEventAvailability(tanggal, jamMulai = '', areaDiinginkan = '') {
  const rows = await getRows(TAB.EVENT);
  const schema = getEventSheetSchema(rows);

  for (let i = schema.hasHeader ? 1 : 0; i < rows.length; i++) {
    const row = rows[i];

    if (schema.usesNewSchema) {
      const rowTanggal = row[3] || '';
      const rowArea = row[10] || '';
      const rowStatus = String(row[13] || row[12] || '').toLowerCase();

      if (
        rowTanggal === tanggal &&
        isActiveEventStatus(rowStatus) &&
        isSameAreaOrUnknown(rowArea, areaDiinginkan)
      ) {
        return false;
      }
      continue;
    }

    const rowTanggal = row[1] || '';
    const rowStatus = String(row[9] || '').toLowerCase();
    if (rowTanggal === tanggal && isActiveEventStatus(rowStatus)) {
      return false;
    }
  }
  return true;
}

function getEventSheetSchema(rows) {
  const header = (rows[0] || []).map(cell => String(cell || '').toLowerCase());
  const hasNewHeader = header.includes('event_id') || header.includes('tanggal_acara');
  const hasOldHeader = header.includes('jenis acara') || header.includes('tanggal');
  return {
    hasHeader: hasNewHeader || hasOldHeader,
    usesNewSchema: hasNewHeader || ((rows[0] || []).length >= 14 && !hasOldHeader),
  };
}

function isActiveEventStatus(status) {
  return !['cancelled', 'canceled', 'unavailable'].includes(status);
}

function isSameAreaOrUnknown(existingArea, requestedArea) {
  const existing = normalizeArea(existingArea);
  const requested = normalizeArea(requestedArea);
  return !existing || !requested || existing === requested;
}

function normalizeArea(value) {
  return String(value || '').trim().toLowerCase();
}

function createEventId() {
  return `EVT-${Date.now()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
}

function createReservationId() {
  return `DIN-${Date.now()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
}

// =============================================
// CHATBOT SETTINGS
// =============================================

async function getChatbotSettingsRows() {
  return getRows(TAB.SETTINGS);
}

async function updateChatbotSettingRow(settingKey, settingValue, isActive = true, updatedBy = 'admin_dashboard') {
  await ensureTabExists(TAB.SETTINGS, ['setting_key', 'setting_value', 'is_active', 'updated_at', 'updated_by']);
  const rows = await getRows(TAB.SETTINGS);
  const now = nowString();
  const key = String(settingKey || '').trim();
  const row = [
    key,
    String(settingValue ?? ''),
    isActive ? 'TRUE' : 'FALSE',
    now,
    updatedBy,
  ];

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === key) {
      await updateRow(TAB.SETTINGS, i + 1, row);
      return;
    }
  }

  await appendRow(TAB.SETTINGS, row);
}

module.exports = {
  saveOrUpdateLead,
  updateLeadStatus,
  checkDineInAvailability,
  getDineInBookingsBySlot,
  findSeatConflict,
  getAvailableSeats,
  getAvailableTimesForSeat,
  findDuplicateDineInBooking,
  saveDineInBooking,
  getPendingDineInReminders,
  markReminderSent,
  saveEventBooking,
  checkEventAvailability,
  getChatbotSettingsRows,
  updateChatbotSettingRow,
};
