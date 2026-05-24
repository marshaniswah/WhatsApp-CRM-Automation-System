const { createSession, SESSION_STATUS } = require('../services/session');
const { buildGreetingMessage } = require('./greetingBuilder');

async function sendMainMenu(sock, jid, customerKey) {
  createSession(customerKey, {
    jid,
    status: SESSION_STATUS.ACTIVE,
    currentFlow: 'main_menu',
    lastStep: 'waiting_menu_selection',
  });
  await sock.sendMessage(jid, { text: await buildGreetingMessage() });
}

module.exports = { sendMainMenu };
