import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_NAME_LENGTH,
  MAX_TEAR_ANGLE,
  QUOTE_LINE_CHARS,
  cleanName,
  daimokuCardUrl,
  savedQuoteIndex,
  tearAngle,
  tearsOff,
  wrapByPhrase,
} from '../src/lib/wallpaper.mjs';

const ticketLines = (text) => wrapByPhrase(text, QUOTE_LINE_CHARS);

test('a short quote stays on one line of the ticket', () => {
  assert.deepEqual(ticketLines('要真心誠意重視一個人。'), ['要真心誠意重視一個人。']);
});

test('a quote breaks after its punctuation, never in the middle of a phrase that fits', () => {
  assert.deepEqual(ticketLines('對話，關鍵是要有勇氣與決斷。'), ['對話，', '關鍵是要有勇氣與決斷。']);
  assert.deepEqual(ticketLines('任何事都少不了勞苦、困難，不要嘆氣，要快樂地挑戰，這就是打開幸福之路的要訣。'), [
    '任何事都少不了勞苦、困難，',
    '不要嘆氣，要快樂地挑戰，',
    '這就是打開幸福之路的要訣。',
  ]);
  assert.deepEqual(ticketLines('不論多麼忙，只要有想與人見面的一念，就一定能擠出時間。'), ['不論多麼忙，', '只要有想與人見面的一念，', '就一定能擠出時間。']);
});

test('trailing punctuation hangs past the line width without counting', () => {
  assert.deepEqual(wrapByPhrase('一二三四五，六七八九十。', 5), ['一二三四五，', '六七八九十。']);
});

test('a phrase longer than a line is split into lines of about the same length', () => {
  assert.deepEqual(wrapByPhrase('一二三四五六七八九十一二三四。', 6), ['一二三四五', '六七八九十', '一二三四。']);
});

test('no line starts with punctuation when a long phrase is split', () => {
  assert.deepEqual(wrapByPhrase('一二三四五六七八九十。', 5), ['一二三四五六', '七八九十。']);
});

test('a name is trimmed, loses repeated spaces and is cut at the length limit', () => {
  assert.equal(cleanName('  阿明  '), '阿明');
  assert.equal(cleanName('王 \n 小明'), '王 小明');
  assert.equal(Array.from(cleanName('一'.repeat(30))).length, MAX_NAME_LENGTH);
  assert.equal(cleanName(undefined), '');
});

test('a saved quote index is used only when it is a whole number within the quotes', () => {
  assert.equal(savedQuoteIndex('3', 5), 3);
  assert.equal(savedQuoteIndex('5', 5), null);
  assert.equal(savedQuoteIndex('-1', 5), null);
  assert.equal(savedQuoteIndex('1.5', 5), null);
  assert.equal(savedQuoteIndex(null, 5), null);
});

test('the stub turns by the angle the finger has swept around the corner it hangs from', () => {
  assert.equal(tearAngle([0, 0], [100, 0], [100, 0]), 0);
  assert.ok(Math.abs(tearAngle([0, 0], [100, 0], [100, 100]) - Math.PI / 4) < 1e-9);
});

test('the stub never turns backwards and stops at the widest angle', () => {
  assert.equal(tearAngle([0, 0], [100, 0], [100, -50]), 0);
  assert.equal(tearAngle([0, 0], [100, 0], [0, 100]), MAX_TEAR_ANGLE);
});

test('a small pull springs back and a clear pull tears the stub off', () => {
  assert.equal(tearsOff(0.1), false);
  assert.equal(tearsOff(0.5), true);
});


test('the daimoku card link carries the name, the quote and its source in a form the card site reads back', () => {
  const quote = { text: '對話，關鍵是要有勇氣與決斷。', source: '《新・人間革命》第21卷〈人性外交〉，約第 118 頁' };
  const url = new URL(daimokuCardUrl({ name: '王 小明&學長', quote }));
  assert.equal(url.origin + url.pathname, 'https://daimoku.twsokahan.org/');
  const params = new URLSearchParams(url.hash.slice(1));
  assert.equal(params.get('new'), '王 小明&學長');
  assert.equal(params.get('q'), quote.text);
  assert.equal(params.get('s'), quote.source);
});
