/**
 * index.js
 * Entry point — inisialisasi Baileys WA connection
 */

require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const pino = require('pino');
const { handleMessage } = require('./src/handlers/messageHandler');
const { setBot, startReminderCron } = require('./src/services/reminder');

const logger = pino({ level: process.env.LOG_LEVEL || 'silent' });

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info_baileys');
  const { version } = await fetchLatestBaileysVersion();

  console.log(`\n🤖 Ludo Chatbot starting... (WA version: ${version.join('.')})\n`);

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false, // kita handle manual
    browser: ['Ludo Chatbot', 'Chrome', '1.0.0'],
    markOnlineOnConnect: true,
  });

  // ── QR Code ────────────────────────────────────────
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n📱 Scan QR code berikut dengan WhatsApp di HP:\n');
      qrcode.generate(qr, { small: true });
      console.log('\n⏳ Menunggu scan...\n');
    }

    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = reason !== DisconnectReason.loggedOut;

      console.log(`\n🔴 Koneksi terputus. Alasan: ${reason}`);

      if (shouldReconnect) {
        console.log('🔄 Mencoba reconnect dalam 5 detik...\n');
        setTimeout(startBot, 5000);
      } else {
        console.log('❌ Bot telah logout. Hapus folder auth_info_baileys/ dan restart.\n');
        process.exit(1);
      }
    }

    if (connection === 'open') {
      console.log('\n✅ Ludo Chatbot berhasil terhubung ke WhatsApp!\n');
      console.log(`📞 Nomor bot: ${process.env.BOT_NUMBER}`);
      console.log(`🔔 Admin: ${process.env.ADMIN_NUMBER}`);
      console.log(`📊 Google Sheet ID: ${process.env.GOOGLE_SHEET_ID}`);
      console.log('\n-------------------------------------------\n');

      // Set bot instance ke reminder service
      setBot(sock);

      // Start cron job reminder
      startReminderCron();
    }
  });

  // ── Save credentials saat update ──────────────────
  sock.ev.on('creds.update', saveCreds);

  // ── Terima pesan masuk ────────────────────────────
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    // Hanya proses pesan baru (bukan history)
    if (type !== 'notify') return;

    for (const msg of messages) {
      // Skip status WA
      if (msg.key.remoteJid === 'status@broadcast') continue;

      await handleMessage(sock, msg);
    }
  });

  return sock;
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Ludo Chatbot dimatikan.\n');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled rejection:', reason);
});

// Start!
startBot().catch(err => {
  console.error('❌ Gagal start bot:', err);
  process.exit(1);
});
