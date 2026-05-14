/**
 * event.js
 * Flow 3: Event / Function / Gathering / Collabs / Nobar
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { startFlow, updateStep, clearSession } = require('../services/session');
const { saveOrUpdateLead, updateLeadStatus } = require('../services/sheets');
const { sendEventFormMessages } = require('../features/eventFlow');
const { parseEventForm } = require('../features/eventParser');
const { buildEventRecap, buildEventClosingNote } = require('../features/eventRecap');
const { checkAndSaveEventRequest } = require('../features/eventAvailability');
const { notifyAdmin, sendAdminHandover } = require('../features/adminHandover');

async function handleEvent(sock, jid, phone, text, session) {
  const step = session?.step || 'START';
  const normalizedText = String(text || '').trim().toLowerCase();

  if (step === 'START') {
    startFlow(phone, 'EVENT');
    updateStep(phone, 'WAITING_FORM');
    await saveOrUpdateLead({ phone, flow: 'EVENT', status: 'EVENT_LEAD' });
    await sendEventFormMessages(sock, jid);
    return;
  }

  if (step === 'WAITING_FORM') {
    const data = parseEventForm(text);
    if (!data) {
      await sendAdminHandover(sock, jid, 'Event / Nobar', phone, { rawMessage: text }, 'parse_failed');
      clearSession(phone);
      return;
    }

    updateStep(phone, 'WAITING_CONFIRM', data);
    await saveOrUpdateLead({ phone, nama: data.namaPic, flow: 'EVENT', status: 'HOT_LEAD' });
    await sock.sendMessage(jid, { text: buildEventRecap(data) });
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
        await updateLeadStatus(phone, 'EVENT_PENDING_ADMIN_CONFIRMATION');
        await notifyAdmin(sock, 'Event / Nobar', phone, data, 'pending_admin_confirmation');
        clearSession(phone);
        await sock.sendMessage(jid, { text: MESSAGES.EVENT_AVAILABLE(data) });
      } catch (err) {
        console.error('[Event] Failed to save request:', err.message);
        await sendAdminHandover(sock, jid, 'Event / Nobar', phone, data, 'technical_error');
        clearSession(phone);
      }
      return;
    }

    if (isRevision(normalizedText)) {
      updateStep(phone, 'WAITING_FORM');
      await sendEventFormMessages(sock, jid);
      return;
    }

    await sock.sendMessage(jid, {
      text: MESSAGES.EVENT_CONFIRM_INVALID(session.data || {}, buildEventClosingNote()),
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

module.exports = { handleEvent };
