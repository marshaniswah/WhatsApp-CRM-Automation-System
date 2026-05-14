const { saveOrUpdateLead } = require('../services/sheets');

async function addDineInWaitlist(phone, data) {
  await saveOrUpdateLead({
    phone,
    nama: data.nama,
    flow: 'DINE_IN',
    status: 'WAITLIST',
    notes: `Waitlist: ${data.tanggal} ${data.jam}, ${data.kapasitas} pax, kursi ${data.nomorKursi || '-'}, request ${data.request || '-'}`,
  });
}

module.exports = {
  addDineInWaitlist,
};
