import {
  buildCoverQuery,
  getCachedCover,
  pickArtwork,
  pickTvmazeImage,
  pickWikipediaThumbnail,
  providerFor,
  saveCachedCover,
  tvmazeSearchUrl,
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
    const name = `__petrosCover${Date.now().toString(36)}${jsonpCounter}`;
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

async function fetchJson(url) {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT) : 0;
  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

async function fetchFromItunes(item) {
  const query = buildCoverQuery(item);
  if (!query) return null;
  const params = new URLSearchParams({
    term: query.term,
    media: query.media,
    entity: query.entity,
    limit: '8'
  });
  const payload = await jsonp(`https://itunes.apple.com/search?${params.toString()}`);
  const url = pickArtwork(payload, item);
  return url ? { url, source: 'itunes' } : null;
}

async function fetchFromWikipedia(item) {
  const url = wikipediaSearchUrl(item);
  if (!url) return null;
  const payload = await fetchJson(url);
  const image = pickWikipediaThumbnail(payload);
  return image ? { url: image, source: 'wikipedia' } : null;
}

async function fetchFromTvmaze(item) {
  const url = tvmazeSearchUrl(item);
  if (!url) return null;
  const payload = await fetchJson(url);
  const image = pickTvmazeImage(payload);
  return image ? { url: image, source: 'tvmaze' } : null;
}

async function lookup(item) {
  const provider = providerFor(item);
  if (provider === 'itunes') {
    try {
      return await fetchFromItunes(item);
    } catch {
      return null;
    }
  }
  if (provider === 'tvmaze') {
    const tvmaze = await fetchFromTvmaze(item);
    if (tvmaze) return tvmaze;
    return fetchFromWikipedia(item);
  }
  if (provider === 'wikipedia') return fetchFromWikipedia(item);
  return null;
}

export function resolveCover(item) {
  if (!item || !item.id) return Promise.resolve(null);
  const cached = getCachedCover(cache, item.id);
  if (cached) return Promise.resolve(cached);
  if (pending.has(item.id)) return pending.get(item.id);

  const task = lookup(item)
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

export function upgradeCover(host, item) {
  if (!host || !item) return Promise.resolve(null);
  const state = host.dataset.coverState;
  if (state === 'ready' || state === 'loading') return Promise.resolve(null);
  host.dataset.coverState = 'loading';
  return resolveCover(item)
    .then((url) => {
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
      });
    })
    .catch(() => {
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
  upgradeCover(host, item);
}
