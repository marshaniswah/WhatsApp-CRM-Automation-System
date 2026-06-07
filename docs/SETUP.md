# Setup & Deployment Guide

## Prerequisites

### For Docker Deployment (Recommended)
- A Linux VPS or server
- Docker Engine
- Docker Compose plugin
- A WhatsApp number to use as the bot
- Google Cloud Service Account with Sheets API enabled

### For Non-Docker Deployment (PM2)
- Node.js 18 or newer
- npm
- PM2 (`npm install -g pm2`)

---

## Step 1: Google Cloud Setup

### 1.1 Create a Service Account

1. Open [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services → Library**
4. Enable the **Google Sheets API**
5. Navigate to **APIs & Services → Credentials**
6. Click **Create Credentials → Service Account**
7. Name it (e.g., `whatsapp-bot`) and click **Done**
8. Click the newly created service account → **Keys** tab → **Add Key → Create new key → JSON**
9. Save the downloaded JSON file — this is your service account key

### 1.2 Set Up Your Google Spreadsheet

Create a new Google Spreadsheet and add the following tabs:

#### Tab: `Leads_Data`
```
Date | Name | Phone | Source | Flow | Status | Revenue | Notes
```

#### Tab: `DineInReservations`
```
reservation_id | created_at | customer_jid | date | time | guests | name | seat | request | status | admin_notes
```

Status values used: `pending_admin_confirmation` · `confirmed` · `need_revision` · `cancelled` · `unavailable`

#### Tab: `Events`
```
event_id | created_at | customer_jid | event_date | start_time | duration | guests | name_pic | whatsapp | event_category | area_venue | match | special_request | status | admin_notes
```

Status values used: `pending_admin_confirmation` · `confirmed` · `need_revision` · `cancelled` · `unavailable`

#### Tab: `chatbot_settings`
```
setting_key | setting_value | is_active | updated_at | updated_by
```

Supported setting keys:
```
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

> **Note:** The `chatbot_settings` tab will be created automatically the first time the admin saves settings from the dashboard, if it doesn't already exist.

### 1.3 Share the Spreadsheet

1. Copy the **Sheet ID** from the spreadsheet URL:
   ```
   https://docs.google.com/spreadsheets/d/SHEET_ID/edit
   ```
2. Share the spreadsheet with your service account's `client_email` (found in the JSON key file) as **Editor**

---

## Step 2: Clone & Configure

```bash
git clone https://github.com/your-username/whatsapp-business-assistant.git
cd whatsapp-business-assistant
```

### 2.1 Place Credentials

Copy your Google service account JSON file:
```bash
mkdir -p credentials
cp /path/to/your-service-account.json credentials/google-service-account.json
```

### 2.2 Configure Environment Variables

```bash
cp .env.example .env
nano .env  # or use your preferred editor
```

Minimum required variables:
```env
BUSINESS_NAME=Your Business Name
GOOGLE_SHEET_ID=your_google_sheet_id
GOOGLE_CREDENTIALS_PATH=./credentials/google-service-account.json
BOT_NUMBER=628xxxxxxxxxx
ADMIN_NUMBER=628xxxxxxxxxx
ADMIN_JIDS=628xxxxxxxxxx@s.whatsapp.net
ADMIN_DASHBOARD_TOKEN=your_long_random_token
ADMIN_DASHBOARD_USERNAME=admin
ADMIN_DASHBOARD_PASSWORD=your_initial_password
```

See `examples/env.example.md` for a full annotated reference of all variables.

---

## Step 3A: Docker Deployment (Recommended)

### 3A.1 Install Docker on VPS

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

Log out and log back in to activate the Docker group.

### 3A.2 Prepare Runtime Directories

```bash
mkdir -p credentials logs auth_info_baileys
```

### 3A.3 Start the Container

```bash
docker compose up -d --build
docker compose logs -f whatsapp-bot
```

On first run, a QR code will appear in the logs. Scan it from WhatsApp:
```
WhatsApp → Linked Devices → Link a Device
```

The session is saved to `auth_info_baileys/`. As long as this folder is not deleted, the bot won't need to re-scan the QR code on subsequent restarts.

### 3A.4 Verify It's Running

```bash
docker compose ps
curl http://127.0.0.1:3000/health
```

---

## Step 3B: PM2 Deployment (Non-Docker)

```bash
npm install
node index.js   # Scan QR first
```

After QR scan succeeds, use PM2 for process management:

```bash
pm2 start ecosystem.config.js
pm2 status
pm2 logs whatsapp-bot
pm2 save
pm2 startup  # Enable auto-restart on system reboot
```

---

## Step 4: Access the Admin Dashboard

The admin dashboard runs on the same Node.js process. It is intentionally bound to `127.0.0.1` only — never exposed publicly.

### 4.1 SSH Tunnel (Recommended for Remote Access)

From your local machine:
```bash
ssh -L 3001:127.0.0.1:3001 user@your-vps-ip
```

Then open in your browser:
```
http://127.0.0.1:3001/admin/login
```

### 4.2 Dashboard Features

- Edit greeting and announcement messages
- Set announcement position (before/after greeting)
- Configure operating hours
- Manage outside-hours auto-reply
- Reset admin password

> Changes are saved to the `chatbot_settings` Google Sheet tab and take effect within the `CHATBOT_SETTINGS_CACHE_TTL_MS` window (default: 30 seconds).

---

## Step 5: Updating the Bot

### If source code changed:
```bash
git pull
docker compose down
docker compose up -d --build
docker compose logs -f whatsapp-bot
```

### If only `.env` changed:
```bash
docker compose up -d
docker compose restart whatsapp-bot
```

### With PM2:
```bash
git pull
npm install
pm2 restart whatsapp-bot --update-env
```

---

## Daily Docker Commands

```bash
# Check container status
docker compose ps

# View live logs
docker compose logs -f whatsapp-bot

# View last 200 log lines
docker compose logs --tail=200 whatsapp-bot

# Restart bot
docker compose restart whatsapp-bot

# Stop bot
docker compose down

# Rebuild and restart
docker compose up -d --build
```

---

## Troubleshooting

### Bot Not Responding
1. Check logs: `docker compose logs --tail=200 whatsapp-bot`
2. Check container state: `docker compose ps`
3. Possible causes:
   - Bot is outside operating hours
   - WhatsApp disconnected (watchdog should restart automatically)
   - Google Sheets API error
   - Session is in admin takeover mode

### QR Code Appearing on Every Restart
The `auth_info_baileys/` folder is not persisted. Verify `docker-compose.yml` has:
```yaml
volumes:
  - ./auth_info_baileys:/app/auth_info_baileys
```

### Google Sheets Not Updating
1. Verify `GOOGLE_SHEET_ID` is correct
2. Check `credentials/google-service-account.json` exists
3. Confirm the spreadsheet is shared with the service account email as **Editor**
4. Check logs for `[Sheets]` error entries

### Reset WhatsApp Session (Force Re-scan QR)
```bash
docker compose down
rm -rf auth_info_baileys
mkdir auth_info_baileys
docker compose up -d --build
docker compose logs -f whatsapp-bot
```

### Forgot Admin Dashboard Password
Navigate to:
```
http://127.0.0.1:3001/admin/forgot-password
```

If completely locked out: delete the `admin_password_hash` row from the `chatbot_settings` sheet, restart the container, and log in with the password from `.env`.

---

## Production Checklist

### Security
- [ ] `.env` is NOT committed to Git
- [ ] `credentials/` is NOT committed to Git
- [ ] `auth_info_baileys/` is NOT committed to Git
- [ ] Only authorized JIDs are in `ADMIN_JIDS`
- [ ] Service account has access only to required spreadsheets
- [ ] Admin dashboard is NOT publicly accessible (SSH tunnel or reverse proxy + auth)

### Reliability
- [ ] Container has `restart: always` in docker-compose.yml
- [ ] Health check endpoint responds: `curl http://127.0.0.1:3000/health`
- [ ] Watchdog is active (check `WATCHDOG_INTERVAL_MS` env var)
- [ ] Auth session folder is volume-mounted
- [ ] Log rotation configured if running long-term

### Flow Testing
- [ ] "hello" → shows main menu
- [ ] Reply "1" → opens dine-in form
- [ ] Reply "2" → opens event form
- [ ] Reply "3" → opens watch party form
- [ ] Reply "menu" → always resets to main menu
- [ ] Bot never auto-confirms a booking (always requires admin)
