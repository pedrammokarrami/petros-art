import { waveformBars } from '../core/waveform.js';

export function initArenaWave() {
  const canvas = document.getElementById('arena-wave');
  const toggle = document.getElementById('arena-toggle');
  if (!canvas || !canvas.getContext) return { setLive() {} };
  const context = canvas.getContext('2d');
  if (!context) return { setLive() {} };

  const bars = waveformBars({ seed: 2027, count: 30, energy: 0.9, floor: 0.1 });
  let live = true;

  function fit() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || 78;
    const height = canvas.clientHeight || 36;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw() {
    const width = canvas.clientWidth || 78;
    const height = canvas.clientHeight || 36;
    context.clearRect(0, 0, width, height);
    const gap = 2;
    const barWidth = Math.max(1.6, width / bars.length - gap);
    bars.forEach((value, i) => {
      const position = i / Math.max(1, bars.length - 1);
      const center = 1 - Math.abs(position - 0.5) * 2;
      const envelope = Math.sin(position * Math.PI);
      const amplitude = live ? 0.22 + value * 0.78 * envelope + center * 0.18 : 0.16 + envelope * 0.22;
      const barHeight = Math.max(2, Math.min(height - 2, amplitude * (height - 4)));
      const x = i * (barWidth + gap);
      const y = (height - barHeight) / 2;
      const alpha = live ? 0.28 + center * 0.62 : 0.2 + center * 0.28;
      context.fillStyle = live
        ? `rgba(243, 185, 118, ${alpha.toFixed(2)})`
        : `rgba(132, 154, 178, ${alpha.toFixed(2)})`;
      context.beginPath();
      const radius = Math.min(barWidth / 2, 2);
      if (context.roundRect) context.roundRect(x, y, barWidth, barHeight, radius);
      else context.rect(x, y, barWidth, barHeight);
      context.fill();
    });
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
