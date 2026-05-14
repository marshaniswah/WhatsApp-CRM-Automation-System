const MESSAGES = require('../config/messages');
const { saveOrUpdateLead } = require('../services/sheets');

const ADMIN_NUMBER = process.env.ADMIN_NUMBER || process.env.BOT_NUMBER;

async function handoverToAdmin(sock, jid, phone, reason, originalMessage = '') {
  await saveOrUpdateLead({
    phone,
    flow: 'HUMAN_FALLBACK',
    status: 'NEED_HUMAN',
    notes: `${reason}${originalMessage ? ` | ${originalMessage}` : ''}`,
  }).catch(() => {});

  if (ADMIN_NUMBER) {
    await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, {
      text: MESSAGES.ADMIN_NOTIFICATION(phone, `${reason}\n\nPesan user: ${originalMessage || '-'}`),
    }).catch(() => {});
  }

  await sock.sendMessage(jid, { text: MESSAGES.HUMAN_HANDOVER });
}

module.exports = {
  handoverToAdmin,
};
