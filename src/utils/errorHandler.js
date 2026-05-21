const { setAdminTakeover } = require('../services/session');
const { notifyAdmins } = require('../admin/adminNotification');
const MESSAGES = require('../config/messages');

async function handleBotError(sock, jid, customer, err, originalMessage = '') {
  if (jid) {
    await sock.sendMessage(jid, { text: MESSAGES.TECHNICAL_HANDOVER || MESSAGES.ERROR_GENERIC }).catch(() => {});
  }

  await notifyAdmins(sock, 'Technical Error', customer, {
    rawMessage: originalMessage,
    request: err?.stack || err?.message || String(err),
  }, 'technical_error').catch(() => {});

  setAdminTakeover(customer, 'technical_error');
}

module.exports = { handleBotError };
