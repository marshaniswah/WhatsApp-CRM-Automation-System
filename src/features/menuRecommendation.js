const MENU_LINK = process.env.MENU_LINK || 'https://drive.google.com/file/d/1sEa2XpUefGzZRSlp5V7aYhffnxly1ZDx/view?usp=sharing';

const RECOMMENDATIONS = {
  morning: ['Coffee', 'Iced Latte', 'Fried Rice Ludo', 'Chicken Cordon Bleu'],
  afternoon: ['Pizza', 'Fresh Juice', 'Full Court Platter', 'Coffee'],
  evening: ['Queensland Sirloin Steak', 'Ludo Mixed Grilled', 'Pizza', 'Mocktail'],
};

function getTimeBucket(date = new Date()) {
  const hour = date.getHours();
  if (hour < 11) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function buildMenuRecommendation(language = 'id') {
  const bucket = getTimeBucket();
  const items = RECOMMENDATIONS[bucket];
  const list = items.map(item => `• ${item}`).join('\n');

  if (language === 'en') {
    return `Here are some favorites we recommend right now:

${list}

Full menu:
${MENU_LINK}

Reply *1* for dine-in reservation or *menu* to return to the main menu 😊`;
  }

  return `Ini beberapa menu favorit yang cocok untuk sekarang kak:

${list}

Menu lengkap bisa dilihat di sini:
${MENU_LINK}

Balas *1* kalau mau sekalian reservasi, atau *menu* untuk kembali ke menu utama ya kak 😊`;
}

module.exports = {
  buildMenuRecommendation,
};
