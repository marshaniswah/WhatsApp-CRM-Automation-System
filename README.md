# WhatsApp Business Assistant

> A production-deployed WhatsApp chatbot for multi-flow booking management, built with Node.js, Baileys, Google Sheets, and Docker.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![Docker](https://img.shields.io/badge/Docker-ready-blue)](https://docker.com)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## Project Overview

This system is a production-grade WhatsApp chatbot that automates customer-facing reservation and event booking workflows for a hospitality business. Customers interact with the bot via their regular WhatsApp account — no app download, no web form, no friction.

The bot handles multi-step conversational flows for dine-in reservations, event bookings, and watch party requests, validates form data in natural language, and routes completed submissions to a human admin team via Google Sheets and WhatsApp notifications.

**Tech Stack:** Node.js · Baileys (WhatsApp Web API) · Google Sheets API · Docker · PM2

---

## Problem

A mid-size hospitality venue was managing all reservations manually through WhatsApp — staff were copy-pasting customer messages into spreadsheets, manually confirming bookings, and handling the same repetitive questions about operating hours, location, and the menu dozens of times per day.

Key pain points:
- **High admin overhead:** Staff spent 2–3 hours daily on repetitive WhatsApp intake
- **Data entry errors:** Manual transcription from chat to spreadsheet caused booking mistakes
- **No operating-hours guard:** Customers messaged at 2 AM and expected immediate responses
- **No lead tracking:** The business had zero visibility into customer interest and conversion

---

## Solution

A stateful WhatsApp chatbot that:
1. Greets customers, presents a numbered menu, and guides them through structured booking forms
2. Parses and validates form submissions in natural language (bilingual: EN/ID)
3. Saves completed bookings directly to Google Sheets
4. Notifies the admin team via WhatsApp with a formatted summary
5. Enforces operating hours — silently queues messages outside business hours
6. Hands over to a human admin for final confirmation, preserving the personal touch

The system uses Google Sheets as a zero-infrastructure CRM — the client's team already used Sheets daily, so there was no new tool to learn.

---

## Architecture

See [`architecture/ARCHITECTURE.md`](architecture/ARCHITECTURE.md) for full Mermaid diagrams including the system component diagram, booking sequence diagram, and session state machine.

### High-Level Flow

```
Customer sends WhatsApp message
        │
        ▼
Baileys (WA Web API connection)
        │
        ▼
Message Handler (operating hours check → session check → flow routing)
        │
        ├── Dine-In Flow ──┐
        ├── Event Flow ────┤
        ├── Watch Party ───┤──► Google Sheets (save booking + lead)
        ├── Menu Flow ─────┤
        └── Help Flow ─────┘
                           │
                           ▼
                   Admin Notification (WhatsApp)
                   Admin Dashboard (HTTP, localhost)
```

### Key Architectural Choices

| Decision | Rationale |
|---|---|
| **Google Sheets as CRM** | Zero infrastructure cost; non-technical staff can manage bookings directly |
| **In-memory session store** | Simple and sufficient for single-instance; Redis store available for future scale-out |
| **No web framework for admin dashboard** | Keeps Docker image lean; avoids Express/Fastify for a low-traffic internal tool |
| **Watchdog → process.exit** | Delegates recovery to Docker's `restart: always` instead of complex in-process healing |
| **Main-menu-first routing** | Prevents accidental flow triggers from free-text messages; all flows require explicit selection |
| **Rule-based NLP** | No ML model needed — keyword matching + fuzzy matching covers 95%+ of real-world inputs |

---

## Features

### Conversation Flows
- **Dine-In Reservation** — Guided form, recap, confirmation, Sheets logging, admin notification
- **Event / Function / Gathering** — Extended form with event category, area selection, and availability check
- **Watch Party** — Booking flow tailored for live sports events with match field and package confirmation
- **Menu Display** — Featured items list with a link to the full digital menu
- **Help / FAQ** — Auto-answers for location, operating hours, WiFi, parking; escalates to admin for the rest

### Admin Features
- **Web Admin Dashboard** — Edit greeting, announcement, and operating hours without touching code
- **Admin WhatsApp Commands** — `/bot pause|resume|status` via WhatsApp
- **Admin Handover** — Bot pauses for a customer while admin handles the conversation manually
- **Customer Reminder System** — Automated WhatsApp reminder 3 hours before each dine-in booking

### Reliability & Operations
- **Health Check Endpoint** — `GET /health` returns connection state, timestamps, and uptime data
- **Connection Watchdog** — Detects stale connections and forces process restart via `process.exit`
- **Docker auto-restart** — `restart: always` ensures zero-touch recovery from crashes or disconnects
- **Operating Hours Guard** — Configurable per-environment; can be overridden at runtime from the dashboard
- **Fuzzy Matching** — Handles common typos in Indonesian and English without requiring exact keyword matches

---

## Technical Challenges

### 1. Stateful Conversation in a Stateless Protocol

WhatsApp has no native concept of "conversation state". Every message is a standalone event. The bot maintains a per-customer in-memory session store that tracks:
- Which flow the customer is in (`DINE_IN`, `EVENT`, etc.)
- The current step within the flow
- The partial form data collected so far

Sessions expire after `SESSION_TIMEOUT_MINUTES` of inactivity. A `"menu"` keyword always resets the session unconditionally.

**Lesson:** For multi-step conversational bots, explicit session state management is non-negotiable. I implemented a pluggable `SessionStore` interface — the default is in-memory, but a `RedisSessionStore` implementation is included for future scale-out.

### 2. Natural Language Form Parsing

Customers fill in structured forms via free-text WhatsApp messages. The parser must be tolerant of:
- Inconsistent date formats (`12/5`, `12/05`, `May 12`)
- Time formats with dots vs. colons (`19.00` vs `19:00`)
- Partial completions, extra lines, and emoji
- Bilingual input (Indonesian + English in the same message)

The solution was a field-by-field regex extractor with fallback heuristics, combined with a fuzzy string matcher for keyword detection. Invalid forms trigger a re-prompt with the blank template rather than an error message.

**Lesson:** Form parsing in natural language is much harder than it looks. Investing in comprehensive `formValidator.js` unit tests early would have saved debugging time later.

### 3. WhatsApp Connection Reliability

Baileys (the unofficial WA Web API library) can lose connection for many reasons: server-side session invalidation, network hiccups, WhatsApp protocol changes, or "Bad MAC" encryption errors from stale session keys.

The solution is a two-layer resilience system:
1. **Application layer watchdog:** Monitors connection state in a `setInterval` loop. If disconnected for longer than `HEALTH_MAX_DISCONNECTED_MS`, calls `process.exit(1)`
2. **Infrastructure layer:** Docker's `restart: always` brings the container back up automatically, triggering a fresh Baileys connection attempt

This is deliberately simpler than in-process recovery — delegating to Docker is more reliable than trying to clean up all internal state after a connection failure.

**Lesson:** For long-running WebSocket connections, "crash and restart" is often more reliable than "detect and recover in place". Docker makes this pattern trivially easy.

### 4. Dynamic Configuration Without Deployment

Business requirements change frequently: operating hours shift for holidays, temporary announcements are needed, greeting messages are updated. Redeploying the container for every text change is impractical.

The admin dashboard persists changes to a `chatbot_settings` Google Sheet tab. The bot caches this data with a configurable TTL (`CHATBOT_SETTINGS_CACHE_TTL_MS`, default 30 seconds). Within one cache cycle, any admin change is live — no restart needed.

**Lesson:** Externalizing even simple string configurations pays dividends quickly in production. A CMS-lite pattern (Sheets + cache) is often better than a full CMS for this use case.

### 5. Admin Takeover Without Context Loss

When a customer needs human assistance mid-flow, the bot must hand over gracefully — without losing context and without interrupting the admin's ongoing conversation.

The bot sets the session to `ADMIN_TAKEOVER` and goes silent for that customer. The admin receives a WhatsApp notification with the full booking context. The customer can type `"bot"` at any time to request returning to the automated bot — the bot prompts for confirmation before switching back.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js 18+ |
| **WhatsApp API** | [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) |
| **Data Storage** | Google Sheets API v4 |
| **Containerization** | Docker + Docker Compose |
| **Process Manager** | PM2 (non-Docker alternative) |
| **Logging** | [pino](https://github.com/pinojs/pino) (structured JSON logs) |
| **Job Scheduling** | [node-cron](https://github.com/node-cron/node-cron) |
| **Config** | dotenv + Google Sheets (dynamic runtime settings) |

**No database server. No message broker. No ML model.** The system runs on a single VPS container with ~100MB RAM.

---

## Reliability & Monitoring

### Health Check

```bash
curl http://127.0.0.1:3000/health
```

```json
{
  "ok": true,
  "connectionState": "open",
  "isStarting": false,
  "reconnectScheduled": false,
  "lastOpenAt": 1717811234567,
  "lastCloseAt": 0,
  "lastMessageAt": 1717811299012,
  "disconnectedFor": 0
}
```

The Dockerfile `HEALTHCHECK` directive polls this endpoint every 30 seconds. If the container becomes unhealthy, Docker logs the status and the watchdog eventually forces a restart.

### Watchdog Logic

```
Every WATCHDOG_INTERVAL_MS (default: 30s):
  if connectionState !== 'open' AND disconnectedFor > HEALTH_MAX_DISCONNECTED_MS (default: 3min):
    process.exit(1)  →  Docker restarts container
```

### Logging

Structured JSON logs via pino. Log verbosity is controlled by `LOG_LEVEL` (default: `info` in production). Baileys' internal session encryption noise is filtered out by a console interceptor to keep logs readable.

### Admin Dashboard

A lightweight HTTP server built without any web framework. Serves a login page, settings form, and password reset flow. Accessible only via localhost — remote access requires an SSH tunnel.

---

## Results

> *(Outcomes are described in general terms to protect client confidentiality.)*

- **~80% reduction** in repetitive WhatsApp message handling by staff
- **Zero missed bookings** attributable to manual transcription errors after deployment
- **100% structured data** for all bookings — enabling the team to see trends across dates, areas, and event types for the first time
- **Operating hours enforcement** eliminated late-night message handling entirely
- The system processed **hundreds of booking requests** across its first few months with no manual code changes required — only dashboard-level content updates

---

## Lessons Learned

1. **Session state is the hard part.** Designing a clean, reset-safe session state machine before writing any flow code is essential. The `SESSION_STATUS` enum and pluggable `SessionStore` were the right abstractions.

2. **Crash recovery > in-process recovery** for long-running connections. Pairing `process.exit` with Docker's restart policy is far simpler and more reliable than trying to clean up internal WebSocket state.

3. **"No database" is a feature, not a compromise.** For the right use case, Google Sheets as a CRM is a better choice than a traditional DB — it gives non-technical stakeholders direct access to their data with zero setup.

4. **Dynamic configuration pays for itself immediately.** Moving operating hours, greeting messages, and announcements to a runtime-editable store saved multiple unnecessary deployments per week.

5. **NLP scope creep is real.** The original spec called for "natural language understanding". In practice, a numbered menu + keyword matching + fuzzy matching handled 95%+ of real user inputs. The simplest viable NLP is almost always the right choice.

6. **Admin handover must be a first-class feature.** Building it as an afterthought creates edge cases. Designing the session state machine to include `ADMIN_TAKEOVER` from day one made the implementation clean.

---

## Confidentiality Notice

This repository contains a sanitized version of a production system built for a real client. All identifying information has been removed or replaced, including:

- Business name, location, and contact details
- Phone numbers and WhatsApp IDs
- API keys, tokens, and credentials
- Internal business rules, schedules, and configurations
- Client-specific message content and branding

The business logic, system architecture, conversation flows, and engineering patterns are shared here for portfolio purposes and represent the real work performed. Any resemblance to a specific business is coincidental.

**Source code is published for portfolio review purposes only.** If you are interested in using this system for your own use case, feel free to reach out.

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/your-username/whatsapp-business-assistant.git
cd whatsapp-business-assistant

# 2. Configure environment
cp .env.example .env
# Edit .env with your values

# 3. Place your Google service account credentials
mkdir -p credentials
cp /path/to/your-key.json credentials/google-service-account.json

# 4. Start with Docker
docker compose up -d --build
docker compose logs -f whatsapp-bot
# Scan the QR code that appears in the logs
```

See [`docs/SETUP.md`](docs/SETUP.md) for the complete setup guide.

---

## Project Structure

```
whatsapp-business-assistant/
├── index.js                 # Entry point: Baileys, health server, watchdog
├── Dockerfile               # Docker image (Node 20 slim)
├── docker-compose.yml       # Container orchestration
├── ecosystem.config.js      # PM2 config (non-Docker alternative)
├── .env.example             # Environment variable template
├── src/
│   ├── handlers/            # Message router
│   ├── flows/               # Conversation flow state machines
│   ├── features/            # Parsers, recap builders, handover logic
│   ├── services/            # Google Sheets, session, reminders
│   ├── admin/               # Dashboard, admin commands, notifications
│   ├── config/              # Message templates, keywords (env-driven)
│   ├── nlp/                 # Intent detection, fuzzy matching
│   ├── utils/               # Operating hours, validators, logger
│   └── sessions/            # Session store (memory + Redis)
├── credentials/
│   └── google-service-account.example.json
├── architecture/
│   └── ARCHITECTURE.md      # System diagrams and design decisions
├── docs/
│   ├── SETUP.md             # Full deployment guide
│   └── FLOWS.md             # Conversation flow documentation
└── examples/
    ├── env.example.md       # Annotated env variable reference
    └── sheets-schema.md     # Google Sheets schema documentation
```

---

## License

MIT — see [LICENSE](LICENSE) for details.
