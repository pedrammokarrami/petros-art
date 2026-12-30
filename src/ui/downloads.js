import { formatPercent, formatSpeed } from '../core/format.js';
import { seededRandom } from '../core/waveform.js';

const BASE_SPEED = 13_000_000;

export function initDownloads({ index }) {
  const orb = document.getElementById('dl-orb');
  const speedLabel = document.getElementById('dl-speed');
  const percentLabel = document.getElementById('dl-percent');
  const fill = document.getElementById('dl-progress-fill');
  const track = document.querySelector('[data-download]');
  if (!orb || !percentLabel) return;

  const item = index.items.find((entry) => entry.id === 'glass-station-nine') || index.items.find((entry) => entry.category === 'podcast') || null;
  const totalBytes = item && item.sizeBytes ? item.sizeBytes : 48234496;
  let progress = 0.78;
  let paused = false;
  let timer = 0;
  const random = seededRandom(item ? item.seed : 42);

  function paint() {
    const fraction = Math.min(1, progress);
    if (fill) fill.style.width = `${Math.round(fraction * 100)}%`;
    percentLabel.textContent = fraction >= 1 ? 'Complete' : formatPercent(fraction);
    const jitter = 0.82 + random() * 0.36;
    speedLabel.textContent = fraction >= 1 ? 'Ready to play' : paused ? 'Paused' : formatSpeed(BASE_SPEED * jitter);
    orb.setAttribute('aria-label', fraction >= 1 ? 'Download complete' : paused ? 'Resume download' : 'Pause download');
    orb.setAttribute('aria-pressed', paused ? 'true' : 'false');
    if (track) {
      track.classList.toggle('is-paused', paused);
      track.classList.toggle('is-complete', fraction >= 1);
    }
  }

  function tick() {
    if (paused) return;
    if (progress < 1) {
      const remaining = totalBytes * (1 - progress);
      const stepBytes = BASE_SPEED * 1.2;
      progress = Math.min(1, progress + stepBytes / Math.max(1, remaining) * 0.3);
      paint();
    }
  }

  function start() {
    window.clearInterval(timer);
    timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') tick();
    }, 1200);
  }

  orb.addEventListener('click', () => {
    if (progress >= 1) {
      progress = 0.12;
      paused = false;
    } else {
      paused = !paused;
    }
    paint();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') paint();
  });

  paint();
  start();

  return { get progress() { return progress; } };
}
