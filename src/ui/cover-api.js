import {
  buildCoverQuery,
  getCachedCover,
  pickArtwork,
  pickWikipediaThumbnail,
  saveCachedCover,
  wikipediaSearchUrl
} from '../core/cover-provider.js';
import { paintCover } from './covers.js';

const STORAGE_KEY = 'petros-art.covers.v1';
const REQUEST_TIMEOUT = 6500;

const pending = new Map();
let cache = loadCache();
let jsonpCounter = 0;

function loadCache() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw || 'null');
    if (parsed && typeof parsed === 'object' && parsed.items && typeof parsed.items === 'object') return parsed;
  } catch {
    /* storage blocked or corrupt: covers simply load again */
  }
  return { items: {} };
}

function persistCache() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full: keep the in-memory cache for this session */
  }
}

function jsonp(url) {
  return new Promise((resolve, reject) => {
    jsonpCounter += 1;
    const name = `__petrosCover${jsonpCounter}`;
    const script = document.createElement('script');
    let done = false;
    const timer = window.setTimeout(() => finish(false), REQUEST_TIMEOUT);

    function finish(ok, data) {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try {
        delete window[name];
      } catch {
        window[name] = undefined;
      }
      script.remove();
      if (ok) resolve(data);
      else reject(new Error('cover request failed'));
    }

    window[name] = (data) => finish(true, data);
    script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${name}`;
    script.async = true;
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  });
}

async function fetchFromItunes(query, item) {
  const params = new URLSearchParams({
    term: query.term,
    media: query.media,
    entity: query.entity,
    limit: '8'
  });
  const payload = await jsonp(`https://itunes.apple.com/search?${params.toString()}`);
  return pickArtwork(payload, item);
}

async function fetchFromWikipedia(item) {
  const url = wikipediaSearchUrl(item);
  if (!url || typeof fetch !== 'function') return null;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT) : 0;
  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) return null;
    const payload = await response.json();
    return pickWikipediaThumbnail(payload);
  } catch {
    return null;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export function resolveCover(item) {
  if (!item || !item.id) return Promise.resolve(null);
  const cached = getCachedCover(cache, item.id);
  if (cached) return Promise.resolve(cached);
  if (pending.has(item.id)) return pending.get(item.id);

  const query = buildCoverQuery(item);
  if (!query) return Promise.resolve(null);

  const task = fetchFromItunes(query, item)
    .then((url) => (url ? { url, source: 'itunes' } : null))
    .catch(() => null)
    .then((found) => {
      if (found) return found;
      return fetchFromWikipedia(item).then((url) => (url ? { url, source: 'wikipedia' } : null));
    })
    .then((found) => {
      if (!found) return null;
      saveCachedCover(cache, item.id, found.url, found.source);
      persistCache();
      return found.url;
    })
    .catch(() => null);

  pending.set(item.id, task);
  return task;
}

export function upgradeCover(host, item, { ratio = 'poster' } = {}) {
  if (!host || !item) return Promise.resolve(null);
  if (host.dataset.coverState === 'ready' || host.dataset.coverState === 'loading') return Promise.resolve(null);
  host.dataset.coverState = 'loading';
  return resolveCover(item).then((url) => {
    if (!url) {
      host.dataset.coverState = 'fallback';
      return null;
    }
    return new Promise((resolve) => {
      const image = new Image();
      image.className = 'cover-img';
      image.alt = '';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.onload = () => {
        host.replaceChildren(image);
        host.classList.add('has-photo');
        host.dataset.coverState = 'ready';
        resolve(url);
      };
      image.onerror = () => {
        host.dataset.coverState = 'fallback';
        resolve(null);
      };
      image.src = url;
      void ratio;
    });
  }).catch(() => {
    host.dataset.coverState = 'fallback';
    return null;
  });
}

export function mountCover(host, item, options = {}) {
  if (!host || !item) return;
  const state = host.dataset.coverState;
  if (host.dataset.coverRequested === item.id && (state === 'ready' || state === 'loading')) return;
  host.dataset.coverRequested = item.id;
  host.dataset.coverState = 'idle';
  host.classList.remove('has-photo');
  paintCover(host, item, options);
  upgradeCover(host, item, options);
}
