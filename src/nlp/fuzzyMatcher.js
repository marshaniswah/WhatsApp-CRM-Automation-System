/**
 * Tiny fuzzy matcher to avoid an extra dependency.
 * Good enough for short Indonesian WhatsApp intents and common typos.
 */

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function similarity(a, b) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (!left || !right) return 0;
  if (left.includes(right) || right.includes(left)) return 1;

  const distance = levenshtein(left, right);
  const maxLen = Math.max(left.length, right.length);
  return maxLen === 0 ? 1 : 1 - distance / maxLen;
}

function bestMatch(input, candidates) {
  let best = { item: null, score: 0 };
  for (const item of candidates) {
    const phrases = Array.isArray(item.phrases) ? item.phrases : [item.phrase || item];
    for (const phrase of phrases) {
      const score = scoreText(input, phrase);
      if (score > best.score) best = { item, score };
    }
  }
  return best;
}

function scoreText(input, phrase) {
  const normalizedInput = normalizeText(input);
  const normalizedPhrase = normalizeText(phrase);
  const directScore = similarity(normalizedInput, normalizedPhrase);
  const tokenScore = normalizedInput
    .split(' ')
    .filter(Boolean)
    .reduce((max, token) => Math.max(max, similarity(token, normalizedPhrase)), 0);
  return Math.max(directScore, tokenScore);
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

module.exports = {
  normalizeText,
  similarity,
  bestMatch,
};
