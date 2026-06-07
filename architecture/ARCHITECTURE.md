# Architecture Overview

## System Architecture

This WhatsApp Business Assistant is a stateful, event-driven chatbot built on Node.js. It connects to WhatsApp via the Baileys library (WhatsApp Web API), processes natural language intents, manages multi-step conversation flows, persists data to Google Sheets, and exposes an HTTP admin dashboard — all in a single containerized process.

---

## High-Level Component Diagram

```mermaid
graph TB
    Customer([📱 Customer\nWhatsApp]) -->|WA Message| Baileys

    subgraph Container["Docker Container (Node.js)"]
        Baileys[Baileys\nWA Web API] --> MsgHandler[Message Handler\n/src/handlers/messageHandler.js]

        MsgHandler --> OpHours{Operating Hours\nCheck}
        OpHours -->|Outside hours| OHReply[Outside Hours Reply]
        OpHours -->|Within hours| SessionCheck{Session State}

        SessionCheck -->|Admin takeover| AdminHold[Bot Paused\nfor Admin]
        SessionCheck -->|New / reset| MainMenu[Main Menu\n/src/bot/mainMenu.js]
        SessionCheck -->|Flow active| Router[Flow Router]

        Router --> DineIn[Dine-In Flow\n/src/flows/dineIn.js]
        Router --> Event[Event Flow\n/src/flows/event.js]
        Router --> Nobar[Watch Party Flow\n/src/flows/nobar.js]
        Router --> Menu[Menu Flow\n/src/flows/menu.js]
        Router --> Help[Help Flow\n/src/flows/bantuan.js]

        DineIn --> Parser1[DineIn Parser\n& Validator]
        Event --> Parser2[Event Parser\n& Validator]
        Nobar --> Parser3[Nobar Parser\n& Validator]

        Parser1 --> SheetsService[Google Sheets Service\n/src/services/sheets.js]
        Parser2 --> SheetsService
        Parser3 --> SheetsService
        DineIn --> AdminNotify[Admin Notification\n/src/admin/adminNotification.js]
        Event --> AdminNotify
        Nobar --> AdminNotify

        SessionMgr[Session Manager\n/src/services/session.js] <--> MsgHandler
        SessionMgr <--> Router

        HealthServer[HTTP Health Server\n:3000/health] --> HealthCheck{Health Check}
        AdminDash[Admin Dashboard\n/admin/login\n:3001] --> SheetsService

        ReminderCron[Reminder Cron\n/src/services/reminder.js] --> SheetsService
        ReminderCron --> Baileys

        Watchdog[Connection Watchdog] -->|stale > threshold| ExitProcess[process.exit\nDocker restarts]
    end

    SheetsService --> GSheets[(Google Sheets\nCRM & Config)]
    AdminNotify --> AdminWA([📱 Admin\nWhatsApp])
    AdminDash <-->|SSH Tunnel| DevLaptop([💻 Admin\nLaptop])

    Docker[Docker Engine] -->|restart: always| Container
    ExitProcess --> Docker
```

---

## Data Flow: Customer Booking Request

```mermaid
sequenceDiagram
    participant C as Customer (WhatsApp)
    participant B as Baileys
    participant H as Message Handler
    participant F as Flow Module
    participant S as Sheets Service
    participant A as Admin (WhatsApp)

    C->>B: Sends WhatsApp message
    B->>H: messages.upsert event
    H->>H: Check operating hours
    H->>H: Check session state
    H->>H: Detect menu choice or active flow
    H->>F: Route to appropriate flow handler

    F->>C: Send form instructions (Bubble 1: instructions, Bubble 2: template)
    C->>F: Fill in form data
    F->>F: Parse & validate form fields
    F->>C: Send recap for confirmation
    C->>F: Confirm (reply "1")
    F->>S: Save booking to Google Sheets
    F->>C: Send pending confirmation message
    F->>A: Send admin notification with booking summary
    Note over A: Admin reviews and confirms manually
```

---

## State Machine: Conversation Session

```mermaid
stateDiagram-v2
    [*] --> NEW : First message
    NEW --> MAIN_MENU : Any message triggers menu
    MAIN_MENU --> DINE_IN : Choose "1"
    MAIN_MENU --> EVENT : Choose "2"
    MAIN_MENU --> NOBAR : Choose "3"
    MAIN_MENU --> MENU : Choose "4"
    MAIN_MENU --> HELP : Choose "5"

    DINE_IN --> AWAITING_FORM : Instructions sent
    AWAITING_FORM --> AWAITING_CONFIRM : Valid form received
    AWAITING_CONFIRM --> COMPLETED : Customer confirms
    AWAITING_CONFIRM --> AWAITING_FORM : Customer revises

    COMPLETED --> ADMIN_TAKEOVER : Data saved, admin notified
    ADMIN_TAKEOVER --> MAIN_MENU : Customer types "bot"
    ADMIN_TAKEOVER --> ADMIN_TAKEOVER : Ongoing admin chat

    EVENT --> AWAITING_FORM
    NOBAR --> AWAITING_FORM

    MAIN_MENU --> NEW : Customer types "menu" (session reset)
    state MAIN_MENU {
        [*] --> Waiting
    }
```

---

## Directory Structure

```
whatsapp-business-assistant/
├── index.js                    # Entry point: Baileys connection, health server, watchdog
├── Dockerfile                  # Docker image definition
├── docker-compose.yml          # Container orchestration
├── ecosystem.config.js         # PM2 process manager config (non-Docker alternative)
├── .env.example                # Environment variable template
│
├── src/
│   ├── handlers/
│   │   └── messageHandler.js   # Main message router with session guard
│   ├── flows/
│   │   ├── dineIn.js           # Dine-in reservation conversation flow
│   │   ├── event.js            # Event/function/gathering flow
│   │   ├── nobar.js            # Watch party flow
│   │   ├── menu.js             # Menu display flow
│   │   ├── bantuan.js          # Help / FAQ flow
│   │   └── greeting.js         # Greeting builder
│   ├── features/
│   │   ├── dineInParser.js     # Form field extraction & validation
│   │   ├── eventParser.js      # Event form extraction
│   │   ├── nobarParser.js      # Watch party form extraction
│   │   ├── dineInRecap.js      # Recap message builder
│   │   ├── eventRecap.js       # Event recap builder
│   │   ├── adminHandover.js    # Admin escalation logic
│   │   └── humanFallback.js    # Fallback when parsing fails
│   ├── services/
│   │   ├── sheets.js           # Google Sheets API integration (all DB ops)
│   │   ├── session.js          # In-memory session management
│   │   ├── chatbotSettingsService.js  # Cached settings from Sheets
│   │   └── reminder.js         # Scheduled reminder cron job
│   ├── admin/
│   │   ├── settingsDashboard.js # HTTP admin dashboard (pure Node.js, no framework)
│   │   ├── adminCommands.js    # WhatsApp admin commands (/bot pause|resume|status)
│   │   └── adminNotification.js # Admin alert sender
│   ├── config/
│   │   ├── messages.js         # All bot message templates (env-driven)
│   │   └── keywords.js         # Flow trigger keywords & help responses
│   ├── nlp/
│   │   ├── intentDetector.js   # Keyword-based intent detection
│   │   ├── fuzzyMatcher.js     # Fuzzy string matching for typo tolerance
│   │   └── languageDetector.js # Language detection (EN/ID)
│   ├── utils/
│   │   ├── operatingHours.js   # Working hours evaluation (timezone-aware)
│   │   ├── dateTime.js         # Date parsing & formatting
│   │   ├── validators.js       # Phone, date, time validation
│   │   ├── formValidator.js    # Multi-field form validation
│   │   ├── jid.js              # WhatsApp JID utilities
│   │   ├── logger.js           # Structured logger (pino)
│   │   ├── errorHandler.js     # Centralized error handling
│   │   └── randomMessage.js    # Random message variant selector
│   └── sessions/
│       ├── sessionStore.js     # Session store interface
│       ├── memorySessionStore.js  # In-memory session store
│       └── redisSessionStore.js   # Redis session store (optional)
│
├── credentials/
│   └── google-service-account.example.json  # Credential file template
│
├── architecture/
│   └── ARCHITECTURE.md         # This file
├── docs/
│   ├── SETUP.md                # Full setup and deployment guide
│   └── FLOWS.md                # Conversation flow documentation
└── examples/
    ├── env.example.md          # Annotated environment variable reference
    └── sheets-schema.md        # Google Sheets tab schemas
```

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| **Google Sheets as CRM** | Zero infrastructure cost for the client; non-technical admin staff can view/manage bookings directly |
| **In-memory session store** | Simplicity for single-instance deployment; Redis store available for scale-out |
| **No framework for admin dashboard** | Keeps the Docker image lightweight; avoids Express/Fastify dependency for a low-traffic internal tool |
| **process.exit on watchdog** | Leverages Docker's `restart: always` instead of complex in-process recovery; simpler and more reliable |
| **Main-menu-first routing** | Prevents accidental flow triggering from free-text messages; all flows require explicit menu selection |
| **Dual deployment: Docker + PM2** | Docker recommended for production; PM2 provided as a simpler alternative for non-Docker environments |

---

## Import This Diagram

To visualize this architecture in **Draw.io**:
1. Open [app.diagrams.net](https://app.diagrams.net)
2. Create a new diagram → select **Blank**
3. Click Extras → Edit Diagram
4. Paste the Mermaid code blocks above

To visualize in **Excalidraw**:
1. Open [excalidraw.com](https://excalidraw.com)
2. Use the Mermaid import plugin or manually recreate using the component descriptions above
