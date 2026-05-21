# Ludo Sports Kitchen & Coffee — WA Chatbot

Chatbot WhatsApp rule-based untuk Ludo Sports Kitchen & Coffee. Menangani reservasi Dine-In, Event, Nobar, info Menu, dan Bantuan — terintegrasi dengan Google Sheets sebagai CRM.

---

## Tech Stack

- **Runtime**: Node.js 18+
- **WA Library**: Baileys (@whiskeysockets/baileys)
- **Database/CRM**: Google Sheets API v4
- **Process Manager**: PM2
- **Scheduler**: node-cron

---

## Struktur Folder

```
ludo-chatbot/
├── index.js                      # Entry point
├── ecosystem.config.js           # PM2 config
├── .env                          # Environment variables (jangan di-commit!)
├── src/
│   ├── flows/
│   │   ├── greeting.js           # Main menu
│   │   ├── dineIn.js             # Reservasi dine-in
│   │   ├── event.js              # Event/gathering
│   │   ├── nobar.js              # Nobar
│   │   ├── menu.js               # Pilihan menu
│   │   └── bantuan.js            # Bantuan + keyword detection
│   ├── services/
│   │   ├── sheets.js             # Google Sheets CRUD
│   │   ├── session.js            # State machine per user
│   │   └── reminder.js           # Cron job reminder H-3 jam
│   ├── handlers/
│   │   └── messageHandler.js     # Router utama
│   └── config/
│       ├── keywords.js           # Keyword map
│       └── messages.js           # Template pesan (edit di sini!)
├── credentials/
│   └── google-service-account.json  # Service account Google (jangan di-commit!)
└── auth_info_baileys/            # Session WA (auto-generated)
```

---

## Setup Google Sheets

### 1. Buat Spreadsheet

Buat Google Spreadsheet baru dengan 3 tab:

**Tab 1: `Leads_Data`**
| A: Tanggal | B: Nama | C: No HP | D: Source | E: Flow | F: Status | G: Revenue | H: Notes |
|---|---|---|---|---|---|---|---|

**Tab 2: `Bookings_DineIn`**
| A: Tanggal Reservasi | B: Jam | C: Jumlah Pax | D: Nama | E: No HP | F: Kursi | G: Request | H: Status | I: Reminder Sent |
|---|---|---|---|---|---|---|---|---|

**Tab 3: `Bookings_Event`**
| A: Jenis Acara | B: Tanggal | C: Jam | D: Estimasi Tamu | E: Kebutuhan | F: Budget | G: Nama PIC | H: No HP PIC | I: Request | J: Status |
|---|---|---|---|---|---|---|---|---|---|

> **PENTING**: Baris pertama di setiap tab adalah header. Bot mulai baca dari baris ke-2.

### 2. Setup Google Cloud

1. Buka [Google Cloud Console](https://console.cloud.google.com)
2. Buat project baru (atau gunakan yang ada)
3. Enable **Google Sheets API**
4. Buat **Service Account**:
   - IAM & Admin → Service Accounts → Create Service Account
   - Download JSON key → simpan sebagai `credentials/google-service-account.json`
5. Copy email service account (format: `xxx@xxx.iam.gserviceaccount.com`)
6. **Share Google Sheets** ke email service account tersebut dengan role **Editor**
7. Copy **Sheet ID** dari URL: `https://docs.google.com/spreadsheets/d/[SHEET_ID]/edit`

---

## Setup VPS (Pertama Kali)

```bash
# 1. SSH ke VPS
ssh chatbot-ludo@82.112.227.210

# 2. Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Verifikasi
node --version   # harus >= 18
npm --version

# 4. Install PM2
npm install -g pm2

# 5. Upload project (dari local, jalankan di PowerShell/CMD local)
# scp -r "c:\Coolyeah\Research & Project\Ludo Chatbot" chatbot-ludo@82.112.227.210:~/ludo-chatbot

# 6. Masuk ke folder project
cd ~/ludo-chatbot

# 7. Install dependencies
npm install

# 8. Setup .env
cp .env.example .env
nano .env
# Isi: GOOGLE_SHEET_ID, ADMIN_NUMBER, MENU_LINK, dll.

# 9. Upload credentials Google (dari local)
# mkdir credentials
# scp credentials/google-service-account.json chatbot-ludo@82.112.227.210:~/ludo-chatbot/credentials/

# 10. Buat folder logs
mkdir -p logs
```

---

## Jalankan Bot (Pertama Kali — Scan QR)

```bash
# Jalankan langsung untuk scan QR
node index.js
```

- QR code akan muncul di terminal
- Buka WhatsApp di HP nomor `+6282129447982`
- Klik ⋮ (tiga titik) → **Linked devices** → **Link a device**
- Scan QR code di terminal
- Setelah terhubung, tekan `Ctrl+C`

---

## Jalankan via PM2 (Production)

```bash
# Start bot
pm2 start ecosystem.config.js

# Cek status
pm2 status

# Lihat log real-time
pm2 logs ludo-chatbot

# Restart bot
pm2 restart ludo-chatbot

# Stop bot
pm2 stop ludo-chatbot

# Auto-start saat VPS reboot
pm2 save
pm2 startup
# Ikuti instruksi yang muncul (copy-paste command yang dikasih PM2)
```

---

## Kustomisasi Pesan Bot

Edit file `src/config/messages.js` untuk mengubah teks pesan tanpa menyentuh logic.

Edit file `src/config/keywords.js` untuk menambah/mengubah keyword detection.

---

## Flow Chatbot

```
User kirim pesan
      ↓
Apakah keyword "reset" (halo/menu/batal)?
      ↓ Ya → Kirim Greeting
      ↓ Tidak
Apakah ada session aktif?
      ↓ Ya → Lanjutkan flow (dine-in/event/bantuan)
      ↓ Tidak
Apakah pilihan 1-5?
      ↓ Ya → Route ke flow
      ↓ Tidak
Apakah ada keyword flow (reservasi/event/nobar/menu)?
      ↓ Ya → Route ke flow
      ↓ Tidak
Kirim Greeting
```

---

## Troubleshooting

| Problem | Solusi |
|---|---|
| QR expired | Restart `node index.js` dan scan ulang |
| Bot tidak reply | Cek `pm2 logs ludo-chatbot` untuk error |
| Data tidak masuk Sheets | Pastikan Sheet ID benar dan service account sudah di-share |
| Bot di-ban WA | Matikan bot, tunggu beberapa jam, ganti nomor jika perlu |
| Session tidak reset | User ketik "menu" untuk reset ke main menu |

---

## Environment Variables

| Variable | Keterangan | Contoh |
|---|---|---|
| `GOOGLE_SHEET_ID` | ID Google Spreadsheet | `1BxiMVs0XRA5...` |
| `GOOGLE_CREDENTIALS_PATH` | Path ke service account JSON | `./credentials/google-service-account.json` |
| `SHEET_LEADS` | Nama tab Leads | `Leads_Data` |
| `SHEET_DINEIN` | Nama tab Dine-In | `Bookings_DineIn` |
| `SHEET_EVENT` | Nama tab Event | `Bookings_Event` |
| `BOT_NUMBER` | Nomor bot (tanpa +) | `6282129447982` |
| `ADMIN_NUMBER` | Nomor admin untuk escalation | `6281234567890` |
| `ADMIN_JIDS` | JID admin yang boleh pakai command `/bot` | `6281234567890@s.whatsapp.net` |
| `MAX_CAPACITY_PER_SLOT` | Kapasitas maks dine-in per slot | `40` |
| `LUDO_SEATS` | Daftar kursi/meja untuk rekomendasi otomatis | `1,2,3,4,5,6` |
| `RESERVATION_TIME_SLOTS` | Slot jam untuk rekomendasi alternatif | `11.00,12.00,13.00,...` |
| `MENU_LINK` | Link menu lengkap | `https://drive.google.com/...` |
| `WEBSITE_NOBAR_LINK` | Link website Ludo | `https://ludo.co.id` |
| `EVENT_QUOTATION_LINK` | Link quotation event | `https://drive.google.com/...` |
| `SESSION_TIMEOUT_MINUTES` | Timeout session (menit) | `30` |

---

## AI-Lite Upgrade Notes

Bot sekarang memakai intent detection lokal di `src/nlp/intentDetector.js` dengan fuzzy matcher ringan, jadi typo seperti `mau rsrvsi`, `buking meja`, `dne in dong`, atau `menu favorit apa` tetap diarahkan ke flow yang sesuai tanpa API berbayar.

Struktur upgrade utama:

```text
src/
  bot/mediaSender.js              # helper kirim text/image/video/link dengan fallback
  nlp/intentDetector.js           # intent detection lokal
  nlp/fuzzyMatcher.js             # typo tolerance tanpa dependency tambahan
  nlp/languageDetector.js         # deteksi ID/EN sederhana
  features/menuRecommendation.js  # rekomendasi menu berdasarkan waktu
  features/humanFallback.js       # eskalasi ke admin
  features/waitlist.js            # waitlist sederhana via Leads_Data
  services/reservationService.js  # booking confirmation + duplicate prevention
  utils/dateTime.js               # normalisasi tanggal/jam
  utils/validators.js             # validasi input reservasi
  utils/logger.js                 # logger pino terpusat
```

### Cara Test Intent

Kirim pesan ini ke bot:

```text
mau rsrvsi
buking meja buat 4 orang
dne in dong
menu favorit apa?
jam buka?
lokasi dimana?
ga jadi
```

Expected:

- Reservasi typo masuk flow Dine In.
- Menu favorit memberi rekomendasi sesuai jam.
- Jam buka/lokasi dijawab lewat flow Bantuan.
- `ga jadi` menutup percakapan dengan sopan.

### Cara Menambah Intent Baru

Edit `src/nlp/intentDetector.js`, tambahkan object:

```js
{
  name: 'PROMO',
  phrases: ['promo', 'diskon', 'voucher', 'special offer']
}
```

Lalu route intent tersebut di `src/handlers/messageHandler.js`.

### Cara Menambah Menu Rekomendasi

Edit `src/features/menuRecommendation.js`, ubah array:

```js
morning: ['Coffee', 'Iced Latte', 'Fried Rice Ludo']
```

### Optional Redis / LLM

Untuk sekarang session masih in-memory agar cepat dan gratis. Kalau traffic sudah besar atau bot jalan di beberapa instance, buat adapter Redis di `src/sessions/redisSessionStore.js` lalu ganti pemanggilan `src/services/session.js`.

LLM seperti Gemini/Groq/Ollama sebaiknya opsional saja. Gunakan hanya untuk fallback intent yang confidence rendah, bukan untuk semua pesan, agar bot tetap cepat dan murah.

---

## Admin Takeover Mode

Jika admin takeover aktif, bot tidak akan membalas customer tersebut sampai admin menjalankan resume.

Command admin:

```text
/bot pause 628xxxxxxxxxx
/bot resume 628xxxxxxxxxx
/bot status 628xxxxxxxxxx
```

Atur admin yang boleh menjalankan command di `.env`:

```env
ADMIN_JIDS=628xxxxxxxxxx@s.whatsapp.net,628yyyyyyyyyy@s.whatsapp.net
```

---

## Jalan Terus di VPS dengan Docker

Mode ini membuat bot jalan di VPS, bukan di laptop. Laptop hanya dipakai untuk upload/update code.

### 1. Upload project ke VPS

Dari laptop:

```powershell
scp -r "C:\Coolyeah\Research & Project\Ludo Chatbot" chatbot-ludo@82.112.227.210:~/ludo-chatbot
```

### 2. SSH ke VPS

```bash
ssh chatbot-ludo@82.112.227.210
cd ~/ludo-chatbot
```

### 3. Install Docker di VPS

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

Logout SSH lalu login lagi agar group `docker` aktif.

### 4. Siapkan file penting di VPS

```bash
cd ~/ludo-chatbot
cp .env.example .env
nano .env
mkdir -p credentials logs auth_info_baileys
```

Pastikan service account ada di:

```text
~/ludo-chatbot/credentials/google-service-account.json
```

Di `.env`, pastikan:

```env
GOOGLE_CREDENTIALS_PATH=./credentials/google-service-account.json
BOT_WORKING_HOUR_START=10:00
BOT_WORKING_HOUR_END=01:00
NORMAL_LAST_ORDER_TIME=00:30
NORMAL_AREA_CLOSE_TIME=01:00
```

### 5. Jalankan bot

```bash
docker compose up -d --build
docker compose logs -f ludo-chatbot
```

Saat pertama kali jalan, scan QR WhatsApp dari log. Setelah berhasil login, session WhatsApp tersimpan di folder `auth_info_baileys`, jadi tidak perlu scan ulang selama folder itu tidak dihapus.

### 6. Command penting

```bash
docker compose ps
docker compose logs -f ludo-chatbot
docker compose restart ludo-chatbot
docker compose down
docker compose up -d --build
```

Container memakai `restart: unless-stopped`, jadi bot otomatis hidup lagi setelah VPS reboot atau container crash.
