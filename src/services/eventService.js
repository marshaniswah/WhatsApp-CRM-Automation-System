const {
  checkEventAvailability,
  saveEventBooking,
} = require('./sheets');

async function confirmEventRequest(data) {
  const available = await checkEventAvailability(data.tanggalAcara, data.jamMulai, data.areaTempat || data.areaDiinginkan);

  if (!available) {
    // Availability otomatis hanya informasi internal. Final tetap admin.
    data.adminNotes = 'Auto availability check found possible conflict.';
  }

  await saveEventBooking({
    ...data,
    status: 'pending_admin_confirmation',
  });

  return { status: 'PENDING_ADMIN_CONFIRMATION' };
}

module.exports = {
  confirmEventRequest,
};
