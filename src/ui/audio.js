import { clamp01 } from '../core/format.js';
import { waveformBars } from '../core/waveform.js';
import { mountCover } from './cover-api.js';

const PLAY_ICON = '<svg class="ico-fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>';
const PAUSE_ICON =
  '<svg class="ico-fill" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="6.5" width="3.2" height="11" rx="1"/><rect x="12.8" y="6.5" width="3.2" height="11" rx="1"/></svg>';

function clock(seconds) {
  const value = Math.max(0, Math.round(Number(seconds) || 0));
  const minutes = Math.floor(value / 60);
  const secs = value % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function initAudio({ index, clusterModel, player }) {
  const card = document.querySelector('[data-card="music"]');
  const canvasTop = document.getElementById('music-wave-top');
  const canvasSide = document.getElementById('music-wave');
  const toggle = document.getElementById('music-toggle');
  const prev = document.getElementById('music-prev');
  const next = document.getElementById('music-next');
  const volumeDown = document.getElementById('music-volume-down');
  const volumeUp = document.getElementById('music-volume-up');
  const cover = document.querySelector('[data-cover="music"]');
  if (!card || !canvasTop || !canvasSide || !toggle) return;

  const songs = index.items.filter((item) => item.category === 'song');
  if (songs.length === 0) return;
  let trackIndex = Math.max(0, songs.findIndex((item) => item.id === 'in-the-end'));
  let track = songs[trackIndex];
  let fraction = player.progressOf(track.id) || track.progress || 0;
  let playing = player.snapshot().isPlaying && player.snapshot().currentId === track.id;
  let timer = 0;

  const topContext = canvasTop.getContext('2d');
  const sideContext = canvasSide.getContext('2d');
  let topBars = waveformBars({ seed: track.seed, count: 26, energy: 0.6 });
  let sideBars = waveformBars({ seed: track.seed ^ 0x9e3779b9, count: 20, energy: 0.55 });

  function fitCanvas(canvas, context) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 220;
    const height = canvas.clientHeight || 36;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawBar(context, x, y, width, height) {
    context.beginPath();
    const radius = Math.min(width / 2, 2);
    if (context.roundRect) context.roundRect(x, y, width, height, radius);
    else context.rect(x, y, width, height);
    context.fill();
  }

  function drawLane(context, canvas, bars, mode) {
    const width = canvas.clientWidth || 220;
    const height = canvas.clientHeight || 36;
    context.clearRect(0, 0, width, height);
    const gap = 2;
    const barWidth = Math.max(2, width / bars.length - gap);
    bars.forEach((value, i) => {
      const position = i / Math.max(1, bars.length - 1);
      const x = i * (barWidth + gap);
      if (mode === 'top') {
        const center = 1 - Math.abs(position - 0.5) * 2;
        const barHeight = Math.max(2, Math.min(height - 2, value * (height - 4) * (0.5 + center * 0.5)));
        const alpha = 0.22 + center * 0.7;
        context.fillStyle = `rgba(243, 185, 118, ${alpha.toFixed(2)})`;
        drawBar(context, x, (height - barHeight) / 2, barWidth, barHeight);
      } else {
        const barHeight = Math.max(2, value * (height - 4));
        if (position < 0.42) context.fillStyle = 'rgba(243, 185, 118, 0.95)';
        else if (position < 0.78) context.fillStyle = 'rgba(96, 198, 228, 0.9)';
        else context.fillStyle = 'rgba(110, 140, 168, 0.55)';
        drawBar(context, x, (height - barHeight) / 2, barWidth, barHeight);
      }
    });
  }

  function draw() {
    drawLane(topContext, canvasTop, topBars, 'top');
    drawLane(sideContext, canvasSide, sideBars, 'duo');
  }

  function paintState() {
    const title = document.getElementById('music-title');
    const time = document.getElementById('music-time');
    if (title) title.textContent = track.artist ? `${track.title} — ${track.artist}` : track.title;
    if (time) time.textContent = clock(track.durationSec || 216);
    toggle.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    card.classList.toggle('is-playing', playing);
    if (cover) mountCover(cover, track, { ratio: 'square' });
    draw();
  }

  function stopTimer() {
    window.clearInterval(timer);
    timer = 0;
  }

  function startTimer() {
    stopTimer();
    if (!playing) return;
    timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const duration = Math.max(30, track.durationSec || 216);
      fraction = clamp01(fraction + 0.4 / duration);
      if (player.snapshot().currentId === track.id) player.seek(fraction);
      if (fraction >= 1) {
        playing = false;
        player.pause();
        stopTimer();
        paintState();
        return;
      }
      draw();
    }, 400);
  }

  function setPlaying(value) {
    playing = value;
    if (playing) {
      if (player.snapshot().currentId !== track.id) player.load(track, { position: fraction });
      player.play();
      startTimer();
    } else {
      player.pause();
      stopTimer();
    }
    paintState();
  }

  function selectTrack(step) {
    trackIndex = (trackIndex + step + songs.length) % songs.length;
    track = songs[trackIndex];
    fraction = player.progressOf(track.id) || 0;
    player.load(track, { position: fraction });
    topBars = waveformBars({ seed: track.seed, count: 26, energy: 0.6 });
    sideBars = waveformBars({ seed: track.seed ^ 0x9e3779b9, count: 20, energy: 0.55 });
    paintState();
  }

  toggle.addEventListener('click', () => {
    setPlaying(!playing);
  });

  if (prev) prev.addEventListener('click', () => {
    const wasPlaying = playing;
    selectTrack(-1);
    setPlaying(wasPlaying);
  });
  if (next) next.addEventListener('click', () => {
    const wasPlaying = playing;
    selectTrack(1);
    setPlaying(wasPlaying);
  });

  if (volumeDown) volumeDown.addEventListener('click', () => {
    player.setVolume(player.snapshot().volume - 0.1);
  });
  if (volumeUp) volumeUp.addEventListener('click', () => {
    player.setVolume(player.snapshot().volume + 0.1);
  });

  window.addEventListener('resize', () => {
    fitCanvas(canvasTop, topContext);
    fitCanvas(canvasSide, sideContext);
    draw();
  }, { passive: true });

  window.addEventListener('petros:settled', () => {
    if (!playing) draw();
  });

  player.subscribe((snapshot) => {
    if (snapshot.currentId && snapshot.currentId !== track.id) {
      const found = songs.find((item) => item.id === snapshot.currentId);
      if (found) {
        track = found;
        trackIndex = songs.indexOf(found);
        fraction = snapshot.positions[track.id] || 0;
        topBars = waveformBars({ seed: track.seed, count: 26, energy: 0.6 });
        sideBars = waveformBars({ seed: track.seed ^ 0x9e3779b9, count: 20, energy: 0.55 });
        paintState();
      }
    }
  });

  fitCanvas(canvasTop, topContext);
  fitCanvas(canvasSide, sideContext);
  player.load(track, { position: fraction });
  playing = true;
  player.play();
  paintState();
  startTimer();

  return { get track() { return track; } };
}
