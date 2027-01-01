// The full-screen loading screen while the Petros AI API is running.
//
// The API modules mark the moment a call starts and the moment it answers:
// `beginLoading()` raises the screen and returns the release that takes it
// down again. Overlapping calls are counted, so a search that asks the API
// twice keeps one screen and it closes when the last answer has arrived. A
// short linger keeps back-to-back calls as one screen instead of a flicker.
//
// The film fills the viewport with the whole picture over its own blurred
// light, so a phone held upright still shows all of it. Its styles travel with
// this module, so every page that imports it gets the same screen.

export const LOADING_GIF = new URL('../../loading.gif', import.meta.url).href;

const STYLE_ID = 'api-loading-style';
const LINGER_MS = 140;
const FADE_MS = 260;

let screen = null;
let active = 0;
let hideTimer = 0;
let removeTimer = 0;

const STYLES = `
.api-loading {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: #02070d;
  opacity: 1;
  transition: opacity 0.24s ease;
}
.api-loading[data-state="off"] {
  opacity: 0;
  pointer-events: none;
}
.api-loading-glow,
.api-loading-gif {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.api-loading-glow {
  object-fit: cover;
  filter: blur(24px) brightness(0.55) saturate(1.15);
  transform: scale(1.12);
}
.api-loading-gif {
  object-fit: contain;
}
body[data-loading="1"] {
  cursor: progress;
}
@media (prefers-reduced-motion: reduce) {
  .api-loading { transition-duration: 1ms; }
}
`;

function ensureStyle() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLES;
  document.head.appendChild(style);
}

function mount() {
  if (screen) return screen;
  if (typeof document === 'undefined' || !document.body) return null;
  ensureStyle();
  screen = document.createElement('div');
  screen.className = 'api-loading';
  screen.hidden = true;
  screen.setAttribute('role', 'status');
  screen.setAttribute('aria-live', 'polite');
  screen.setAttribute('aria-label', 'Loading');
  const glow = document.createElement('img');
  glow.className = 'api-loading-glow';
  glow.alt = '';
  glow.setAttribute('aria-hidden', 'true');
  const film = document.createElement('img');
  film.className = 'api-loading-gif';
  film.alt = '';
  film.setAttribute('aria-hidden', 'true');
  glow.src = LOADING_GIF;
  film.src = LOADING_GIF;
  screen.append(glow, film);
  document.body.appendChild(screen);
  return screen;
}

export function isLoading() {
  return active > 0;
}

// Raises the screen; call the returned function when the call is finished.
export function beginLoading() {
  const node = mount();
  if (!node) return () => {};
  active += 1;
  clearTimeout(hideTimer);
  clearTimeout(removeTimer);
  node.hidden = false;
  node.dataset.state = 'on';
  node.setAttribute('aria-hidden', 'false');
  if (document.body) document.body.dataset.loading = '1';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    active = Math.max(0, active - 1);
    if (active > 0) return;
    hideTimer = setTimeout(() => {
      if (active > 0) return;
      node.dataset.state = 'off';
      node.setAttribute('aria-hidden', 'true');
      if (document.body) document.body.dataset.loading = '0';
      removeTimer = setTimeout(() => {
        if (active === 0) node.hidden = true;
      }, FADE_MS);
    }, LINGER_MS);
  };
}

// Runs an async task with the screen up and takes it down whether the task
// answered or failed.
export function withLoading(task) {
  const release = beginLoading();
  try {
    return Promise.resolve(task()).finally(release);
  } catch (error) {
    release();
    return Promise.reject(error);
  }
}
