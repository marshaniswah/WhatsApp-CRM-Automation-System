function getOperatingHoursConfig(settings = {}) {
  return {
    timezone: settings.timezone || process.env.TIMEZONE || 'Asia/Jakarta',
    botWorkingHourStart: settings.operationalOpenTime || process.env.BOT_WORKING_HOUR_START || '10:00',
    botWorkingHourEnd: settings.operationalCloseTime || process.env.BOT_WORKING_HOUR_END || '23:00',
    normalLastOrderTime: process.env.NORMAL_LAST_ORDER_TIME || '00:30',
    normalAreaCloseTime: process.env.NORMAL_AREA_CLOSE_TIME || '01:00',
    eventClosingFlexible: parseBoolean(process.env.EVENT_CLOSING_FLEXIBLE, true),
  };
}

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes', 'ya'].includes(String(value).toLowerCase());
}

function buildNormalClosingInfo() {
  const config = getOperatingHoursConfig();
  return `Jam operasional Senin-Minggu: 10.00 AM - ${formatDisplayTime(config.normalAreaCloseTime)}
Last order: ${formatDisplayTime(config.normalLastOrderTime)}`;
}

function isWithinBotWorkingHours(date = new Date(), settings = {}) {
  const config = getOperatingHoursConfig(settings);
  const nowMinutes = getMinutesInTimezone(date, config.timezone);
  const start = parseTimeToMinutes(config.botWorkingHourStart);
  const end = parseTimeToMinutes(config.botWorkingHourEnd);

  if (start === end) return true;
  if (start < end) return nowMinutes >= start && nowMinutes <= end;
  return nowMinutes >= start || nowMinutes <= end;
}

function buildOutsideWorkingHoursMessage() {
  const config = getOperatingHoursConfig();
  return `Halo kak

Saat ini kami sedang di luar jam operasional ya kak.
Pesan kakak sudah kami terima dan akan dibantu kembali saat jam operasional.

Jam operasional Senin-Minggu:
10.00 AM - ${formatDisplayTime(config.normalAreaCloseTime)}
Last order: ${formatDisplayTime(config.normalLastOrderTime)}

Terima kasih kak.`;
}

function getMinutesInTimezone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = Number(parts.find(part => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find(part => part.type === 'minute')?.value || 0);
  return hour * 60 + minute;
}

function parseTimeToMinutes(value) {
  const [hourRaw, minuteRaw = '0'] = String(value || '').replace('.', ':').split(':');
  return (parseInt(hourRaw, 10) || 0) * 60 + (parseInt(minuteRaw, 10) || 0);
}

function formatDisplayTime(value) {
  const [hourRaw, minuteRaw = '00'] = String(value || '').replace('.', ':').split(':');
  const hour = parseInt(hourRaw, 10) || 0;
  const minute = String(parseInt(minuteRaw, 10) || 0).padStart(2, '0');
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}.${minute} ${suffix}`;
}

module.exports = {
  getOperatingHoursConfig,
  buildNormalClosingInfo,
  isWithinBotWorkingHours,
  buildOutsideWorkingHoursMessage,
  formatDisplayTime,
};
