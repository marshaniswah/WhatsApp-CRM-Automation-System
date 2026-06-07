# Conversation Flow Documentation

## Overview

The bot uses a **main-menu-first** approach: every new session begins with the main menu. Customers must make an explicit menu selection before entering any booking flow. Free-text messages from users without an active session always display the main menu — this prevents accidental flow triggering and reduces noise.

---

## Session Lifecycle

```
Customer sends message
        │
        ▼
  Is admin JID? ──Yes──► Run admin command
        │No
        ▼
  Session status?
   ├── ADMIN_TAKEOVER ──► Bot paused; wait for "bot" keyword
   ├── NEW / empty ──────► Show main menu
   └── Flow active ──────► Route to flow handler
```

### Session States

| State | Description |
|---|---|
| `NEW` | No prior interaction or session was reset |
| `main_menu` | Customer has been shown the main menu; awaiting choice |
| `DINE_IN` | Active dine-in reservation flow |
| `EVENT` | Active event booking flow |
| `NOBAR` | Active watch party flow |
| `BANTUAN` | Active help/FAQ flow |
| `ADMIN_TAKEOVER` | Bot is paused; admin is handling the chat manually |
| `COMPLETED` | Flow finished; data saved to Sheets |

**Reset:** Any message containing `"menu"` resets the session unconditionally and shows the main menu.

---

## Flow 1: Dine-In Reservation

**Menu choice:** `1`

```
Customer: 1
    │
    ▼
Bot sends: [Bubble 1] Instructions + example format
Bot sends: [Bubble 2] Blank form template

Customer fills in:
  Date: DD/MM
  Time: HH.mm
  Number of guests: N
  Name: [name]
  Special request: [request or "none"]
    │
    ▼
Bot parses form:
  ├── Valid? ──► Show recap + ask to confirm
  └── Invalid? ──► Prompt to re-send with correct format

Customer confirms (1 = yes / 2 = revise):
  ├── 1 (confirm) ──► Save to Sheets → Notify admin → Show pending message
  └── 2 (revise) ──► Re-send blank form template
```

### Form Fields

| Field | Required | Validation |
|---|---|---|
| Date | Yes | DD/MM or D/M format |
| Time | Yes | HH.mm or HH:mm format |
| Number of guests | Yes | Integer > 0 |
| Name | Yes | Any non-empty string |
| Special request | Yes | Any string (including "none") |

### What Happens After Confirmation

1. Booking saved to `DineInReservations` sheet with status `pending_admin_confirmation`
2. Lead upserted to `Leads_Data` sheet
3. Admin receives a WhatsApp notification with booking summary
4. Customer receives a "please wait" message
5. **The bot does NOT automatically confirm the booking** — all final confirmations are done by the admin team

---

## Flow 2: Event / Function / Gathering

**Menu choice:** `2`

```
Customer: 2
    │
    ▼
Bot sends: [Bubble 1] Instructions + event type examples + area examples
Bot sends: [Bubble 2] Blank event form template

Customer fills in:
  Event date / Start time / Duration / Guests
  Name/PIC / WhatsApp / Event category
  Area-venue / Special request
    │
    ▼
Bot parses → Recap → Confirm
    │
    ▼
  ├── Confirmed ──► Save to Events sheet → Notify admin
  └── Revised ──► Re-send blank form template
```

### Closing Note Logic

The event recap includes a dynamic closing note based on:
- Whether the requested date has existing events (area conflict check)
- Whether event closing time is flexible (controlled by `EVENT_CLOSING_FLEXIBLE` env var)

This note informs the customer upfront about potential scheduling constraints.

---

## Flow 3: Watch Party (Nobar)

**Menu choice:** `3`

Similar structure to the Event flow, with these specific fields:

| Field | Description |
|---|---|
| Watch party date | DD/MM format |
| Start time | Often late night (e.g., 02.00) for live matches |
| Match | Which sporting event (e.g., "Team A vs Team B") |
| Area / venue | Indoor/outdoor/smoking preference |

> Watch party packages vary per match. The bot collects the request and notifies the admin; pricing and package details are confirmed manually.

---

## Flow 4: Menu

**Menu choice:** `4`

No form required. The bot sends:
1. A curated list of featured menu items
2. A link to the full digital menu (`MENU_LINK` env var)

---

## Flow 5: Help / FAQ

**Menu choice:** `5`

```
Customer: 5
    │
    ▼
Bot shows help sub-menu:
  1. Location
  2. Operating hours
  3. Current promotions
  4. Contact admin
    │
    ▼
Customer chooses:
  ├── 1 ──► Location info (BUSINESS_ADDRESS + GOOGLE_MAPS_LINK)
  ├── 2 ──► Operating hours (from env / Sheets settings)
  ├── 3 ──► Promo info + offer to escalate to admin
  └── 4 ──► Escalate to admin (admin handover)
```

**Auto-FAQ Detection:** Free-text messages in the help flow are matched against keyword triggers (defined in `keywords.js`). Common questions about operating hours, WiFi, and parking are answered automatically without escalation.

---

## Admin Handover

Admin handover is triggered when:
- Customer explicitly chooses "Contact Admin" from the help menu
- Bot cannot parse a required form (after multiple attempts)
- A technical error occurs in any flow
- Customer completes a booking (admin must confirm)

**What happens:**
1. Bot sets session to `ADMIN_TAKEOVER`
2. Admin receives a WhatsApp notification with context
3. **Bot goes silent** — all subsequent customer messages are logged but not responded to by the bot
4. Customer can type `"bot"` to return to the bot and open the main menu

**Admin Commands (via WhatsApp):**
Admin phone numbers in `ADMIN_JIDS` can send:
- `/bot pause` — Manually pause the bot globally
- `/bot resume` — Resume the bot
- `/bot status` — Check current bot status

---

## NLP & Intent Detection

The bot uses a lightweight, rule-based NLP approach — no ML models required:

1. **Exact menu choice matching** — `"1"`, `"2"`, `"3"`, `"4"`, `"5"` are matched first
2. **Keyword-based flow detection** — Words like `"event"`, `"booking"`, `"nobar"` are matched against `FLOW_KEYWORDS`
3. **Fuzzy matching** — Common typos and misspellings are handled by `fuzzyMatcher.js`
4. **Language detection** — Basic EN/ID language detection in `languageDetector.js`
5. **Closing intent detection** — Phrases like `"thank you"`, `"no thanks"`, `"cancel"` gracefully close the conversation

> **Design decision:** Keyword matching was chosen over ML-based NLP to eliminate model hosting costs, reduce latency, and maintain full offline capability. The `FLOW_KEYWORDS` lists in `keywords.js` are easily extensible without code changes.

---

## Operating Hours

Operating hours are evaluated on every inbound message:
- If outside hours: bot replies with an `outside_hours_message` and does not process the message further
- Hours can be configured via `.env` or overridden dynamically via the admin dashboard (stored in Google Sheets)
- Timezone is configurable via `TIMEZONE` env var (default: `Asia/Jakarta`)

---

## Reminder System

A cron job runs every minute to check for upcoming reservations:
- Sends a WhatsApp reminder to the customer **3 hours before** their dine-in booking
- Tolerance window: ±15 minutes (catches cases where the cron runs slightly off-schedule)
- Reminders are marked `YES` in the sheet to prevent duplicate sends
