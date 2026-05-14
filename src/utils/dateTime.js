/**
 * Date/time helpers for Indonesian reservation input.
 */

function normalizeDate(input) {
  const raw = String(input || '').trim();
  const match = raw.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
  if (!match) return null;

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = match[3]
    ? normalizeYear(match[3])
    : new Date().getFullYear();

  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

function normalizeTime(input) {
  const raw = String(input || '').trim().replace(':', '.');
  const match = raw.match(/^(\d{1,2})(?:\.(\d{1,2}))?$/);
  if (!match) return null;

  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2] || '0', 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return `${String(hour).padStart(2, '0')}.${String(minute).padStart(2, '0')}`;
}

function isPastDateTime(dateInput, timeInput) {
  const date = normalizeDate(dateInput);
  const time = normalizeTime(timeInput);
  if (!date || !time) return true;

  const [day, month] = date.split('/').map(Number);
  const [hour, minute] = time.split('.').map(Number);
  const year = new Date().getFullYear();
  const target = new Date(year, month - 1, day, hour, minute);

  return target.getTime() < Date.now() - 5 * 60 * 1000;
}

function getTimeBasedGreeting(date = new Date(), timeZone = 'Asia/Jakarta') {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hour12: false,
  }).format(date));

  if (hour >= 4 && hour <= 10) return 'Selamat pagi';
  if (hour >= 11 && hour <= 14) return 'Selamat siang';
  if (hour >= 15 && hour <= 17) return 'Selamat sore';
  return 'Selamat malam';
}

function normalizeYear(value) {
  const year = parseInt(value, 10);
  if (year < 100) return 2000 + year;
  return year;
}

module.exports = {
  normalizeDate,
  normalizeTime,
  isPastDateTime,
  getTimeBasedGreeting,
};
