/**
 * nobar.js
 * Flow: Nobar / Watch Party
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { startFlow, updateStep, clearSession } = require('../services/session');
const { saveOrUpdateLead, updateLeadStatus } = require('../services/sheets');
const { sendNobarFormMessages } = require('../features/nobarFlow');
const { parseNobarForm } = require('../features/nobarParser');
const { buildNobarRecap } = require('../features/nobarRecap');
const { checkAndSaveEventRequest } = require('../features/eventAvailability');
const { sendAdminHandover, startAdminTakeover } = require('../features/adminHandover');
const { recordInvalidAttempt } = require('../utils/formValidator');
const { wait, randomInt } = require('../utils/randomMessage');
const logger = require('../utils/logger');

async function handleNobar(sock, jid, phone, text, session) {
  const step = session?.step || 'START';
  const normalizedText = String(text || '').trim().toLowerCase();

  if (step === 'START') {
    startFlow(phone, 'NOBAR');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'NOBAR', status: 'NOBAR_LEAD' });
    await sendNobarFormMessages(sock, jid);
    return;
  }

  if (step === 'WAITING_FORM') {
    const data = parseNobarForm(text);
    if (!data) {
      const attempts = recordInvalidAttempt(phone, session);
      if (attempts >= 3) {
        await sendAdminHandover(sock, jid, 'Nobar / Watch Party', phone, { rawMessage: text }, 'parse_failed');
        return;
      }

      await sock.sendMessage(jid, { text: MESSAGES.NOBAR_FORM_INVALID });
      await wait(randomInt(700, 1500));
      await sock.sendMessage(jid, { text: MESSAGES.NOBAR_FORM_TEMPLATE });
      return;
    }

    updateStep(phone, 'WAITING_CONFIRM', { ...data, invalidAttempts: 0 });
    await saveOrUpdateLead({ phone, nama: data.namaPic, flow: 'NOBAR', status: 'HOT_LEAD' });
    logger.info({ jid, currentFlow: session?.currentFlow || 'NOBAR', recapType: 'nobar', action: 'build_nobar_recap' });
    await sock.sendMessage(jid, { text: buildNobarRecap(data) });
    return;
  }

  if (step === 'WAITING_CONFIRM') {
    if (isConfirmation(normalizedText)) {
      const data = {
        ...(session.data || {}),
        phone,
        customerJid: jid,
      };

      try {
        await checkAndSaveEventRequest(data);
        await updateLeadStatus(phone, 'NOBAR_PENDING_ADMIN_CONFIRMATION');
        await startAdminTakeover(sock, jid, 'Nobar / Watch Party', phone, data, 'customer_confirmed_recap', MESSAGES.NOBAR_AVAILABLE(data));
      } catch (err) {
        console.error('[Nobar] Failed to save request:', err.message);
        await startAdminTakeover(sock, jid, 'Nobar / Watch Party', phone, {
          ...data,
          adminNotes: `Save failed: ${err.message}`,
        }, 'technical_error_after_recap', MESSAGES.NOBAR_AVAILABLE(data));
      }
      return;
    }

    if (isRevision(normalizedText)) {
      updateStep(phone, 'WAITING_FORM');
      await sendNobarFormMessages(sock, jid);
      return;
    }

    await sock.sendMessage(jid, {
      text: MESSAGES.NOBAR_CONFIRM_INVALID(session.data || {}),
    });
    return;
  }

  clearSession(phone);
  await sock.sendMessage(jid, { text: MESSAGES.GREETING });
}

function isConfirmation(text) {
  return text === '1' || text.includes('benar') || text.includes('ok') || text.includes('oke') || text.includes('ya');
}

function isRevision(text) {
  return text === '2' || text.includes('revisi') || text.includes('ubah');
}

module.exports = { handleNobar };
