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

export const MAX_TEAR_ANGLE = Math.PI / 3;
export const TEAR_OPEN_ANGLE = Math.PI / 10;
export const SINGLE_COLUMN_NAME_LENGTH = 4;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

export function tearAngle(pivot, grab, pointer, maxAngle = MAX_TEAR_ANGLE) {
  const from = Math.atan2(grab[1] - pivot[1], grab[0] - pivot[0]);
  const to = Math.atan2(pointer[1] - pivot[1], pointer[0] - pivot[0]);
  return clamp(to - from, 0, maxAngle);
}

export const tearsOff = (angle) => angle >= TEAR_OPEN_ANGLE;

const FLICKER = Object.freeze({ catchAt: 0.22, catchLight: 0.5, dipAt: 0.36, dipLight: 0.28 });

export function lanternLight(progress) {
  const t = clamp(progress, 0, 1);
  const { catchAt, catchLight, dipAt, dipLight } = FLICKER;
  if (t < catchAt) return catchLight * easeOutCubic(t / catchAt);
  if (t < dipAt) return catchLight + (dipLight - catchLight) * ((t - catchAt) / (dipAt - catchAt));
  return dipLight + (1 - dipLight) * easeOutCubic((t - dipAt) / (1 - dipAt));
}

export function staggeredReveal(elapsed, index, { start, each, stagger }) {
  return easeOutCubic(clamp((elapsed - start - index * stagger) / each, 0, 1));
}

export function nameColumns(name) {
  const chars = Array.from(name);
  if (chars.length <= SINGLE_COLUMN_NAME_LENGTH) return chars.length ? [chars] : [];
  const firstColumn = Math.ceil(chars.length / 2);
  return [chars.slice(0, firstColumn), chars.slice(firstColumn)];
}
