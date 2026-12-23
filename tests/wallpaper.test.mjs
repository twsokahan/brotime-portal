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

import { MAX_TEAR_ANGLE, lanternLight, nameColumns, staggeredReveal, tearAngle, tearsOff } from '../src/lib/wallpaper.mjs';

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

test('the lantern catches, dips once and then settles fully lit', () => {
  assert.equal(lanternLight(0), 0);
  assert.equal(lanternLight(1), 1);
  assert.equal(lanternLight(5), 1);
  assert.ok(lanternLight(0.22) > lanternLight(0.36));
  assert.ok(lanternLight(0.36) < lanternLight(0.6));
});

test('quote lines rise one after another', () => {
  const timing = { start: 100, each: 200, stagger: 50 };
  assert.equal(staggeredReveal(100, 0, timing), 0);
  assert.equal(staggeredReveal(300, 0, timing), 1);
  assert.equal(staggeredReveal(140, 1, timing), 0);
  assert.ok(staggeredReveal(250, 1, timing) > 0 && staggeredReveal(250, 1, timing) < 1);
});

test('a short name is one column and a longer one is two, read right to left', () => {
  assert.deepEqual(nameColumns(''), []);
  assert.deepEqual(nameColumns('王小明'), [['王', '小', '明']]);
  assert.deepEqual(nameColumns('陳建宏學長'), [['陳', '建', '宏'], ['學', '長']]);
});
