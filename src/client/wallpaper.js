import { el } from './dom.js';
import { cryptoRandomInt } from './lib/ichiban.mjs';
import { MAX_NAME_LENGTH, MAX_TEAR_ANGLE, QUOTE_LINE_CHARS, cleanName, daimokuCardUrl, savedQuoteIndex, tearAngle, tearsOff, wrapByPhrase } from './lib/wallpaper.mjs';

const TAP_SLOP = 6;
const SPRING_BACK_MS = 320;
const AUTO_TEAR_MS = 620;
const FALL_MS = 520;
const TEAR_VIBRATION_MS = 30;
const MORPH_NAME = 'wallpaper-card';
const SHOW_NAME = '人生劇場';
const IME_KEY_CODE = 229;

const data = JSON.parse(document.getElementById('wallpaper-data').textContent);
const app = document.getElementById('wallpaper-app');
const quoteKey = `wallpaper-quote:${data.activityId}`;
const nameKey = `wallpaper-name:${data.activityId}`;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

app.style.setProperty('--scene', `url("${data.scene}")`);

function readSaved(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}

function drawQuoteIndex() {
  const index = cryptoRandomInt(data.quotes.length);
  save(quoteKey, String(index));
  return index;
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

function showInvitation(quote, { reveal }) {
  const guest = el('b', { className: 'invitation-guest' });
  const lines = wrapByPhrase(quote.text, QUOTE_LINE_CHARS).map((line, i) => {
    const span = el('span', { textContent: line });
    span.style.setProperty('--line', String(i));
    return span;
  });
  const source = el('cite', { textContent: quote.source });
  source.style.setProperty('--line', String(lines.length));
  const ticket = el('article', { className: 'invitation' }, [
    el('header', {}, [el('span', { className: 'invitation-show', textContent: SHOW_NAME }), el('strong', { textContent: '招待券' })]),
    el('p', { className: 'invitation-to' }, [el('small', { textContent: '招待' }), guest]),
    el('blockquote', {}, [el('p', {}, lines), source]),
  ]);
  const input = el('input', {
    type: 'text',
    id: 'wallpaper-name',
    maxLength: MAX_NAME_LENGTH,
    placeholder: '寫他的名字',
    autocomplete: 'off',
    enterKeyHint: 'done',
    value: readSaved(nameKey) ?? '',
  });
  const go = el('a', { className: 'wallpaper-go', textContent: '領取題目卡' });
  const panel = el('div', { className: 'wallpaper-panel' }, [
    el('label', { htmlFor: 'wallpaper-name', textContent: '最近想鼓勵誰？把他的名字寫在招待券上，自己看得到就好。' }),
    input,
    go,
    el('p', { className: 'wallpaper-hint', textContent: '接下來為他唱題一萬遍，每唱五分鐘點亮一格。四十格都亮了，就去找他吧。' }),
  ]);
  const view = el('section', { className: reveal ? 'wallpaper-open is-revealing' : 'wallpaper-open' }, [el('div', { className: 'wallpaper-stage' }, [ticket]), panel]);

  function update() {
    const name = cleanName(input.value);
    guest.textContent = name;
    guest.style.setProperty('--chars', String(Math.max(4, Array.from(name).length)));
    ticket.setAttribute('aria-label', name ? `招待券，招待${name}。${quote.text}` : `招待券。${quote.text}`);
    if (name) {
      go.href = daimokuCardUrl({ name, quote });
      go.removeAttribute('aria-disabled');
    } else {
      go.removeAttribute('href');
      go.setAttribute('aria-disabled', 'true');
    }
  }

  input.addEventListener('input', () => {
    save(nameKey, input.value);
    update();
  });
  input.addEventListener('keydown', (event) => {
    const choosingCharacters = event.isComposing || event.keyCode === IME_KEY_CODE;
    if (event.key === 'Enter' && !choosingCharacters) input.blur();
  });
  go.addEventListener('click', () => {
    if (!go.href) input.focus();
  });
  update();

  return {
    ticket,
    mount() {
      app.replaceChildren(view);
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
    el('span', { className: 'wallpaper-ticket-show', textContent: SHOW_NAME }),
    el('strong', { textContent: '謝幕' }),
    el('span', { className: 'wallpaper-ticket-line', textContent: '今晚的一句話' }),
  ]);
  const ticket = el('div', { className: 'wallpaper-ticket' }, [body, glow, stub]);
  tearable(ticket, stub, glow, () => {
    const invitation = showInvitation(data.quotes[drawQuoteIndex()], { reveal: true });
    morph(body, () => {
      invitation.mount();
      return invitation.ticket;
    });
  });
  app.replaceChildren(
    el('section', { className: 'wallpaper-closed' }, [
      el('p', { className: 'wallpaper-lead', textContent: '今晚送你一句話。等主持人說「一起拆」。' }),
      ticket,
      el('p', { className: 'wallpaper-tear-hint', textContent: '按住票根往下撕，或點一下' }),
    ]),
  );
}

const savedIndex = savedQuoteIndex(readSaved(quoteKey), data.quotes.length);
if (savedIndex === null) showSealed();
else showInvitation(data.quotes[savedIndex], { reveal: false }).mount();
