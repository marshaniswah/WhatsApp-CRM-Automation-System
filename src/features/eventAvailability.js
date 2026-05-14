const { confirmEventRequest } = require('../services/eventService');

async function checkAndSaveEventRequest(data) {
  return confirmEventRequest(data);
}

module.exports = {
  checkAndSaveEventRequest,
};
