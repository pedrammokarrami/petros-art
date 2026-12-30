import { formatPercent } from '../core/format.js';
import { mountCover } from './cover-api.js';

function setText(selector, text) {
  const element = document.querySelector(selector);
  if (element) element.textContent = text;
}

export function paintHeroProgress(progress) {
  const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const fill = document.getElementById('hero-progress-fill');
  const knob = document.getElementById('hero-progress-knob');
  if (fill) fill.style.width = `${percent}%`;
  if (knob) knob.style.left = `${percent}%`;
  setText('#hero-progress-percent', formatPercent(percent / 100));
}

function bubblesSVG(clusters) {
  const spots = [
    [18, 15, 7.5],
    [35, 17, 4.5],
    [26, 30, 6],
    [12, 35, 5.5],
    [40, 34, 6.5]
  ];
  const parts = [`<svg class="art-svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">`];
  clusters.slice(0, spots.length).forEach((cluster, i) => {
    const [cx, cy, radius] = spots[i];
    const base = Math.max(3, Math.min(8, radius + Math.min(1, cluster.count * 0.15)));
    const warm = i === 0 || i === 3;
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${base.toFixed(1)}" fill="${warm ? '#f0b269' : '#94a8bf'}" opacity="${warm ? 0.92 : 0.78}"/>`
    );
  });
  parts.push(`</svg>`);
  return parts.join('');
}

export function hydrate({ index, clusterModel, player }) {
  const byId = new Map(index.items.map((item) => [item.id, item]));

  const hero = byId.get('meridian-of-dust') || index.items.find((item) => item.category === 'film') || null;
  if (hero) {
    const stored = player.progressOf(hero.id);
    const progress = stored > 0 ? stored : hero.progress || 0;
    paintHeroProgress(progress);
    const card = document.querySelector('[data-card="hero"]');
    if (card) card.dataset.heroItem = hero.id;
  }

  const moviesCover = document.querySelector('[data-cover="movies"]');
  const featured =
    index.items.find((item) => item.featuredMovies) ||
    index.items.find((item) => ['anime', 'series', 'film'].includes(item.category)) ||
    null;
  if (featured) mountCover(moviesCover, featured, { ratio: 'poster' });

  const trending = index.items
    .filter((item) => ['film', 'anime', 'series'].includes(item.category) && item.id !== 'meridian-of-dust')
    .map((item) => item.title)
    .sort((a, b) => a.length - b.length)
    .slice(0, 2);
  if (trending.length) setText('#movies-featured-sub', `Trending: ${trending.join(' / ')}`);

  const podcast = byId.get('glass-station-nine') || index.items.find((item) => item.category === 'podcast') || null;
  if (podcast) {
    mountCover(document.querySelector('[data-cover="podcast"]'), podcast, { ratio: 'square' });
    const show = podcast.show || podcast.title;
    const episode = podcast.episodeTitle || (podcast.episode ? `Episode ${podcast.episode}` : '');
    setText('#dl-subtitle', episode ? `${show} — ${episode}` : show);
  }

  const graphHost = document.getElementById('cluster-graph');
  if (graphHost) graphHost.innerHTML = bubblesSVG(clusterModel.clusters);

  return { hero, featured, podcast };
}
