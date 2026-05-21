const { normalizeDate, normalizeTime } = require('../utils/dateTime');

function parseDineInForm(text) {
  const labeled = parseLabeledDineInForm(text);
  if (labeled) return normalizeDineInData(labeled);

  const parts = String(text || '').split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length < 5) return null;

  return normalizeDineInData({
    tanggal: parts[0],
    jam: parts[1],
    jumlahOrang: parseInt(parts[2].replace(/\D/g, ''), 10),
    nama: parts[3],
    request: parts.slice(4).join(', '),
  });
}

function parseLabeledDineInForm(text) {
  const fields = {};
  const lines = String(text || '').split(/\n|,/).map(line => line.trim()).filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (!match) continue;

    const key = match[1].toLowerCase().replace(/\s+/g, ' ');
    const value = match[2].trim();

    if (key.includes('tanggal')) fields.tanggal = value;
    else if (key.includes('jam')) fields.jam = value;
    else if (key.includes('jumlah') || key.includes('orang') || key.includes('pax')) {
      fields.jumlahOrang = parseInt(value.replace(/\D/g, ''), 10);
    } else if (key.includes('nama')) fields.nama = value;
    else if (key.includes('kursi') || key.includes('seat') || key.includes('meja')) fields.nomorKursi = value;
    else if (key.includes('request') || key.includes('catatan')) fields.request = value;
  }

  return Object.keys(fields).length > 0 ? fields : null;
}

function normalizeDineInData(data) {
  const tanggal = normalizeDate(data.tanggal);
  const jam = normalizeTime(data.jam);
  const jumlahOrang = parseInt(data.jumlahOrang, 10);
  const nama = String(data.nama || '').trim();
  const nomorKursi = String(data.nomorKursi || 'bebas').trim();
  const request = String(data.request || '').trim();

  if (!tanggal || !jam || !Number.isInteger(jumlahOrang) || jumlahOrang <= 0 || nama.length < 2 || !request) {
    return null;
  }

  return {
    tanggal,
    jam,
    jumlahOrang,
    kapasitas: jumlahOrang,
    nama,
    nomorKursi,
    request,
  };
}

module.exports = {
  parseDineInForm,
  normalizeDineInData,
};
