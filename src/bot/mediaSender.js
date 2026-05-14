const logger = require('../utils/logger');

async function sendText(sock, jid, text) {
  return sock.sendMessage(jid, { text });
}

async function sendImage(sock, jid, imagePathOrUrl, caption = '') {
  try {
    return await sock.sendMessage(jid, {
      image: { url: imagePathOrUrl },
      caption,
    });
  } catch (err) {
    logger.warn({ err: err.message, imagePathOrUrl }, 'Failed to send image');
    if (caption) return sendText(sock, jid, caption);
    throw err;
  }
}

async function sendVideo(sock, jid, videoPathOrUrl, caption = '') {
  try {
    return await sock.sendMessage(jid, {
      video: { url: videoPathOrUrl },
      caption,
    });
  } catch (err) {
    logger.warn({ err: err.message, videoPathOrUrl }, 'Failed to send video');
    if (caption) return sendText(sock, jid, caption);
    throw err;
  }
}

async function sendDocumentLink(sock, jid, title, url) {
  return sendText(sock, jid, `${title}\n${url}`);
}

module.exports = {
  sendText,
  sendImage,
  sendVideo,
  sendDocumentLink,
};
