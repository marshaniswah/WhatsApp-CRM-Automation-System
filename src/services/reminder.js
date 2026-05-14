/**
 * reminder.js
 * Cron job untuk mengirim reminder H-3 jam sebelum reservasi dine-in
 */

require('dotenv').config();
const cron = require('node-cron');
const { getPendingDineInReminders, markReminderSent } = require('./sheets');
const MESSAGES = require('../config/messages');

let botInstance = null;

/**
 * Set referensi ke bot instance Baileys
 * Dipanggil dari index.js setelah bot terhubung
 */
function setBot(bot) {
  botInstance = bot;
}

/**
 * Format nomor WA untuk Baileys: 628xxx@s.whatsapp.net
 */
function formatJid(phone) {
  const cleaned = phone.replace(/\D/g, '');
  return `${cleaned}@s.whatsapp.net`;
}

/**
 * Cek dan kirim reminder dine-in
 * Dijalankan setiap 15 menit
 */
async function checkAndSendReminders() {
  if (!botInstance) {
    console.warn('[Reminder] Bot instance belum siap, skip cek reminder.');
    return;
  }

  try {
    const pending = await getPendingDineInReminders();
    if (pending.length === 0) return;

    console.log(`[Reminder] Ditemukan ${pending.length} reminder yang perlu dikirim.`);

    for (const booking of pending) {
      try {
        const jid = formatJid(booking.phone);
        const message = MESSAGES.DINEIN_REMINDER({
          tanggal: booking.tanggal,
          jam: booking.jam,
          kapasitas: booking.kapasitas,
          nomorKursi: booking.nomorKursi,
          request: booking.request,
          area: booking.area,
        });

        await botInstance.sendMessage(jid, { text: message });
        await markReminderSent(booking.rowIndex);

        console.log(`[Reminder] ✅ Reminder terkirim ke ${booking.phone} (${booking.nama})`);

        // Delay antar pesan agar tidak spam
        await new Promise(r => setTimeout(r, 2000));
      } catch (err) {
        console.error(`[Reminder] ❌ Gagal kirim ke ${booking.phone}:`, err.message);
      }
    }
  } catch (err) {
    console.error('[Reminder] Error saat cek reminders:', err.message);
  }
}

/**
 * Start cron job — jalankan setiap 15 menit
 */
function startReminderCron() {
  // Setiap 15 menit: menit ke-0, 15, 30, 45
  cron.schedule('*/15 * * * *', async () => {
    console.log('[Reminder] Cek pending reminders...');
    await checkAndSendReminders();
  });

  console.log('[Reminder] Cron job aktif — cek setiap 15 menit.');
}

module.exports = { setBot, startReminderCron };
