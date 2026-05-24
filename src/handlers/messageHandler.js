/**
 * messageHandler.js
 * Main router with main-menu-first behavior and admin takeover guard.
 */

require('dotenv').config();
const MESSAGES = require('../config/messages');
const { MAIN_MENU_CHOICES, CLOSING_KEYWORDS } = require('../config/keywords');
const { saveOrUpdateLead } = require('../services/sheets');
const {
  SESSION_STATUS,
  getSession,
  resetSession,
  setAdminTakeover,
} = require('../services/session');
const { isWithinBotWorkingHours } = require('../utils/operatingHours');
const { getChatbotSettings } = require('../services/chatbotSettingsService');
const { getOutsideHoursMessage } = require('../bot/greetingBuilder');
const { extractCustomerKey, isAdminJid } = require('../utils/jid');
const { isAdminCommand, handleAdminCommand } = require('../admin/adminCommands');
const { sendMainMenu } = require('../bot/mainMenu');
const { notifyAdmins } = require('../admin/adminNotification');
const logger = require('../utils/logger');

const { handleDineIn } = require('../flows/dineIn');
const { handleEvent } = require('../flows/event');
const { handleMenu } = require('../flows/menu');
const { handleBantuan } = require('../flows/bantuan');
const { handleNobar } = require('../flows/nobar');

async function handleMessage(sock, msg) {
  const jid = msg.key?.remoteJid;
  if (!jid || jid.endsWith('@g.us') || msg.key.fromMe) return;

  const text = getMessageText(msg);
  if (!text) return;

  try {
    if (isAdminJid(jid) && isAdminCommand(text)) {
      await handleAdminCommand(sock, msg, text);
      return;
    }

    const customer = extractCustomerKey(jid);
    const session = getSession(customer);
    const textLower = text.trim().toLowerCase();

    if (session?.status === SESSION_STATUS.ADMIN_TAKEOVER) {
      await handleAdminTakeoverCustomerMessage(sock, jid, customer, textLower, session);
      if (isBotReturnCommand(textLower) || session.lastStep === 'admin_return_confirmation') return;
      console.log(`[BOT PAUSED] Admin takeover active for ${customer}`);
      return;
    }

    const chatbotSettings = await getChatbotSettings();
    if (chatbotSettings.outsideHoursEnabled && !isWithinBotWorkingHours(new Date(), chatbotSettings)) {
      await sock.sendMessage(jid, { text: await getOutsideHoursMessage() });
      await saveOrUpdateLead({
        phone: customer,
        flow: 'OUTSIDE_HOURS',
        status: 'OUTSIDE_OPERATIONAL_HOURS',
      }).catch(() => {});
      return;
    }

    if (isMenuCommand(textLower)) {
      resetSession(customer);
      await sendMainMenu(sock, jid, customer);
      return;
    }

    if (isClosingIntent(textLower)) {
      resetSession(customer);
      const closingMessage = textLower.includes('jadi') || textLower.includes('batal')
        ? MESSAGES.CLOSING_CANCEL
        : MESSAGES.CLOSING_THANKS;
      await sock.sendMessage(jid, { text: closingMessage });
      return;
    }

    if (!session || session.status === SESSION_STATUS.NEW || session.status === SESSION_STATUS.COMPLETED || !session.currentFlow) {
      await sendMainMenu(sock, jid, customer);
      return;
    }

    if (session.currentFlow === 'main_menu') {
      await handleMainMenuSelection(sock, jid, customer, textLower);
      return;
    }

    if (session.currentFlow === 'DINE_IN' || session.currentFlow === 'dine_in') {
      logger.info({ jid, currentFlow: session.currentFlow, lastStep: session.lastStep || session.step, action: 'routing_to_dine_in_flow' });
      await handleDineIn(sock, jid, customer, text, session);
      return;
    }

    if (session.currentFlow === 'EVENT' || session.currentFlow === 'event') {
      logger.info({ jid, currentFlow: session.currentFlow, lastStep: session.lastStep || session.step, action: 'routing_to_event_flow' });
      await handleEvent(sock, jid, customer, text, session);
      return;
    }

    if (session.currentFlow === 'NOBAR' || session.currentFlow === 'nobar') {
      logger.info({ jid, currentFlow: session.currentFlow, lastStep: session.lastStep || session.step, action: 'routing_to_nobar_flow' });
      await handleNobar(sock, jid, customer, text, session);
      return;
    }

    if (session.currentFlow === 'BANTUAN' || session.currentFlow === 'bantuan') {
      logger.info({ jid, currentFlow: session.currentFlow, lastStep: session.lastStep || session.step, action: 'routing_to_help_flow' });
      await handleBantuan(sock, jid, customer, text, session);
      return;
    }

    await sendMainMenu(sock, jid, customer);
  } catch (err) {
    console.error('[Handler] Error:', err);
    await handleTechnicalError(sock, jid, text, err);
  }
}

async function handleMainMenuSelection(sock, jid, customer, textLower) {
  const choice = MAIN_MENU_CHOICES[textLower];
  if (!choice) {
    await sock.sendMessage(jid, { text: MESSAGES.INVALID_CHOICE });
    return;
  }

  if (choice === 'DINE_IN') {
    await handleDineIn(sock, jid, customer, textLower, { step: 'START', currentFlow: 'DINE_IN' });
    return;
  }

  if (choice === 'EVENT' || choice === 'NOBAR') {
    if (choice === 'NOBAR') {
      await handleNobar(sock, jid, customer, textLower, { step: 'START', currentFlow: 'NOBAR' });
      return;
    }
    await handleEvent(sock, jid, customer, textLower, { step: 'START', currentFlow: 'EVENT' });
    return;
  }

  if (choice === 'MENU') {
    await handleMenu(sock, jid, customer);
    return;
  }

  if (choice === 'BANTUAN') {
    await handleBantuan(sock, jid, customer, textLower, { step: 'START', currentFlow: 'BANTUAN' });
    return;
  }

  await sock.sendMessage(jid, { text: MESSAGES.INVALID_CHOICE });
}

async function handleAdminTakeoverCustomerMessage(sock, jid, customer, textLower, session) {
  if (session.lastStep === 'admin_return_confirmation') {
    if (textLower === '1' || textLower.includes('ya')) {
      resetSession(customer);
      await sendMainMenu(sock, jid, customer);
      return;
    }

    if (textLower === '2' || textLower.includes('tidak') || textLower.includes('lanjut')) {
      setAdminTakeover(customer, session.handoverReason || 'admin_takeover');
      await sock.sendMessage(jid, { text: MESSAGES.BOT_RETURN_CANCELLED });
      return;
    }

    await sock.sendMessage(jid, { text: MESSAGES.BOT_RETURN_CONFIRMATION });
    return;
  }

  if (isBotReturnCommand(textLower)) {
    const { updateSession } = require('../services/session');
    updateSession(customer, {
      lastStep: 'admin_return_confirmation',
      step: 'admin_return_confirmation',
    });
    await sock.sendMessage(jid, { text: MESSAGES.BOT_RETURN_CONFIRMATION });
  }
}

async function handleTechnicalError(sock, jid, originalText, err) {
  const customer = jid ? extractCustomerKey(jid) : 'unknown';
  if (jid) await sock.sendMessage(jid, { text: MESSAGES.TECHNICAL_HANDOVER || MESSAGES.ERROR_GENERIC });

  await saveOrUpdateLead({
    phone: customer,
    flow: 'ERROR',
    status: 'TECHNICAL_ERROR',
    notes: err?.message || String(err),
  }).catch(() => {});

  await notifyAdmins(sock, 'Technical Error', customer, {
    rawMessage: originalText,
    request: err?.stack || err?.message || String(err),
  }, 'technical_error').catch(() => {});

  setAdminTakeover(customer, 'technical_error');
}

function getMessageText(msg) {
  return (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption ||
    ''
  ).trim();
}

function isMenuCommand(textLower) {
  return textLower === 'menu';
}

function isBotReturnCommand(textLower) {
  return ['bot', 'chatbot', 'menu bot'].includes(textLower);
}

function isClosingIntent(textLower) {
  const exactMatch = CLOSING_KEYWORDS.some(kw => textLower === kw);
  const phraseMatch = ['terima kasih', 'makasih', 'thanks', 'thank you', 'ga jadi', 'gak jadi', 'batal aja']
    .some(phrase => textLower.includes(phrase));
  return exactMatch || phraseMatch;
}

module.exports = { handleMessage };
