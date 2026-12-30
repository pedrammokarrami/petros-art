import { hashString } from '../core/format.js';
import { seededRandom } from '../core/waveform.js';

const PALETTES = {
  film: { sky: ['#1a2632', '#3f4f5e', '#b9875c'], ink: '#0a1017', glow: '#f0b269' },
  series: { sky: ['#182430', '#3a4a58', '#a77753'], ink: '#090f15', glow: '#e9a878' },
  anime: { sky: ['#1c2836', '#44525f', '#d3ab7f'], ink: '#0b1016', glow: '#f2d3a8' },
  song: { sky: ['#1a2431', '#39485a', '#bfa079'], ink: '#0a0f15', glow: '#e9c896' },
  podcast: { sky: ['#161f30', '#2e3d58', '#8f7fb8'], ink: '#080d14', glow: '#a99be0' }
};

function uniqueId(item, suffix) {
  const base = String(item.id || item.title || 'art').replace(/[^a-z0-9]/gi, '').slice(0, 14) || 'art';
  return `${base}${suffix}`;
}

/** Cinematic poster for the Movies & Anime card: warm profile against a teal skyline. */
export function cinemaArt() {
  return [
    `<svg class="cover-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
    `<defs>`,
    `<linearGradient id="cin-bg" x1="0" y1="0" x2="0.2" y2="1">`,
    `<stop offset="0" stop-color="#123342"/>`,
    `<stop offset="0.55" stop-color="#0a1d29"/>`,
    `<stop offset="1" stop-color="#04101a"/>`,
    `</linearGradient>`,
    `<radialGradient id="cin-glow" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="#f0a85f" stop-opacity="0.85"/>`,
    `<stop offset="0.6" stop-color="#e0894a" stop-opacity="0.28"/>`,
    `<stop offset="1" stop-color="#e0894a" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="cin-skin" x1="0" y1="0" x2="0.6" y2="1">`,
    `<stop offset="0" stop-color="#f0c091"/>`,
    `<stop offset="0.6" stop-color="#c98553"/>`,
    `<stop offset="1" stop-color="#7c4a2c"/>`,
    `</linearGradient>`,
    `<linearGradient id="cin-fade" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="#000" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="#000" stop-opacity="0.5"/>`,
    `</linearGradient>`,
    `</defs>`,
    `<rect width="240" height="180" fill="url(#cin-bg)"/>`,
    `<circle cx="66" cy="106" r="82" fill="url(#cin-glow)"/>`,
    `<g fill="#0a1e29">`,
    `<rect x="146" y="58" width="18" height="96"/>`,
    `<rect x="170" y="40" width="14" height="114"/>`,
    `<rect x="190" y="70" width="22" height="84"/>`,
    `<rect x="218" y="52" width="18" height="102"/>`,
    `<rect x="128" y="88" width="14" height="66"/>`,
    `</g>`,
    `<g fill="#3b8fa6" opacity="0.55">`,
    `<rect x="151" y="68" width="3" height="4"/><rect x="158" y="78" width="3" height="4"/>`,
    `<rect x="174" y="52" width="3" height="4"/><rect x="178" y="70" width="3" height="4"/>`,
    `<rect x="196" y="82" width="3" height="4"/><rect x="204" y="98" width="3" height="4"/>`,
    `<rect x="224" y="64" width="3" height="4"/><rect x="228" y="88" width="3" height="4"/>`,
    `</g>`,
    `<path d="M48 180 L50 140 C43 128 45 109 57 99 C61 82 76 71 94 73 C112 77 122 92 118 110 C124 114 126 121 121 127 C118 131 112 131 110 137 C110 147 102 154 94 156 C98 165 101 172 99 180 Z" fill="url(#cin-skin)"/>`,
    `<path d="M52 108 C47 86 66 68 92 72 C108 75 117 86 116 99 C104 87 82 85 71 97 C65 104 59 110 52 108 Z" fill="#2b1a11"/>`,
    `<path d="M118 110 C124 114 126 121 121 127 C118 131 112 131 110 137" fill="none" stroke="#ffdbab" stroke-width="1.4" opacity="0.7"/>`,
    `<g fill="#f6c688" opacity="0.8">`,
    `<circle cx="132" cy="120" r="1.6"/><circle cx="150" cy="104" r="1.2"/><circle cx="120" cy="92" r="1.1"/><circle cx="86" cy="150" r="1.2"/>`,
    `</g>`,
    `<rect width="240" height="180" fill="url(#cin-fade)"/>`,
    `</svg>`
  ].join('');
}

/** Album cover for In the End — Linkin Park: white sleeve, black type, red mark. */
export function albumArt() {
  return [
    `<svg class="cover-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
    `<rect width="100" height="100" fill="#ecebe6"/>`,
    `<text x="50" y="17" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="6.4" font-weight="700" letter-spacing="0.5" fill="#15140f">LINKIN PARK</text>`,
    `<g transform="rotate(-16 52 54)">`,
    `<path d="M36 46 C30 38 34 30 44 31 C50 31 54 36 52 42 Z" fill="#2a1714"/>`,
    `<path d="M64 44 C74 36 82 44 76 52 C72 57 65 55 63 50 Z" fill="#2a1714"/>`,
    `<ellipse cx="52" cy="54" rx="15" ry="9" fill="#6d1b16"/>`,
    `<ellipse cx="48" cy="51" rx="6" ry="3" fill="#8f2a22" opacity="0.8"/>`,
    `<g stroke="#2a1714" stroke-width="1.7" stroke-linecap="round" fill="none">`,
    `<path d="M40 52 L28 44"/><path d="M39 57 L26 58"/><path d="M42 62 L32 70"/>`,
    `<path d="M64 52 L76 44"/><path d="M65 57 L78 58"/><path d="M62 62 L72 70"/>`,
    `</g>`,
    `</g>`,
    `<text x="50" y="92" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="3.4" letter-spacing="0.7" fill="#57544d">HYBRID THEORY</text>`,
    `</svg>`
  ].join('');
}

/** Thumbnail for Glass Station Nine. */
export function podcastArt() {
  return [
    `<svg class="cover-svg" viewBox="0 0 64 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
    `<defs>`,
    `<linearGradient id="pod-bg" x1="0" y1="0" x2="0.3" y2="1">`,
    `<stop offset="0" stop-color="#1a2338"/>`,
    `<stop offset="0.6" stop-color="#0c1322"/>`,
    `<stop offset="1" stop-color="#060a12"/>`,
    `</linearGradient>`,
    `<radialGradient id="pod-glow" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="#6f5cc0" stop-opacity="0.75"/>`,
    `<stop offset="1" stop-color="#6f5cc0" stop-opacity="0"/>`,
    `</radialGradient>`,
    `</defs>`,
    `<rect width="64" height="64" fill="url(#pod-bg)"/>`,
    `<circle cx="16" cy="50" r="30" fill="url(#pod-glow)"/>`,
    `<rect x="10" y="12" width="44" height="26" rx="5" fill="rgba(210,235,255,0.14)"/>`,
    `<rect x="15" y="18" width="18" height="3" rx="1.5" fill="rgba(230,245,255,0.5)"/>`,
    `<rect x="15" y="25" width="26" height="2" rx="1" fill="rgba(230,245,255,0.28)"/>`,
    `<g fill="#5fd2f0">`,
    `<rect x="14" y="46" width="3" height="7" rx="1.5"/>`,
    `<rect x="20" y="42" width="3" height="11" rx="1.5"/>`,
    `<rect x="26" y="45" width="3" height="8" rx="1.5"/>`,
    `<rect x="32" y="39" width="3" height="14" rx="1.5" fill="#f0b269"/>`,
    `<rect x="38" y="43" width="3" height="10" rx="1.5"/>`,
    `<rect x="44" y="47" width="3" height="6" rx="1.5"/>`,
    `</g>`,
    `</svg>`
  ].join('');
}

export function coverSVG(item, { ratio = 'poster' } = {}) {
  if (item && item.id === 'in-the-end') return albumArt();
  if (item && item.id === 'glass-station-nine') return podcastArt();
  if (item && (item.featuredMovies || item.id === 'nine-lanterns')) return cinemaArt();

  const square = ratio === 'square';
  const width = 100;
  const height = square ? 100 : 140;
  const palette = PALETTES[item && item.category] || PALETTES.film;
  const seed = item && Number.isFinite(item.seed) ? item.seed : hashString((item && (item.id || item.title)) || 'petros-art');
  const random = seededRandom(seed);
  const uid = uniqueId(item || {}, square ? 'sq' : 'po');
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
