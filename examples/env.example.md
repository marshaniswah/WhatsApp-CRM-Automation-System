# Environment Variables Reference

Complete annotated reference for all environment variables in `.env.example`.

---

## Business Identity

| Variable | Required | Example | Description |
|---|---|---|---|
| `BUSINESS_NAME` | Yes | `Acme Venue & Events` | Your brand name — used in bot greeting and closing messages |
| `BUSINESS_ADDRESS` | Yes | `123 Main St, Jakarta` | Physical address shown when customers ask for location |
| `GOOGLE_MAPS_LINK` | Yes | `https://maps.app.goo.gl/xxx` | Shareable Google Maps link to your location |

---

## Google Sheets

| Variable | Required | Example | Description |
|---|---|---|---|
| `GOOGLE_SHEET_ID` | Yes | `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms` | The ID from your spreadsheet URL |
| `GOOGLE_CREDENTIALS_PATH` | Yes | `./credentials/google-service-account.json` | Path to the service account JSON key |
| `SHEET_LEADS` | No | `Leads_Data` | Tab name for the leads CRM |
| `SHEET_DINEIN` | No | `DineInReservations` | Tab name for dine-in bookings |
| `SHEET_EVENT` | No | `Events` | Tab name for event/watch party bookings |
| `SHEET_SETTINGS` | No | `chatbot_settings` | Tab name for dynamic admin settings |

> **Tip:** The sheet tab names default to the values shown above. You only need to set these if you want to use custom tab names.

---

## WhatsApp

| Variable | Required | Example | Description |
|---|---|---|---|
| `BOT_NUMBER` | Yes | `628112345678` | The phone number of the WhatsApp bot account |
| `ADMIN_NUMBER` | Yes | `628198765432` | Phone number for admin handover notifications |
| `ADMIN_JIDS` | Yes | `628198765432@s.whatsapp.net` | Comma-separated WhatsApp JIDs allowed to run admin commands |

> **Format:** Phone numbers must include country code, no `+` or spaces (e.g., `628` for Indonesia `+62 8...`).
> **Multiple admins:** `ADMIN_JIDS=628111@s.whatsapp.net,628222@s.whatsapp.net`

---

## Admin Dashboard

| Variable | Required | Example | Description |
|---|---|---|---|
| `ADMIN_DASHBOARD_TOKEN` | Yes | `s3cr3t-r4nd0m-t0k3n` | Emergency bootstrap token — use a long random string |
| `ADMIN_DASHBOARD_USERNAME` | Yes | `admin` | Dashboard login username |
| `ADMIN_DASHBOARD_PASSWORD` | Yes | `initial-password` | Initial dashboard password (stored as bcrypt hash in Sheets after first use) |
| `ADMIN_DASHBOARD_SESSION_TTL_MS` | No | `43200000` | Dashboard session duration in ms (default: 12 hours) |
| `ADMIN_DASHBOARD_HOST_PORT` | No | `3001` | Port the dashboard binds to on the host (localhost only) |

> **Security:** The dashboard is bound to `127.0.0.1` only. Access remotely via SSH tunnel: `ssh -L 3001:127.0.0.1:3001 user@your-server`

---

## Baileys / WhatsApp Connection

| Variable | Required | Example | Description |
|---|---|---|---|
| `BAILEYS_AUTH_DIR` | No | `./auth_info_baileys` | Directory where Baileys stores the WA session |
| `BAILEYS_RECONNECT_DELAY_MS` | No | `5000` | Delay before attempting reconnect after disconnect |
| `SUPPRESS_BAILEYS_SESSION_LOGS` | No | `true` | Suppress verbose Baileys session encryption logs |

---

## Health Check & Watchdog

| Variable | Required | Example | Description |
|---|---|---|---|
| `HEALTH_PORT` | No | `3000` | Internal port for the `/health` HTTP endpoint |
| `HEALTH_MAX_DISCONNECTED_MS` | No | `180000` | Max allowed disconnected time before watchdog kills the process (ms) |
| `WATCHDOG_INTERVAL_MS` | No | `30000` | How often the watchdog checks connection health (ms) |

> **How it works:** If the WhatsApp connection stays closed longer than `HEALTH_MAX_DISCONNECTED_MS`, the watchdog calls `process.exit(1)`. Docker's `restart: always` then brings the container back up automatically, triggering a fresh reconnect attempt.

---

## Capacity & Reservations

| Variable | Required | Example | Description |
|---|---|---|---|
| `MAX_CAPACITY_PER_SLOT` | No | `40` | Maximum total guests allowed per time slot for dine-in |
| `VENUE_SEATS` | No | `1,2,3,4,5,6,7,8,9,10` | Comma-separated seat/table labels for availability checking |
| `RESERVATION_TIME_SLOTS` | No | `11.00,12.00,...,22.00` | Available time slots for automated seat recommendation |

---

## Operating Hours

| Variable | Required | Example | Description |
|---|---|---|---|
| `BOT_WORKING_HOUR_START` | No | `10:00` | Time bot starts accepting messages |
| `BOT_WORKING_HOUR_END` | No | `23:00` | Time bot stops accepting messages |
| `NORMAL_LAST_ORDER_TIME` | No | `00:30` | Last order time shown in operating hours info |
| `NORMAL_AREA_CLOSE_TIME` | No | `01:00` | Venue closing time shown in operating hours info |
| `EVENT_CLOSING_FLEXIBLE` | No | `true` | Whether event closing time is described as flexible |
| `TIMEZONE` | No | `Asia/Jakarta` | IANA timezone for operating hours evaluation |

> **Cross-midnight hours:** If `BOT_WORKING_HOUR_START` > `BOT_WORKING_HOUR_END`, the bot correctly handles cross-midnight operation (e.g., open 20:00 → 02:00).
> **Dynamic override:** Operating hours can be overridden at runtime from the admin dashboard without restarting the bot.

---

## Links

| Variable | Required | Example | Description |
|---|---|---|---|
| `MENU_LINK` | No | `https://drive.google.com/...` | Link to your full menu (Google Drive, website, etc.) |
| `WEBSITE_NOBAR_LINK` | No | `https://your-website.com` | Website link for watch party / event bookings |
| `EVENT_QUOTATION_LINK` | No | `https://drive.google.com/...` | Link to event pricing/quotation document |

---

## Session & App

| Variable | Required | Example | Description |
|---|---|---|---|
| `SESSION_TIMEOUT_MINUTES` | No | `30` | User session expires after this many minutes of inactivity |
| `CHATBOT_SETTINGS_CACHE_TTL_MS` | No | `30000` | How long to cache admin settings from Sheets (ms) |
| `APP_NAME` | No | `My Bot` | App name shown in WhatsApp's linked device list |
| `NODE_ENV` | No | `production` | Node.js environment |
| `LOG_LEVEL` | No | `info` | Logging verbosity (`silent`, `error`, `warn`, `info`, `debug`) |
