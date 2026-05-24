const { getChatbotSettings, updateChatbotSettings } = require('../services/chatbotSettingsService');

function isSettingsDashboardRequest(req) {
  return req.url.startsWith('/admin/settings');
}

async function handleSettingsDashboard(req, res) {
  if (!isAuthorized(req)) {
    sendText(res, 401, 'Unauthorized. Set ADMIN_DASHBOARD_TOKEN and access with ?token=...');
    return;
  }

  if (req.method === 'GET') {
    const settings = await getChatbotSettings({ forceRefresh: true });
    sendHtml(res, renderSettingsPage(settings, getTokenFromRequest(req), hasSavedFlag(req)));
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

    res.writeHead(303, { location: `/admin/settings?token=${encodeURIComponent(getTokenFromRequest(req))}&saved=1` });
    res.end();
    return;
  }

  sendText(res, 405, 'Method not allowed');
}

function isAuthorized(req) {
  const expected = process.env.ADMIN_DASHBOARD_TOKEN;
  if (!expected) return false;

  const token = getTokenFromRequest(req);
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  return token === expected || bearer === expected;
}

function getTokenFromRequest(req) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get('token') || '';
}

function renderSettingsPage(settings, token, saved = false) {
  const preview = buildPreview(settings);
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ludo Chatbot Settings</title>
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
    .saved { background: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 6px; padding: 10px; }
    @media (max-width: 720px) { .row { grid-template-columns: 1fr; } main { padding: 14px; } }
  </style>
</head>
<body>
  <main>
    <h1>Ludo Chatbot Settings</h1>
    <p>Edit greeting, announcement, dan jam operasional chatbot.</p>
    ${saved ? '<div class="saved">Settings berhasil disimpan.</div>' : ''}
    <form method="post" action="/admin/settings?token=${escapeAttr(token)}">
      <input type="hidden" name="updated_by" value="admin_dashboard">

      <section>
        <h2>A. Greeting Message</h2>
        <label for="greeting_message">Greeting text</label>
        <textarea id="greeting_message" name="greeting_message">${escapeHtml(settings.greetingMessage)}</textarea>
      </section>

      <section>
        <h2>B. Announcement</h2>
        <label class="check"><input type="checkbox" name="announcement_enabled" ${settings.announcementEnabled ? 'checked' : ''}> Aktifkan announcement</label>
        <label for="announcement_message">Announcement text</label>
        <textarea id="announcement_message" name="announcement_message">${escapeHtml(settings.announcementMessage)}</textarea>
        <label for="announcement_position">Posisi announcement</label>
        <select id="announcement_position" name="announcement_position">
          <option value="before" ${settings.announcementPosition === 'before' ? 'selected' : ''}>Sebelum greeting</option>
          <option value="after" ${settings.announcementPosition === 'after' ? 'selected' : ''}>Sesudah greeting</option>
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
        <label class="check"><input type="checkbox" name="outside_hours_enabled" ${settings.outsideHoursEnabled ? 'checked' : ''}> Aktifkan auto reply di luar jam operasional</label>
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
