// Full-screen loading screen shown while a Petros API call is running.
//
// Every API helper of the app wraps its request in `apiFetch`, which raises
// this screen the moment the request starts and takes it down when the answer
// is in — or when it failed. Overlapping requests are counted, so a search
// that asks the Petros AI more than once keeps one screen, and the close waits
// a beat so back-to-back requests do not make the film flicker.
//
// The film fills the viewport with the whole picture over its own blurred
// light, so a phone held upright still shows all of it. Its styles travel with
// this module, so the screen is whole wherever it is imported.

import loadingGif from '../assets/images/loading.gif';

const STYLE_ID = 'api-loading-style';
const LINGER_MS = 140;
const FADE_MS = 260;

let screen: HTMLDivElement | null = null;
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
.api-loading[hidden] {
  display: none !important;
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

function ensureStyle(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLES;
  document.head.appendChild(style);
}

function mount(): HTMLDivElement | null {
  if (screen) return screen;
  if (typeof document === 'undefined' || !document.body) return null;
  ensureStyle();
  const root = document.createElement('div');
  root.id = 'api-loading';
  root.className = 'api-loading';
  root.hidden = true;
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');
  root.setAttribute('aria-label', 'Loading');
  const glow = document.createElement('img');
  glow.className = 'api-loading-glow';
  glow.alt = '';
  glow.setAttribute('aria-hidden', 'true');
  const film = document.createElement('img');
  film.className = 'api-loading-gif';
  film.alt = '';
  film.setAttribute('aria-hidden', 'true');
  glow.src = loadingGif;
  film.src = loadingGif;
  root.append(glow, film);
  document.body.appendChild(root);
  screen = root;
  return root;
}

export function isLoading(): boolean {
  return active > 0;
}

// Raises the screen; call the returned function when the call is finished.
export function beginLoading(): () => void {
  const node = mount();
  if (!node) return () => {};
  active += 1;
  window.clearTimeout(hideTimer);
  window.clearTimeout(removeTimer);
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
    hideTimer = window.setTimeout(() => {
      if (active > 0) return;
      node.dataset.state = 'off';
      node.setAttribute('aria-hidden', 'true');
      if (document.body) document.body.dataset.loading = '0';
      removeTimer = window.setTimeout(() => {
        if (active === 0) node.hidden = true;
      }, FADE_MS);
    }, LINGER_MS);
  };
}

// Runs an async task with the screen up and takes it down whether the task
// answered or failed.
export async function withLoading<T>(task: () => Promise<T>): Promise<T> {
  const release = beginLoading();
  try {
    return await task();
  } finally {
    release();
  }
}

// The call to use instead of fetch in the API helpers: the same fetch, with
// the loading screen up while it is in flight.
export function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return withLoading(() => fetch(input, init));
}
