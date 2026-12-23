import { el } from './dom.js';
import { cryptoRandomInt } from './lib/ichiban.mjs';
import { MAX_NAME_LENGTH, WALLPAPER_SIZE, QUOTE_TEXT_WIDTH, cleanName, quoteLayout, savedQuoteIndex } from './lib/wallpaper.mjs';

const COLOURS = Object.freeze({
  stageTop: '#8f1a1f',
  stageBottom: '#3d090c',
  beam: 'rgba(255, 214, 140, 0.13)',
  ticket: '#fbf0da',
  red: '#c1272d',
  gold: '#d9b25f',
  ink: '#2b1d14',
  footer: 'rgba(251, 240, 218, 0.6)',
});
const SERIF = '"Noto Serif TC", "Songti TC", "PMingLiU", serif';
const SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const TICKET = Object.freeze({ x: 130, width: 1030, radius: 28, centreY: 1720, notch: 34, padding: 104 });
const HEADER_TEXT = '人生劇場';
const ENCOURAGE_LABEL = '我想鼓勵';
const FOOTER_TEXT = '兄弟時光　twsokahan';
const NAME_FONT_SIZES = [104, 92, 80, 68, 58];
const REDRAW_DELAY_MS = 200;
const FILE_NAME = '人生劇場_今晚的一句話.png';

const data = JSON.parse(document.getElementById('wallpaper-data').textContent);
const app = document.getElementById('wallpaper-app');
const storageKey = `wallpaper-quote:${data.activityId}`;
const centreX = WALLPAPER_SIZE.width / 2;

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
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (chars.length - 1);
  let x = centreX - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((char, i) => {
    ctx.fillText(char, x, y);
    x += widths[i] + gap;
  });
  ctx.textAlign = 'center';
}

function nameFont(ctx, name) {
  const size =
    NAME_FONT_SIZES.find((candidate) => {
      ctx.font = `900 ${candidate}px ${SANS}`;
      return ctx.measureText(name).width <= QUOTE_TEXT_WIDTH;
    }) ?? NAME_FONT_SIZES.at(-1);
  return `900 ${size}px ${SANS}`;
}

function ticketParts(quote, name) {
  const { size, lines } = quoteLayout(quote.text);
  const lineHeight = Math.round(size * 1.55);
  const header = { height: 150 };
  const body = { height: lines.length * lineHeight + 150 };
  const stub = name ? { height: 400 } : { height: 0 };
  return { size, lines, lineHeight, header, body, stub, height: TICKET.padding + header.height + body.height + stub.height + (name ? 0 : 60) };
}

function drawTicket(ctx, quote, name) {
  const parts = ticketParts(quote, name);
  const top = Math.round(TICKET.centreY - parts.height / 2);
  const right = TICKET.x + TICKET.width;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = COLOURS.ticket;
  ctx.beginPath();
  ctx.roundRect(TICKET.x, top, TICKET.width, parts.height, TICKET.radius);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = COLOURS.red;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(TICKET.x + 26, top + 26, TICKET.width - 52, parts.height - 52, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let y = top + TICKET.padding + 44;
  ctx.fillStyle = COLOURS.red;
  ctx.font = `900 44px ${SANS}`;
  spacedText(ctx, HEADER_TEXT, y, 30);
  y += 44;
  ctx.fillStyle = COLOURS.gold;
  ctx.fillRect(centreX - 150, y, 300, 6);
  y = top + TICKET.padding + parts.header.height;

  ctx.fillStyle = COLOURS.ink;
  ctx.font = `700 ${parts.size}px ${SERIF}`;
  parts.lines.forEach((line, i) => {
    ctx.fillText(line, centreX, y + parts.size + i * parts.lineHeight);
  });
  y += parts.lines.length * parts.lineHeight + 80;
  ctx.fillStyle = COLOURS.red;
  ctx.font = `400 34px ${SANS}`;
  ctx.fillText(quote.source, centreX, y);

  if (name) {
    const tearY = top + TICKET.padding + parts.header.height + parts.body.height;
    ctx.save();
    ctx.setLineDash([22, 16]);
    ctx.strokeStyle = COLOURS.red;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(TICKET.x + TICKET.notch + 20, tearY);
    ctx.lineTo(right - TICKET.notch - 20, tearY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const x of [TICKET.x, right]) {
      ctx.beginPath();
      ctx.arc(x, tearY, TICKET.notch, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = COLOURS.red;
    ctx.font = `700 36px ${SANS}`;
    spacedText(ctx, ENCOURAGE_LABEL, tearY + 120, 14);
    ctx.fillStyle = COLOURS.ink;
    ctx.font = nameFont(ctx, name);
    ctx.fillText(name, centreX, tearY + 262);
  }

  ctx.fillStyle = COLOURS.footer;
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText(FOOTER_TEXT, centreX, top + parts.height + 86);
}

function drawStage(ctx) {
  const { width, height } = WALLPAPER_SIZE;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = COLOURS.beam;
  for (const [fromX, toLeft, toRight] of [
    [140, 380, 1180],
    [width - 140, 110, 910],
  ]) {
    ctx.beginPath();
    ctx.moveTo(fromX - 30, -40);
    ctx.lineTo(fromX + 30, -40);
    ctx.lineTo(toRight, height);
    ctx.lineTo(toLeft, height);
    ctx.closePath();
    ctx.fill();
  }
  const stage = ctx.createLinearGradient(0, 0, 0, height);
  stage.addColorStop(0, COLOURS.stageTop);
  stage.addColorStop(1, COLOURS.stageBottom);
  ctx.fillStyle = stage;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

async function loadFonts(quote, name) {
  if (!document.fonts?.load) return;
  const sansText = `${HEADER_TEXT}${ENCOURAGE_LABEL}${FOOTER_TEXT}${quote.source}${name}`;
  await Promise.allSettled([
    document.fonts.load(`700 80px "Noto Serif TC"`, quote.text),
    document.fonts.load(`900 80px "Noto Sans TC"`, sansText),
    document.fonts.load(`700 80px "Noto Sans TC"`, sansText),
    document.fonts.load(`400 80px "Noto Sans TC"`, sansText),
  ]);
}

async function wallpaperBlob(quote, name) {
  await loadFonts(quote, name);
  const canvas = Object.assign(document.createElement('canvas'), WALLPAPER_SIZE);
  const ctx = canvas.getContext('2d');
  drawTicket(ctx, quote, name);
  drawStage(ctx);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

async function saveImage(blob, url) {
  const file = new File([blob], FILE_NAME, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  el('a', { href: url, download: FILE_NAME }).click();
}

function showWallpaper(quote, { reveal }) {
  let current = null;
  let redrawTimer;
  let latestRequest = 0;

  const image = el('img', { className: 'wallpaper-preview', alt: `卡片：${quote.text}`, width: WALLPAPER_SIZE.width, height: WALLPAPER_SIZE.height });
  const save = el('button', { type: 'button', className: 'wallpaper-save', textContent: '下載圖片', disabled: true });
  const input = el('input', {
    type: 'text',
    id: 'wallpaper-name',
    maxLength: MAX_NAME_LENGTH,
    placeholder: '寫他的名字',
    autocomplete: 'off',
    enterKeyHint: 'done',
  });

  async function redraw() {
    const request = ++latestRequest;
    const blob = await wallpaperBlob(quote, cleanName(input.value));
    if (request !== latestRequest || !blob) return;
    if (current) URL.revokeObjectURL(current.url);
    current = { blob, url: URL.createObjectURL(blob) };
    image.src = current.url;
    save.disabled = false;
  }

  input.addEventListener('input', () => {
    clearTimeout(redrawTimer);
    redrawTimer = setTimeout(redraw, REDRAW_DELAY_MS);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur();
  });
  save.addEventListener('click', () => current && saveImage(current.blob, current.url));

  app.replaceChildren(
    el('section', { className: reveal ? 'wallpaper-open is-revealing' : 'wallpaper-open' }, [
      el('h1', { textContent: data.title }),
      el('div', { className: 'wallpaper-name' }, [
        el('label', { htmlFor: 'wallpaper-name', textContent: '最近想鼓勵誰？寫在卡片上，自己看得到就好。' }),
        input,
        el('small', { textContent: '可以不填。名字只留在你的手機，不會上傳。' }),
      ]),
      el('figure', { className: 'wallpaper-frame' }, [image]),
      save,
      el('p', { className: 'wallpaper-hint', textContent: '也可以長按上面的圖儲存。下載後，可以把它設成手機桌布，提醒自己要關心這個同學。' }),
    ]),
  );
  redraw();
}

function showSealed() {
  const open = el('button', { type: 'button', className: 'wallpaper-sealed' }, [
    el('span', { className: 'wallpaper-sealed-show', textContent: HEADER_TEXT }),
    el('strong', { textContent: '謝幕' }),
    el('span', { className: 'wallpaper-sealed-line', textContent: '今晚的一句話' }),
    el('span', { className: 'wallpaper-sealed-tear', textContent: '點一下拆開' }),
  ]);
  open.addEventListener('click', () => showWallpaper(data.quotes[drawQuoteIndex()], { reveal: true }));
  app.replaceChildren(
    el('section', { className: 'wallpaper-closed' }, [
      el('p', { className: 'wallpaper-lead', textContent: '今晚送你一句話。等主持人說「一起拆」再點。' }),
      open,
    ]),
  );
}

const savedIndex = readSavedIndex();
if (savedIndex === null) showSealed();
else showWallpaper(data.quotes[savedIndex], { reveal: false });
