const MESSAGES = require('../config/messages');

function buildDineInRecap(data) {
  return MESSAGES.DINEIN_RECAP(data);
}

module.exports = {
  buildDineInRecap,
};
