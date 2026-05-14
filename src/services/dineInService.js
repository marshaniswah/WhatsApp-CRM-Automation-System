const { saveDineInBooking } = require('./sheets');

async function saveDineInReservationRequest(data) {
  await saveDineInBooking({
    ...data,
    status: 'pending_admin_confirmation',
  });

  return { status: 'PENDING_ADMIN_CONFIRMATION' };
}

module.exports = {
  saveDineInReservationRequest,
};
