const MESSAGES = require('../config/messages');

async function sendHelpMenu(sock, jid) {
  await sock.sendMessage(jid, { text: MESSAGES.HELP_MENU });
}

module.exports = {
  sendHelpMenu,
};
