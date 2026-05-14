const { normalizeDate, normalizeTime, isPastDateTime } = require('./dateTime');

function validateReservationInput(data) {
  const errors = [];
  const tanggal = normalizeDate(data.tanggal);
  const jam = normalizeTime(data.jam);
  const kapasitas = parseInt(data.kapasitas, 10);

  if (!tanggal) errors.push('Tanggal belum valid. Contoh: 12/05');
  if (!jam) errors.push('Jam belum valid. Contoh: 19.00');
  if (!Number.isInteger(kapasitas) || kapasitas <= 0) errors.push('Jumlah orang harus berupa angka lebih dari 0.');
  if (!data.nama || String(data.nama).trim().length < 2) errors.push('Nama reservasi minimal 2 karakter.');
  if (!data.nomorKursi || String(data.nomorKursi).trim().length < 1) errors.push('Nomor kursi perlu diisi. Jika bebas, tulis "bebas".');
  if (tanggal && jam && isPastDateTime(tanggal, jam)) errors.push('Tanggal dan jam reservasi sudah lewat.');

  return {
    ok: errors.length === 0,
    errors,
    data: {
      ...data,
      tanggal: tanggal || data.tanggal,
      jam: jam || data.jam,
      kapasitas,
    },
  };
}

module.exports = {
  validateReservationInput,
};
