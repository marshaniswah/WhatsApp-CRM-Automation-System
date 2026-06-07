const {
  getChatbotSettingsRows,
  updateChatbotSettingRow,
} = require('./sheets');

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'Your Business';

const DEFAULT_GREETING_MESSAGE = `Hello! 👋

Welcome to *${BUSINESS_NAME}* 🍽️

How can we help you today? 😊

1. Dine-In Reservation
2. Event / Function / Gathering / Collaboration
3. Watch Party
4. Menu Options
5. Help / Other Questions

Please reply with your menu choice 🙌`;

const DEFAULT_OUTSIDE_HOURS_MESSAGE = `Hello! 😊
Thank you for reaching out to ${BUSINESS_NAME}.

We are currently outside of our operating hours.
Operating hours: 10:00 - 23:00

We will respond to your message as soon as we're back online 🙏`;

const DEFAULT_SETTINGS = {
  greeting_message: DEFAULT_GREETING_MESSAGE,
  announcement_message: '',
  announcement_enabled: 'false',
  announcement_position: 'before',
  outside_hours_message: DEFAULT_OUTSIDE_HOURS_MESSAGE,
  outside_hours_enabled: 'true',
  operational_open_time: process.env.BOT_WORKING_HOUR_START || '10:00',
  operational_close_time: process.env.BOT_WORKING_HOUR_END || '23:00',
  timezone: process.env.TIMEZONE || 'Asia/Jakarta',
};

const CACHE_TTL_MS = parseInt(process.env.CHATBOT_SETTINGS_CACHE_TTL_MS, 10) || 30 * 1000;
let cache = null;
let cacheLoadedAt = 0;

async function getChatbotSettings({ forceRefresh = false } = {}) {
  if (!forceRefresh && cache && Date.now() - cacheLoadedAt < CACHE_TTL_MS) {
    return cache;
  }

  try {
    const rows = await getChatbotSettingsRows();
    const settings = { ...DEFAULT_SETTINGS };

    for (let i = 1; i < rows.length; i++) {
      const [key, value, isActive] = rows[i];
      if (!key) continue;
      settings[String(key).trim()] = String(value ?? '');
      settings[`${String(key).trim()}__active`] = parseBoolean(isActive, true);
    }

    cache = normalizeSettings(settings);
    cacheLoadedAt = Date.now();
    return cache;
  } catch (err) {
    console.error('[Settings] Failed to load chatbot_settings, using defaults:', err.message);
    cache = normalizeSettings({ ...DEFAULT_SETTINGS });
    cacheLoadedAt = Date.now();
    return cache;
  }
}

async function updateChatbotSetting(settingKey, settingValue, isActive = true, updatedBy = 'admin_dashboard') {
  await updateChatbotSettingRow(settingKey, settingValue, isActive, updatedBy);
  cache = null;
}

async function updateChatbotSettings(updates, updatedBy = 'admin_dashboard') {
  for (const item of updates) {
    await updateChatbotSetting(item.key, item.value, item.isActive, updatedBy);
  }
  return getChatbotSettings({ forceRefresh: true });
}

function normalizeSettings(settings) {
  return {
    greetingMessage: nonEmpty(settings.greeting_message, DEFAULT_SETTINGS.greeting_message),
    announcementMessage: String(settings.announcement_message || '').trim(),
    announcementEnabled: parseBoolean(settings.announcement_enabled, false),
    announcementPosition: ['before', 'after'].includes(settings.announcement_position)
      ? settings.announcement_position
      : 'before',
    outsideHoursMessage: nonEmpty(settings.outside_hours_message, DEFAULT_SETTINGS.outside_hours_message),
    outsideHoursEnabled: parseBoolean(settings.outside_hours_enabled, true),
    operationalOpenTime: normalizeTime(settings.operational_open_time || DEFAULT_SETTINGS.operational_open_time),
    operationalCloseTime: normalizeTime(settings.operational_close_time || DEFAULT_SETTINGS.operational_close_time),
    timezone: nonEmpty(settings.timezone, DEFAULT_SETTINGS.timezone),
    raw: settings,
  };
}

function nonEmpty(value, fallback) {
  const text = String(value || '').trim();
  return text || fallback;
}

function parseBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes', 'ya', 'on', 'active', 'aktif'].includes(String(value).toLowerCase());
}

function normalizeTime(value) {
  const text = String(value || '').trim().replace('.', ':');
  const match = text.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '10:00';
  const hour = Math.min(Math.max(parseInt(match[1], 10), 0), 23);
  const minute = Math.min(Math.max(parseInt(match[2], 10), 0), 59);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

module.exports = {
  DEFAULT_GREETING_MESSAGE,
  DEFAULT_OUTSIDE_HOURS_MESSAGE,
  getChatbotSettings,
  updateChatbotSetting,
  updateChatbotSettings,
};
