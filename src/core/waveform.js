export function seededRandom(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function waveformBars({ seed = 1, count = 64, energy = 0.55, floor = 0.16 } = {}) {
  const random = seededRandom(seed);
  const bars = [];
  for (let i = 0; i < count; i += 1) {
    const position = i / Math.max(1, count - 1);
    const envelope = Math.sin(position * Math.PI) * 0.65 + 0.35;
    const jitter = random();
    const value = Math.max(floor, Math.min(1, envelope * (floor + jitter * energy * 1.6)));
    bars.push(Number(value.toFixed(3)));
  }
  return bars;
}
