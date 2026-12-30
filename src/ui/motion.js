const CSS_VARS = {
  delay: '--enter-delay',
  duration: '--enter-duration',
  easing: '--enter-ease'
};

export function initMotion(motion, canvas, { onSettled } = {}) {
  const root = document.documentElement;
  const entrance = (motion && motion.entrance) || {};
  const cards = (canvas && canvas.cards) || [];

  for (const card of cards) {
    const spec = entrance[card.id] || entrance[card.area];
    if (!spec) continue;
    const element = document.querySelector(`[data-card="${card.id}"]`);
    if (!element) continue;
    element.style.setProperty(CSS_VARS.delay, `${Math.max(0, Number(spec.delay) || 0)}ms`);
    element.style.setProperty(CSS_VARS.duration, `${Math.max(1, Number(spec.duration) || 1)}ms`);
    if (typeof spec.easing === 'string') element.style.setProperty(CSS_VARS.easing, spec.easing);
  }

  const ambienceSpec = entrance.ambience;
  const ambienceElement = document.getElementById('ambience');
  if (ambienceElement && ambienceSpec) {
    ambienceElement.style.setProperty(CSS_VARS.delay, `${Math.max(0, Number(ambienceSpec.delay) || 0)}ms`);
    ambienceElement.style.setProperty(CSS_VARS.duration, `${Math.max(1, Number(ambienceSpec.duration) || 1)}ms`);
    if (typeof ambienceSpec.easing === 'string') ambienceElement.style.setProperty(CSS_VARS.easing, ambienceSpec.easing);
  }

  const settleAt = Math.max(0, Number(motion && motion.settle && motion.settle.at) || 1180);
  let settled = false;
  let timer = 0;

  function settle() {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    root.classList.remove('motion-armed');
    root.classList.add('is-settled');
    for (const element of document.querySelectorAll('[data-card]')) {
      element.style.removeProperty('will-change');
    }
    window.dispatchEvent(new CustomEvent('petros:settled', { detail: { at: settleAt, mode: 'on-demand' } }));
    if (typeof onSettled === 'function') onSettled();
  }

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    settle();
    return { settle, get settled() { return settled; } };
  }

  root.classList.add('motion-armed');
  timer = window.setTimeout(settle, settleAt + 40);
  return { settle, get settled() { return settled; } };
}
