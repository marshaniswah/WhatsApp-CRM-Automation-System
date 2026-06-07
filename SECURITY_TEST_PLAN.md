# WhatsApp Business Assistant — Security & Reliability Test Plan

> ⚠️ Only run these tests against systems you own or have explicit written permission to test.

## Scope

- WhatsApp bot (Node.js / Baileys)
- Docker container (`whatsapp-bot`)
- Google Sheets integration
- Session/auth folder (`auth_info_baileys`)
- Admin handover and conversation flows

---

## Reliability Checks

### 1. Container Auto-Restart
- Run `docker compose ps`
- Kill the Node.js process inside the container and confirm it restarts automatically
- Check: `docker inspect --format='{{json .State.Health}}' whatsapp-bot`

### 2. Health Endpoint
- From the host or container: `curl http://127.0.0.1:3000/health`
- Confirm the response contains `connectionState`, `lastOpenAt`, and `lastMessageAt`

### 3. WhatsApp Reconnect
- Temporarily disconnect the network or force a WA Web disconnect
- Confirm the bot attempts to reconnect
- If disconnected longer than `HEALTH_MAX_DISCONNECTED_MS`, confirm the process exits and Docker restarts

### 4. Auth Persistence
- Restart the container
- Confirm the bot does NOT require a QR re-scan as long as `auth_info_baileys/` is intact

---

## Security Checks

### 1. Secret Exposure
- Confirm `.env`, `credentials/`, and `auth_info_baileys/` are NOT included in the Docker image or Git repo
- Check `.dockerignore` and `.gitignore` for these entries

### 2. Admin Command Authorization
- Confirm only JIDs listed in `ADMIN_JIDS` can run admin commands
- Test admin commands from a non-admin number — they should be silently ignored

### 3. Input Abuse
- Send a very long message (>10,000 characters)
- Send a form with all fields empty
- Send many messages in rapid succession (spam test)
- Confirm the bot does not crash and that fallback messages remain polite

### 4. Google Sheets Failure
- Simulate an incorrect credential or unavailable sheet
- Confirm the user receives a graceful admin handover message — NOT a stack trace or raw error

### 5. WhatsApp Session Safety
- Never run two containers/processes with the same `BAILEYS_AUTH_DIR`
- Confirm only one instance is active at a time

---

## Safe Test Commands

```bash
# Check container status
docker compose ps

# View live logs
docker compose logs -f whatsapp-bot

# Inspect health state
docker inspect --format='{{json .State.Health}}' whatsapp-bot

# Restart container
docker compose restart whatsapp-bot
```

---

## Pass Criteria

- [ ] Bot stays online after container restart
- [ ] Bot does NOT auto-confirm any booking or event
- [ ] Admin handover does not trigger bot response spam
- [ ] No secrets (credentials, .env, session keys) leak into the Docker image, logs, or Git
- [ ] Invalid or malformed messages do not crash the process
