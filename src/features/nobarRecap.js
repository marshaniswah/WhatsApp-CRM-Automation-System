const MESSAGES = require('../config/messages');

function buildNobarRecap(data) {
  return MESSAGES.NOBAR_RECAP(data);
}

module.exports = {
  buildNobarRecap,
};
