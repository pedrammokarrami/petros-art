import { hashString } from '../core/format.js';
import { seededRandom } from '../core/waveform.js';

const PALETTES = {
  film: { sky: ['#24150d', '#8a5326', '#e2a45f'], ink: '#100a07', glow: '#f6c47c' },
  series: { sky: ['#20140f', '#7a422c', '#c9825c'], ink: '#0d0806', glow: '#e8a882' },
  anime: { sky: ['#282013', '#8e6a3c', '#ecd0a0'], ink: '#12100a', glow: '#f5dfb8' },
  song: { sky: ['#221a11', '#6f5330', '#cba36e'], ink: '#0f0c08', glow: '#e9c896' },
  podcast: { sky: ['#1f160f', '#6a4a2c', '#b5895a'], ink: '#0e0a07', glow: '#d9b183' }
};

function uniqueId(item, ratio) {
  const base = String(item.id || item.title || 'art').replace(/[^a-z0-9]/gi, '').slice(0, 14) || 'art';
  return `${base}${ratio === 'square' ? 'sq' : 'po'}`;
}

export function coverSVG(item, { ratio = 'poster' } = {}) {
  const square = ratio === 'square';
  const width = 100;
  const height = square ? 100 : 140;
  const palette = PALETTES[item.category] || PALETTES.film;
  const seed = Number.isFinite(item.seed) ? item.seed : hashString(item.id || item.title || 'petros-art');
  const random = seededRandom(seed);
  const uid = uniqueId(item, ratio);
  const horizon = height * (0.56 + random() * 0.1);
  const sunX = 20 + random() * 60;
  const sunY = height * (0.26 + random() * 0.16);
  const sunR = Math.min(width, height) * (0.09 + random() * 0.08);

  const towers = [];
  const towerCount = 3 + Math.floor(random() * 4);
  for (let i = 0; i < towerCount; i += 1) {
    const towerWidth = 4 + random() * 9;
    const towerHeight = height * (0.09 + random() * 0.2);
    const towerX = 6 + random() * Math.max(1, width - 12 - towerWidth);
    towers.push(
      `<rect x="${towerX.toFixed(1)}" y="${(horizon - towerHeight).toFixed(1)}" width="${towerWidth.toFixed(1)}" height="${towerHeight.toFixed(1)}" fill="${palette.ink}" opacity="0.7"/>`
    );
  }

  const ridges = [];
  const layers = [
    { offset: 0, opacity: 0.3, amplitude: height * 0.07 },
    { offset: height * 0.13, opacity: 0.55, amplitude: height * 0.1 },
    { offset: height * 0.3, opacity: 0.88, amplitude: height * 0.12 }
  ];
  for (const layer of layers) {
    const baseY = horizon + layer.offset;
    const points = [[0, height], [0, Number(baseY.toFixed(1))]];
    const steps = 6;
    for (let i = 1; i <= steps; i += 1) {
      const x = (width / steps) * i;
      const y = baseY + (random() - 0.5) * layer.amplitude;
      points.push([x, y]);
    }
    points.push([width, height]);
    const path = points
      .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    ridges.push(`<path d="${path} Z" fill="${palette.ink}" opacity="${layer.opacity}"/>`);
  }

  return [
    `<svg class="cover-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
    `<defs>`,
    `<linearGradient id="sky-${uid}" x1="0" y1="0" x2="0.15" y2="1">`,
    `<stop offset="0" stop-color="${palette.sky[0]}"/>`,
    `<stop offset="0.58" stop-color="${palette.sky[1]}"/>`,
    `<stop offset="1" stop-color="${palette.sky[2]}"/>`,
    `</linearGradient>`,
    `<radialGradient id="sun-${uid}">`,
    `<stop offset="0" stop-color="${palette.glow}" stop-opacity="0.95"/>`,
    `<stop offset="0.55" stop-color="${palette.glow}" stop-opacity="0.28"/>`,
    `<stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="vignette-${uid}" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="#000" stop-opacity="0.28"/>`,
    `<stop offset="0.45" stop-color="#000" stop-opacity="0"/>`,
    `<stop offset="1" stop-color="#000" stop-opacity="0.55"/>`,
    `</linearGradient>`,
    `</defs>`,
    `<rect width="${width}" height="${height}" fill="url(#sky-${uid})"/>`,
    `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${(sunR * 2.6).toFixed(1)}" fill="url(#sun-${uid})"/>`,
    `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${sunR.toFixed(1)}" fill="${palette.glow}" opacity="0.86"/>`,
    `<g>${towers.join('')}</g>`,
    `<rect x="0" y="${horizon.toFixed(1)}" width="${width}" height="1.1" fill="${palette.glow}" opacity="0.32"/>`,
    `<g>${ridges.join('')}</g>`,
    `<rect width="${width}" height="${height}" fill="url(#vignette-${uid})"/>`,
    `</svg>`
  ].join('');
}

export function paintCover(element, item, options) {
  if (!element || !item) return;
  element.innerHTML = coverSVG(item, options);
}
