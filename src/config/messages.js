/**
 * messages.js
 * Template pesan bot. Ubah copywriting di sini tanpa menyentuh logic flow.
 */

const MENU_LINK = process.env.MENU_LINK || 'https://drive.google.com/file/d/1sEa2XpUefGzZRSlp5V7aYhffnxly1ZDx/view?usp=sharing';
const WEBSITE_NOBAR = process.env.WEBSITE_NOBAR_LINK || 'https://ludo.co.id';
const EVENT_QUOTATION = process.env.EVENT_QUOTATION_LINK || 'https://drive.google.com/event';

const CTA_MENU = 'Balas *menu* untuk kembali ke menu utama ya kak 😊';

const MAIN_MENU_TEXT = `Kakak bisa pilih salah satu:
1. Dine In Reservasi
2. Event / Function / Gathering / Collabs
3. Nobar
4. Pilihan Menu
5. Bantuan / Pertanyaan Lainnya`;

const MESSAGES = {
  CTA_MENU,

  // =============================================
  // GREETING & MAIN MENU
  // =============================================
  GREETING: `Halo kak 👋 Selamat datang di *Ludo Sports Kitchen & Coffee!* ⚽😊☕

Ada yang bisa kami bantu?

${MAIN_MENU_TEXT}

Silakan balas dengan *angka pilihan* ya kak 😊`,

  INVALID_CHOICE: `Halo kak 👋

Aku bantu arahkan ya. ${MAIN_MENU_TEXT}

Kalau kakak mau reservasi, bisa langsung balas *1* ya 😊`,

  // =============================================
  // DINE IN FLOW
  // =============================================
  DINEIN_SEAT_MAP_CAPTION: `Ini denah area Ludo ya kak.

Silakan pilih nomor kursi/meja yang kakak inginkan. Kalau belum ada preferensi, tulis *bebas* saja 😊`,

  DINEIN_FORM_REQUEST: `Siap kak! Untuk *Dine In Reservasi*, boleh dibantu isi informasinya ya:

*Format:*
Tanggal, Jam, Jumlah orang, Nama Reservasi, Nomor Kursi, Request

*Contoh:*
12/05, 19.00, 4 orang, Riky, A1, dekat TV

Kalau belum ada request khusus, bagian terakhir bisa isi *tidak ada*.

${CTA_MENU}`,

  DINEIN_FORM_INVALID: `Boleh dibantu lengkapi format reservasinya ya kak 😊

*Format:*
Tanggal, Jam, Jumlah orang, Nama Reservasi, Nomor Kursi, Request

*Contoh:*
12/05, 19.00, 4 orang, Riky, A1, dekat TV

Kalau belum tahu nomor kursi, kakak bisa tulis *bebas*.`,

  DINEIN_FORM_VALIDATION_ERROR: (errors) => `Ada data yang perlu dirapikan dulu ya kak 😊

${errors.map(item => `• ${item}`).join('\n')}

Mohon kirim ulang dengan format:
*Tanggal, Jam, Jumlah orang, Nama Reservasi, Nomor Kursi, Request*

Contoh:
*12/05, 19.00, 4 orang, Riky, A1, dekat TV*`,

  DINEIN_RECAP: (data) => `Siap kak, kami recap dulu ya 😊

📅 Tanggal: *${data.tanggal}*
🕖 Jam: *${data.jam}*
👥 Jumlah: *${data.kapasitas} orang*
👤 Nama Reservasi: *${data.nama}*
🪑 Nomor Kursi: *${data.nomorKursi || '-'}*
📝 Request: *${data.request || '-'}*

Apakah datanya sudah benar?

1. Ya, sudah benar
2. Mau revisi`,

  DINEIN_CONFIRM_INVALID: (data) => `Untuk konfirmasi reservasi ini, kakak bisa balas:

1. Ya, sudah benar
2. Mau revisi

Data saat ini:
📅 ${data.tanggal}
🕖 ${data.jam}
👥 ${data.kapasitas} orang
👤 ${data.nama}
🪑 ${data.nomorKursi || '-'}
📝 ${data.request || '-'}`,

  DINEIN_CHECKING: `Oke kak, reservasi kakak sedang kami cek ketersediaannya ya 🔍

Mohon tunggu sebentar 😊`,

  DINEIN_AVAILABLE: (data) => `Reservasi kakak sudah kami konfirmasi ya ✅

📅 ${data.tanggal}
🕖 ${data.jam}
👥 ${data.kapasitas} orang
👤 Atas nama: ${data.nama}
🪑 Nomor kursi: ${data.nomorKursi || '-'}
📝 Request: ${data.request || '-'}

Catatan: pilihan kursi kami bantu prioritaskan sesuai ketersediaan saat kedatangan ya kak.

Sambil menunggu hari reservasi, kakak bisa cek beberapa menu favorit kami:

🥩 Queensland Sirloin Steak
🍕 Pizza
⚽ Full Court Platter
🔥 Ludo Mixed Grilled

Menu lengkap bisa dilihat di sini:
${MENU_LINK}

Sampai jumpa di Ludo Sports Kitchen & Coffee kak 👋😊

Ketik *menu* untuk kembali ke menu utama.`,

  DINEIN_DUPLICATE: (data) => `Sepertinya kakak sudah punya reservasi aktif di jadwal ini ya 😊

📅 ${data.tanggal}
🕖 ${data.jam}
👥 ${data.kapasitas} orang
👤 ${data.nama}

Kalau ingin mengubah data reservasi, balas *bantuan* agar admin kami bantu cek manual ya kak.

${CTA_MENU}`,

  DINEIN_SEAT_TAKEN: (data, recommendedSeats = [], recommendedTimes = []) => {
    const seatsText = recommendedSeats.length > 0
      ? recommendedSeats.map(seat => `• Kursi ${seat}`).join('\n')
      : 'Belum ada kursi kosong yang bisa kami rekomendasikan otomatis.';
    const timesText = recommendedTimes.length > 0
      ? recommendedTimes.map(time => `• ${data.tanggal}, ${time}`).join('\n')
      : 'Belum ada jam alternatif otomatis untuk kursi tersebut.';

    return `Mohon maaf kak, kursi *${data.nomorKursi}* untuk *${data.tanggal} jam ${data.jam}* sudah terisi 🙏

Kakak bisa pilih kursi kosong berikut di jam yang sama:
${seatsText}

Atau kalau tetap ingin kursi *${data.nomorKursi}*, ini jam yang bisa dicoba:
${timesText}

Balas dengan *nomor kursi* saja, contoh: *${recommendedSeats[0] || '4'}*
Atau balas tanggal dan jam baru, contoh: *${data.tanggal}, ${recommendedTimes[0] || '20.00'}*`;
  },

  DINEIN_OVER_CAPACITY: (data) => `Untuk reservasi *${data.kapasitas} orang*, kami sarankan dibantu lewat tim event/admin ya kak supaya seating dan kebutuhan acaranya bisa disiapkan lebih rapi.

Kakak bisa balas:
1. Lanjut dibantu admin
2. Revisi jumlah orang untuk dine-in biasa

Kalau mau lanjut admin, balas *bantuan* ya kak 😊`,

  DINEIN_NOT_AVAILABLE: (data) => `Mohon maaf kak 🙏

Untuk *${data.tanggal} jam ${data.jam}* kapasitasnya belum tersedia untuk ${data.kapasitas} orang.

Supaya tetap bisa kami bantu, kakak bisa pilih:
1. Coba jam lain di tanggal yang sama
2. Coba tanggal lain

Kakak juga bisa langsung tulis alternatifnya, contoh:
*${data.tanggal}, 18.00* atau *13/05, 19.00*`,

  DINEIN_NOT_AVAILABLE_HELP: (data) => `Aku bantu cek alternatifnya ya kak 😊

Silakan pilih:
1. Coba jam lain di tanggal yang sama (${data.tanggal})
2. Coba tanggal lain

Atau langsung tulis tanggal dan jam baru, contoh:
*${data.tanggal}, 18.00*`,

  DINEIN_ALTERNATIVE_SAME_DAY_ASK: (data) => `Baik kak, kita coba jam lain di tanggal *${data.tanggal}* ya.

Boleh tulis jam alternatifnya dengan format:
*${data.tanggal}, 18.00*

Kalau mau tanggal lain, boleh langsung tulis juga seperti *13/05, 19.00*.`,

  DINEIN_ALTERNATIVE_OTHER_DAY_ASK: `Baik kak, boleh tulis tanggal dan jam alternatifnya ya.

Contoh:
*13/05, 19.00*`,

  DINEIN_ALTERNATIVE_ASK: `Boleh tulis tanggal dan jam alternatif yang kakak inginkan ya 😊

Contoh:
*13/05, 19.00*`,

  DINEIN_REMINDER: (data) => `Halo kak 👋

Kami ingatkan reservasi kakak hari ini ya:

📅 ${data.tanggal}
🕖 ${data.jam}
👥 ${data.kapasitas} orang
🪑 Nomor kursi: ${data.nomorKursi || '-'}
📝 Request: ${data.request || '-'}

Sampai jumpa di Ludo! 🙌⚽`,

  DINEIN_REVISION: `Oke kak, boleh tulis ulang data reservasinya ya:

*Tanggal, Jam, Jumlah orang, Nama Reservasi, Nomor Kursi, Request*

Contoh:
*12/05, 19.00, 4 orang, Riky, A1, dekat TV*`,

  // =============================================
  // EVENT / GATHERING FLOW
  // =============================================
  EVENT_FORM_REQUEST: `Wah seru banget! Kami siap bantu untuk *Event di Ludo Sports Kitchen & Coffee* 🎉

Boleh dibantu isi info berikut ya kak dalam satu pesan:

*Format:*
Jenis acara, Tanggal, Jam, Estimasi tamu, Kebutuhan, Budget, Nama PIC, No HP PIC

*Contoh:*
Gathering, 25/05, 18.00, 80 orang, Full Package, 15-20 juta, Riky, 0812-3456-7890

Request khusus boleh ditambahkan di akhir ya kak 😊

${CTA_MENU}`,

  EVENT_FORM_INVALID: `Format pesannya kurang lengkap kak 😅

Mohon isi sesuai format:
*Jenis acara, Tanggal, Jam, Estimasi tamu, Kebutuhan, Budget, Nama PIC, No HP*

Contoh: *Gathering, 25/05, 18.00, 80 orang, Full Package, 15-20 juta, Riky, 0812-3456-7890*`,

  EVENT_RECAP: (data) => `Siap kak, kami recap dulu ya 😊

🎪 Jenis acara: *${data.jenisAcara}*
📅 Tanggal: *${data.tanggal}*
🕖 Jam: *${data.jam}*
👥 Estimasi tamu: *${data.estimasiTamu} orang*
📦 Kebutuhan: *${data.kebutuhan}*
💰 Budget: *${data.budget}*
👤 PIC: *${data.namaPic}*
📱 No HP: *${data.nohpPic}*${data.request ? `\n📝 Request: *${data.request}*` : ''}

Apakah datanya sudah sesuai?
1. Sudah benar
2. Mau revisi`,

  EVENT_PROCESSING: `Oke kak, tim kami akan cek availability dan siapkan penawaran terbaik untuk acara kakak.

Mohon tunggu sebentar ya 😊`,

  EVENT_AVAILABLE: (data) => `Untuk tanggal *${data.tanggal}* kami tersedia ya ✅

Kami sudah siapkan opsi terbaik sesuai kebutuhan kakak.

📄 Quotation Event
🍽️ Menu Package

${EVENT_QUOTATION}

Silakan dicek ya kak. Karena slot cukup cepat terisi, kami sarankan segera konfirmasi 🙏

${CTA_MENU}`,

  EVENT_NOT_AVAILABLE: (data) => `Mohon maaf kak 🙏

Untuk tanggal *${data.tanggal}* tersebut saat ini sudah penuh.

Kami bisa bantu cek tanggal atau jam alternatif ya kak 😊`,

  EVENT_FOLLOWUP_30MIN: (data) => `Halo kak 👋

Kami mau follow up mengenai rencana *Event ${data.jenisAcara}* untuk *${data.tanggal}* ya 😊

Mau kami bantu proses deal dan booking-nya? Kami siap bantu invoice / DP confirmation kak 🙌`,

  EVENT_FOLLOWUP_24H: (data) => `Halo kak 👋

Kami follow up lagi mengenai *Event ${data.jenisAcara}* di Ludo tanggal *${data.tanggal}* ya 😊

Kalau masih berminat, kami bisa bantu secure slot-nya ya kak.`,

  // =============================================
  // NOBAR FLOW
  // =============================================
  NOBAR_INFO: `Siap kak! 🔥⚽

Untuk *Reservasi Nobar di Ludo Sports Kitchen & Coffee*, bisa ikuti langkah berikut ya:

1. Klik link website: ${WEBSITE_NOBAR}
2. Scroll ke halaman *Upcoming Schedule*
3. Pilih / tap *Book* sesuai match yang diinginkan
4. Scroll ke *Choose Your Table*, lalu pilih seat / jumlah pax
5. Scroll ke *Choose Your Menu*, lalu pilih menu yang diinginkan
6. Klik *Add to Cart*, lalu *Proceed to Booking Details*
7. Isi data nama, nomor HP, email, dan special request opsional
8. Lanjut *Checkout & Payment*
9. Reservasi selesai ✅

*Info Paket Nobar:*
👥 1 org: 69K++
👥 2 org: 150K++
👥 3-4 org: 299K++
👥 5-9 org: 599K++
👥 7-11 org: 850K++

Harga belum termasuk tax & service ya kak 😊

Kalau butuh bantuan atau mau kami bantu bookingnya, langsung info kami ya.

${CTA_MENU}`,

  NOBAR_HELP_OFFER: `Kalau butuh bantuan atau mau kami bantu bookingnya, kami siap kak 🙌

${CTA_MENU}`,

  // =============================================
  // MENU FLOW
  // =============================================
  MENU_HIGHLIGHT: `Siap kak 😊 Berikut beberapa menu favorit di Ludo Sports Kitchen & Coffee:

🥩 Queensland Sirloin Steak
🍕 Pizza
⚽ Full Court Platter
🔥 Ludo Mixed Grilled
🍗 Chicken Cordon Bleu
🍳 Fried Rice Ludo
☕ Coffee
🧋 Non-Coffee

Menu lengkap bisa dilihat di sini:
${MENU_LINK}

Kalau mau sekalian reservasi atau butuh rekomendasi menu, kami siap bantu ya kak 🙌

${CTA_MENU}`,

  // =============================================
  // BANTUAN FLOW
  // =============================================
  BANTUAN_PROMPT: `Tentu kak 😊

Silakan tulis pertanyaan atau kebutuhan kakak di sini ya, kami siap bantu.

${CTA_MENU}`,

  BANTUAN_BUFFER: `Baik kak 😊

Pertanyaan kakak sudah kami terima. Tim kami akan segera bantu jawab ya.`,

  BANTUAN_NOT_DETECTED: `Baik kak, pertanyaan kakak sudah kami teruskan ke tim kami ya 😊

Mohon tunggu sebentar, tim kami akan segera membalas.`,

  BANTUAN_CLOSING: (answer) => `${answer}

Ada lagi yang bisa kami bantu kak?
Balas *menu* untuk kembali ke menu utama atau *tidak* jika sudah cukup 😊`,

  // =============================================
  // HUMAN HANDOVER
  // =============================================
  HUMAN_HANDOVER: `Baik kak, kami alihkan ke tim kami sekarang ya 😊

Mohon tunggu sebentar, tim kami akan segera membalas 🙏`,

  TECHNICAL_HANDOVER: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya 😊`,

  ADMIN_NOTIFICATION: (from, message) => `⚠️ *ESCALATION REQUEST*

Dari: wa.me/${from}
Pesan:
"${message}"

Mohon dibantu ditangani ya 🙏`,

  ADMIN_TECHNICAL_ERROR: (from, errorMessage) => `🚨 *TECHNICAL_ERROR*

Dari: wa.me/${from}
Error:
${errorMessage}

User sudah diberi pesan fallback teknis.`,

  // =============================================
  // CLOSING & GENERIC
  // =============================================
  CLOSING_THANKS: `Sama-sama kak 😊
Terima kasih sudah menghubungi Ludo Sports Kitchen & Coffee.

Kalau nanti butuh reservasi, cek menu, atau tanya event, kakak bisa chat kami lagi kapan saja ya 🙌`,

  CLOSING_CANCEL: `Baik kak, tidak apa-apa 😊
Kalau nanti ingin reservasi atau butuh info lainnya, kami siap bantu ya.`,

  SESSION_TIMEOUT: `Halo kak 👋 Sesi kakak sudah timeout karena tidak ada aktivitas 30 menit.

Ketik *menu* untuk mulai lagi ya 😊`,

  ERROR_GENERIC: `Mohon maaf kak 🙏
Saat ini sistem kami sedang mengalami kendala teknis.

Pertanyaan kakak akan kami teruskan ke admin agar bisa dibantu secara manual ya 😊`,

  WAIT: `Mohon tunggu sebentar ya kak 😊`
};

module.exports = MESSAGES;
