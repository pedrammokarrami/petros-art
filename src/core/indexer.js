import { parseMediaName } from './metadata.js';
import { classifyRecord } from './classifier.js';
import { hashString, slugify } from './format.js';

export function folderNameFor(category, clusters = []) {
  const cluster = clusters.find((entry) => entry.id === category);
  return cluster && cluster.folder ? cluster.folder : 'Unsorted';
}

export function buildItem(record, clusters = []) {
  const file = record.file || (record.source && record.source.file) || '';
  const parsed = parseMediaName(file);
  const sidecar = record.sidecar || {};
  const verdict = classifyRecord({ ...record, file, parsed }, clusters);
  const title = String(sidecar.title || parsed.title || file).trim();
  const year = Number.isFinite(sidecar.year) ? sidecar.year : parsed.year;
  const id = record.id ? String(record.id) : slugify(year ? `${title} ${year}` : title);
  const sizeBytes = Number(record.sizeBytes ?? (record.source && record.source.sizeBytes)) || 0;
  const durationSec = Number.isFinite(sidecar.durationSec) ? sidecar.durationSec : parsed.durationSec ?? null;
  const episode = Number.isFinite(sidecar.episode) ? sidecar.episode : parsed.episode;

  const item = {
    id,
    title,
    year: year || null,
    category: verdict.category,
    confidence: verdict.confidence,
    reasons: verdict.reasons,
    kind: parsed.kind,
    ext: parsed.ext,
    quality: sidecar.quality || parsed.quality || null,
    season: parsed.season,
    episode,
    genre: sidecar.genre || null,
    description: sidecar.description || null,
    artist: sidecar.artist || null,
    album: sidecar.album || null,
    show: sidecar.show || null,
    episodeTitle: sidecar.episodeTitle || null,
    episodes: Number.isFinite(sidecar.episodes) ? sidecar.episodes : null,
    durationSec,
    sizeBytes,
    downloadedAt: record.downloadedAt || (record.source && record.source.downloadedAt) || null,
    hint: record.hint || null,
    fileName: file,
    progress: Number.isFinite(record.progress) ? record.progress : 0,
    tags: Array.isArray(sidecar.tags) ? sidecar.tags.slice() : [],
    accent: sidecar.accent || null,
    seed: hashString(id),
    featuredMovies: record.featuredMovies === true
  };

  const folder = `Media/${folderNameFor(item.category, clusters)}/${year ? `${title} (${year})` : title}`;
  item.folderPath = `${folder}/${file || `${id}.${item.ext || 'bin'}`}`;
  item.folder = folder;
  return item;
}

export function buildIndex(records = [], clusters = []) {
  const items = records.map((record) => buildItem(record, clusters));
  const byCategory = {};
  for (const cluster of clusters) byCategory[cluster.id] = 0;
  let totalBytes = 0;
  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    totalBytes += item.sizeBytes || 0;
  }
  return {
    items,
    byCategory,
    stats: { total: items.length, totalBytes }
  };
}
