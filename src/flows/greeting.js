/**
 * greeting.js
 * Flow 1: Greeting & Main Menu
 */

const MESSAGES = require('../config/messages');
const { clearSession } = require('../services/session');

/**
 * Kirim pesan greeting + main menu
 */
async function handleGreeting(sock, jid, phone) {
  clearSession(phone);
  await sock.sendMessage(jid, { text: MESSAGES.GREETING });
}

module.exports = { handleGreeting };
