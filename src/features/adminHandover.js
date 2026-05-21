const MESSAGES = require('../config/messages');
const { notifyAdmins } = require('../admin/adminNotification');
const { setAdminTakeover } = require('../services/session');

async function notifyAdmin(sock, type, customer, data = {}, reason = 'pending_admin_confirmation') {
  await notifyAdmins(sock, type, customer, data, reason);
}

async function sendAdminHandover(sock, jid, type, customer, data = {}, reason) {
  await notifyAdmin(sock, type, customer, data, reason);
  const message = ['parse_failed', 'technical_error', 'validation_failed'].includes(reason)
    ? MESSAGES.ERROR_ADMIN_HANDOVER
    : MESSAGES.ADMIN_HANDOVER_FALLBACK;
  await sock.sendMessage(jid, { text: message });
  setAdminTakeover(customer, reason || 'admin_handover');
}

async function startAdminTakeover(sock, jid, type, customer, data = {}, reason = 'customer_confirmed_recap', message) {
  await notifyAdmin(sock, type, customer, data, reason);
  await sock.sendMessage(jid, { text: message || MESSAGES.ADMIN_TAKEOVER_STARTED });
  setAdminTakeover(customer, reason);
}

module.exports = {
  notifyAdmin,
  sendAdminHandover,
  startAdminTakeover,
};
