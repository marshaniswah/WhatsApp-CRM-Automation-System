/**
 * session.js
 * Session/state management per nomor WA.
 */

require('dotenv').config();
const MemorySessionStore = require('../sessions/memorySessionStore');
const { SESSION_STATUS } = require('../sessions/sessionStatus');

const TIMEOUT_MS = (parseInt(process.env.SESSION_TIMEOUT_MINUTES, 10) || 30) * 60 * 1000;
const store = new MemorySessionStore(TIMEOUT_MS);

function nowIso() {
  return new Date().toISOString();
}

function normalizeKey(jidOrPhone) {
  return String(jidOrPhone || '')
    .replace('@s.whatsapp.net', '')
    .replace('@lid', '')
    .replace(/\D/g, '') || String(jidOrPhone || '');
}

function normalizeSession(key, data = {}) {
  const currentFlow = data.currentFlow || data.flow || null;
  const lastStep = data.lastStep || data.step || null;
  return {
    jid: data.jid || (String(key).includes('@') ? key : `${key}@s.whatsapp.net`),
    status: data.status || SESSION_STATUS.ACTIVE,
    currentFlow,
    flow: currentFlow,
    lastStep,
    step: lastStep,
    data: data.data || {},
    handoverReason: data.handoverReason || null,
    adminTakeoverAt: data.adminTakeoverAt || null,
    updatedAt: data.updatedAt || nowIso(),
    ...data,
  };
}

function getSession(jidOrPhone) {
  return store.get(normalizeKey(jidOrPhone));
}

function setSession(jidOrPhone, data) {
  const key = normalizeKey(jidOrPhone);
  store.set(key, normalizeSession(key, { ...data, updatedAt: nowIso() }));
}

function createSession(jidOrPhone, data = {}) {
  const key = normalizeKey(jidOrPhone);
  const session = normalizeSession(key, {
    status: SESSION_STATUS.ACTIVE,
    currentFlow: 'main_menu',
    lastStep: 'waiting_menu_selection',
    data: {},
    ...data,
    updatedAt: nowIso(),
  });
  store.set(key, session);
  return session;
}

function updateSession(jidOrPhone, patch = {}) {
  const key = normalizeKey(jidOrPhone);
  const current = getSession(key) || createSession(key);
  const next = normalizeSession(key, {
    ...current,
    ...patch,
    data: patch.data ? { ...current.data, ...patch.data } : current.data,
    updatedAt: nowIso(),
  });
  store.set(key, next);
  return next;
}

function clearSession(jidOrPhone) {
  store.delete(normalizeKey(jidOrPhone));
}

function resetSession(jidOrPhone) {
  clearSession(jidOrPhone);
  return createSession(jidOrPhone, {
    status: SESSION_STATUS.NEW,
    currentFlow: 'main_menu',
    lastStep: 'waiting_menu_selection',
  });
}

function updateStep(phone, step, additionalData = {}) {
  const session = getSession(phone);
  if (!session) return;

  const status = step.includes('CONFIRM')
    ? SESSION_STATUS.WAITING_CONFIRMATION
    : SESSION_STATUS.WAITING_INPUT;

  setSession(phone, {
    ...session,
    status,
    step,
    lastStep: step,
    data: { ...session.data, ...additionalData },
  });
}

function startFlow(phone, flow) {
  setSession(phone, {
    status: SESSION_STATUS.ACTIVE,
    flow,
    currentFlow: flow,
    step: 'START',
    lastStep: 'START',
    data: {},
  });
}

function setAdminTakeover(jidOrPhone, reason = 'admin_takeover') {
  const session = getSession(jidOrPhone) || createSession(jidOrPhone);
  return updateSession(jidOrPhone, {
    ...session,
    status: SESSION_STATUS.ADMIN_TAKEOVER,
    handoverReason: reason,
    adminTakeoverAt: nowIso(),
    lastStep: 'pending_admin_confirmation',
    step: 'pending_admin_confirmation',
  });
}

function isAdminTakeover(jidOrPhone) {
  return getSession(jidOrPhone)?.status === SESSION_STATUS.ADMIN_TAKEOVER;
}

setInterval(() => {
  store.cleanup();
}, 10 * 60 * 1000);

module.exports = {
  SESSION_STATUS,
  getSession,
  setSession,
  createSession,
  updateSession,
  resetSession,
  clearSession,
  updateStep,
  startFlow,
  setAdminTakeover,
  isAdminTakeover,
};
