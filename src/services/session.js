/**
 * session.js
 * In-memory session/state management per nomor WA
 * Auto-expire setelah SESSION_TIMEOUT_MINUTES menit tidak aktif
 */

require('dotenv').config();

const TIMEOUT_MS = (parseInt(process.env.SESSION_TIMEOUT_MINUTES) || 30) * 60 * 1000;

// Store: { phoneNumber: { flow, step, data, lastActivity } }
const sessions = new Map();

/**
 * Ambil session user. Jika tidak ada, return null.
 */
function getSession(phone) {
  const session = sessions.get(phone);
  if (!session) return null;

  // Cek apakah sudah timeout
  if (Date.now() - session.lastActivity > TIMEOUT_MS) {
    sessions.delete(phone);
    return null;
  }

  // Update lastActivity
  session.lastActivity = Date.now();
  return session;
}

/**
 * Set / update session user
 */
function setSession(phone, data) {
  sessions.set(phone, {
    ...data,
    lastActivity: Date.now()
  });
}

/**
 * Reset / hapus session user (kembali ke state awal)
 */
function clearSession(phone) {
  sessions.delete(phone);
}

/**
 * Update step di session yang sudah ada
 */
function updateStep(phone, step, additionalData = {}) {
  const session = getSession(phone);
  if (!session) return;
  sessions.set(phone, {
    ...session,
    step,
    data: { ...session.data, ...additionalData },
    lastActivity: Date.now()
  });
}

/**
 * Buat session baru untuk flow tertentu
 */
function startFlow(phone, flow) {
  sessions.set(phone, {
    flow,
    step: 'START',
    data: {},
    lastActivity: Date.now()
  });
}

/**
 * Cleanup periodic: hapus semua session yang expired
 * Dipanggil setiap 10 menit
 */
setInterval(() => {
  const now = Date.now();
  for (const [phone, session] of sessions.entries()) {
    if (now - session.lastActivity > TIMEOUT_MS) {
      sessions.delete(phone);
    }
  }
}, 10 * 60 * 1000);

module.exports = { getSession, setSession, clearSession, updateStep, startFlow };
