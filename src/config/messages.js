/**
 * messages.js
 * Template pesan bot.
 */

const MENU_LINK = process.env.MENU_LINK || 'https://drive.google.com/file/d/1sEa2XpUefGzZRSlp5V7aYhffnxly1ZDx/view?usp=sharing';
const WEBSITE_NOBAR = process.env.WEBSITE_NOBAR_LINK || 'https://ludo.co.id';
const { buildNormalClosingInfo } = require('../utils/operatingHours');

const MENU_CALLBACK_VARIATIONS = [
  'Balas "menu" untuk kembali ke menu utama ya kak.',
  'Ketik "menu" kalau ingin kembali ke menu awal ya kak.',
  'Kalau mau kembali ke menu utama, cukup balas "menu" ya kak.',
];

function menuCallback() {
  return MENU_CALLBACK_VARIATIONS[Math.floor(Math.random() * MENU_CALLBACK_VARIATIONS.length)];
}

const CTA_MENU = 'Balas "menu" untuk kembali ke menu utama ya kak.';

const MAIN_MENU_TEXT = `1. Dine In Reservasi
2. Event / Function / Gathering / Collabs
3. Nobar / Watch Party
4. Pilihan Menu
5. Bantuan / Pertanyaan Lainnya`;

const MESSAGES = {
  CTA_MENU,
  MAIN_MENU_TEXT,

  GREETING: `Halo kak 👋

Selamat datang di *Ludo Sports Kitchen & Coffee*.

Ada yang bisa kami bantu?

${MAIN_MENU_TEXT}

Silakan balas dengan angka pilihan ya kak 😊`,

  INVALID_CHOICE: `Halo kak 👋

Aku bantu arahkan dulu ya.

${MAIN_MENU_TEXT}

Silakan balas dengan angka pilihan ya kak 😊`,

  DINEIN_FORM_INSTRUCTION: ({ greeting, opener }) => `${greeting} kak 😊
${opener}

Untuk *Dine In Reservasi*, boleh dibantu isi data berikut ya:

📅 Tanggal reservasi
⏰ Jam kedatangan
👥 Jumlah orang
📝 Nama reservasi
✨ Request khusus

*Special Request:*
Jika ada request khusus seperti area indoor/outdoor, dekat TV, dekat AC, atau request lainnya, boleh sekalian diinformasikan ya kak 😊

Tim kami akan segera bantu cek ketersediaannya 🙌

Silakan copy format di chat berikutnya, lalu lengkapi sesuai kebutuhan ya kak.

${menuCallback()}`,

  DINEIN_FORM_TEMPLATE: `Tanggal:
Jam:
Jumlah orang:
Nama:
Request:`,

  DINEIN_FORM_INVALID: `Mohon maaf kak, format reservasinya belum terbaca jelas.

Admin kami akan bantu cek dan konfirmasi manual ya 🙏

${menuCallback()}`,

  DINEIN_RECAP: (data) => `Siap kak, kami recap dulu ya 😊

📅 Tanggal: *${data.tanggal}*
⏰ Jam: *${data.jam}*
👥 Jumlah: *${data.jumlahOrang || data.kapasitas} orang*
📝 Nama: *${data.nama}*
✨ Request: *${data.request || '-'}*

Apakah datanya sudah benar?
1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  DINEIN_CONFIRM_INVALID: () => `Untuk konfirmasi reservasi ini, kakak bisa balas:

1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  DINEIN_PENDING_ADMIN: (data) => `Terima kasih kak 😊

Data reservasi Dine In kakak sudah kami terima.

📅 Tanggal: ${data.tanggal}
⏰ Jam: ${data.jam}
👥 Jumlah: ${data.jumlahOrang || data.kapasitas} orang
📝 Nama: ${data.nama}
✨ Request: ${data.request || '-'}

Untuk ketersediaan tempat dan konfirmasi akhir, akan dibantu oleh admin kami ya kak 🙏

Mohon ditunggu sebentar 😊

Balas "menu" untuk kembali ke menu utama.`,

  DINEIN_REVISION: `Baik kak, boleh kirim ulang data reservasinya dengan format berikut ya:

Tanggal:
Jam:
Jumlah orang:
Nama:
Request:

${CTA_MENU}`,

  DINEIN_REMINDER: (data) => `Halo kak 👋

Kami ingatkan request reservasi kakak hari ini ya:

📅 ${data.tanggal}
⏰ ${data.jam}
👥 ${data.kapasitas || data.jumlahOrang} orang
✨ Request: ${data.request || '-'}

Untuk konfirmasi akhir tetap mengikuti info dari admin kami ya kak.

${CTA_MENU}`,

  EVENT_FORM_INSTRUCTION: ({ greeting, opening, instruction, closing }) => `${greeting} kak 😊
${opening}

Untuk *Event / Function / Gathering / Collabs / Nobar*, ${instruction}

Data yang dibutuhkan:
📅 Tanggal acara
⏰ Jam mulai
⏳ Estimasi durasi acara
👥 Jumlah orang
📝 Nama / PIC
📱 Nomor WhatsApp PIC
🎉 Kategori acara
📍 Area / tempat yang diinginkan
⚽ Nobar match apa
✨ Request khusus

Contoh kategori acara:
- Birthday
- Gathering
- Corporate meeting
- Community event
- Collabs
- Nobar / Watch Party
- Private event

Contoh area / tempat:
- Indoor
- Outdoor
- Area dekat TV
- Area smoking
- Area non-smoking
- Full area / private area

Untuk event, jam selesai bisa fleksibel dan akan disesuaikan dengan kebutuhan acara ya kak.

${buildNormalClosingInfo()}

${closing}

${menuCallback()}`,

  EVENT_FORM_TEMPLATE: `Tanggal acara:
Jam mulai:
Durasi acara:
Jumlah orang:
Nama / PIC:
Nomor WhatsApp:
Kategori acara:
Area / tempat:
Nobar match:
Request khusus:`,

  EVENT_RECAP: (data, closingNote) => `Siap kak, kami recap dulu ya 😊

📅 Tanggal acara: *${data.tanggalAcara}*
⏰ Jam mulai: *${data.jamMulai}*
⏳ Durasi acara: *${data.durasiAcara}*
👥 Jumlah orang: *${data.jumlahOrang} orang*
📝 Nama / PIC: *${data.namaPic}*
📱 Nomor WhatsApp: *${data.nomorWhatsapp}*
🎉 Kategori acara: *${data.kategoriAcara || data.jenisAcara}*
📍 Area / tempat: *${data.areaTempat || data.areaDiinginkan}*
⚽ Nobar match: *${data.nobarMatch || '-'}*
✨ Request: *${data.requestKhusus || '-'}*

${closingNote}

Apakah datanya sudah benar?
1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  EVENT_PROCESSING: `Oke kak, request acaranya sedang kami simpan untuk admin ya 😊`,

  EVENT_AVAILABLE: (data) => `Terima kasih kak 😊

Request acara kakak sudah kami terima.

📅 Tanggal acara: ${data.tanggalAcara}
⏰ Jam mulai: ${data.jamMulai}
👥 Jumlah orang: ${data.jumlahOrang} orang
🎉 Kategori acara: ${data.kategoriAcara || data.jenisAcara}
📍 Area / tempat: ${data.areaTempat || data.areaDiinginkan}
⚽ Nobar match: ${data.nobarMatch || '-'}

Untuk detail ketersediaan area, paket, durasi, dan kebutuhan khusus, akan dibantu konfirmasi kembali oleh admin kami ya kak 🙏

Mohon ditunggu sebentar 😊

Balas "menu" untuk kembali ke menu utama.`,

  EVENT_CONFIRM_INVALID: (data, closingNote) => `${MESSAGES.EVENT_RECAP(data, closingNote)}

Kakak bisa balas *1* kalau sudah benar, atau *2* kalau mau revisi ya.`,

  EVENT_HUMAN_FALLBACK: `Mohon maaf kak, untuk detail ini akan kami bantu teruskan ke admin kami ya 🙏

Admin kami akan bantu konfirmasi lebih lanjut terkait ketersediaan, paket, dan kebutuhan khususnya.

Mohon ditunggu sebentar ya kak 😊

Balas "menu" untuk kembali ke menu utama.`,

  ADMIN_HANDOVER_FALLBACK: `Mohon maaf kak, untuk detail ini akan kami bantu teruskan ke admin kami ya 🙏

Admin kami akan bantu konfirmasi lebih lanjut terkait ketersediaan, paket, dan kebutuhan khususnya.

Mohon ditunggu sebentar ya kak 😊

Balas "menu" untuk kembali ke menu utama.`,

  ADMIN_HANDOVER_NOTIFICATION: (type, customer, data = {}, reason = 'pending_admin_confirmation') => `📩 *New Admin Handover*

Type: ${type}
Customer: ${customer}

📅 Tanggal: ${data.tanggal || data.tanggalAcara || '-'}
⏰ Jam: ${data.jam || data.jamMulai || '-'}
👥 Jumlah: ${data.jumlahOrang || data.kapasitas || '-'} orang
📝 Nama/PIC: ${data.nama || data.namaPic || '-'}
📱 WhatsApp: ${data.nomorWhatsapp || '-'}
🎉 Kategori: ${data.kategoriAcara || data.jenisAcara || '-'}
📍 Area: ${data.areaTempat || data.areaDiinginkan || '-'}
⚽ Match: ${data.nobarMatch || '-'}
✨ Request: ${data.request || data.requestKhusus || data.rawMessage || '-'}

Status: ${reason}`,

  NOBAR_INFO: `Untuk Nobar / Watch Party, admin kami akan bantu cek paket sesuai match dan kebutuhan kakak ya.

Silakan pilih menu *2* atau *3* untuk isi form acara/nobar.

${CTA_MENU}`,

  NOBAR_HELP_OFFER: `Kalau butuh bantuan Nobar, admin kami siap bantu ya kak 🙌

${CTA_MENU}`,

  MENU_HIGHLIGHT: `Siap kak 😊 Berikut beberapa menu favorit di Ludo Sports Kitchen & Coffee:

🥩 Queensland Sirloin Steak
🍕 Pizza
⚽ Full Court Platter
🔥 Ludo Mixed Grilled
☕ Coffee
🧋 Non-Coffee

Menu lengkap bisa dilihat di sini:
${MENU_LINK}

${CTA_MENU}`,

  BANTUAN_PROMPT: `Tentu kak 😊

Silakan tulis pertanyaan atau kebutuhan kakak di sini ya, kami siap bantu.

${CTA_MENU}`,

  BANTUAN_BUFFER: `Baik kak 😊

Pertanyaan kakak sudah kami terima. Admin kami akan segera bantu jawab ya.

${CTA_MENU}`,

  BANTUAN_NOT_DETECTED: `Baik kak, pertanyaan kakak sudah kami teruskan ke admin ya 😊

Mohon tunggu sebentar, admin kami akan segera membalas.

${CTA_MENU}`,

  BANTUAN_CLOSING: (answer) => `${answer}

Ada lagi yang bisa kami bantu kak?
${CTA_MENU}`,

  HUMAN_HANDOVER: `Baik kak, kami alihkan ke admin kami sekarang ya 😊

Mohon tunggu sebentar, admin kami akan segera membalas 🙏

${CTA_MENU}`,

  TECHNICAL_HANDOVER: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya 😊

${CTA_MENU}`,

  ADMIN_NOTIFICATION: (from, message) => `⚠️ *ESCALATION REQUEST*

Dari: ${from}
Pesan:
"${message}"

Mohon dibantu ditangani ya 🙏`,

  ADMIN_TECHNICAL_ERROR: (from, errorMessage) => `🚨 *TECHNICAL_ERROR*

Dari: ${from}
Error:
${errorMessage}

User sudah diberi pesan fallback teknis.`,

  CLOSING_THANKS: `Sama-sama kak 😊
Terima kasih sudah menghubungi Ludo Sports Kitchen & Coffee.

Kalau nanti butuh reservasi, cek menu, atau tanya event, kakak bisa chat kami lagi kapan saja ya 🙌`,

  CLOSING_CANCEL: `Baik kak, tidak apa-apa 😊
Kalau nanti ingin reservasi atau butuh info lainnya, kami siap bantu ya.

${CTA_MENU}`,

  SESSION_TIMEOUT: `Halo kak 👋 Sesi kakak sudah timeout karena tidak ada aktivitas.

Ketik "menu" untuk mulai lagi ya 😊`,

  ERROR_GENERIC: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya 😊

${CTA_MENU}`,

  WAIT: 'Mohon tunggu sebentar ya kak 😊',
};

module.exports = MESSAGES;
