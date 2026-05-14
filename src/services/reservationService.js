const {
  checkDineInAvailability,
  findDuplicateDineInBooking,
  findSeatConflict,
  getAvailableSeats,
  getAvailableTimesForSeat,
  saveDineInBooking,
} = require('./sheets');

async function confirmDineInBooking(data) {
  const seatConflict = await findSeatConflict(data.tanggal, data.jam, data.nomorKursi);
  if (seatConflict) {
    const [recommendedSeats, recommendedTimes] = await Promise.all([
      getAvailableSeats(data.tanggal, data.jam, 5),
      getAvailableTimesForSeat(data.tanggal, data.nomorKursi, data.kapasitas, 5),
    ]);
    return {
      status: 'SEAT_TAKEN',
      booking: seatConflict,
      recommendedSeats,
      recommendedTimes,
    };
  }

  const available = await checkDineInAvailability(data.tanggal, data.jam, data.kapasitas);
  if (!available) {
    return { status: 'FULL' };
  }

  const duplicate = await findDuplicateDineInBooking(data.phone, data.tanggal, data.jam, data.nama);
  if (duplicate) {
    return { status: 'DUPLICATE', booking: duplicate };
  }

  await saveDineInBooking(data);
  return { status: 'CONFIRMED' };
}

module.exports = {
  confirmDineInBooking,
};
