export const QUOTE_LINE_CHARS = 12;
export const MAX_NAME_LENGTH = 12;
export const DAIMOKU_CARD_SITE = 'https://daimoku.twsokahan.org/';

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

export function cleanName(raw) {
  const collapsed = String(raw ?? '').replace(/\s+/g, ' ').trim();
  return Array.from(collapsed).slice(0, MAX_NAME_LENGTH).join('').trim();
}

export function savedQuoteIndex(saved, quoteCount) {
  const index = Number.parseInt(saved, 10);
  return Number.isInteger(index) && index >= 0 && index < quoteCount && String(index) === String(saved) ? index : null;
}

export const MAX_TEAR_ANGLE = Math.PI / 3;
export const TEAR_OPEN_ANGLE = Math.PI / 10;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function tearAngle(pivot, grab, pointer, maxAngle = MAX_TEAR_ANGLE) {
  const from = Math.atan2(grab[1] - pivot[1], grab[0] - pivot[0]);
  const to = Math.atan2(pointer[1] - pivot[1], pointer[0] - pivot[0]);
  return clamp(to - from, 0, maxAngle);
}

export const tearsOff = (angle) => angle >= TEAR_OPEN_ANGLE;

export function daimokuCardUrl({ name, quote }, site = DAIMOKU_CARD_SITE) {
  const params = new URLSearchParams({ new: name, q: quote.text, s: quote.source });
  return `${site}#${params}`;
}
