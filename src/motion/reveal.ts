import timeline from './timeline.json';

export interface RevealBeatSpec {
  delay: number;
  duration: number;
  easing: string;
}

export interface RevealEntry {
  id: string;
  selector: string;
  origin: string | null;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
}

interface MoveSpec {
  selector: string;
  from: string;
  to: string;
  opacity: number;
  origin?: string;
}

const MOVES: Record<string, MoveSpec> = {
  header: { selector: '[data-card="header"]', from: 'translateY(-12px)', to: 'translateY(0)', opacity: 0 },
  hero: { selector: '[data-card="hero"]', from: 'scale(0.96)', to: 'scale(1)', opacity: 0.6 },
  arena: { selector: '[data-card="arena"]', from: 'translateX(-56px)', to: 'translateX(0)', opacity: 0 },
  movies: { selector: '[data-card="movies"]', from: 'translateY(18px)', to: 'translateY(0)', opacity: 0 },
  clusters: { selector: '[data-card="clusters"]', from: 'translateY(18px)', to: 'translateY(0)', opacity: 0 },
  music: { selector: '[data-card="music"]', from: 'translateY(18px)', to: 'translateY(0)', opacity: 0 },
  downloads: { selector: '[data-card="downloads"]', from: 'translateY(22px)', to: 'translateY(0)', opacity: 0 },
  film: { selector: '[data-card="film"]', from: 'translateY(26px)', to: 'translateY(0)', opacity: 0 },
  portal: { selector: '[data-card="portal"]', from: 'translateY(40px)', to: 'translateY(0)', opacity: 0 }
};

type TimelineShape = {
  entrance: Record<string, RevealBeatSpec>;
  settle: { at: number };
};

function timing(spec: RevealBeatSpec): { delay: number; duration: number; easing: string } {
  return {
    delay: Math.max(0, Number(spec.delay) || 0),
    duration: Math.max(1, Number(spec.duration) || 1),
    easing: String(spec.easing || 'ease-out')
  };
}

export function buildRevealPlan(source: TimelineShape = timeline as unknown as TimelineShape): RevealEntry[] {
  const entrance = source.entrance || ({} as Record<string, RevealBeatSpec>);
  const entries: RevealEntry[] = [];

  for (const [id, move] of Object.entries(MOVES)) {
    const spec = entrance[id];
    if (!spec) continue;
    const { delay, duration, easing } = timing(spec);
    entries.push({
      id,
      selector: move.selector,
      origin: move.origin || null,
      keyframes: [
        { opacity: move.opacity, transform: move.from },
        { opacity: 1, transform: move.to }
      ],
      options: { delay, duration, easing, fill: 'both' }
    });
  }

  const searchSpec = entrance.search;
  if (searchSpec) {
    const { delay, duration, easing } = timing(searchSpec);
    entries.push({
      id: 'search-capsule',
      selector: '[data-card="search"] > div',
      origin: 'left center',
      keyframes: [
        { opacity: 0, transform: 'scaleX(0.62)' },
        { opacity: 1, transform: 'scaleX(1)' }
      ],
      options: { delay, duration, easing, fill: 'both' }
    });
    entries.push({
      id: 'search-arrow',
      selector: '[data-card="search"] > button',
      origin: null,
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      options: { delay: delay + 60, duration: Math.max(1, duration - 80), easing, fill: 'both' }
    });
  }

  const ambienceSpec = entrance.ambience;
  if (ambienceSpec) {
    const { delay, duration, easing } = timing(ambienceSpec);
    entries.push({
      id: 'ambience',
      selector: '[data-card="ambience"]',
      origin: null,
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      options: { delay, duration, easing, fill: 'both' }
    });
  }

  return entries;
}

let active: Animation[] = [];

function cancelActive(): void {
  for (const animation of active) {
    try {
      animation.cancel();
    } catch {
      /* already gone */
    }
  }
  active = [];
}

function fadeFrames(keyframes: Keyframe[]): Keyframe[] {
  const start = Number(keyframes[0] && keyframes[0].opacity);
  return [{ opacity: Number.isFinite(start) ? start : 0 }, { opacity: 1 }];
}

function readHold(): number | null {
  try {
    const value = new URLSearchParams(window.location.search).get('reveal');
    if (!value) return null;
    const match = value.match(/hold[=:](\d+)/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

/**
 * Plays the staggered card reveal. Runs on every visit (mount and each return from the
 * immersive player). When the last animation finishes (or settle.at passes) every
 * animation is cancelled so no fill layer stays alive.
 */
export function runReveal(): Promise<void> {
  if (
    typeof document === 'undefined' ||
    typeof Element === 'undefined' ||
    typeof Element.prototype.animate !== 'function'
  ) {
    return Promise.resolve();
  }

  cancelActive();

  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const settleAt = Math.max(1, Number((timeline as { settle?: { at?: number } }).settle?.at) || 1180);
  const plan = buildRevealPlan();
  const animations: Animation[] = [];

  for (const entry of plan) {
    const element = document.querySelector(entry.selector);
    if (!element) continue;
    if (entry.origin) {
      (element as HTMLElement).style.transformOrigin = entry.origin;
    }
    const frames = reduce ? fadeFrames(entry.keyframes) : entry.keyframes;
    const options: KeyframeAnimationOptions = reduce
      ? { delay: 0, duration: 160, easing: 'ease-out', fill: 'both' }
      : entry.options;
    try {
      animations.push(element.animate(frames, options));
    } catch {
      animations.push(element.animate(frames, { ...options, easing: 'ease-out' }));
    }
  }

  active = animations;

  const hold = readHold();
  if (hold !== null && Number.isFinite(hold)) {
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = Math.max(0, hold);
    }
    return Promise.resolve();
  }

  if (animations.length === 0) return Promise.resolve();

  return new Promise<void>((resolve) => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      cancelActive();
      resolve();
    };
    const timer = window.setTimeout(finish, (reduce ? 220 : settleAt) + 140);
    Promise.allSettled(animations.map((animation) => animation.finished)).then(finish, finish);
  });
}

if (typeof window !== 'undefined') {
  (window as unknown as { petrosReveal?: typeof runReveal }).petrosReveal = runReveal;
}
