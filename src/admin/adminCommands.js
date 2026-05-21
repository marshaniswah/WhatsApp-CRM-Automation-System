const {
  getSession,
  resetSession,
  setAdminTakeover,
  updateSession,
  SESSION_STATUS,
} = require('../services/session');

function isAdminCommand(text) {
  return String(text || '').trim().startsWith('/bot ');
}

async function handleAdminCommand(sock, msg, text) {
  const parts = String(text || '').trim().split(/\s+/);
  const command = parts[1];
  const customer = normalizeCustomer(parts[2]);

  if (!['pause', 'resume', 'done', 'selesai', 'status'].includes(command) || !customer) {
    await sock.sendMessage(msg.key.remoteJid, {
      text: 'Format command:\n/bot pause 628xxxx\n/bot done 628xxxx\n/bot selesai 628xxxx\n/bot resume 628xxxx\n/bot status 628xxxx',
    });
    return;
  }

  if (command === 'pause') {
    setAdminTakeover(customer, 'admin_manual_pause');
    await sock.sendMessage(msg.key.remoteJid, {
      text: `Bot sudah dipause untuk customer ${customer}.\nAdmin bisa melanjutkan chat secara manual.`,
    });
    return;
  }

  if (command === 'resume' || command === 'done' || command === 'selesai') {
    resetSession(customer);
    updateSession(customer, {
      status: command === 'resume' ? SESSION_STATUS.NEW : SESSION_STATUS.COMPLETED,
      currentFlow: null,
      flow: null,
      lastStep: command === 'resume' ? 'waiting_menu_selection' : 'admin_done',
      step: command === 'resume' ? 'waiting_menu_selection' : 'admin_done',
      data: {},
      handoverReason: null,
      adminTakeoverAt: null,
    });
    await sock.sendMessage(msg.key.remoteJid, {
      text: command === 'resume'
        ? `Bot sudah diaktifkan kembali untuk customer ${customer}.\nCustomer akan diarahkan ke menu utama saat chat berikutnya.`
        : `Sesi admin untuk customer ${customer} sudah selesai.\nBot akan aktif kembali dan customer akan diarahkan ke menu utama pada chat berikutnya.`,
    });
    return;
  }

  const session = getSession(customer);
  await sock.sendMessage(msg.key.remoteJid, {
    text: buildStatusMessage(customer, session),
  });
}

function normalizeCustomer(input) {
  return String(input || '').replace(/\D/g, '');
}

function buildStatusMessage(customer, session) {
  if (!session) {
    return `Session customer ${customer} belum ada.`;
  }

  return `Session customer ${customer}:

Status: ${session.status || '-'}
Current Flow: ${session.currentFlow || session.flow || '-'}
Last Step: ${session.lastStep || session.step || '-'}
Updated At: ${session.updatedAt || '-'}`;
}

module.exports = {
  isAdminCommand,
  handleAdminCommand,
};
