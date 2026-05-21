/**
 * messages.js
 * Template pesan bot.
 */

const MENU_LINK = process.env.MENU_LINK || 'https://drive.google.com/file/d/1sEa2XpUefGzZRSlp5V7aYhffnxly1ZDx/view?usp=sharing';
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

const MAIN_MENU_TEXT = `1.  Dine In Reservasi
2.  Event / Function / Gathering / Collabs
3.  Nobar / Watch Party
4.  Pilihan Menu
5.  Bantuan / Pertanyaan Lainnya`;

const DINEIN_FORM_TEMPLATE = `Tanggal:
Jam:
Jumlah orang:
Nama:
Request:`;

const EVENT_FORM_TEMPLATE = `Tanggal acara:
Jam mulai:
Durasi acara:
Jumlah orang:
Nama / PIC:
Nomor WhatsApp:
Kategori acara:
Area / tempat:
Request khusus:`;

const NOBAR_FORM_TEMPLATE = `Tanggal nobar:
Jam mulai:
Jumlah orang:
Nama / PIC:
Nomor WhatsApp:
Match:
Area / tempat:
Request khusus:`;

const MESSAGES = {
  CTA_MENU,
  MAIN_MENU_TEXT,
  DINEIN_FORM_TEMPLATE,
  EVENT_FORM_TEMPLATE,
  NOBAR_FORM_TEMPLATE,

  GREETING: `Halo kak 👋

Selamat datang di *Ludo Sports Kitchen & Coffee* 🍽️

Ada yang bisa kami bantu hari ini? 😊

${MAIN_MENU_TEXT}

Silakan balas dengan angka pilihan ya kak 🙌`,

  INVALID_CHOICE: `Halo kak 👋

Aku bantu arahkan dulu ya 😊

${MAIN_MENU_TEXT}

Silakan balas dengan angka pilihan ya kak 🙌`,

  DINEIN_FORM_INSTRUCTION: ({ greeting, opener }) => `${greeting} kak 😊
${opener}

Untuk *Dine In Reservasi*, boleh isi data berikut ya 🍽️

Data yang dibutuhkan:
 Tanggal:
 Jam:
 Jumlah orang:
 Nama:
 Request:

Contoh pengisian:
Tanggal: 12/05
Jam: 19.00
Jumlah orang: 4
Nama: Riky
Request: dekat TV

Kalau tidak ada request khusus, isi:
Request: tidak ada

Silakan copy format di chat berikutnya, lalu lengkapi sesuai kebutuhan ya kak 🙌

${menuCallback()}`,

  DINEIN_FORM_INVALID: `Sepertinya format reservasi Dine In kakak belum lengkap ya 😊

Agar data tidak salah masuk, boleh isi kembali mengikuti format berikut:

Contoh:
Tanggal: 12/05
Jam: 19.00
Jumlah orang: 4
Nama: Riky
Request: dekat TV

Kalau tidak ada request khusus, isi:
Request: tidak ada

Silakan copy format di bawah ini ya kak 🙌`,

  DINEIN_RECAP: (data) => `Siap kak, kami recap dulu ya 😊

Tanggal: *${data.tanggal}*
Jam: *${data.jam}*
Jumlah: *${data.jumlahOrang || data.kapasitas} orang*
Nama: *${data.nama}*
Request: *${data.request || '-'}*

Apakah datanya sudah benar?
Balas dengan angka:
1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  DINEIN_CONFIRM_INVALID: () => `Untuk konfirmasi reservasi ini, kakak cukup balas angka ya 😊

1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  DINEIN_PENDING_ADMIN: (data) => `Terima kasih kak 🙏

Data reservasi Dine In kakak sudah kami terima ✅

Tanggal: ${data.tanggal}
Jam: ${data.jam}
Jumlah: ${data.jumlahOrang || data.kapasitas} orang
Nama: ${data.nama}
Request: ${data.request || '-'}

Untuk ketersediaan tempat dan konfirmasi akhir, akan dibantu oleh admin kami ya kak.

Mohon ditunggu sebentar ya kak 😊

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  DINEIN_REVISION: `Baik kak, boleh kirim ulang data reservasinya dengan format berikut ya 🙌

${DINEIN_FORM_TEMPLATE}

${CTA_MENU}`,

  DINEIN_REMINDER: (data) => `Halo kak 👋

Kami ingatkan request reservasi kakak hari ini ya:

Tanggal: ${data.tanggal}
Jam: ${data.jam}
Jumlah: ${data.kapasitas || data.jumlahOrang} orang
Request: ${data.request || '-'}

Untuk konfirmasi akhir tetap mengikuti info dari admin kami ya kak 😊

${CTA_MENU}`,

  EVENT_FORM_INSTRUCTION: ({ greeting, opening, instruction, closing }) => `${greeting} kak 😊
${opening}

Untuk *Event / Function / Gathering / Collabs*, ${instruction} 🎉

Data yang dibutuhkan:
 Tanggal acara
 Jam mulai
 Durasi acara
 Jumlah orang
 Nama / PIC
 Nomor WhatsApp
 Kategori acara
 Area / tempat
 Request khusus

Contoh kategori acara:
- Birthday
- Gathering
- Corporate meeting
- Community event
- Collabs
- Private event

Contoh area / tempat:
- Indoor
- Outdoor
- Area dekat TV
- Area smoking
- Area non-smoking
- Full area / private area

Contoh pengisian:
Tanggal acara: 20/05
Jam mulai: 19.00
Durasi acara: 3 jam
Jumlah orang: 30 orang
Nama / PIC: Riky
Nomor WhatsApp: 08123456789
Kategori acara: Birthday dinner
Area / tempat: Indoor dekat TV
Request khusus: dekorasi simple

Untuk event, jam selesai bisa fleksibel yang disesuaikan dengan acara yang sedang berlangsung di Ludo Sport ya kak 🙌

${buildNormalClosingInfo()}

${closing}

${menuCallback()}`,

  EVENT_FORM_INVALID: `Sepertinya format event kakak belum lengkap ya 😊

Agar tim kami bisa cek kebutuhan acara dengan tepat, boleh isi kembali mengikuti format berikut:

Contoh:
Tanggal acara: 20/05
Jam mulai: 19.00
Durasi acara: 3 jam
Jumlah orang: 30 orang
Nama / PIC: Riky
Nomor WhatsApp: 08123456789
Kategori acara: Gathering
Area / tempat: Indoor
Request khusus: area dekat TV

Silakan copy format di bawah ini ya kak 🙌`,

  EVENT_RECAP: (data, closingNote) => `Siap kak, kami recap dulu ya 😊

Tanggal acara: *${data.tanggalAcara}*
Jam mulai: *${data.jamMulai}*
Durasi acara: *${data.durasiAcara}*
Jumlah orang: *${data.jumlahOrang} orang*
Nama / PIC: *${data.namaPic}*
Nomor WhatsApp: *${data.nomorWhatsapp}*
Kategori acara: *${data.kategoriAcara || data.jenisAcara}*
Area / tempat: *${data.areaTempat || data.areaDiinginkan}*
Request: *${data.requestKhusus || '-'}*

${closingNote}

Apakah datanya sudah benar?
Balas dengan angka:
1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  NOBAR_RECAP: (data) => `Siap kak, kami recap dulu ya 😊

Tanggal nobar: *${data.tanggalNobar || data.tanggalAcara}*
Jam mulai: *${data.jamMulai}*
Jumlah orang: *${data.jumlahOrang} orang*
Nama / PIC: *${data.namaPic}*
Nomor WhatsApp: *${data.nomorWhatsapp}*
Match: *${data.nobarMatch || data.match || '-'}*
Area / tempat: *${data.areaTempat || data.areaDiinginkan}*
Request: *${data.requestKhusus || '-'}*

Paket nobar dan ketersediaan area akan dikonfirmasi kembali oleh admin kami ya kak 🙌

Apakah datanya sudah benar?
Balas dengan angka:
1. Ya, sudah benar
2. Mau revisi

${menuCallback()}`,

  EVENT_PROCESSING: 'Oke kak, request acaranya sedang kami simpan untuk admin ya 😊',

  EVENT_AVAILABLE: (data) => `Terima kasih kak 🙏

Request event kakak sudah kami terima ✅

Tanggal acara: ${data.tanggalAcara}
Jam mulai: ${data.jamMulai}
Jumlah orang: ${data.jumlahOrang} orang
Kategori acara: ${data.kategoriAcara || data.jenisAcara}
Area / tempat: ${data.areaTempat || data.areaDiinginkan}

Untuk detail ketersediaan area, paket, durasi, dan kebutuhan khusus, akan dibantu konfirmasi kembali oleh admin kami ya kak.

Mohon ditunggu sebentar ya kak 😊

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  NOBAR_AVAILABLE: (data) => `Terima kasih kak 🙏

Request nobar kakak sudah kami terima ✅

Tanggal nobar: ${data.tanggalNobar || data.tanggalAcara}
Jam mulai: ${data.jamMulai}
Jumlah orang: ${data.jumlahOrang} orang
Match: ${data.nobarMatch || data.match || '-'}
Area / tempat: ${data.areaTempat || data.areaDiinginkan}

Untuk detail paket nobar dan ketersediaan area, akan dibantu konfirmasi kembali oleh admin kami ya kak.

Mohon ditunggu sebentar ya kak 😊

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  EVENT_CONFIRM_INVALID: (data, closingNote) => `${MESSAGES.EVENT_RECAP(data, closingNote)}

Kakak cukup balas angka *1* kalau sudah benar, atau *2* kalau mau revisi ya 😊`,

  NOBAR_CONFIRM_INVALID: (data) => `${MESSAGES.NOBAR_RECAP(data)}

Kakak cukup balas angka *1* kalau sudah benar, atau *2* kalau mau revisi ya 😊`,

  NOBAR_FORM_INSTRUCTION: ({ greeting, opening }) => `${greeting} kak 😊
${opening}

Untuk *Nobar / Watch Party*, boleh isi data berikut ya ⚽

Data yang dibutuhkan:
 Tanggal nobar
 Jam mulai
 Jumlah orang
 Nama / PIC
 Nomor WhatsApp
 Match yang ingin ditonton
 Area / tempat
 Request khusus

Contoh match:
- Crystal Palace vs West Ham
- Liverpool vs Manchester United
- Arsenal vs Chelsea

Contoh area / tempat:
- Indoor dekat TV
- Outdoor
- Area smoking
- Area non-smoking
- Full area / private area

Contoh pengisian:
Tanggal nobar: 20/05
Jam mulai: 02.00
Jumlah orang: 10 orang
Nama / PIC: Riky
Nomor WhatsApp: 08123456789
Match: Crystal Palace vs West Ham
Area / tempat: Indoor dekat TV
Request khusus: mau paket nobar untuk 10 orang

Catatan:
Paket nobar bisa berbeda untuk setiap match, jadi detail paket dan ketersediaan akan dikonfirmasi kembali oleh admin kami ya kak 🙌

Silakan copy format di chat berikutnya, lalu lengkapi sesuai kebutuhan ya kak.

${menuCallback()}`,

  NOBAR_FORM_INVALID: `Sepertinya format Nobar kakak belum lengkap ya 😊

Agar admin bisa cek paket dan ketersediaan sesuai match yang dipilih, boleh isi kembali mengikuti format berikut:

Contoh:
Tanggal nobar: 20/05
Jam mulai: 02.00
Jumlah orang: 10 orang
Nama / PIC: Riky
Nomor WhatsApp: 08123456789
Match: Crystal Palace vs West Ham
Area / tempat: Indoor dekat TV
Request khusus: paket nobar untuk 10 orang

Silakan copy format di bawah ini ya kak 🙌`,

  EVENT_HUMAN_FALLBACK: `Baik kak, data kakak sudah kami terima 😊

Selanjutnya admin kami akan bantu konfirmasi detailnya, termasuk ketersediaan, paket, dan kebutuhan khusus lainnya.

Mohon ditunggu sebentar ya kak 🙏

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  ADMIN_HANDOVER_FALLBACK: `Baik kak, data kakak sudah kami terima 😊

Selanjutnya admin kami akan bantu konfirmasi detailnya, termasuk ketersediaan, paket, dan kebutuhan khusus lainnya.

Mohon ditunggu sebentar ya kak 🙏

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  ERROR_ADMIN_HANDOVER: `Mohon maaf kak 🙏
Sepertinya sistem kami belum bisa membaca detail pesan kakak dengan lengkap.

Agar tidak terjadi kesalahan, chat ini akan kami teruskan ke admin untuk dibantu secara manual ya.

Mohon ditunggu sebentar 😊`,

  ADMIN_TAKEOVER_STARTED: `Terima kasih kak 🙏

Data kakak sudah kami terima dan akan dilanjutkan oleh admin kami ya.

Mulai dari sini, admin kami akan bantu konfirmasi lebih lanjut sampai selesai 😊

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  ADMIN_HANDOVER_NOTIFICATION: (type, customer, data = {}, reason = 'pending_admin_confirmation') => `📩 *New Admin Handover*

Type: ${type}
Customer: ${customer}

Tanggal: ${data.tanggal || data.tanggalAcara || data.tanggalNobar || '-'}
Jam: ${data.jam || data.jamMulai || '-'}
Jumlah: ${data.jumlahOrang || data.kapasitas || '-'} orang
Nama/PIC: ${data.nama || data.namaPic || '-'}
WhatsApp: ${data.nomorWhatsapp || '-'}
Kategori: ${data.kategoriAcara || data.jenisAcara || '-'}
Area: ${data.areaTempat || data.areaDiinginkan || '-'}
Match: ${data.nobarMatch || data.match || '-'}
Request: ${data.request || data.requestKhusus || data.rawMessage || '-'}

Status: pending_admin_confirmation
Reason: ${reason}

Bot sudah dipause untuk customer ini.
Silakan lanjutkan chat secara manual.`,

  NOBAR_INFO: `Untuk Nobar / Watch Party, admin kami akan bantu cek paket sesuai match dan kebutuhan kakak ya ⚽

Silakan pilih menu *3* untuk isi form nobar.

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

  HELP_MENU: `Baik kak 😊

Untuk bantuan atau pertanyaan lainnya, kakak bisa pilih salah satu opsi berikut ya:

1.  Lokasi Ludo Sports Kitchen & Coffee
2.  Jam operasional
3.  Promo yang tersedia
4.  Hubungi admin

Silakan balas dengan angka pilihan ya kak 🙌

Ketik "menu" untuk kembali ke menu utama.`,

  PROMO_INFO: `Untuk promo yang sedang tersedia, admin kami bisa bantu cek info terbarunya ya kak 🎁

Kalau kakak mau, balas *4* agar kami teruskan ke admin.

${CTA_MENU}`,

  BOT_RETURN_CONFIRMATION: `Kak, saat ini chat sedang dibantu oleh admin kami 😊

Apakah kakak ingin kembali ke Ludo Bot dan membuka menu utama?

1. Ya, kembali ke Ludo Bot
2. Tidak, lanjut dengan admin`,

  BOT_RETURN_CANCELLED: `Baik kak, admin kami akan lanjut bantu chat ini ya 🙌

Ketik "bot" kalau nanti ingin kembali ke Ludo Bot atau membuka menu utama.`,

  BANTUAN_PROMPT: `Baik kak 😊

Untuk bantuan atau pertanyaan lainnya, kakak bisa pilih salah satu opsi berikut ya:

1.  Lokasi Ludo Sports Kitchen & Coffee
2.  Jam operasional
3.  Promo yang tersedia
4.  Hubungi admin

Silakan balas dengan angka pilihan ya kak 🙌

Ketik "menu" untuk kembali ke menu utama.`,

  BANTUAN_BUFFER: `Baik kak 😊

Pertanyaan kakak sudah kami terima. Admin kami akan segera bantu jawab ya.

${CTA_MENU}`,

  BANTUAN_NOT_DETECTED: `Baik kak, pertanyaan kakak sudah kami teruskan ke admin ya 😊

Mohon tunggu sebentar, admin kami akan segera membalas 🙏`,

  BANTUAN_CLOSING: (answer) => `${answer}

Ada lagi yang bisa kami bantu kak? 😊
${CTA_MENU}`,

  HUMAN_HANDOVER: `Baik kak, kami alihkan ke admin kami sekarang ya 😊

Mohon tunggu sebentar, admin kami akan segera membalas 🙏

Ketik "bot" jika nanti kakak ingin kembali ke Ludo Bot atau membuka menu utama.`,

  TECHNICAL_HANDOVER: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya.`,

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

  SESSION_TIMEOUT: `Halo kak 👋
Sesi kakak sudah timeout karena tidak ada aktivitas.

Ketik "menu" untuk mulai lagi ya 😊`,

  ERROR_GENERIC: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya.`,

  WAIT: 'Mohon tunggu sebentar ya kak 😊',
};

module.exports = MESSAGES;
