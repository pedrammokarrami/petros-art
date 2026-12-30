/*
 * Staggered spatial entrance, driven by the Web Animations API from
 * data/motion.json (single source of truth — no timing lives in CSS).
 *
 *   0ms  –  350ms  canvas opens, ambient lighting comes up
 * 120ms  –  480ms  brand header arrives (translateY(-12px) → 0 + fade)
 * 220ms  –  560ms  capsule search opens horizontally, arrow button fades in
 * 300ms  –  760ms  hero settles with a soft reverse zoom (scale 0.96 → 1)
 * 420ms  –  820ms  Arena strip slides in from the left
 * 520ms  –  980ms  Movies & Anime, Search & AI Clusters, Music & Waveform spring in
 * 680ms  – 1120ms  Podcasts & Downloads and Explore All Media complete the page
 * after settle.at (1180ms) every animation is cancelled: on-demand rendering.
 *
 * The entrance runs on every visit (page load, back/forward cache restore, and when
 * the tab returns after being hidden), and again on demand via PetrosArt.replayEntrance().
 * prefers-reduced-motion swaps the moves for a short fade.
 */

const BEATS = {
  header: { selector: '[data-card="header"]', move: ['translateY(-12px)', 'translateY(0)'], opacity: 0 },
  search: { selector: '.search-shell', origin: 'left center', move: ['scaleX(0.62)', 'scaleX(1)'], opacity: 0 },
  hero: { selector: '[data-card="hero"]', move: ['scale(0.96)', 'scale(1)'], opacity: 0.6 },
  arena: { selector: '[data-card="arena"]', move: ['translateX(-56px)', 'translateX(0)'], opacity: 0 },
  movies: { selector: '[data-card="movies"]', move: ['translateY(18px)', 'translateY(0)'], opacity: 0 },
  clusters: { selector: '[data-card="clusters"]', move: ['translateY(18px)', 'translateY(0)'], opacity: 0 },
  music: { selector: '[data-card="music"]', move: ['translateY(18px)', 'translateY(0)'], opacity: 0 },
  downloads: { selector: '[data-card="downloads"]', move: ['translateY(22px)', 'translateY(0)'], opacity: 0 },
  explore: { selector: '[data-card="explore"]', move: ['translateY(14px)', 'translateY(0)'], opacity: 0 }
};

export function buildBeatPlan(motion) {
  const entrance = (motion && motion.entrance) || {};
  const plan = [];

  for (const [id, beat] of Object.entries(BEATS)) {
    const spec = entrance[id];
    if (!spec) continue;
    plan.push({
      id,
      selector: beat.selector,
      origin: beat.origin || null,
      keyframes: [
        { opacity: beat.opacity, transform: beat.move[0] },
        { opacity: 1, transform: beat.move[1] }
      ],
      delay: Math.max(0, Number(spec.delay) || 0),
      duration: Math.max(1, Number(spec.duration) || 1),
      easing: String(spec.easing || 'ease-out')
    });
  }

  const searchSpec = entrance.search;
  if (searchSpec) {
    plan.push({
      id: 'search-arrow',
      selector: '#search-go',
      origin: null,
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      delay: Math.max(0, (Number(searchSpec.delay) || 0) + 60),
      duration: Math.max(1, (Number(searchSpec.duration) || 340) - 80),
      easing: String(searchSpec.easing || 'ease-out'),
      fadeOnly: true
    });
  }

  if (entrance.ambience) {
    plan.push({
      id: 'ambience',
      selector: '#ambience',
      origin: null,
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      delay: Math.max(0, Number(entrance.ambience.delay) || 0),
      duration: Math.max(1, Number(entrance.ambience.duration) || 1),
      easing: String(entrance.ambience.easing || 'ease-out'),
      fadeOnly: true
    });
  }

  return plan;
}

function fadeFrames(keyframes) {
  const start = Number(keyframes && keyframes[0] && keyframes[0].opacity);
  return [{ opacity: Number.isFinite(start) ? start : 0 }, { opacity: 1 }];
}

export function initMotion(motion, { onSettled } = {}) {
  const root = document.documentElement;
  const plan = buildBeatPlan(motion);
  const settleAt = Math.max(1, Number(motion && motion.settle && motion.settle.at) || 1180);
  const reducedQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  let active = [];
  let running = false;
  let settled = false;
  let hiddenAt = 0;

  function clearActive() {
    for (const animation of active) {
      try {
        animation.cancel();
      } catch {
        /* already gone */
      }
    }
    active = [];
  }

  function settle() {
    if (settled) return;
    settled = true;
    running = false;
    clearActive();
    root.classList.remove('entering', 'motion-pending', 'entrance-hold');
    root.classList.add('is-settled');
    window.dispatchEvent(new CustomEvent('petros:settled', { detail: { at: settleAt, mode: 'on-demand' } }));
    if (typeof onSettled === 'function') onSettled();
  }

  function parseOptions() {
    try {
      const value = new URLSearchParams(window.location.search).get('entrance');
      if (!value) return { hold: null };
      const holdMatch = value.match(/hold[=:](\d+)/);
      return { hold: holdMatch ? Number(holdMatch[1]) : null };
    } catch {
      return { hold: null };
    }
  }

  function run({ force = false } = {}) {
    if (running && !force) return Promise.resolve();
    if (force) {
      clearActive();
      root.classList.remove('is-settled', 'entrance-hold');
    }
    if (typeof document === 'undefined' || typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') {
      settle();
      return Promise.resolve();
    }

    running = true;
    settled = false;
    hiddenAt = 0;
    root.classList.add('entering');
    root.classList.remove('is-settled');

    const reduce = Boolean(reducedQuery && reducedQuery.matches);
    const entries = [];

    for (const beat of plan) {
      const element = document.querySelector(beat.selector);
      if (!element) continue;
      if (beat.origin) element.style.transformOrigin = beat.origin;
      const frames = reduce ? fadeFrames(beat.keyframes) : beat.keyframes;
      const options = reduce
        ? { delay: 0, duration: 160, easing: 'ease-out', fill: 'both' }
        : { delay: beat.delay, duration: beat.duration, easing: beat.easing, fill: 'both' };
      try {
        entries.push({ animation: element.animate(frames, options) });
      } catch {
        entries.push({ animation: element.animate(frames, { ...options, easing: 'ease-out' }) });
      }
    }

    root.classList.remove('motion-pending');
    active = entries.map((entry) => entry.animation);

    const { hold } = parseOptions();
    if (hold !== null && Number.isFinite(hold)) {
      for (const animation of active) {
        animation.pause();
        animation.currentTime = Math.max(0, hold);
      }
      running = false;
      root.classList.add('entrance-hold');
      return Promise.resolve();
    }

    if (active.length === 0) {
      settle();
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        settle();
        resolve();
      };
      const timer = window.setTimeout(finish, (reduce ? 220 : settleAt) + 140);
      Promise.allSettled(active.map((animation) => animation.finished)).then(finish, finish);
    });
  }

  // Every visit: back/forward cache restores and returns after a long pause replay the entrance.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) run({ force: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 45000) {
      hiddenAt = 0;
      run({ force: true });
    }
  });

  return {
    run,
    settle,
    replay: () => run({ force: true }),
    get settled() {
      return settled;
    },
    get plan() {
      return plan;
    }
  };
}
