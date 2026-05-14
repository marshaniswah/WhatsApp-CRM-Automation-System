const { normalizeDate, normalizeTime } = require('../utils/dateTime');

function parseEventForm(text) {
  const labeled = parseLabeledEventForm(text);
  if (labeled) return normalizeEventData(labeled);

  const comma = parseCommaEventForm(text);
  if (comma) return normalizeEventData(comma);

  return null;
}

function parseLabeledEventForm(text) {
  const fields = {};
  const lines = String(text || '')
    .split(/\n|,/)
    .map(line => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (!match) continue;

    const key = match[1].toLowerCase().replace(/\s+/g, ' ');
    const value = match[2].trim();

    if (key.includes('tanggal')) fields.tanggalAcara = value;
    else if (key.includes('jam')) fields.jamMulai = value;
    else if (key.includes('durasi')) fields.durasiAcara = value;
    else if (key.includes('jumlah') || key.includes('orang') || key.includes('tamu') || key.includes('pax')) {
      fields.jumlahOrang = parseInt(value.replace(/\D/g, ''), 10);
    } else if (key.includes('nama') || key.includes('pic')) fields.namaPic = value;
    else if (key.includes('whatsapp') || key.includes('no hp') || key.includes('nohp') || key.includes('nomor') || key.includes('hp')) {
      fields.nomorWhatsapp = value;
    } else if (key.includes('jenis') || key.includes('kategori')) fields.kategoriAcara = value;
    else if (key.includes('area') || key.includes('tempat')) fields.areaTempat = value;
    else if (key.includes('nobar') || key.includes('match')) fields.nobarMatch = value;
    else if (key.includes('request') || key.includes('khusus') || key.includes('catatan')) fields.requestKhusus = value;
  }

  return hasMinimumEventFields(fields) ? fields : null;
}

function parseCommaEventForm(text) {
  const parts = String(text || '').split(',').map(part => part.trim()).filter(Boolean);

  // New compact order:
  // Tanggal, Jam, Durasi, Jumlah orang, Nama/PIC, Nomor WA, Kategori, Area, Nobar match, Request
  if (parts.length >= 9) {
    return {
      tanggalAcara: parts[0],
      jamMulai: parts[1],
      durasiAcara: parts[2],
      jumlahOrang: parseInt(parts[3].replace(/\D/g, ''), 10),
      namaPic: parts[4],
      nomorWhatsapp: parts[5],
      kategoriAcara: parts[6],
      areaTempat: parts[7],
      nobarMatch: parts[8],
      requestKhusus: parts.slice(9).join(', ') || '-',
    };
  }

  return null;
}

function normalizeEventData(data) {
  const tanggalAcara = normalizeDate(data.tanggalAcara);
  const jamMulai = normalizeTime(data.jamMulai);
  const jumlahOrang = parseInt(data.jumlahOrang, 10);

  if (!tanggalAcara || !jamMulai) return null;
  if (!Number.isInteger(jumlahOrang) || jumlahOrang <= 0) return null;

  const normalized = {
    tanggalAcara,
    jamMulai,
    durasiAcara: cleanValue(data.durasiAcara),
    jumlahOrang,
    namaPic: cleanValue(data.namaPic),
    nomorWhatsapp: cleanValue(data.nomorWhatsapp),
    kategoriAcara: cleanValue(data.kategoriAcara || data.jenisAcara),
    areaTempat: cleanValue(data.areaTempat || data.areaDiinginkan),
    nobarMatch: cleanValue(data.nobarMatch || '-'),
    requestKhusus: cleanValue(data.requestKhusus || '-'),
  };

  normalized.jenisAcara = normalized.kategoriAcara;
  normalized.areaDiinginkan = normalized.areaTempat;

  return hasMinimumEventFields(normalized) ? normalized : null;
}

function hasMinimumEventFields(data) {
  return Boolean(
    data.tanggalAcara &&
    data.jamMulai &&
    data.durasiAcara &&
    data.jumlahOrang &&
    data.namaPic &&
    data.nomorWhatsapp &&
    (data.kategoriAcara || data.jenisAcara) &&
    (data.areaTempat || data.areaDiinginkan)
  );
}

function cleanValue(value) {
  return String(value || '').trim();
}

module.exports = {
  parseEventForm,
  normalizeEventData,
};
