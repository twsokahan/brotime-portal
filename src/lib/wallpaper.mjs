export const WALLPAPER_SIZE = Object.freeze({ width: 1290, height: 2796 });
export const QUOTE_TEXT_WIDTH = 850;
export const QUOTE_FONT_SIZES = Object.freeze([80, 68]);
export const MAX_QUOTE_LINES = 4;
export const MAX_NAME_LENGTH = 12;

const PHRASE_END = /[，。；！？]/;
const TRAILING_PUNCTUATION = /[，。；！？、」』）]+$/;

const visibleLength = (text) => Array.from(text.replace(TRAILING_PUNCTUATION, '')).length;

function phrasesOf(text) {
  const phrases = [];
  let current = '';
  for (const char of text) {
    current += char;
    if (PHRASE_END.test(char)) {
      phrases.push(current);
      current = '';
    }
  }
  if (current) phrases.push(current);
  return phrases;
}

function splitEvenly(phrase, maxChars) {
  const chars = Array.from(phrase);
  const lineCount = Math.ceil(visibleLength(phrase) / maxChars);
  const perLine = Math.ceil(chars.length / lineCount);
  const lines = [];
  for (let start = 0; start < chars.length; start += perLine) lines.push(chars.slice(start, start + perLine).join(''));
  const last = lines.at(-1);
  if (lines.length > 1 && visibleLength(last) === 0) {
    lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}

export function wrapByPhrase(text, maxChars) {
  const lines = [];
  for (const phrase of phrasesOf(text)) {
    const previous = lines.at(-1);
    if (previous !== undefined && visibleLength(previous + phrase) <= maxChars) {
      lines[lines.length - 1] = previous + phrase;
    } else if (visibleLength(phrase) <= maxChars) {
      lines.push(phrase);
    } else {
      lines.push(...splitEvenly(phrase, maxChars));
    }
  }
  return lines;
}

const longestPhrase = (text) => Math.max(...phrasesOf(text).map(visibleLength));

export function quoteLayout(text, { width = QUOTE_TEXT_WIDTH, sizes = QUOTE_FONT_SIZES, maxLines = MAX_QUOTE_LINES } = {}) {
  const smallest = sizes.at(-1);
  const size =
    sizes.find((candidate) => {
      const maxChars = Math.floor(width / candidate);
      return longestPhrase(text) <= maxChars && wrapByPhrase(text, maxChars).length <= maxLines;
    }) ?? smallest;
  return { size, lines: wrapByPhrase(text, Math.floor(width / size)) };
}

export function cleanName(raw) {
  const collapsed = String(raw ?? '').replace(/\s+/g, ' ').trim();
  return Array.from(collapsed).slice(0, MAX_NAME_LENGTH).join('').trim();
}

export function savedQuoteIndex(saved, quoteCount) {
  const index = Number.parseInt(saved, 10);
  return Number.isInteger(index) && index >= 0 && index < quoteCount && String(index) === String(saved) ? index : null;
}
