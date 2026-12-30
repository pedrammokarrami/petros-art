import { waveformBars } from '../core/waveform.js';

export function initArenaWave() {
  const canvas = document.getElementById('arena-wave');
  const toggle = document.getElementById('arena-toggle');
  if (!canvas || !canvas.getContext) return { setLive() {} };
  const context = canvas.getContext('2d');
  if (!context) return { setLive() {} };

  const bars = waveformBars({ seed: 2027, count: 24, energy: 0.95, floor: 0.12 });
  let live = true;

  function fit() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 64;
    const height = canvas.clientHeight || 32;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw() {
    const width = canvas.clientWidth || 64;
    const height = canvas.clientHeight || 32;
    context.clearRect(0, 0, width, height);
    const gap = 3;
    const barWidth = Math.max(1.6, width / bars.length - gap);
    const centerIndex = (bars.length - 1) / 2;
    context.shadowColor = live ? 'rgba(240, 170, 100, 0.55)' : 'transparent';
    context.shadowBlur = live ? 6 : 0;
    bars.forEach((value, i) => {
      const distance = Math.abs(i - centerIndex) / Math.max(1, centerIndex);
      const bell = 0.35 + Math.cos(distance * Math.PI * 0.5) * 0.65;
      const amplitude = live ? (0.18 + value * 0.82) * bell : 0.2 * bell;
      const barHeight = Math.max(2, Math.min(height - 2, amplitude * (height - 4)));
      const x = i * (barWidth + gap);
      const y = (height - barHeight) / 2;
      const alpha = live ? 0.3 + (1 - distance) * 0.62 : 0.22 + (1 - distance) * 0.28;
      context.fillStyle = live
        ? `rgba(243, 185, 118, ${alpha.toFixed(2)})`
        : `rgba(132, 154, 178, ${alpha.toFixed(2)})`;
      context.beginPath();
      const radius = Math.min(barWidth / 2, 2);
      if (context.roundRect) context.roundRect(x, y, barWidth, barHeight, radius);
      else context.rect(x, y, barWidth, barHeight);
      context.fill();
    });
    context.shadowBlur = 0;
  }

  let fitted = false;
  function refresh() {
    if (!fitted) {
      fit();
      fitted = true;
    }
    draw();
  }

  if (toggle) {
    toggle.addEventListener('click', () => {
      live = !live;
      toggle.setAttribute('aria-pressed', live ? 'false' : 'true');
      toggle.setAttribute('aria-label', live ? 'Pause live stream' : 'Play live stream');
      draw();
    });
  }

  window.addEventListener('resize', () => {
    fit();
    draw();
  }, { passive: true });

  window.addEventListener('petros:settled', refresh);
  refresh();

  return {
    setLive(value) {
      live = Boolean(value);
      draw();
    }
  };
}
