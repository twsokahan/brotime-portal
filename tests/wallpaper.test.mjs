import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NAME_LENGTH, cleanName, quoteLayout, savedQuoteIndex, wrapByPhrase } from '../src/lib/wallpaper.mjs';

test('a short quote stays on one line at the larger size', () => {
  assert.deepEqual(quoteLayout('要真心誠意重視一個人。'), { size: 80, lines: ['要真心誠意重視一個人。'] });
});

test('a quote breaks after its punctuation, never in the middle of a phrase that fits', () => {
  assert.deepEqual(quoteLayout('對話，關鍵是要有勇氣與決斷。').lines, ['對話，', '關鍵是要有勇氣與決斷。']);
  assert.deepEqual(quoteLayout('要如同澆水施肥，幼苗才能茁壯成長一般，竭盡誠摯，友誼才能發展。'), {
    size: 80,
    lines: ['要如同澆水施肥，', '幼苗才能茁壯成長一般，', '竭盡誠摯，', '友誼才能發展。'],
  });
});

test('a quote whose longest phrase does not fit the larger size uses the smaller one', () => {
  assert.deepEqual(quoteLayout('任何事都少不了勞苦、困難，不要嘆氣，要快樂地挑戰，這就是打開幸福之路的要訣。'), {
    size: 68,
    lines: ['任何事都少不了勞苦、困難，', '不要嘆氣，要快樂地挑戰，', '這就是打開幸福之路的要訣。'],
  });
  assert.deepEqual(quoteLayout('不論多麼忙，只要有想與人見面的一念，就一定能擠出時間。'), {
    size: 68,
    lines: ['不論多麼忙，', '只要有想與人見面的一念，', '就一定能擠出時間。'],
  });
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
