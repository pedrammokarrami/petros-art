import { formatClock, clamp01 } from '../core/format.js';
import { waveformBars, seededRandom } from '../core/waveform.js';
import { paintCover } from './covers.js';

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1.2"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1.2"/></svg>';

export function initAudio({ index, clusterModel, player }) {
  const card = document.querySelector('[data-card="music"]');
  const canvas = document.getElementById('music-wave');
  const toggle = document.getElementById('music-toggle');
  const prev = document.getElementById('music-prev');
  const next = document.getElementById('music-next');
  const volume = document.getElementById('music-volume');
  const cover = document.querySelector('[data-cover="music"]');
  if (!card || !canvas || !toggle) return;

  const songs = index.items.filter((item) => item.category === 'song');
  if (songs.length === 0) return;
  let index0 = Math.max(0, songs.findIndex((item) => item.id === 'in-the-end'));
  let track = songs[index0];
  let fraction = player.progressOf(track.id) || track.progress || 0;
  let playing = false;
  let raf = 0;
  let lastTick = 0;
  let lastPersist = 0;

  const context = canvas.getContext('2d');
  const barsTop = waveformBars({ seed: track.seed, count: 56, energy: 0.6 });
  const barsBottom = waveformBars({ seed: track.seed ^ 0x9e3779b9, count: 56, energy: 0.42 });

  function resizeCanvas() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 480;
    const height = canvas.clientHeight || 88;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw() {
    const width = canvas.clientWidth || 480;
    const height = canvas.clientHeight || 88;
    context.clearRect(0, 0, width, height);
    const lanes = [
      { bars: barsTop, y: 6, h: (height - 18) * 0.56, opacity: 1 },
      { bars: barsBottom, y: 6 + (height - 18) * 0.62, h: (height - 18) * 0.34, opacity: 0.55 }
    ];
    const gap = 2;
    const barWidth = Math.max(2, width / 56 - gap);
    for (const lane of lanes) {
      lane.bars.forEach((value, i) => {
        const x = i * (barWidth + gap);
        const barHeight = Math.max(2, value * lane.h);
        const played = i / 56 <= fraction;
        context.fillStyle = played ? 'rgba(240, 165, 74, 0.95)' : `rgba(232, 200, 148, ${(0.22 * lane.opacity).toFixed(2)})`;
        context.beginPath();
        const radius = Math.min(barWidth / 2, 2);
        const y = lane.y + (lane.h - barHeight) / 2;
        context.roundRect ? context.roundRect(x, y, barWidth, barHeight, radius) : context.rect(x, y, barWidth, barHeight);
        context.fill();
      });
    }
  }

  function paintState() {
    const title = document.getElementById('music-title');
    const artist = document.getElementById('music-artist');
    const source = document.querySelector('.music-source');
    const time = document.getElementById('music-time');
    if (title) title.textContent = track.title;
    if (artist) artist.textContent = track.artist || 'Unknown artist';
    if (source) source.textContent = `${(track.album || 'Local file').toUpperCase()} · ${(track.ext || 'audio').toUpperCase()}`;
    if (time) time.textContent = formatClock(fraction * (track.durationSec || 0));
    toggle.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    card.classList.toggle('is-playing', playing);
    if (cover) paintCover(cover, track, { ratio: 'square' });
    if (volume) {
      const value = Math.round(player.snapshot().volume * 100);
      volume.value = String(value);
      volume.style.setProperty('--fill', `${value}%`);
    }
    draw();
  }

  function step(now) {
    if (!playing) return;
    if (!lastTick) lastTick = now;
    const delta = Math.min(0.25, (now - lastTick) / 1000);
    lastTick = now;
    const duration = Math.max(30, track.durationSec || 216);
    fraction = clamp01(fraction + delta / duration);
    if (now - lastPersist > 900) {
      lastPersist = now;
      player.seek(fraction);
    }
    if (fraction >= 1) {
      playing = false;
      player.pause();
      paintState();
      return;
    }
    const time = document.getElementById('music-time');
    if (time) time.textContent = formatClock(fraction * duration);
    draw();
    raf = window.requestAnimationFrame(step);
  }

  function setPlaying(value) {
    playing = value;
    window.cancelAnimationFrame(raf);
    lastTick = 0;
    paintState();
    if (playing) raf = window.requestAnimationFrame(step);
  }

  function selectTrack(direction) {
    index0 = (index0 + direction + songs.length) % songs.length;
    track = songs[index0];
    fraction = player.progressOf(track.id) || 0;
    player.load(track, { position: fraction });
    const top = waveformBars({ seed: track.seed, count: 56, energy: 0.6 });
    const bottom = waveformBars({ seed: track.seed ^ 0x9e3779b9, count: 56, energy: 0.42 });
    barsTop.splice(0, barsTop.length, ...top);
    barsBottom.splice(0, barsBottom.length, ...bottom);
    paintState();
  }

  toggle.addEventListener('click', () => {
    if (player.snapshot().currentId !== track.id) player.load(track, { position: fraction });
    setPlaying(!playing);
    if (playing) player.play();
    else player.pause();
  });

  if (prev) prev.addEventListener('click', () => {
    const wasPlaying = playing;
    selectTrack(-1);
    setPlaying(wasPlaying);
    if (wasPlaying) player.play();
  });
  if (next) next.addEventListener('click', () => {
    const wasPlaying = playing;
    selectTrack(1);
    setPlaying(wasPlaying);
    if (wasPlaying) player.play();
  });

  if (volume) {
    volume.addEventListener('input', () => {
      const value = Number(volume.value) / 100;
      player.setVolume(value);
      volume.style.setProperty('--fill', `${Math.round(value * 100)}%`);
    });
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    if (!playing) draw();
  }, { passive: true });

  window.addEventListener('petros:settled', () => {
    if (!playing) draw();
  });

  player.subscribe((snapshot) => {
    if (snapshot.currentId && snapshot.currentId !== track.id) {
      const found = songs.find((item) => item.id === snapshot.currentId);
      if (found) {
        track = found;
        index0 = songs.indexOf(found);
        fraction = snapshot.positions[track.id] || 0;
        paintState();
      }
    }
    if (volume) {
      const value = Math.round(snapshot.volume * 100);
      if (Number(volume.value) !== value) {
        volume.value = String(value);
        volume.style.setProperty('--fill', `${value}%`);
      }
    }
  });

  resizeCanvas();
  paintState();

  return { get track() { return track; } };
}
