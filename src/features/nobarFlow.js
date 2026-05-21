const MESSAGES = require('../config/messages');
const { getTimeBasedGreeting } = require('../utils/dateTime');
const { pickRandom, randomInt, wait } = require('../utils/randomMessage');

const TEMPLATE_DELAY_MS = { min: 700, max: 1500 };
const OPENINGS = [
  'Siap kak!',
  'Baik kak!',
  'Oke kak, boleh ya!',
  'Dengan senang hati kak!',
  'Boleh kak, kami bantu ya!',
];

async function sendNobarFormMessages(sock, jid) {
  await sock.sendMessage(jid, {
    text: MESSAGES.NOBAR_FORM_INSTRUCTION({
      greeting: getTimeBasedGreeting(),
      opening: pickRandom(OPENINGS),
    }),
  });

  await wait(randomInt(TEMPLATE_DELAY_MS.min, TEMPLATE_DELAY_MS.max));
  await sock.sendMessage(jid, { text: MESSAGES.NOBAR_FORM_TEMPLATE });
}

module.exports = {
  sendNobarFormMessages,
};
