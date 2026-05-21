# Ludo Chatbot Security & Reliability Test Plan

Dokumen ini untuk uji sistem milik sendiri. Jangan jalankan test ke nomor, akun, API, atau infrastruktur yang bukan milik/izin Ludo.

## Scope

- WhatsApp bot Node.js/Baileys.
- Docker container `ludo-chatbot`.
- Google Sheets integration.
- Session/auth folder `auth_info_baileys`.
- Admin handover and chatbot flows.

## Reliability Checks

1. Container auto-restart
   - Jalankan `docker compose ps`.
   - Stop proses Node di container dan pastikan container hidup lagi.
   - Cek `docker inspect --format='{{json .State.Health}}' ludo-chatbot`.

2. Health endpoint
   - Dari host/container, cek `http://127.0.0.1:3000/health`.
   - Pastikan status berisi `connectionState`, `lastOpenAt`, dan `lastMessageAt`.

3. WhatsApp reconnect
   - Matikan jaringan sementara atau disconnect WA Web.
   - Pastikan bot mencoba reconnect.
   - Jika disconnected lebih dari `HEALTH_MAX_DISCONNECTED_MS`, proses exit dan Docker restart.

4. Auth persistence
   - Restart container.
   - Pastikan tidak perlu scan QR ulang selama folder `auth_info_baileys` tidak dihapus.

## Security Checks

1. Secret exposure
   - Pastikan `.env`, `credentials/`, dan `auth_info_baileys/` tidak masuk image/repo.
   - Cek `.dockerignore`.

2. Admin command authorization
   - Pastikan hanya JID di `ADMIN_JIDS` yang bisa menjalankan command admin.
   - Test command admin dari nomor non-admin harus ditolak/diabaikan.

3. Input abuse
   - Kirim pesan sangat panjang.
   - Kirim form dengan field kosong.
   - Kirim banyak pesan cepat.
   - Pastikan bot tidak crash dan fallback tetap sopan.

4. Google Sheets failure
   - Simulasikan credential salah atau sheet tidak tersedia.
   - Pastikan user mendapat fallback admin, bukan stack trace.

5. WhatsApp session safety
   - Jangan menjalankan dua container/process dengan `BAILEYS_AUTH_DIR` yang sama.
   - Pastikan hanya satu instance aktif.

## Safe Test Commands

```bash
docker compose ps
docker compose logs -f ludo-chatbot
docker inspect --format='{{json .State.Health}}' ludo-chatbot
docker compose restart ludo-chatbot
```

## Pass Criteria

- Bot tetap online setelah restart container.
- Bot tidak auto-confirm booking/event.
- Admin handover tidak memicu spam bot.
- Secret tidak bocor ke image/repo/log.
- Pesan invalid tidak membuat process crash.
