import { el } from './dom.js';
import { cryptoRandomInt } from './lib/ichiban.mjs';
import {
  MAX_NAME_LENGTH,
  MAX_TEAR_ANGLE,
  WALLPAPER_SIZE,
  cleanName,
  lanternLight,
  nameColumns,
  quoteLayout,
  savedQuoteIndex,
  staggeredReveal,
  tearAngle,
  tearsOff,
} from './lib/wallpaper.mjs';

const SERIF = '"Noto Serif TC", "Songti TC", "PMingLiU", serif';
const SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const COLOURS = Object.freeze({
  quote: '#fbf0da',
  source: '#e2bd6e',
  footer: 'rgba(251, 240, 218, 0.45)',
  ink: 'rgba(26, 9, 6, 0.9)',
  night: '6, 5, 14',
  glow: '255, 132, 60',
});
const UNLIT_DARKNESS = 0.86;
const GLOW_STRENGTH = 0.22;
const QUOTE_WIDTH = 1010;
const NAME_SHARE = Object.freeze({ width: 0.6, height: 0.66 });
const NAME_PITCH = 1.06;
const MAX_NAME_FONT = 250;
const FOOTER_TEXT = '人生劇場　兄弟時光　twsokahan';
const FILE_NAME = '人生劇場_今晚的一句話.jpg';
const JPEG_QUALITY = 0.92;
const TAP_SLOP = 6;
const SPRING_BACK_MS = 320;
const AUTO_TEAR_MS = 620;
const FALL_MS = 520;
const TEAR_VIBRATION_MS = 30;
const LIGHT_MS = 1700;
const QUOTE_TIMING = Object.freeze({ start: 900, each: 700, stagger: 190 });
const MORPH_NAME = 'wallpaper-card';

const data = JSON.parse(document.getElementById('wallpaper-data').textContent);
const app = document.getElementById('wallpaper-app');
const storageKey = `wallpaper-quote:${data.activityId}`;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const { lantern, quoteTop } = data.scene;
const centreX = WALLPAPER_SIZE.width / 2;

const scene = new Image();
scene.src = data.scene.url;
const sceneReady = scene.decode().catch(() => {});

function readSavedIndex() {
  try {
    return savedQuoteIndex(sessionStorage.getItem(storageKey), data.quotes.length);
  } catch {
    return null;
  }
}

function drawQuoteIndex() {
  const index = cryptoRandomInt(data.quotes.length);
  try {
    sessionStorage.setItem(storageKey, String(index));
  } catch {}
  return index;
}

function spacedText(ctx, text, y, gap) {
  const chars = Array.from(text);
  const widths = chars.map((char) => ctx.measureText(char).width);
  let x = centreX - (widths.reduce((sum, width) => sum + width, 0) + gap * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((char, i) => {
    ctx.fillText(char, x, y);
    x += widths[i] + gap;
  });
  ctx.textAlign = 'center';
}

function paintName(ctx, name, light) {
  const columns = nameColumns(name);
  if (!columns.length) return;
  const room = { width: lantern.width * NAME_SHARE.width, height: (lantern.bottom - lantern.top) * NAME_SHARE.height };
  const longest = Math.max(...columns.map((column) => column.length));
  const size = Math.min(MAX_NAME_FONT, room.width / columns.length / NAME_PITCH, room.height / longest / NAME_PITCH);
  const pitch = size * NAME_PITCH;
  const middleY = (lantern.top + lantern.bottom) / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.35 + 0.65 * light;
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `900 ${size}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  columns.forEach((column, i) => {
    const x = lantern.centreX + ((columns.length - 1) / 2 - i) * pitch;
    const top = middleY - (column.length * pitch) / 2;
    column.forEach((char, row) => ctx.fillText(char, x, top + (row + 0.5) * pitch));
  });
  ctx.restore();
}

function paintQuote(ctx, quote, revealOf) {
  const { size, lines } = quoteLayout(quote.text, { width: QUOTE_WIDTH });
  const lineHeight = Math.round(size * 1.6);
  const { width, height } = WALLPAPER_SIZE;
  const shade = ctx.createLinearGradient(0, quoteTop - 160, 0, height);
  shade.addColorStop(0, `rgba(${COLOURS.night}, 0)`);
  shade.addColorStop(0.35, `rgba(${COLOURS.night}, 0.5)`);
  shade.addColorStop(1, `rgba(${COLOURS.night}, 0.62)`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, quoteTop - 160, width, height - quoteTop + 160);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const rise = (reveal) => (1 - reveal) * 36;
  lines.forEach((line, i) => {
    const reveal = revealOf(i);
    ctx.globalAlpha = reveal;
    ctx.fillStyle = COLOURS.quote;
    ctx.font = `700 ${size}px ${SERIF}`;
    ctx.fillText(line, centreX, quoteTop + size + i * lineHeight + rise(reveal));
  });
  const closing = revealOf(lines.length);
  const below = quoteTop + lines.length * lineHeight;
  ctx.globalAlpha = closing;
  ctx.fillStyle = COLOURS.source;
  ctx.font = `400 32px ${SANS}`;
  ctx.fillText(quote.source, centreX, below + 76 + rise(closing));
  ctx.fillStyle = COLOURS.footer;
  ctx.font = `700 24px ${SANS}`;
  spacedText(ctx, FOOTER_TEXT, below + 140 + rise(closing), 6);
  ctx.globalAlpha = 1;
}

function paint(ctx, pixelWidth, { quote, name, light, revealOf }) {
  const { width, height } = WALLPAPER_SIZE;
  const scale = pixelWidth / width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (scene.complete && scene.naturalWidth) ctx.drawImage(scene, 0, 0, width, height);
  else {
    ctx.fillStyle = `rgb(${COLOURS.night})`;
    ctx.fillRect(0, 0, width, height);
  }
  paintName(ctx, name, light);
  ctx.fillStyle = `rgba(${COLOURS.night}, ${UNLIT_DARKNESS * (1 - light)})`;
  ctx.fillRect(0, 0, width, height);
  const middleY = (lantern.top + lantern.bottom) / 2;
  const radius = lantern.width * 2.6;
  const glow = ctx.createRadialGradient(lantern.centreX, middleY, 0, lantern.centreX, middleY, radius);
  glow.addColorStop(0, `rgba(${COLOURS.glow}, ${GLOW_STRENGTH * light})`);
  glow.addColorStop(1, `rgba(${COLOURS.glow}, 0)`);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(lantern.centreX - radius, middleY - radius, radius * 2, radius * 2);
  ctx.restore();
  paintQuote(ctx, quote, revealOf);
}

const SETTLED = Object.freeze({ light: 1, revealOf: () => 1 });

function loadFonts(quote, name) {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.allSettled([
    document.fonts.load(`700 80px "Noto Serif TC"`, quote.text),
    document.fonts.load(`900 80px "Noto Serif TC"`, name || '謝幕'),
    document.fonts.load(`700 80px "Noto Sans TC"`, FOOTER_TEXT),
    document.fonts.load(`400 80px "Noto Sans TC"`, quote.source),
  ]);
}

async function exportBlob(quote, name) {
  await Promise.all([sceneReady, loadFonts(quote, name)]);
  const canvas = Object.assign(document.createElement('canvas'), WALLPAPER_SIZE);
  paint(canvas.getContext('2d'), WALLPAPER_SIZE.width, { quote, name, ...SETTLED });
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
}

async function saveImage(blob) {
  const file = new File([blob], FILE_NAME, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: FILE_NAME }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function morph(from, render) {
  if (!document.startViewTransition || reducedMotion.matches) {
    render();
    return Promise.resolve();
  }
  from.style.viewTransitionName = MORPH_NAME;
  let to = null;
  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    to = render();
    to.style.viewTransitionName = MORPH_NAME;
  });
  return transition.finished.catch(() => {}).finally(() => {
    if (to) to.style.viewTransitionName = '';
  });
}

function showCard(quote, { lightUp }) {
  const canvas = el('canvas', { className: 'wallpaper-canvas' });
  canvas.setAttribute('role', 'img');
  const frame = el('div', { className: 'wallpaper-frame' }, [canvas]);
  const input = el('input', {
    type: 'text',
    id: 'wallpaper-name',
    maxLength: MAX_NAME_LENGTH,
    placeholder: '寫他的名字',
    autocomplete: 'off',
    enterKeyHint: 'done',
  });
  const save = el('button', { type: 'button', className: 'wallpaper-save', textContent: '下載圖片' });
  const panel = el('div', { className: lightUp ? 'wallpaper-panel is-waiting' : 'wallpaper-panel' }, [
    el('label', { htmlFor: 'wallpaper-name', textContent: '最近想鼓勵誰？寫在燈上，自己看得到就好。' }),
    input,
    el('small', { textContent: '可以不填。名字只留在你的手機，不會上傳。' }),
    save,
    el('p', { className: 'wallpaper-hint', textContent: '下載後，也可以把它設成手機桌布，提醒自己要關心這個同學。' }),
  ]);
  const view = el('section', { className: 'wallpaper-open' }, [frame, panel]);
  const ctx = canvas.getContext('2d');
  let state = lightUp && !reducedMotion.matches ? { light: 0, revealOf: () => 0 } : SETTLED;

  const name = () => cleanName(input.value);
  function render() {
    const pixelWidth = Math.min(WALLPAPER_SIZE.width, Math.round((frame.clientWidth || 300) * (devicePixelRatio || 1)));
    const pixelHeight = Math.round((pixelWidth * WALLPAPER_SIZE.height) / WALLPAPER_SIZE.width);
    if (canvas.width !== pixelWidth) Object.assign(canvas, { width: pixelWidth, height: pixelHeight });
    paint(ctx, pixelWidth, { quote, name: name(), ...state });
    canvas.setAttribute('aria-label', name() ? `提燈上寫著${name()}。${quote.text}` : quote.text);
  }

  function playLightUp() {
    const lineCount = quoteLayout(quote.text, { width: QUOTE_WIDTH }).lines.length;
    const total = Math.max(LIGHT_MS, QUOTE_TIMING.start + QUOTE_TIMING.each + QUOTE_TIMING.stagger * lineCount);
    const began = performance.now();
    function frameAt(now) {
      const elapsed = now - began;
      state = { light: lanternLight(elapsed / LIGHT_MS), revealOf: (i) => staggeredReveal(elapsed, i, QUOTE_TIMING) };
      render();
      if (elapsed >= LIGHT_MS) panel.classList.remove('is-waiting');
      if (elapsed < total) requestAnimationFrame(frameAt);
      else {
        state = SETTLED;
        render();
      }
    }
    requestAnimationFrame(frameAt);
  }

  input.addEventListener('input', () => {
    render();
    loadFonts(quote, name()).then(render);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur();
  });
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const blob = await exportBlob(quote, name());
      if (blob) await saveImage(blob);
    } finally {
      save.disabled = false;
    }
  });
  addEventListener('resize', render);
  Promise.all([sceneReady, loadFonts(quote, '')]).then(render);

  return {
    frame,
    mount() {
      app.replaceChildren(view);
      render();
    },
    start() {
      if (state === SETTLED) panel.classList.remove('is-waiting');
      else Promise.all([sceneReady, loadFonts(quote, '')]).then(playLightUp);
    },
  };
}

function tearable(ticket, stub, glow, onTorn) {
  let drag = null;
  let angle = 0;
  let busy = false;
  let draggedThisPress = false;

  function pose(next) {
    angle = next;
    const share = angle / MAX_TEAR_ANGLE;
    stub.style.transform = `rotate(${angle}rad)`;
    glow.style.opacity = String(Math.min(1, share * 2.4));
    ticket.style.setProperty('--lift', `${-share * 10}px`);
  }

  function animate(from, to, ms, ease, then) {
    busy = true;
    const began = performance.now();
    function step(now) {
      const progress = Math.min(1, (now - began) / ms);
      pose(from + (to - from) * ease(progress));
      if (progress < 1) return requestAnimationFrame(step);
      busy = false;
      then?.();
    }
    requestAnimationFrame(step);
  }

  function fall() {
    busy = true;
    navigator.vibrate?.(TEAR_VIBRATION_MS);
    ticket.classList.add('is-torn');
    if (reducedMotion.matches || !stub.animate) return onTorn();
    stub.animate(
      [
        { transform: `rotate(${angle}rad)`, opacity: 1 },
        { transform: `translate(-8%, 150%) rotate(${angle + 0.9}rad)`, opacity: 0 },
      ],
      { duration: FALL_MS, easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)', fill: 'forwards' },
    );
    setTimeout(onTorn, FALL_MS);
  }

  const springBack = () => animate(angle, 0, SPRING_BACK_MS, (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);
  const autoTear = () => animate(angle, MAX_TEAR_ANGLE * 0.8, AUTO_TEAR_MS, (t) => t * t * (3 - 2 * t), fall);

  stub.addEventListener('pointerdown', (event) => {
    if (busy) return;
    const { left, top } = stub.getBoundingClientRect();
    drag = { pivot: [left, top], grab: [event.clientX, event.clientY], moved: false };
    draggedThisPress = false;
    stub.setPointerCapture?.(event.pointerId);
  });
  stub.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const pointer = [event.clientX, event.clientY];
    if (Math.hypot(pointer[0] - drag.grab[0], pointer[1] - drag.grab[1]) > TAP_SLOP) drag.moved = true;
    if (drag.moved) pose(tearAngle(drag.pivot, drag.grab, pointer));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    stub.addEventListener(type, () => {
      if (!drag) return;
      draggedThisPress = drag.moved;
      drag = null;
      if (!draggedThisPress) return;
      if (tearsOff(angle)) fall();
      else springBack();
    });
  }
  stub.addEventListener('click', () => {
    if (busy || draggedThisPress) return;
    autoTear();
  });
}

function showSealed() {
  const stub = el('button', { type: 'button', className: 'wallpaper-stub' }, [
    el('span', { className: 'wallpaper-stub-seat' }, [el('small', { textContent: '座位' }), el('b', { textContent: '兄弟席' })]),
    el('span', { className: 'wallpaper-stub-seat' }, [el('small', { textContent: '場次' }), el('b', { textContent: '今晚' })]),
  ]);
  stub.setAttribute('aria-label', '撕開票根，看今晚的一句話');
  const glow = el('div', { className: 'wallpaper-ticket-glow' });
  const body = el('div', { className: 'wallpaper-ticket-body' }, [
    el('span', { className: 'wallpaper-ticket-show', textContent: '人生劇場' }),
    el('strong', { textContent: '謝幕' }),
    el('span', { className: 'wallpaper-ticket-line', textContent: '今晚的一句話' }),
  ]);
  const ticket = el('div', { className: 'wallpaper-ticket' }, [body, glow, stub]);
  tearable(ticket, stub, glow, () => {
    const card = showCard(data.quotes[drawQuoteIndex()], { lightUp: true });
    morph(body, () => {
      card.mount();
      return card.frame;
    }).then(card.start);
  });
  app.replaceChildren(
    el('section', { className: 'wallpaper-closed' }, [
      el('p', { className: 'wallpaper-lead', textContent: '今晚送你一句話。等主持人說「一起拆」。' }),
      ticket,
      el('p', { className: 'wallpaper-tear-hint', textContent: '按住票根往下撕，或點一下' }),
    ]),
  );
}

const savedIndex = readSavedIndex();
if (savedIndex === null) showSealed();
else {
  const card = showCard(data.quotes[savedIndex], { lightUp: false });
  card.mount();
  card.start();
}
