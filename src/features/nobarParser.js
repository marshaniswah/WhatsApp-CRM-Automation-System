const { normalizeDate, normalizeTime } = require('../utils/dateTime');
const { normalizeLine } = require('./eventParser');

function parseNobarForm(text) {
  const labeled = parseLabeledNobarForm(text);
  if (labeled) return normalizeNobarData(labeled);

  const parts = String(text || '').split(',').map(normalizeLine).filter(Boolean);
  if (parts.length < 8) return null;

  return normalizeNobarData({
    tanggalNobar: parts[0],
    jamMulai: parts[1],
    jumlahOrang: parseInt(parts[2].replace(/\D/g, ''), 10),
    namaPic: parts[3],
    nomorWhatsapp: parts[4],
    match: parts[5],
    areaTempat: parts[6],
    requestKhusus: parts.slice(7).join(', '),
  });
}

function parseLabeledNobarForm(text) {
  const fields = {};
  const lines = String(text || '')
    .split(/\n|,/)
    .map(normalizeLine)
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (!match) continue;

    const key = normalizeLine(match[1]).toLowerCase().replace(/\s+/g, ' ');
    const value = normalizeLine(match[2]);

    if (key.includes('tanggal')) fields.tanggalNobar = value;
    else if (key.includes('jam')) fields.jamMulai = value;
    else if (key.includes('jumlah') || key.includes('orang') || key.includes('pax')) {
      fields.jumlahOrang = parseInt(value.replace(/\D/g, ''), 10);
    } else if (key.includes('nama') || key.includes('pic')) fields.namaPic = value;
    else if (key.includes('whatsapp') || key.includes('no hp') || key.includes('nohp') || key.includes('nomor') || key.includes('hp')) {
      fields.nomorWhatsapp = value;
    } else if (key.includes('match') || key.includes('pertandingan')) fields.match = value;
    else if (key.includes('area') || key.includes('tempat')) fields.areaTempat = value;
    else if (key.includes('request') || key.includes('khusus') || key.includes('catatan')) fields.requestKhusus = value;
  }

  return Object.keys(fields).length > 0 ? fields : null;
}

function normalizeNobarData(data) {
  const tanggalNobar = normalizeDate(data.tanggalNobar);
  const jamMulai = normalizeTime(data.jamMulai);
  const jumlahOrang = parseInt(data.jumlahOrang, 10);
  const normalized = {
    type: 'nobar',
    tanggalNobar,
    tanggalAcara: tanggalNobar,
    jamMulai,
    durasiAcara: 'Sesuai match',
    jumlahOrang,
    namaPic: cleanValue(data.namaPic),
    nomorWhatsapp: cleanValue(data.nomorWhatsapp),
    match: cleanValue(data.match),
    nobarMatch: cleanValue(data.match),
    areaTempat: cleanValue(data.areaTempat),
    areaDiinginkan: cleanValue(data.areaTempat),
    requestKhusus: cleanValue(data.requestKhusus),
  };

  return hasRequiredNobarFields(normalized) ? normalized : null;
}

function hasRequiredNobarFields(data) {
  return Boolean(
    data.tanggalNobar &&
    data.jamMulai &&
    Number.isInteger(data.jumlahOrang) &&
    data.jumlahOrang > 0 &&
    data.namaPic &&
    data.nomorWhatsapp &&
    data.match &&
    data.areaTempat &&
    data.requestKhusus
  );
}

function cleanValue(value) {
  return normalizeLine(value);
}

module.exports = {
  parseNobarForm,
  normalizeNobarData,
};
