/**
 * greeting.js
 * Flow 1: Greeting & Main Menu
 */

const MESSAGES = require('../config/messages');
const { createSession, SESSION_STATUS } = require('../services/session');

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
  await sock.sendMessage(jid, { text: MESSAGES.GREETING });
}

module.exports = { handleGreeting };
