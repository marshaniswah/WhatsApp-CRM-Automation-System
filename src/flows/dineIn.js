/**
 * dineIn.js
 * Flow 2: Dine-In Reservasi
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { startFlow, updateStep, clearSession } = require('../services/session');
const { saveOrUpdateLead, updateLeadStatus } = require('../services/sheets');
const { sendDineInFormMessages } = require('../features/dineInFlow');
const { parseDineInForm } = require('../features/dineInParser');
const { buildDineInRecap } = require('../features/dineInRecap');
const { saveDineInReservationRequest } = require('../services/dineInService');
const { sendAdminHandover, startAdminTakeover } = require('../features/adminHandover');
const { recordInvalidAttempt } = require('../utils/formValidator');
const { wait, randomInt } = require('../utils/randomMessage');

async function handleDineIn(sock, jid, phone, text, session) {
  const step = session?.step || 'START';
  const normalizedText = String(text || '').trim().toLowerCase();

  if (step === 'START') {
    startFlow(phone, 'DINE_IN');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'DINE_IN', status: 'DINE_IN_LEAD' });
    await sendDineInFormMessages(sock, jid);
    return;
  }

  if (step === 'WAITING_FORM') {
    const data = parseDineInForm(text);
    if (!data) {
      const attempts = recordInvalidAttempt(phone, session);
      if (attempts >= 3) {
        await sendAdminHandover(sock, jid, 'Dine In', phone, { rawMessage: text }, 'parse_failed');
        return;
      }

      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_INVALID });
      await wait(randomInt(700, 1500));
      await sock.sendMessage(jid, { text: MESSAGES.DINEIN_FORM_TEMPLATE });
      return;
    }

    updateStep(phone, 'WAITING_CONFIRM', { ...data, invalidAttempts: 0 });
    await saveOrUpdateLead({ phone, nama: data.nama, flow: 'DINE_IN', status: 'HOT_LEAD' });
    await sock.sendMessage(jid, { text: buildDineInRecap(data) });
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
        await saveDineInReservationRequest(data);
        await updateLeadStatus(phone, 'DINE_IN_PENDING_ADMIN_CONFIRMATION');
        await startAdminTakeover(sock, jid, 'Dine In Reservation', phone, data, 'customer_confirmed_recap', MESSAGES.DINEIN_PENDING_ADMIN(data));
      } catch (err) {
        console.error('[DineIn] Failed to save request:', err.message);
        await startAdminTakeover(sock, jid, 'Dine In Reservation', phone, {
          ...data,
          adminNotes: `Save failed: ${err.message}`,
        }, 'technical_error_after_recap', MESSAGES.DINEIN_PENDING_ADMIN(data));
      }
      return;
    }

    if (isRevision(normalizedText)) {
      updateStep(phone, 'WAITING_FORM');
      await sendDineInFormMessages(sock, jid);
      return;
    }

    await sock.sendMessage(jid, { text: MESSAGES.DINEIN_CONFIRM_INVALID(session.data || {}) });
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

module.exports = { handleDineIn };
