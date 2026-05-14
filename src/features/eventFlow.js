const MESSAGES = require('../config/messages');
const { getTimeBasedGreeting } = require('../utils/dateTime');
const { pickRandom, randomInt, wait } = require('../utils/randomMessage');

const TEMPLATE_DELAY_MS = { min: 700, max: 1500 };
const OPENINGS = [
  'Siap kak 👍',
  'Baik kak 😊',
  'Oke kak, boleh ya 🙌',
  'Dengan senang hati kak 😊',
  'Boleh kak, kami bantu ya 🙏',
];
const INSTRUCTIONS = [
  'boleh dibantu isi data berikut ya.',
  'kakak bisa isi format berikut dulu ya.',
  'boleh lengkapi detail acaranya dulu ya kak.',
  'kami bantu proses request acaranya ya kak.',
];
const CLOSINGS = [
  'Silakan copy format di chat berikutnya, lalu lengkapi sesuai kebutuhan ya kak.',
  'Kami kirim template kosong setelah ini supaya lebih mudah dicopy ya kak.',
  'Kakak bisa copy format di chat selanjutnya, lalu isi detail acaranya ya.',
];

async function sendEventFormMessages(sock, jid) {
  await sock.sendMessage(jid, {
    text: MESSAGES.EVENT_FORM_INSTRUCTION({
      greeting: getTimeBasedGreeting(),
      opening: pickRandom(OPENINGS),
      instruction: pickRandom(INSTRUCTIONS),
      closing: pickRandom(CLOSINGS),
    }),
  });

  await wait(randomInt(TEMPLATE_DELAY_MS.min, TEMPLATE_DELAY_MS.max));
  await sock.sendMessage(jid, { text: MESSAGES.EVENT_FORM_TEMPLATE });
}

module.exports = {
  sendEventFormMessages,
};
