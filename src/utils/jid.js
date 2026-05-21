function extractCustomerKey(jid) {
  const raw = String(jid || '').trim();
  if (raw.endsWith('@s.whatsapp.net')) return raw.replace('@s.whatsapp.net', '');
  if (raw.endsWith('@lid')) return `lid:${raw.replace('@lid', '')}`;
  if (raw.endsWith('@g.us')) return raw.replace('@g.us', '');
  return raw.replace(/\D/g, '') || raw;
}

function toWhatsAppJid(phoneOrJid) {
  const raw = String(phoneOrJid || '').trim();
  if (raw.includes('@')) return raw;
  const cleaned = raw.replace(/\D/g, '');
  return `${cleaned}@s.whatsapp.net`;
}

function parseAdminJids() {
  const configured = (process.env.ADMIN_JIDS || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

  if (configured.length > 0) return configured.map(toWhatsAppJid);
  if (process.env.ADMIN_NUMBER) return [toWhatsAppJid(process.env.ADMIN_NUMBER)];
  if (process.env.BOT_NUMBER) return [toWhatsAppJid(process.env.BOT_NUMBER)];
  return [];
}

function isAdminJid(jid) {
  return parseAdminJids().includes(toWhatsAppJid(jid));
}

module.exports = {
  extractCustomerKey,
  toWhatsAppJid,
  parseAdminJids,
  isAdminJid,
};
