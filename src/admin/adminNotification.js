const { parseAdminJids } = require('../utils/jid');
const MESSAGES = require('../config/messages');

async function notifyAdmins(sock, type, customer, data = {}, reason = 'pending_admin_confirmation') {
  const text = MESSAGES.ADMIN_HANDOVER_NOTIFICATION(type, customer, data, reason);
  const adminJids = parseAdminJids();

  for (const jid of adminJids) {
    await sock.sendMessage(jid, { text }).catch(err => {
      console.error(`[AdminNotification] Failed to notify ${jid}:`, err.message);
    });
  }
}

module.exports = { notifyAdmins };
