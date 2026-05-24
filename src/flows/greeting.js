/**
 * greeting.js
 * Flow 1: Greeting & Main Menu
 */

const { createSession, SESSION_STATUS } = require('../services/session');
const { buildGreetingMessage } = require('../bot/greetingBuilder');

/**
 * Kirim pesan greeting + main menu
 */
async function handleGreeting(sock, jid, phone) {
  createSession(phone, {
    jid,
    status: SESSION_STATUS.ACTIVE,
    currentFlow: 'main_menu',
    lastStep: 'waiting_menu_selection',
  });
  await sock.sendMessage(jid, { text: await buildGreetingMessage() });
}

module.exports = { handleGreeting };
