const MESSAGES = require('../config/messages');

const ADMIN_NUMBER = process.env.ADMIN_NUMBER || process.env.BOT_NUMBER;

async function notifyAdmin(sock, type, customer, data = {}, reason = 'pending_admin_confirmation') {
  if (!ADMIN_NUMBER) return;

  await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, {
    text: MESSAGES.ADMIN_HANDOVER_NOTIFICATION(type, customer, data, reason),
  }).catch(err => {
    console.error('[AdminHandover] Gagal kirim notif admin:', err.message);
  });
}

async function sendAdminHandover(sock, jid, type, customer, data = {}, reason) {
  await notifyAdmin(sock, type, customer, data, reason);
  await sock.sendMessage(jid, { text: MESSAGES.ADMIN_HANDOVER_FALLBACK });
}

module.exports = {
  notifyAdmin,
  sendAdminHandover,
};
