/**
 * index.js
 * Entry point - inisialisasi Baileys WA connection.
 */

require('dotenv').config();

if (process.env.SUPPRESS_BAILEYS_SESSION_LOGS !== 'false') {
  installBaileysSessionLogFilter();
}

function installBaileysSessionLogFilter() {
  const originalConsole = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  };

  console.log = (...args) => {
    if (isBaileysSessionNoise(args)) return;
    originalConsole.log(...args);
  };

  console.warn = (...args) => {
    if (isBaileysSessionNoise(args)) return;
    originalConsole.warn(...args);
  };

  console.error = (...args) => {
    if (isBaileysSessionNoise(args)) return;
    originalConsole.error(...args);
  };
}

function isBaileysSessionNoise(args) {
  const text = args
    .map(arg => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
      return '';
    })
    .join(' ');

  return (
    text.includes('Closing session:') ||
    text.includes('Closing open session in favor of incoming prekey bundle') ||
    text.includes('Session error:Error: Bad MAC') ||
    text.includes('Session error: Error: Bad MAC') ||
    text.includes('Error: Bad MAC') ||
    text.includes('Failed to decrypt message with any known session')
  );
}

const path = require('path');
const http = require('http');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const pino = require('pino');
const { handleMessage } = require('./src/handlers/messageHandler');
const { setBot, startReminderCron } = require('./src/services/reminder');
const { isSettingsDashboardRequest, handleSettingsDashboard } = require('./src/admin/settingsDashboard');

const logger = pino({ level: process.env.LOG_LEVEL || 'silent' });
const AUTH_DIR = path.resolve(process.env.BAILEYS_AUTH_DIR || './auth_info_baileys');
const RECONNECT_DELAY_MS = parseInt(process.env.BAILEYS_RECONNECT_DELAY_MS, 10) || 5000;
const HEALTH_PORT = parseInt(process.env.HEALTH_PORT, 10) || 3000;
const HEALTH_MAX_DISCONNECTED_MS = parseInt(process.env.HEALTH_MAX_DISCONNECTED_MS, 10) || 3 * 60 * 1000;
const WATCHDOG_INTERVAL_MS = parseInt(process.env.WATCHDOG_INTERVAL_MS, 10) || 30 * 1000;

let activeSock = null;
let isStarting = false;
let reconnectTimer = null;
let reminderStarted = false;
let connectionState = 'starting';
let lastOpenAt = 0;
let lastCloseAt = 0;
let lastMessageAt = 0;

async function startBot() {
  if (isStarting) return activeSock;
  isStarting = true;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    console.log(`\nLudo Chatbot starting... (WA version: ${version.join('.')})`);
    console.log(`Auth dir: ${AUTH_DIR}\n`);

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      logger,
      printQRInTerminal: false,
      browser: ['Ludo Chatbot', 'Chrome', '1.0.0'],
      markOnlineOnConnect: true,
      syncFullHistory: false,
    });

    activeSock = sock;
    isStarting = false;

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log('\nScan QR code berikut dengan WhatsApp di HP:\n');
        qrcode.generate(qr, { small: true });
        console.log('\nMenunggu scan...\n');
      }

      if (connection === 'close') {
        connectionState = 'close';
        lastCloseAt = Date.now();
        const reason = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = reason !== DisconnectReason.loggedOut;

        console.log(`\nKoneksi terputus. Alasan: ${reason || 'unknown'}`);

        if (shouldReconnect) {
          scheduleReconnect();
        } else {
          console.log(`Bot telah logout. Stop PM2, hapus folder auth (${AUTH_DIR}), lalu restart dan scan QR ulang.\n`);
          process.exit(1);
        }
      }

      if (connection === 'open') {
        connectionState = 'open';
        lastOpenAt = Date.now();
        console.log('\nLudo Chatbot berhasil terhubung ke WhatsApp!\n');
        console.log(`Nomor bot: ${process.env.BOT_NUMBER}`);
        console.log(`Admin: ${process.env.ADMIN_NUMBER}`);
        console.log(`Google Sheet ID: ${process.env.GOOGLE_SHEET_ID}`);
        console.log('\n-------------------------------------------\n');

        setBot(sock);

        if (!reminderStarted) {
          startReminderCron();
          reminderStarted = true;
        }
      }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        if (msg.key.remoteJid === 'status@broadcast') continue;

        try {
          lastMessageAt = Date.now();
          await handleMessage(sock, msg);
        } catch (err) {
          console.error('Gagal memproses pesan:', err);
        }
      }
    });

    return sock;
  } catch (err) {
    isStarting = false;
    throw err;
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;

  console.log(`Mencoba reconnect dalam ${Math.round(RECONNECT_DELAY_MS / 1000)} detik...\n`);
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    try {
      await startBot();
    } catch (err) {
      console.error('Gagal reconnect:', err);
      scheduleReconnect();
    }
  }, RECONNECT_DELAY_MS);
}

function startHealthServer() {
  const server = http.createServer(async (req, res) => {
    try {
      if (isSettingsDashboardRequest(req)) {
        await handleSettingsDashboard(req, res);
        return;
      }
    } catch (err) {
      console.error('[SettingsDashboard] Error:', err);
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
      return;
    }

    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/health') {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'not_found' }));
      return;
    }

    const disconnectedFor = connectionState === 'open' ? 0 : Date.now() - (lastCloseAt || Date.now());
    const healthy = connectionState === 'open' || disconnectedFor <= HEALTH_MAX_DISCONNECTED_MS;
    const body = {
      ok: healthy,
      connectionState,
      isStarting,
      reconnectScheduled: Boolean(reconnectTimer),
      lastOpenAt,
      lastCloseAt,
      lastMessageAt,
      disconnectedFor,
    };

    res.writeHead(healthy ? 200 : 503, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  });

  server.listen(HEALTH_PORT, '0.0.0.0', () => {
    console.log(`Healthcheck aktif di port ${HEALTH_PORT}`);
  });

  return server;
}

function startConnectionWatchdog() {
  setInterval(() => {
    if (connectionState === 'open') return;
    if (!lastCloseAt) return;

    const disconnectedFor = Date.now() - lastCloseAt;
    if (disconnectedFor <= HEALTH_MAX_DISCONNECTED_MS) return;

    console.error(`Koneksi WA stale selama ${Math.round(disconnectedFor / 1000)} detik. Restart process agar Docker menghidupkan ulang.`);
    process.exit(1);
  }, WATCHDOG_INTERVAL_MS);
}

function shutdown(signal) {
  console.log(`\n${signal} diterima. Ludo Chatbot dimatikan.\n`);
  if (reconnectTimer) clearTimeout(reconnectTimer);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

startHealthServer();
startConnectionWatchdog();

startBot().catch(err => {
  console.error('Gagal start bot:', err);
  process.exit(1);
});
