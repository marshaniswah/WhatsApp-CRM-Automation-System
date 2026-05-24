const { getChatbotSettings } = require('../services/chatbotSettingsService');

async function buildGreetingMessage() {
  const settings = await getChatbotSettings();
  const greeting = settings.greetingMessage;
  const announcement = settings.announcementEnabled
    ? settings.announcementMessage
    : '';

  if (!announcement) return greeting;

  return settings.announcementPosition === 'after'
    ? joinMessages(greeting, announcement)
    : joinMessages(announcement, greeting);
}

async function getOutsideHoursMessage() {
  const settings = await getChatbotSettings();
  return settings.outsideHoursMessage;
}

async function isOutsideHoursAutoReplyEnabled() {
  const settings = await getChatbotSettings();
  return settings.outsideHoursEnabled;
}

function joinMessages(...parts) {
  return parts
    .map(part => String(part || '').trim())
    .filter(Boolean)
    .join('\n\n');
}

module.exports = {
  buildGreetingMessage,
  getOutsideHoursMessage,
  isOutsideHoursAutoReplyEnabled,
};
