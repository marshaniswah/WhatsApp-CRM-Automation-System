/**
 * session.js
 * Session/state management per nomor WA.
 */

require('dotenv').config();
const MemorySessionStore = require('../sessions/memorySessionStore');

const TIMEOUT_MS = (parseInt(process.env.SESSION_TIMEOUT_MINUTES, 10) || 30) * 60 * 1000;
const store = new MemorySessionStore(TIMEOUT_MS);

function getSession(phone) {
  return store.get(phone);
}

function setSession(phone, data) {
  store.set(phone, data);
}

function clearSession(phone) {
  store.delete(phone);
}

function updateStep(phone, step, additionalData = {}) {
  const session = getSession(phone);
  if (!session) return;

  setSession(phone, {
    ...session,
    step,
    data: { ...session.data, ...additionalData },
  });
}

function startFlow(phone, flow) {
  setSession(phone, {
    flow,
    step: 'START',
    data: {},
  });
}

setInterval(() => {
  store.cleanup();
}, 10 * 60 * 1000);

module.exports = { getSession, setSession, clearSession, updateStep, startFlow };
