const { updateSession } = require('../services/session');

function recordInvalidAttempt(phone, session, key = 'invalidAttempts') {
  const nextCount = ((session?.data && session.data[key]) || 0) + 1;
  updateSession(phone, {
    data: {
      [key]: nextCount,
    },
  });
  return nextCount;
}

function clearInvalidAttempts(phone, session, key = 'invalidAttempts') {
  updateSession(phone, {
    data: {
      ...(session?.data || {}),
      [key]: 0,
    },
  });
}

module.exports = {
  recordInvalidAttempt,
  clearInvalidAttempts,
};
