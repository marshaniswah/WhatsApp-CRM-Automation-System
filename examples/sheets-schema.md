# Google Sheets Schema Reference

This bot uses Google Sheets as a lightweight CRM and configuration store. No database server is required.

---

## Tab 1: `Leads_Data`

Tracks every unique customer who interacts with the bot.

| Column | Header | Type | Description |
|---|---|---|---|
| A | `Date` | Timestamp | First interaction date (preserved on updates) |
| B | `Name` | String | Customer name (updated when provided in a flow) |
| C | `Phone` | String | Customer phone number (also serves as primary key) |
| D | `Source` | String | Always `WA_BOT` |
| E | `Flow` | String | Last active flow (`DINE_IN`, `EVENT`, `NOBAR`, `OUTSIDE_HOURS`, `ERROR`) |
| F | `Status` | String | Latest status (`NEW`, `BOOKING_CONFIRMED`, `OUTSIDE_OPERATIONAL_HOURS`, `TECHNICAL_ERROR`, etc.) |
| G | `Revenue` | Number | Reserved for manual revenue tracking (default: `0`) |
| H | `Notes` | String | Additional context (error messages, etc.) |

**Key behavior:** Leads are upserted, not duplicated — if a phone number already exists, the row is updated.

---

## Tab 2: `DineInReservations`

Stores all dine-in reservation requests submitted through the bot.

| Column | Header | Type | Description |
|---|---|---|---|
| A | `reservation_id` | String | Auto-generated ID (`DIN-{timestamp}-{random}`) |
| B | `created_at` | Timestamp | When the booking was submitted |
| C | `customer_jid` | String | Customer's WhatsApp JID |
| D | `date` | String | Reservation date (DD/MM) |
| E | `time` | String | Reservation time (HH.mm) |
| F | `guests` | Integer | Number of guests |
| G | `name` | String | Customer name |
| H | `seat` | String | Requested seat/table (or empty for no preference) |
| I | `request` | String | Special requests |
| J | `status` | String | See status values below |
| K | `admin_notes` | String | Notes added by the admin team |
| L | `reminder_sent` | String | `YES` / empty — prevents duplicate reminder sends |

**Status values:**

| Status | Meaning |
|---|---|
| `pending_admin_confirmation` | Bot submitted; awaiting admin review |
| `confirmed` | Admin confirmed the booking |
| `need_revision` | Admin requested changes from customer |
| `cancelled` | Booking was cancelled |
| `unavailable` | Requested slot is not available |

**Capacity logic:** The bot checks total `guests` for all non-cancelled bookings on the same `date` + `time` slot. If the sum exceeds `MAX_CAPACITY_PER_SLOT`, it does not block the booking but can flag it for admin attention.

---

## Tab 3: `Events`

Stores event, function, gathering, and watch party requests.

| Column | Header | Type | Description |
|---|---|---|---|
| A | `event_id` | String | Auto-generated ID (`EVT-{timestamp}-{random}`) |
| B | `created_at` | Timestamp | When submitted |
| C | `customer_jid` | String | Customer's WhatsApp JID |
| D | `event_date` | String | Date of the event (DD/MM) |
| E | `start_time` | String | Event start time (HH.mm) |
| F | `duration` | String | Event duration (e.g., "3 hours") |
| G | `guests` | Integer | Number of attendees |
| H | `name_pic` | String | Name of the person in charge (PIC) |
| I | `whatsapp` | String | WhatsApp number of PIC |
| J | `event_category` | String | Type of event (Birthday, Gathering, Corporate, etc.) |
| K | `area_venue` | String | Preferred area or venue section |
| L | `match` | String | Match name (for watch party bookings only) |
| M | `special_request` | String | Any special requirements |
| N | `status` | String | Same status values as `DineInReservations` |
| O | `admin_notes` | String | Admin team notes |

**Availability check:** Before sending the confirmation, the bot checks if the same date + area already has an active event. If a conflict is detected, a note is included in the recap. Admins always make the final call.

---

## Tab 4: `chatbot_settings`

Dynamic configuration table. Values here override environment variables and take effect within `CHATBOT_SETTINGS_CACHE_TTL_MS` milliseconds — **no restart required**.

| Column | Header | Description |
|---|---|---|
| A | `setting_key` | Unique key identifier |
| B | `setting_value` | The value for this setting |
| C | `is_active` | `TRUE` or `FALSE` — inactive settings are ignored |
| D | `updated_at` | Timestamp of last update |
| E | `updated_by` | Who made the change (e.g., `admin_dashboard`) |

### Supported Setting Keys

| Key | Type | Description |
|---|---|---|
| `greeting_message` | String | Custom greeting message (overrides code default) |
| `announcement_message` | String | Announcement text displayed on greeting |
| `announcement_enabled` | Boolean | `TRUE` to show announcement |
| `announcement_position` | String | `before` or `after` the greeting message |
| `outside_hours_message` | String | Message sent outside operating hours |
| `outside_hours_enabled` | Boolean | `TRUE` to enable outside-hours auto-reply |
| `operational_open_time` | String | Open time (`HH:mm` format) |
| `operational_close_time` | String | Close time (`HH:mm` format) |
| `timezone` | String | IANA timezone string |
| `admin_password_hash` | String | bcrypt hash of admin dashboard password |

> **Note:** This tab is created automatically the first time the admin saves settings from the dashboard.

---

## Setting Up Sheets

### Option A: Manual Setup
Create each tab manually in your Google Spreadsheet with the headers shown above.

### Option B: First-Run Auto-Creation
The `chatbot_settings` tab is created automatically. For the other tabs, you can create them empty — the bot will append rows as bookings come in. The header row is not required for the bot to function, but is recommended for readability.

---

## Sharing Permissions

The service account (`client_email` in your JSON key) must be added to the spreadsheet as **Editor** (not just Viewer) because the bot both reads and writes data.

```
Google Sheets → Share → Add service-account@project.iam.gserviceaccount.com → Editor
```
