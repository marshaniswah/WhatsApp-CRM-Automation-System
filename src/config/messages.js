/**
 * messages.js
 * Bot message templates.
 * Business-specific content (name, menu items, links) is driven by environment variables.
 */

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'Your Business';
const MENU_LINK = process.env.MENU_LINK || 'https://your-menu-link-here.com';
const { buildNormalClosingInfo } = require('../utils/operatingHours');

const MENU_CALLBACK_VARIATIONS = [
  'Reply "menu" to return to the main menu.',
  'Type "menu" to go back to the main menu.',
  'To return to the main menu, simply reply with "menu".',
];

function menuCallback() {
  return MENU_CALLBACK_VARIATIONS[Math.floor(Math.random() * MENU_CALLBACK_VARIATIONS.length)];
}

const CTA_MENU = 'Reply "menu" to return to the main menu.';

const MAIN_MENU_TEXT = `1.  Dine-In Reservation
2.  Event / Function / Gathering / Collaboration
3.  Watch Party
4.  Menu Options
5.  Help / Other Questions`;

const DINEIN_FORM_TEMPLATE = `Date:
Time:
Number of guests:
Name:
Special request:`;

const EVENT_FORM_TEMPLATE = `Event date:
Start time:
Event duration:
Number of guests:
Name / PIC:
WhatsApp number:
Event category:
Area / venue:
Special request:`;

const NOBAR_FORM_TEMPLATE = `Watch party date:
Start time:
Number of guests:
Name / PIC:
WhatsApp number:
Match:
Area / venue:
Special request:`;

const MESSAGES = {
  CTA_MENU,
  MAIN_MENU_TEXT,
  DINEIN_FORM_TEMPLATE,
  EVENT_FORM_TEMPLATE,
  NOBAR_FORM_TEMPLATE,

  GREETING: `Hello! 👋

Welcome to *${BUSINESS_NAME}* 🍽️

How can we help you today? 😊

${MAIN_MENU_TEXT}

Please reply with your menu choice 🙌`,

  INVALID_CHOICE: `Hello! 👋

Let us help guide you 😊

${MAIN_MENU_TEXT}

Please reply with your menu choice 🙌`,

  DINEIN_FORM_INSTRUCTION: ({ greeting, opener }) => `${greeting} 😊
${opener}

For *Dine-In Reservation*, please fill in the following details 🍽️

Required information:
 Date:
 Time:
 Number of guests:
 Name:
 Special request:

Example:
Date: 12/05
Time: 19.00
Number of guests: 4
Name: Alex
Special request: window seat

If you have no special request, enter:
Special request: none

Please copy the format in the next chat and fill it in accordingly 🙌

${menuCallback()}`,

  DINEIN_FORM_INVALID: `It looks like your Dine-In reservation format is incomplete 😊

To avoid data errors, please fill it in again using the following format:

Example:
Date: 12/05
Time: 19.00
Number of guests: 4
Name: Alex
Special request: window seat

If you have no special request, enter:
Special request: none

Please copy the format below 🙌`,

  DINEIN_RECAP: (data) => `Got it! Let us recap your reservation 😊

Date: *${data.tanggal}*
Time: *${data.jam}*
Guests: *${data.jumlahOrang || data.kapasitas} people*
Name: *${data.nama}*
Special request: *${data.request || '-'}*

Is the information correct?
Reply with a number:
1. Yes, it's correct
2. I'd like to revise

${menuCallback()}`,

  DINEIN_CONFIRM_INVALID: () => `To confirm this reservation, please reply with a number 😊

1. Yes, it's correct
2. I'd like to revise

${menuCallback()}`,

  DINEIN_PENDING_ADMIN: (data) => `Thank you! 🙏

Your Dine-In reservation has been received ✅

Date: ${data.tanggal}
Time: ${data.jam}
Guests: ${data.jumlahOrang || data.kapasitas} people
Name: ${data.nama}
Special request: ${data.request || '-'}

For availability and final confirmation, our admin team will assist you shortly.

Please wait a moment 😊

Type "bot" if you'd like to return to the bot or open the main menu.`,

  DINEIN_REVISION: `Sure! Please resend your reservation details using the format below 🙌

${DINEIN_FORM_TEMPLATE}

${CTA_MENU}`,

  DINEIN_REMINDER: (data) => `Hello! 👋

Just a reminder about your reservation today:

Date: ${data.tanggal}
Time: ${data.jam}
Guests: ${data.kapasitas || data.jumlahOrang} people
Special request: ${data.request || '-'}

Final confirmation will follow from our admin team 😊

${CTA_MENU}`,

  EVENT_FORM_INSTRUCTION: ({ greeting, opening, instruction, closing }) => `${greeting} 😊
${opening}

For *Event / Function / Gathering / Collaboration*, ${instruction} 🎉

Required information:
 Event date
 Start time
 Event duration
 Number of guests
 Name / PIC
 WhatsApp number
 Event category
 Area / venue
 Special request

Example event categories:
- Birthday
- Gathering
- Corporate meeting
- Community event
- Collaboration
- Private event

Example areas / venues:
- Indoor
- Outdoor
- Near TV / projector area
- Smoking area
- Non-smoking area
- Full area / private area

Example:
Event date: 20/05
Start time: 19.00
Event duration: 3 hours
Number of guests: 30 people
Name / PIC: Alex
WhatsApp number: 08123456789
Event category: Birthday dinner
Area / venue: Indoor near TV
Special request: simple decoration

For events, the end time can be flexible based on the ongoing event 🙌

${buildNormalClosingInfo()}

${closing}

${menuCallback()}`,

  EVENT_FORM_INVALID: `It looks like your event form is incomplete 😊

So our team can check availability accurately, please fill it in again using the format below:

Example:
Event date: 20/05
Start time: 19.00
Event duration: 3 hours
Number of guests: 30 people
Name / PIC: Alex
WhatsApp number: 08123456789
Event category: Gathering
Area / venue: Indoor
Special request: near TV area

Please copy the format below 🙌`,

  EVENT_RECAP: (data, closingNote) => `Got it! Let us recap your event request 😊

Event date: *${data.tanggalAcara}*
Start time: *${data.jamMulai}*
Duration: *${data.durasiAcara}*
Number of guests: *${data.jumlahOrang} people*
Name / PIC: *${data.namaPic}*
WhatsApp: *${data.nomorWhatsapp}*
Event category: *${data.kategoriAcara || data.jenisAcara}*
Area / venue: *${data.areaTempat || data.areaDiinginkan}*
Special request: *${data.requestKhusus || '-'}*

${closingNote}

Is the information correct?
Reply with a number:
1. Yes, it's correct
2. I'd like to revise

${menuCallback()}`,

  NOBAR_RECAP: (data) => `Got it! Let us recap your watch party request 😊

Watch party date: *${data.tanggalNobar || data.tanggalAcara}*
Start time: *${data.jamMulai}*
Number of guests: *${data.jumlahOrang} people*
Name / PIC: *${data.namaPic}*
WhatsApp: *${data.nomorWhatsapp}*
Match: *${data.nobarMatch || data.match || '-'}*
Area / venue: *${data.areaTempat || data.areaDiinginkan}*
Special request: *${data.requestKhusus || '-'}*

Watch party packages and area availability will be confirmed by our admin team 🙌

Is the information correct?
Reply with a number:
1. Yes, it's correct
2. I'd like to revise

${menuCallback()}`,

  EVENT_PROCESSING: 'Got it! We are saving your event request for our admin team 😊',

  EVENT_AVAILABLE: (data) => `Thank you! 🙏

Your event request has been received ✅

Event date: ${data.tanggalAcara}
Start time: ${data.jamMulai}
Number of guests: ${data.jumlahOrang} people
Event category: ${data.kategoriAcara || data.jenisAcara}
Area / venue: ${data.areaTempat || data.areaDiinginkan}

For area availability, packages, duration, and special requests, our admin team will follow up with you shortly.

Please wait a moment 😊

Type "bot" if you'd like to return to the bot or open the main menu.`,

  NOBAR_AVAILABLE: (data) => `Thank you! 🙏

Your watch party request has been received ✅

Watch party date: ${data.tanggalNobar || data.tanggalAcara}
Start time: ${data.jamMulai}
Number of guests: ${data.jumlahOrang} people
Match: ${data.nobarMatch || data.match || '-'}
Area / venue: ${data.areaTempat || data.areaDiinginkan}

For watch party packages and area availability, our admin team will follow up shortly.

Please wait a moment 😊

Type "bot" if you'd like to return to the bot or open the main menu.`,

  EVENT_CONFIRM_INVALID: (data, closingNote) => `${MESSAGES.EVENT_RECAP(data, closingNote)}

Please reply with *1* if correct, or *2* if you'd like to revise 😊`,

  NOBAR_CONFIRM_INVALID: (data) => `${MESSAGES.NOBAR_RECAP(data)}

Please reply with *1* if correct, or *2* if you'd like to revise 😊`,

  NOBAR_FORM_INSTRUCTION: ({ greeting, opening }) => `${greeting} 😊
${opening}

For *Watch Party*, please fill in the following details ⚽

Required information:
 Watch party date
 Start time
 Number of guests
 Name / PIC
 WhatsApp number
 Match you'd like to watch
 Area / venue
 Special request

Match examples:
- Team A vs Team B
- League Final
- Champions League Match

Area examples:
- Indoor near TV
- Outdoor
- Smoking area
- Non-smoking area
- Full area / private area

Example:
Watch party date: 20/05
Start time: 02.00
Number of guests: 10 people
Name / PIC: Alex
WhatsApp number: 08123456789
Match: Team A vs Team B
Area / venue: Indoor near TV
Special request: watch party package for 10 people

Note:
Watch party packages may vary per match, so package details and availability will be confirmed by our admin team 🙌

Please copy the format in the next chat and fill it in accordingly.

${menuCallback()}`,

  NOBAR_FORM_INVALID: `It looks like your Watch Party form is incomplete 😊

So our admin can check packages and availability for your chosen match, please fill it in again using the format below:

Example:
Watch party date: 20/05
Start time: 02.00
Number of guests: 10 people
Name / PIC: Alex
WhatsApp number: 08123456789
Match: Team A vs Team B
Area / venue: Indoor near TV
Special request: watch party package for 10 people

Please copy the format below 🙌`,

  EVENT_HUMAN_FALLBACK: `Your details have been received 😊

Our admin team will follow up to confirm availability, packages, and any special requirements.

Please wait a moment 🙏

Type "bot" if you'd like to return to the bot or open the main menu.`,

  ADMIN_HANDOVER_FALLBACK: `Your details have been received 😊

Our admin team will follow up to confirm availability, packages, and any special requirements.

Please wait a moment 🙏

Type "bot" if you'd like to return to the bot or open the main menu.`,

  ERROR_ADMIN_HANDOVER: `We apologize 🙏
Our system was unable to read your message details completely.

To avoid errors, this chat will be forwarded to our admin for manual assistance.

Please wait a moment 😊`,

  ADMIN_TAKEOVER_STARTED: `Thank you 🙏

Your details have been received and will be handled by our admin team.

From here, our admin will assist you until everything is confirmed 😊

Type "bot" if you'd like to return to the bot or open the main menu.`,

  ADMIN_HANDOVER_NOTIFICATION: (type, customer, data = {}, reason = 'pending_admin_confirmation') => `📩 *New Admin Handover*

Type: ${type}
Customer: ${customer}

Date: ${data.tanggal || data.tanggalAcara || data.tanggalNobar || '-'}
Time: ${data.jam || data.jamMulai || '-'}
Guests: ${data.jumlahOrang || data.kapasitas || '-'} people
Name/PIC: ${data.nama || data.namaPic || '-'}
WhatsApp: ${data.nomorWhatsapp || '-'}
Category: ${data.kategoriAcara || data.jenisAcara || '-'}
Area: ${data.areaTempat || data.areaDiinginkan || '-'}
Match: ${data.nobarMatch || data.match || '-'}
Request: ${data.request || data.requestKhusus || data.rawMessage || '-'}

Status: pending_admin_confirmation
Reason: ${reason}

Bot has been paused for this customer.
Please continue the conversation manually.`,

  NOBAR_INFO: `For Watch Party, our admin team will help check packages based on your match and requirements ⚽

Please choose option *3* to fill in the watch party form.

${CTA_MENU}`,

  NOBAR_HELP_OFFER: `If you need help with a Watch Party, our admin team is ready to assist 🙌

${CTA_MENU}`,

  MENU_HIGHLIGHT: `Sure! 😊 Here are some of our featured menu items:

🥩 Grilled Sirloin Steak
🍕 Pizza
⚽ Sharing Platter
🔥 Mixed Grill
☕ Coffee
🧋 Non-Coffee Beverages

See the full menu here:
${MENU_LINK}

${CTA_MENU}`,

  HELP_MENU: `Sure! 😊

For help or other questions, please choose one of the following options:

1.  Our Location
2.  Operating Hours
3.  Current Promotions
4.  Contact Admin

Please reply with your choice 🙌

Type "menu" to return to the main menu.`,

  PROMO_INFO: `For the latest available promotions, our admin team can help check the most current info 🎁

If you'd like, reply *4* and we'll forward you to our admin.

${CTA_MENU}`,

  BOT_RETURN_CONFIRMATION: `This chat is currently being handled by our admin team 😊

Would you like to return to the bot and open the main menu?

1. Yes, return to bot
2. No, continue with admin`,

  BOT_RETURN_CANCELLED: `Understood! Our admin team will continue to assist you 🙌

Type "bot" if you'd later like to return to the bot or open the main menu.`,

  BANTUAN_PROMPT: `Sure! 😊

For help or other questions, please choose one of the following options:

1.  Our Location
2.  Operating Hours
3.  Current Promotions
4.  Contact Admin

Please reply with your choice 🙌

Type "menu" to return to the main menu.`,

  BANTUAN_BUFFER: `Sure! 😊

Your question has been received. Our admin team will help you shortly.

${CTA_MENU}`,

  BANTUAN_NOT_DETECTED: `Your question has been forwarded to our admin team 😊

Please wait, our admin will reply shortly 🙏`,

  BANTUAN_CLOSING: (answer) => `${answer}

Is there anything else we can help you with? 😊
${CTA_MENU}`,

  HUMAN_HANDOVER: `Sure, we'll transfer you to our admin team now 😊

Please wait, our admin will reply shortly 🙏

Type "bot" if you'd later like to return to the bot or open the main menu.`,

  TECHNICAL_HANDOVER: `We apologize 🙏
Our system is currently experiencing a technical issue.

Your question will be forwarded to our admin for manual assistance.`,

  ADMIN_NOTIFICATION: (from, message) => `⚠️ *ESCALATION REQUEST*

From: ${from}
Message:
"${message}"

Please assist 🙏`,

  ADMIN_TECHNICAL_ERROR: (from, errorMessage) => `🚨 *TECHNICAL_ERROR*

From: ${from}
Error:
${errorMessage}

Customer has been given a technical fallback message.`,

  CLOSING_THANKS: `You're welcome! 😊
Thank you for reaching out to ${BUSINESS_NAME}.

If you ever need a reservation, want to check the menu, or have questions about events, feel free to chat us again anytime 🙌`,

  CLOSING_CANCEL: `No problem! 😊
If you'd like to make a reservation or need more information, we're here to help.

${CTA_MENU}`,

  SESSION_TIMEOUT: `Hello! 👋
Your session has timed out due to inactivity.

Type "menu" to start again 😊`,

  ERROR_GENERIC: `We apologize 🙏
Our system is currently experiencing a technical issue.

Your question will be forwarded to our admin for manual assistance.`,

  WAIT: 'Please wait a moment 😊',
};

module.exports = MESSAGES;
