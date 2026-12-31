// The small things that make the app feel native on a phone.
//
// A single audio element that outlives the work page (so a song or a podcast
// keeps playing when the reader goes back), the media session of the lock
// screen where the platform exposes one, a light mode for weak devices and a
// short tap of the phone's own haptics where a browser has them.

export interface NowPlaying {
  title: string;
  subtitle: string;
  url: string;
  playing: boolean;
  position: number;
  duration: number;
}

let audioEl: HTMLAudioElement | null = null;
let current: NowPlaying | null = null;
let lastEmit = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function audio(): HTMLAudioElement {
  if (audioEl) return audioEl;
  const element = new Audio();
  element.preload = 'auto';
  element.addEventListener('playing', () => {
    if (current) current.playing = true;
    emit();
  });
  element.addEventListener('pause', () => {
    if (current) current.playing = false;
    emit();
  });
  element.addEventListener('ended', () => {
    stopMini();
  });
  element.addEventListener('timeupdate', () => {
    if (!current) return;
    const now = Date.now();
    if (now - lastEmit < 900) return;
    lastEmit = now;
    current.position = element.currentTime;
    if (Number.isFinite(element.duration)) current.duration = element.duration;
    emit();
  });
  audioEl = element;
  return element;
}

export function subscribeMini(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function nowPlaying(): NowPlaying | null {
  return current;
}

/** Hands a playing audio stream to the mini player that outlives the page. */
export function startInMini(entry: {
  title: string;
  subtitle: string;
  url: string;
  position: number;
}): void {
  const element = audio();
  current = {
    title: entry.title,
    subtitle: entry.subtitle,
    url: entry.url,
    playing: true,
    position: entry.position,
    duration: 0,
  };
  if (element.src !== entry.url) element.src = entry.url;
  try {
    element.currentTime = Math.max(0, entry.position);
  } catch {
    /* not seekable yet: it starts from the beginning */
  }
  const attempt = element.play();
  if (attempt && typeof attempt.then === 'function') attempt.catch(() => {});
  publishMetadata(entry.title, entry.subtitle);
  emit();
}

export function toggleMini(): void {
  const element = audio();
  if (!current) return;
  if (element.paused) {
    const attempt = element.play();
    if (attempt && typeof attempt.then === 'function') attempt.catch(() => {});
  } else {
    element.pause();
  }
}

export function stopMini(): void {
  if (audioEl) {
    try {
      audioEl.pause();
      audioEl.removeAttribute('src');
    } catch {
      /* it has stopped already */
    }
  }
  current = null;
  emit();
}

/** Lock screen and control centre metadata, where the browser has a media session. */
export function publishMetadata(title: string, artist: string): void {
  try {
    const session = (navigator as unknown as { mediaSession?: MediaSession }).mediaSession;
    if (!session || typeof MediaMetadata === 'undefined') return;
    session.metadata = new MediaMetadata({ title, artist, album: 'PETROS -ART' });
    session.setActionHandler?.('play', () => toggleMini());
    session.setActionHandler?.('pause', () => toggleMini());
    session.playbackState = audio()?.paused ? 'paused' : 'playing';
  } catch {
    /* the platform keeps its own controls */
  }
}

/** A short tap of the phone's haptics, where the browser offers it. */
export function haptic(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    /* no haptics on this device */
  }
}

/**
 * Weak devices, a save-data connection or a reduced-motion request get the
 * light mode: no blur, no heavy shadows, no looping animation. Everything else
 * keeps the smoked glass.
 */
export function applyDeviceMode(): boolean {
  try {
    const cores = navigator.hardwareConcurrency || 8;
    const connection = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lite = Boolean(connection?.saveData) || cores <= 4 || reduce;
    document.documentElement.classList.toggle('lite', lite);
    return lite;
  } catch {
    return false;
  }
}
