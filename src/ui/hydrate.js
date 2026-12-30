import { formatDuration, formatPercent, formatRemaining } from '../core/format.js';
import { paintCover } from './covers.js';

function setText(selector, text) {
  const element = document.querySelector(selector);
  if (element) element.textContent = text;
}

function buildGraphSVG(graph, clusters) {
  const nodes = graph.nodes || [];
  const cx = 100;
  const cy = 60;
  const rx = 72;
  const ry = 40;
  const parts = [
    `<svg viewBox="0 0 200 120" class="graph-svg" aria-hidden="true" focusable="false">`,
    `<circle cx="${cx}" cy="${cy}" r="3.2" fill="#f0a54a" opacity="0.85"/>`,
    `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="rgba(240,165,74,0.28)" stroke-width="0.8"/>`
  ];
  const positions = new Map();
  nodes.forEach((node, i) => {
    const angle = (Math.PI * 2 * i) / Math.max(1, nodes.length) - Math.PI / 2;
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    positions.set(node.id, { x, y });
    parts.push(
      `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(232,200,148,0.16)" stroke-width="0.7"/>`
    );
  });
  for (const edge of graph.edges || []) {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) continue;
    parts.push(
      `<line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="rgba(240,165,74,0.22)" stroke-width="0.6" stroke-dasharray="2 3"/>`
    );
  }
  for (const node of nodes) {
    const point = positions.get(node.id);
    if (!point) continue;
    const radius = 3 + Math.min(4, node.weight * 0.9);
    parts.push(
      `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${radius.toFixed(1)}" fill="${node.accent}" opacity="0.92"/>`
    );
    parts.push(
      `<text x="${point.x.toFixed(1)}" y="${(point.y + radius + 7.5).toFixed(1)}" text-anchor="middle" class="graph-label">${node.label}</text>`
    );
  }
  parts.push(`</svg>`);
  return parts.join('');
}

export function hydrate({ index, clusterModel, player }) {
  const byId = new Map(index.items.map((item) => [item.id, item]));
  const clustersById = new Map(clusterModel.clusters.map((cluster) => [cluster.id, cluster]));

  const hero = byId.get('meridian-of-dust') || index.items.find((item) => item.category === 'film') || null;
  if (hero) {
    const stored = player.progressOf(hero.id);
    const progress = stored > 0 ? stored : hero.progress || 0;
    const fill = document.getElementById('hero-progress-fill');
    if (fill) fill.style.width = `${Math.round(progress * 100)}%`;
    setText('#hero-progress-label', formatRemaining(hero.durationSec, progress));
    setText('#hero-progress-total', formatDuration(hero.durationSec));
    setText('.hero-note', `Resumes at ${formatPercent(progress)}`);
    const card = document.querySelector('[data-card="hero"]');
    if (card) card.dataset.heroItem = hero.id;
  }

  const moviesCover = document.querySelector('[data-cover="movies"]');
  const featured =
    index.items.find((item) => item.featuredMovies) ||
    index.items.find((item) => ['anime', 'series', 'film'].includes(item.category)) ||
    null;
  if (featured) {
    paintCover(moviesCover, featured, { ratio: 'poster' });
    setText('#movies-featured-title', featured.title);
    const cluster = clustersById.get(featured.category);
    const pieces = [cluster ? cluster.label : featured.category];
    if (featured.year) pieces.push(String(featured.year));
    if (featured.episodes) pieces.push(`${featured.episodes} episodes`);
    else if (featured.season && featured.episode) pieces.push(`S${featured.season}E${String(featured.episode).padStart(2, '0')}`);
    setText('#movies-featured-sub', pieces.join(' · '));
  }
  const videoCount = ['film', 'series', 'anime'].reduce((sum, id) => sum + (index.byCategory[id] || 0), 0);
  setText('#movies-count', `${videoCount} title${videoCount === 1 ? '' : 's'}`);

  const podcast =
    byId.get('glass-station-nine') || index.items.find((item) => item.category === 'podcast') || null;
  if (podcast) {
    paintCover(document.querySelector('[data-cover="podcast"]'), podcast, { ratio: 'square' });
    setText('#dl-title', podcast.show || podcast.title);
    setText('#dl-episode', podcast.episodeTitle || (podcast.episode ? `Episode ${podcast.episode}` : podcast.title));
    setText('#dl-size', podcast.sizeBytes ? `${formatBytes(podcast.sizeBytes)} total` : '');
  }

  const graphHost = document.getElementById('cluster-graph');
  if (graphHost) graphHost.innerHTML = buildGraphSVG(clusterModel.graph, clusterModel.clusters);
  setText('#cluster-summary', `${clusterModel.summary.clusters} clusters · ${clusterModel.summary.indexed} indexed`);

  return { hero, featured, podcast };
}
