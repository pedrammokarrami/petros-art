export function initAmbience(motion) {
  const canvas = document.getElementById('ambience');
  if (!canvas || !canvas.getContext) return;
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;

  const settleAt = Math.max(0, Number(motion && motion.settle && motion.settle.at) || 1180);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;
  let running = false;
  let started = 0;

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function glow(x, y, radius, color, alpha) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function paint(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    context.clearRect(0, 0, width, height);
    const t = time / 1000;
    const drift = Math.sin(t * 0.6) * 0.5 + 0.5;
    glow(width * (0.16 + drift * 0.05), height * 0.12, Math.max(width, height) * 0.5, '240, 165, 74', 0.16);
    glow(width * (0.86 - drift * 0.04), height * 0.82, Math.max(width, height) * 0.46, '232, 200, 148', 0.1);
    glow(width * 0.5, height * 0.48, Math.max(width, height) * 0.42, '90, 70, 48', 0.12);
  }

  function loop(now) {
    if (!running) return;
    if (!started) started = now;
    const elapsed = now - started;
    const phase = Math.min(1, elapsed / settleAt);
    paint(elapsed);
    if (elapsed >= settleAt) {
      running = false;
      paint(settleAt);
      return;
    }
    frame = window.requestAnimationFrame(loop);
    if (phase >= 1) running = false;
  }

  function start() {
    if (reduced) {
      resize();
      paint(0);
      return;
    }
    resize();
    running = true;
    started = 0;
    frame = window.requestAnimationFrame(loop);
  }

  window.addEventListener(
    'resize',
    () => {
      resize();
      if (!running) paint(settleAt);
    },
    { passive: true }
  );

  window.addEventListener('petros:settled', () => {
    running = false;
    window.cancelAnimationFrame(frame);
    paint(settleAt);
  });

  start();
}
