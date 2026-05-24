# Ludo Sports Kitchen & Coffee - WhatsApp Chatbot

Dokumentasi ini menjelaskan cara setup, menjalankan, update, monitoring, dan troubleshooting WhatsApp chatbot Ludo Sports Kitchen & Coffee.

Bot menggunakan:

- Node.js
- Baileys untuk koneksi WhatsApp
- Google Sheets API sebagai CRM sederhana
- Docker untuk production deployment
- PM2 sebagai opsi alternatif tanpa Docker

## Fitur Utama

- Main menu berbasis angka.
- Dine In Reservation.
- Event / Function / Gathering / Collabs.
- Nobar / Watch Party.
- Admin handover.
- Working hours restriction.
- Google Sheets logging.
- Docker healthcheck dan watchdog agar bot lebih tahan mati/stuck.

## Struktur Folder Penting

```text
ludo-chatbot/
|-- index.js                    # Entry point bot
|-- Dockerfile                  # Build image Docker
|-- docker-compose.yml          # Konfigurasi container
|-- ecosystem.config.js         # Konfigurasi PM2
|-- .env.example                # Contoh environment variables
|-- README.md                   # Dokumentasi ini
|-- auth_info_baileys/          # Session WhatsApp, auto-generated
|-- credentials/                # Google service account JSON
|-- logs/                       # Log aplikasi
`-- src/
    |-- handlers/               # Router pesan WhatsApp
    |-- flows/                  # Flow Dine In, Event, Menu, Bantuan
    |-- features/               # Parser, recap, handover, helpers flow
    |-- services/               # Google Sheets, session, reminder
    |-- config/                 # Messages dan keywords
    |-- utils/                  # Date/time, operating hours, logger
    `-- sessions/               # Session store
```

## Persyaratan

Untuk mode Docker:

- VPS/Linux server
- Docker
- Docker Compose plugin
- Google Sheets API credentials
- Nomor WhatsApp yang akan dijadikan bot

Untuk mode non-Docker:

- Node.js 18 atau lebih baru
- npm
- PM2

## Setup Google Sheets

Buat Google Spreadsheet dan siapkan tab berikut.

### 1. `Leads_Data`

```text
Tanggal | Nama | No HP | Source | Flow | Status | Revenue | Notes
```

### 2. `DineInReservations`

```text
reservation_id | created_at | customer_jid | tanggal | jam | jumlah_orang | nama | request | status | admin_notes
```

Status yang digunakan:

```text
pending_admin_confirmation
confirmed
need_revision
cancelled
unavailable
```

### 3. `Events`

```text
event_id | created_at | customer_jid | tanggal_acara | jam_mulai | durasi_acara | jumlah_orang | nama_pic | nomor_whatsapp | kategori_acara | area_tempat | nobar_match | request_khusus | status | admin_notes
```

Status yang digunakan:

```text
pending_admin_confirmation
confirmed
need_revision
cancelled
unavailable
```

### 4. `chatbot_settings`

Tab ini dipakai untuk konten yang bisa diedit admin tanpa ubah source code.

```text
setting_key | setting_value | is_active | updated_at | updated_by
```

Contoh key:

```text
greeting_message
announcement_message
announcement_enabled
announcement_position
outside_hours_message
outside_hours_enabled
operational_open_time
operational_close_time
timezone
```

Jika tab ini belum ada, dashboard settings akan mencoba membuat tab dan header otomatis saat admin menyimpan perubahan.

## Setup Google Cloud Credentials

1. Buka Google Cloud Console.
2. Buat project atau pilih project yang sudah ada.
3. Enable Google Sheets API.
4. Buat Service Account.
5. Download JSON key.
6. Simpan file JSON ke:

```text
credentials/google-service-account.json
```

7. Share Google Spreadsheet ke email service account tersebut dengan role Editor.
8. Copy Sheet ID dari URL Google Sheets:

```text
https://docs.google.com/spreadsheets/d/SHEET_ID/edit
```

## Setup Environment

Copy `.env.example` menjadi `.env`.

```bash
cp .env.example .env
nano .env
```

Minimal variable yang wajib diisi:

```env
GOOGLE_SHEET_ID=your_google_sheet_id_here
GOOGLE_CREDENTIALS_PATH=./credentials/google-service-account.json

BOT_NUMBER=628xxxxxxxxxx
ADMIN_NUMBER=628xxxxxxxxxx
ADMIN_JIDS=628xxxxxxxxxx@s.whatsapp.net
ADMIN_DASHBOARD_TOKEN=ganti_dengan_token_panjang

SHEET_LEADS=Leads_Data
SHEET_DINEIN=DineInReservations
SHEET_EVENT=Events
SHEET_SETTINGS=chatbot_settings
```

Working hours:

```env
BOT_WORKING_HOUR_START=10:00
BOT_WORKING_HOUR_END=23:00
NORMAL_LAST_ORDER_TIME=00:30
NORMAL_AREA_CLOSE_TIME=01:00
EVENT_CLOSING_FLEXIBLE=true
TIMEZONE=Asia/Jakarta
```

Baileys dan healthcheck:

```env
BAILEYS_AUTH_DIR=./auth_info_baileys
BAILEYS_RECONNECT_DELAY_MS=5000
SUPPRESS_BAILEYS_SESSION_LOGS=true
HEALTH_PORT=3000
HEALTH_MAX_DISCONNECTED_MS=180000
WATCHDOG_INTERVAL_MS=30000
CHATBOT_SETTINGS_CACHE_TTL_MS=30000
```

## Menjalankan dengan Docker

Ini mode yang disarankan untuk production.

### 1. Install Docker di VPS

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

Logout SSH lalu login lagi agar group Docker aktif.

### 2. Siapkan folder runtime

```bash
cd ~/ludo-chatbot
mkdir -p credentials logs auth_info_baileys
```

Pastikan credential Google ada di:

```text
credentials/google-service-account.json
```

### 3. Jalankan container

```bash
docker compose up -d --build
docker compose logs -f ludo-chatbot
```

Saat pertama kali jalan, QR WhatsApp akan muncul di log. Scan dari WhatsApp:

```text
WhatsApp > Linked devices > Link a device
```

Session WhatsApp akan tersimpan di folder:

```text
auth_info_baileys/
```

Selama folder ini tidak dihapus, biasanya tidak perlu scan QR ulang.

## Update Code ke Docker

Perubahan file di repo tidak otomatis masuk ke container lama.

Jika ada perubahan source code, `Dockerfile`, atau `docker-compose.yml`, jalankan:

```bash
cd ~/ludo-chatbot
git pull
docker compose down
docker compose up -d --build
docker compose logs -f ludo-chatbot
```

Jika hanya mengganti `.env`, biasanya cukup:

```bash
docker compose up -d
docker compose restart ludo-chatbot
```

## Command Docker Harian

```bash
# Cek container
docker compose ps

# Lihat log realtime
docker compose logs -f ludo-chatbot

# Lihat 200 baris terakhir
docker compose logs --tail=200 ludo-chatbot

# Restart bot
docker compose restart ludo-chatbot

# Stop bot
docker compose down

# Build ulang dan jalankan
docker compose up -d --build
```

## Healthcheck dan Watchdog

Bot menyediakan endpoint internal:

```text
GET /health
```

Dockerfile juga memiliki `HEALTHCHECK`.

Cek status health:

```bash
docker inspect ludo-chatbot --format='{{json .State.Health}}'
```

Cek status container:

```bash
docker inspect ludo-chatbot --format='{{json .State}}'
```

Jika koneksi WhatsApp stuck lebih dari `HEALTH_MAX_DISCONNECTED_MS`, watchdog akan exit process dengan kode `1`. Karena `docker-compose.yml` memakai:

```yaml
restart: always
```

container akan dinyalakan ulang otomatis oleh Docker.

## Admin Settings Dashboard

Bot menyediakan halaman settings sederhana untuk mengubah:

- Greeting message.
- Announcement/informasi sementara.
- Posisi announcement sebelum/sesudah greeting.
- Jam operasional.
- Auto reply di luar jam operasional.

Endpoint:

```text
http://127.0.0.1:3000/admin/settings?token=ADMIN_DASHBOARD_TOKEN
```

Untuk keamanan, `docker-compose.yml` hanya expose port dashboard ke localhost VPS:

```yaml
ports:
  - "127.0.0.1:3000:3000"
```

Jika ingin akses dari laptop, gunakan SSH tunnel:

```bash
ssh -L 3000:127.0.0.1:3000 chatbot-ludo@IP_VPS
```

Lalu buka di browser laptop:

```text
http://127.0.0.1:3000/admin/settings?token=ISI_TOKEN_DARI_ENV
```

Jangan expose dashboard langsung ke publik tanpa reverse proxy, HTTPS, dan autentikasi yang lebih kuat.

## Menjalankan Tanpa Docker dengan PM2

Gunakan ini jika tidak memakai Docker.

```bash
npm install
cp .env.example .env
nano .env
node index.js
```

Scan QR terlebih dahulu. Setelah berhasil:

```bash
pm2 start ecosystem.config.js
pm2 status
pm2 logs ludo-chatbot
pm2 restart ludo-chatbot --update-env
pm2 save
pm2 startup
```

## Flow Chatbot

### Main Menu

Bot mengutamakan menu angka.

```text
1. Dine In Reservasi
2. Event / Function / Gathering / Collabs
3. Nobar / Watch Party
4. Pilihan Menu
5. Bantuan / Pertanyaan Lainnya
```

Pesan bebas seperti `event`, `nobar`, atau `reservasi` tidak langsung membuka form jika user belum memilih menu.

### Dine In

1. User pilih `1`.
2. Bot mengirim instruksi dan template form dalam dua bubble.
3. User isi form.
4. Bot mengirim recap.
5. User konfirmasi.
6. Bot simpan ke Google Sheets dengan status `pending_admin_confirmation`.
7. Admin menerima notifikasi.
8. Final confirmation dilakukan admin, bukan bot.

### Event / Nobar

1. User pilih `2` atau `3`.
2. Bot mengirim instruksi dan template form event/nobar.
3. User isi form.
4. Bot mengirim recap.
5. User konfirmasi.
6. Bot simpan ke Google Sheets dengan status `pending_admin_confirmation`.
7. Admin menerima notifikasi.
8. Detail paket, availability, durasi, dan kebutuhan khusus ditangani admin.

### Reset Menu

User bisa mengetik:

```text
menu
```

Bot akan reset session dan kembali ke main menu.

## Admin Handover

Admin handover terjadi saat:

- Dine In sudah dikonfirmasi customer.
- Event/Nobar sudah dikonfirmasi customer.
- Bot tidak bisa membaca form.
- Ada error teknis.
- Customer butuh admin.

Notifikasi admin dikirim ke:

```env
ADMIN_NUMBER=628xxxxxxxxxx
```

Command admin bisa diatur melalui:

```env
ADMIN_JIDS=628xxxxxxxxxx@s.whatsapp.net
```

## Troubleshooting

### 1. Bot tidak reply

Cek log:

```bash
docker compose logs --tail=200 ludo-chatbot
```

Cek status:

```bash
docker compose ps
docker inspect ludo-chatbot --format='{{json .State}}'
```

Kemungkinan:

- Bot di luar jam operasional.
- WhatsApp disconnected.
- Google Sheets error.
- Session user sedang admin handover.
- Container restart loop.

### 2. QR muncul terus

Kemungkinan folder auth tidak tersimpan atau terhapus.

Cek folder:

```bash
ls -la auth_info_baileys
```

Pastikan `docker-compose.yml` punya volume:

```yaml
- ./auth_info_baileys:/app/auth_info_baileys
```

### 3. Bad MAC / Failed to decrypt

Ini biasanya berasal dari session enkripsi WhatsApp/Baileys yang berubah, misalnya setelah pindah ke WhatsApp Business atau linked device berubah.

Jika bot masih connect dan pesan baru tetap masuk, biasanya ini noise dari session lama.

Jika bot tidak bisa jalan normal, reset auth:

```bash
docker compose down
rm -rf auth_info_baileys
mkdir -p auth_info_baileys
docker compose up -d --build
docker compose logs -f ludo-chatbot
```

Lalu scan QR ulang.

### 4. Google Sheets tidak terisi

Cek:

- `GOOGLE_SHEET_ID` benar.
- File credential ada di `credentials/google-service-account.json`.
- Google Sheet sudah di-share ke email service account.
- Nama tab sesuai `.env`.

Cek log:

```bash
docker compose logs --tail=200 ludo-chatbot
```

### 5. Container tiba-tiba mati

Cek exit code dan OOM:

```bash
docker inspect ludo-chatbot --format='{{json .State}}'
```

Perhatikan field:

```text
ExitCode
OOMKilled
Error
Restarting
```

Jika `OOMKilled=true`, VPS kehabisan RAM.

Cek resource:

```bash
docker stats ludo-chatbot
free -m
df -h
```

### 6. Container unhealthy

Cek health:

```bash
docker inspect ludo-chatbot --format='{{json .State.Health}}'
```

Jika unhealthy karena WA disconnected terlalu lama, watchdog akan memaksa process restart agar Docker menghidupkan ulang.

### 7. Perubahan code tidak masuk ke container

Wajib rebuild:

```bash
git pull
docker compose down
docker compose up -d --build
```

### 8. Bot masih pakai konfigurasi lama

Jika mengubah `.env`, restart dengan:

```bash
docker compose up -d
docker compose restart ludo-chatbot
```

Jika memakai PM2:

```bash
pm2 restart ludo-chatbot --update-env
```

## Production Evaluation Checklist

Gunakan checklist ini sebelum go-live.

### Reliability

- Container auto-start setelah reboot VPS.
- Bot reconnect setelah container restart.
- QR tidak muncul ulang selama `auth_info_baileys` tidak dihapus.
- Healthcheck aktif.
- Watchdog aktif.
- Log tidak penuh error berulang.

### Flow

- `halo` menampilkan main menu.
- `event` dari session kosong tetap menampilkan main menu.
- Pilih `1` membuka Dine In form.
- Pilih `2` membuka Event form.
- Pilih `3` membuka Event/Nobar form.
- `menu` selalu reset ke main menu.
- Bot tidak pernah mengklaim booking confirmed otomatis.

### Admin

- Admin menerima notifikasi Dine In.
- Admin menerima notifikasi Event/Nobar.
- Customer mendapat pesan menunggu admin.

### Security

- `.env` tidak masuk Git.
- `credentials/` tidak masuk Git.
- `auth_info_baileys/` tidak masuk Git.
- Hanya admin terdaftar di `ADMIN_JIDS` yang boleh memakai command admin.
- Service account Google hanya punya akses ke spreadsheet yang dibutuhkan.

## Penetration / Security Test

Gunakan `SECURITY_TEST_PLAN.md` untuk rencana pengujian keamanan dan reliability.

Tes hanya boleh dilakukan pada sistem milik sendiri atau yang punya izin.

Contoh area uji:

- Secret leakage.
- Input sangat panjang.
- Spam chat cepat.
- Google Sheets failure.
- Admin command authorization.
- Docker health dan restart.
- Session/auth safety.

## Catatan Penting

- Jangan menjalankan dua container/process dengan auth folder WhatsApp yang sama.
- Jangan hapus `auth_info_baileys` kecuali memang ingin scan QR ulang.
- Jangan commit `.env`, credentials Google, atau session WhatsApp.
- Untuk production, Docker lebih disarankan daripada menjalankan `node index.js` langsung.
