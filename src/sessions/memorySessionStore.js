class MemorySessionStore {
  constructor(timeoutMs) {
    this.timeoutMs = timeoutMs;
    this.sessions = new Map();
  }

  get(phone) {
    const session = this.sessions.get(phone);
    if (!session) return null;

    if (Date.now() - session.lastActivity > this.timeoutMs) {
      this.sessions.delete(phone);
      return null;
    }

    session.lastActivity = Date.now();
    return session;
  }

  set(phone, data) {
    this.sessions.set(phone, {
      ...data,
      lastActivity: Date.now(),
    });
  }

  delete(phone) {
    this.sessions.delete(phone);
  }

  cleanup() {
    const now = Date.now();
    for (const [phone, session] of this.sessions.entries()) {
      if (now - session.lastActivity > this.timeoutMs) {
        this.sessions.delete(phone);
      }
    }
  }
}

module.exports = MemorySessionStore;
