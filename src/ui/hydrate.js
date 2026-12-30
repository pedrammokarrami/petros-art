import { formatPercent } from '../core/format.js';
import { paintCover } from './covers.js';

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
    [17, 16],
    [33, 14],
    [25, 27],
    [11, 34],
    [37, 32]
  ];
  const parts = [`<svg class="art-svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">`];
  clusters.forEach((cluster, i) => {
    const spot = spots[i % spots.length];
    const radius = Math.min(8, 3.4 + cluster.count * 1.1);
    const warm = i === 0 || i === 3;
    parts.push(
      `<circle cx="${spot[0]}" cy="${spot[1]}" r="${radius.toFixed(1)}" fill="${warm ? '#f0b269' : '#93a7bd'}" opacity="${warm ? 0.9 : 0.74}"/>`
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
  if (featured) paintCover(moviesCover, featured, { ratio: 'poster' });

  const cinemaTitles = index.items
    .filter((item) => ['anime', 'series', 'film'].includes(item.category))
    .slice(0, 2)
    .map((item) => item.title);
  if (cinemaTitles.length) setText('#movies-featured-sub', `Trending: ${cinemaTitles.join(' / ')}`);

  const podcast = byId.get('glass-station-nine') || index.items.find((item) => item.category === 'podcast') || null;
  if (podcast) {
    paintCover(document.querySelector('[data-cover="podcast"]'), podcast, { ratio: 'square' });
    const show = podcast.show || podcast.title;
    const episode = podcast.episodeTitle || (podcast.episode ? `Episode ${podcast.episode}` : '');
    setText('#dl-subtitle', episode ? `${show} — ${episode}` : show);
  }

  const graphHost = document.getElementById('cluster-graph');
  if (graphHost) graphHost.innerHTML = bubblesSVG(clusterModel.clusters);

  return { hero, featured, podcast };
}
