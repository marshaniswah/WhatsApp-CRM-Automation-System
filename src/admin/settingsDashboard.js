const crypto = require('crypto');
const {
  getChatbotSettings,
  updateChatbotSetting,
  updateChatbotSettings,
} = require('../services/chatbotSettingsService');

const SESSION_TTL_MS = parseInt(process.env.ADMIN_DASHBOARD_SESSION_TTL_MS, 10) || 12 * 60 * 60 * 1000;
const sessions = new Map();

function isSettingsDashboardRequest(req) {
  const path = getPathname(req);
  return ['/admin/settings', '/admin/login', '/admin/logout', '/admin/forgot-password'].some(prefix => path.startsWith(prefix));
}

async function handleSettingsDashboard(req, res) {
  const path = getPathname(req);

  if (path === '/admin/login') {
    await handleLogin(req, res);
    return;
  }

  if (path === '/admin/logout') {
    handleLogout(req, res);
    return;
  }

  if (path === '/admin/forgot-password') {
    await handlePasswordReset(req, res);
    return;
  }

  const legacyToken = getTokenFromRequest(req);
  if (legacyToken && isLegacyTokenValid(req)) {
    createLoginSession(res, getAdminUsername());
    redirect(res, '/admin/settings');
    return;
  }

  if (!isAuthorized(req)) {
    redirect(res, '/admin/login');
    return;
  }

  if (req.method === 'GET') {
    const settings = await getChatbotSettings({ forceRefresh: true });
    sendHtml(res, renderSettingsPage(settings, hasSavedFlag(req)));
    return;
  }

  if (req.method === 'POST') {
    const body = await readBody(req);
    const form = new URLSearchParams(body);
    const updatedBy = form.get('updated_by') || 'admin_dashboard';

    await updateChatbotSettings([
      { key: 'greeting_message', value: form.get('greeting_message') || '', isActive: true },
      { key: 'announcement_message', value: form.get('announcement_message') || '', isActive: true },
      { key: 'announcement_enabled', value: form.get('announcement_enabled') === 'on' ? 'true' : 'false', isActive: true },
      { key: 'announcement_position', value: form.get('announcement_position') || 'before', isActive: true },
      { key: 'outside_hours_message', value: form.get('outside_hours_message') || '', isActive: true },
      { key: 'outside_hours_enabled', value: form.get('outside_hours_enabled') === 'on' ? 'true' : 'false', isActive: true },
      { key: 'operational_open_time', value: form.get('operational_open_time') || '10:00', isActive: true },
      { key: 'operational_close_time', value: form.get('operational_close_time') || '23:00', isActive: true },
      { key: 'timezone', value: form.get('timezone') || 'Asia/Jakarta', isActive: true },
    ], updatedBy);

    redirect(res, '/admin/settings?saved=1');
    return;
  }

  sendText(res, 405, 'Method not allowed');
}

async function handleLogin(req, res) {
  if (req.method === 'GET') {
    if (isAuthorized(req)) {
      redirect(res, '/admin/settings');
      return;
    }
    sendHtml(res, renderLoginPage({ error: hasErrorFlag(req), saved: hasSavedFlag(req) }));
    return;
  }

  if (req.method !== 'POST') {
    sendText(res, 405, 'Method not allowed');
    return;
  }

  const body = await readBody(req);
  const form = new URLSearchParams(body);
  const username = String(form.get('username') || '').trim();
  const password = String(form.get('password') || '');

  if (username !== getAdminUsername() || !(await verifyAdminPassword(password))) {
    redirect(res, '/admin/login?error=1');
    return;
  }

  createLoginSession(res, username);
  redirect(res, '/admin/settings');
}

function handleLogout(req, res) {
  const sessionId = getCookie(req, 'wa_bot_admin_session');
  if (sessionId) sessions.delete(sessionId);
  clearSessionCookie(res);
  redirect(res, '/admin/login');
}

async function handlePasswordReset(req, res) {
  if (req.method === 'GET') {
    sendHtml(res, renderPasswordResetPage({ error: getErrorCode(req), saved: hasSavedFlag(req) }));
    return;
  }

  if (req.method !== 'POST') {
    sendText(res, 405, 'Method not allowed');
    return;
  }

  const body = await readBody(req);
  const form = new URLSearchParams(body);
  const username = String(form.get('username') || '').trim();
  const oldPassword = String(form.get('old_password') || '');
  const newPassword = String(form.get('new_password') || '');
  const confirmPassword = String(form.get('confirm_password') || '');

  if (username !== getAdminUsername() || !(await verifyAdminPassword(oldPassword))) {
    redirect(res, '/admin/forgot-password?error=old_password');
    return;
  }

  if (newPassword.length < 8) {
    redirect(res, '/admin/forgot-password?error=short');
    return;
  }

  if (newPassword !== confirmPassword) {
    redirect(res, '/admin/forgot-password?error=mismatch');
    return;
  }

  await updateChatbotSetting('admin_password_hash', hashPassword(newPassword), true, username);
  redirect(res, '/admin/login?saved=1');
}

function isAuthorized(req) {
  cleanupExpiredSessions();

  const sessionId = getCookie(req, 'wa_bot_admin_session');
  if (!sessionId) return false;

  const session = sessions.get(sessionId);
  if (!session) return false;

  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    sessions.delete(sessionId);
    return false;
  }

  session.lastSeenAt = Date.now();
  return true;
}

function isLegacyTokenValid(req) {
  const expected = process.env.ADMIN_DASHBOARD_TOKEN;
  if (!expected) return false;

  const token = getTokenFromRequest(req);
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  return safeEqual(token, expected) || safeEqual(bearer, expected);
}

async function verifyAdminPassword(password) {
  const settings = await getChatbotSettings({ forceRefresh: true });
  const storedHash = String((settings.raw && settings.raw.admin_password_hash) || '').trim();

  if (storedHash) {
    return verifyPasswordHash(password, storedHash);
  }

  const envPassword = process.env.ADMIN_DASHBOARD_PASSWORD || process.env.ADMIN_DASHBOARD_TOKEN || '';
  return Boolean(envPassword) && safeEqual(password, envPassword);
}

function getAdminUsername() {
  return process.env.ADMIN_DASHBOARD_USERNAME || 'admin';
}

function createLoginSession(res, username) {
  cleanupExpiredSessions();

  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, {
    username,
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
  });

  setSessionCookie(res, sessionId);
}

function cleanupExpiredSessions() {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) sessions.delete(sessionId);
  }
}

function getTokenFromRequest(req) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('token') || '';
}

function renderSettingsPage(settings, saved = false) {
  const preview = buildPreview(settings);
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bot Admin Settings</title>
  <style>
    :root { color-scheme: light; font-family: Arial, sans-serif; }
    body { margin: 0; background: #f6f7f9; color: #1f2937; }
    main { max-width: 1040px; margin: 0 auto; padding: 24px; }
    h1 { margin: 0 0 4px; font-size: 28px; }
    h2 { margin: 0 0 12px; font-size: 18px; }
    p { color: #4b5563; }
    form { display: grid; gap: 16px; }
    section { background: #fff; border: 1px solid #d9dee7; border-radius: 8px; padding: 16px; }
    label { display: block; font-weight: 700; margin-bottom: 8px; }
    textarea, input, select { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; font: inherit; }
    textarea { min-height: 160px; resize: vertical; white-space: pre-wrap; }
    .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .check { display: flex; align-items: center; gap: 8px; font-weight: 400; }
    .check input { width: auto; }
    .preview { white-space: pre-wrap; background: #111827; color: #f9fafb; border-radius: 8px; padding: 14px; min-height: 120px; }
    button { border: 0; border-radius: 6px; padding: 12px 16px; background: #0f766e; color: white; font-weight: 700; cursor: pointer; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
    .nav { display: flex; gap: 8px; flex-wrap: wrap; }
    .link-button { display: inline-block; border-radius: 6px; padding: 10px 12px; background: #e5e7eb; color: #111827; text-decoration: none; font-weight: 700; }
    .saved { background: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 6px; padding: 10px; }
    @media (max-width: 720px) { .row { grid-template-columns: 1fr; } main { padding: 14px; } }
  </style>
</head>
<body>
  <main>
    <div class="topbar">
      <div>
        <h1>Bot Admin Settings</h1>
        <p>Edit the greeting, announcement, and operating hours for your chatbot.</p>
      </div>
      <div class="nav">
        <a class="link-button" href="/admin/forgot-password">Reset Password</a>
        <a class="link-button" href="/admin/logout">Logout</a>
      </div>
    </div>
    ${saved ? '<div class="saved">Settings saved successfully.</div>' : ''}
    <form method="post" action="/admin/settings">
      <input type="hidden" name="updated_by" value="admin_dashboard">

      <section>
        <h2>A. Greeting Message</h2>
        <label for="greeting_message">Greeting text</label>
        <textarea id="greeting_message" name="greeting_message">${escapeHtml(settings.greetingMessage)}</textarea>
      </section>

      <section>
        <h2>B. Announcement</h2>
        <label class="check"><input type="checkbox" name="announcement_enabled" ${settings.announcementEnabled ? 'checked' : ''}> Enable announcement</label>
        <label for="announcement_message">Announcement text</label>
        <textarea id="announcement_message" name="announcement_message">${escapeHtml(settings.announcementMessage)}</textarea>
        <label for="announcement_position">Announcement position</label>
        <select id="announcement_position" name="announcement_position">
          <option value="before" ${settings.announcementPosition === 'before' ? 'selected' : ''}>Before greeting</option>
          <option value="after" ${settings.announcementPosition === 'after' ? 'selected' : ''}>After greeting</option>
        </select>
      </section>

      <section>
        <h2>C. Operational Hours</h2>
        <div class="row">
          <div>
            <label for="operational_open_time">Opening time</label>
            <input id="operational_open_time" name="operational_open_time" type="time" value="${escapeAttr(settings.operationalOpenTime)}">
          </div>
          <div>
            <label for="operational_close_time">Closing time</label>
            <input id="operational_close_time" name="operational_close_time" type="time" value="${escapeAttr(settings.operationalCloseTime)}">
          </div>
          <div>
            <label for="timezone">Timezone</label>
            <select id="timezone" name="timezone">
              <option value="Asia/Jakarta" ${settings.timezone === 'Asia/Jakarta' ? 'selected' : ''}>Asia/Jakarta (WIB)</option>
              <option value="Asia/Makassar" ${settings.timezone === 'Asia/Makassar' ? 'selected' : ''}>Asia/Makassar (WITA)</option>
              <option value="Asia/Jayapura" ${settings.timezone === 'Asia/Jayapura' ? 'selected' : ''}>Asia/Jayapura (WIT)</option>
            </select>
          </div>
        </div>
        <label class="check"><input type="checkbox" name="outside_hours_enabled" ${settings.outsideHoursEnabled ? 'checked' : ''}> Enable outside-hours auto-reply</label>
        <label for="outside_hours_message">Outside-hours message</label>
        <textarea id="outside_hours_message" name="outside_hours_message">${escapeHtml(settings.outsideHoursMessage)}</textarea>
      </section>

      <section>
        <h2>Preview Greeting</h2>
        <div class="preview">${escapeHtml(preview)}</div>
      </section>

      <button type="submit">Save Settings</button>
    </form>
  </main>
</body>
</html>`;
}

function renderLoginPage({ error = false, saved = false } = {}) {
  return renderAuthPage({
    title: 'Admin Login',
    subtitle: 'Sign in to manage chatbot settings.',
    action: '/admin/login',
    button: 'Login',
    savedMessage: saved ? 'Password changed successfully. Please log in with your new password.' : '',
    errorMessage: error ? 'Incorrect username or password.' : '',
    fields: `
      <label for="username">Username</label>
      <input id="username" name="username" type="text" value="${escapeAttr(getAdminUsername())}" autocomplete="username" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      <a class="muted-link" href="/admin/forgot-password">Reset password</a>
    `,
  });
}

function renderPasswordResetPage({ error = '', saved = false } = {}) {
  const messages = {
    old_password: 'Incorrect username or old password.',
    short: 'New password must be at least 8 characters.',
    mismatch: 'New password confirmation does not match.',
  };

  return renderAuthPage({
    title: 'Reset Password',
    subtitle: 'You can only change your password after verifying your current password.',
    action: '/admin/forgot-password',
    button: 'Save New Password',
    savedMessage: saved ? 'Password saved successfully.' : '',
    errorMessage: messages[error] || '',
    fields: `
      <label for="username">Username</label>
      <input id="username" name="username" type="text" value="${escapeAttr(getAdminUsername())}" autocomplete="username" required>
      <label for="old_password">Current password</label>
      <input id="old_password" name="old_password" type="password" autocomplete="current-password" required>
      <label for="new_password">New password</label>
      <input id="new_password" name="new_password" type="password" autocomplete="new-password" minlength="8" required>
      <label for="confirm_password">Confirm new password</label>
      <input id="confirm_password" name="confirm_password" type="password" autocomplete="new-password" minlength="8" required>
      <a class="muted-link" href="/admin/login">Back to login</a>
    `,
  });
}

function renderAuthPage({ title, subtitle, action, button, fields, errorMessage = '', savedMessage = '' }) {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} - Bot Admin</title>
  <style>
    :root { color-scheme: light; font-family: Arial, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f6f7f9; color: #1f2937; }
    main { width: min(420px, calc(100vw - 28px)); }
    section { background: #fff; border: 1px solid #d9dee7; border-radius: 8px; padding: 22px; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    p { margin: 0 0 18px; color: #4b5563; }
    form { display: grid; gap: 12px; }
    label { display: block; font-weight: 700; }
    input { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 6px; padding: 11px; font: inherit; }
    button { border: 0; border-radius: 6px; padding: 12px 16px; background: #0f766e; color: white; font-weight: 700; cursor: pointer; }
    .error { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; border-radius: 6px; padding: 10px; margin-bottom: 12px; }
    .saved { background: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 6px; padding: 10px; margin-bottom: 12px; }
    .muted-link { color: #0f766e; text-decoration: none; font-weight: 700; }
  </style>
</head>
<body>
  <main>
    <section>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
      ${savedMessage ? `<div class="saved">${escapeHtml(savedMessage)}</div>` : ''}
      ${errorMessage ? `<div class="error">${escapeHtml(errorMessage)}</div>` : ''}
      <form method="post" action="${escapeAttr(action)}">
        ${fields}
        <button type="submit">${escapeHtml(button)}</button>
      </form>
    </section>
  </main>
</body>
</html>`;
}

function buildPreview(settings) {
  if (!settings.announcementEnabled || !settings.announcementMessage) return settings.greetingMessage;
  return settings.announcementPosition === 'after'
    ? `${settings.greetingMessage}\n\n${settings.announcementMessage}`
    : `${settings.announcementMessage}\n\n${settings.greetingMessage}`;
}

function hasSavedFlag(req) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('saved') === '1';
}

function hasErrorFlag(req) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('error') === '1';
}

function getErrorCode(req) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('error') || '';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function sendHtml(res, html) {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function sendText(res, status, text) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function redirect(res, location) {
  res.writeHead(303, { location });
  res.end();
}

function setSessionCookie(res, sessionId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader('Set-Cookie', `wa_bot_admin_session=${sessionId}; HttpOnly; Path=/admin; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'wa_bot_admin_session=; HttpOnly; Path=/admin; SameSite=Lax; Max-Age=0');
}

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const [rawKey, ...rawValue] = cookie.trim().split('=');
    if (rawKey === name) return decodeURIComponent(rawValue.join('='));
  }
  return '';
}

function getPathname(req) {
  return new URL(req.url, 'http://localhost').pathname;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${key}`;
}

function verifyPasswordHash(password, storedHash) {
  const [scheme, salt, key] = String(storedHash || '').split(':');
  if (scheme !== 'scrypt' || !salt || !key) return false;

  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return safeEqual(derived, key);
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value);
}

module.exports = {
  isSettingsDashboardRequest,
  handleSettingsDashboard,
};
