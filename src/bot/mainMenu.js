const MESSAGES = require('../config/messages');
const { createSession, SESSION_STATUS } = require('../services/session');

async function sendMainMenu(sock, jid, customerKey) {
  createSession(customerKey, {
    jid,
    status: SESSION_STATUS.ACTIVE,
    currentFlow: 'main_menu',
    lastStep: 'waiting_menu_selection',
  });
  await sock.sendMessage(jid, { text: MESSAGES.GREETING });
}

module.exports = { sendMainMenu };
