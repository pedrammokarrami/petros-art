import { parseMediaName } from './metadata.js';

const HINT_WEIGHT = 4;

function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function classifyRecord(record, clusters = []) {
  const file = record.file || (record.source && record.source.file) || '';
  const parsed = record.parsed || parseMediaName(file);
  const sidecar = record.sidecar || {};
  const hint = String(record.hint || '');
  const hintTokens = tokenize(hint);
  const genreTokens = tokenize(sidecar.genre);
  const titleTokens = tokenize(parsed.title);
  const scores = new Map();
  const reasons = [];

  const bump = (id, amount, reason) => {
    scores.set(id, (scores.get(id) || 0) + amount);
    reasons.push(`${id}: +${amount} (${reason})`);
  };

  for (const cluster of clusters) {
    const keywords = Array.isArray(cluster.keywords) ? cluster.keywords.map((k) => String(k).toLowerCase()) : [];
    if (keywords.length === 0) continue;
    if (hintTokens.some((token) => keywords.includes(token))) {
      bump(cluster.id, HINT_WEIGHT, `folder hint "${hint}"`);
    }
    if (genreTokens.some((token) => keywords.includes(token))) {
      bump(cluster.id, 2, `genre "${sidecar.genre}"`);
    }
    if (titleTokens.some((token) => keywords.includes(token))) {
      bump(cluster.id, 1, `title token "${parsed.title}"`);
    }
  }

  if (parsed.kind === 'audio') {
    if (sidecar.artist || sidecar.album) bump('song', 2, 'audio with artist metadata');
    if (parsed.episode !== null || sidecar.show || /episode|ep\b/i.test(parsed.base)) {
      bump('podcast', 3, 'audio episode');
    }
    if (!sidecar.artist && !sidecar.album && parsed.episode === null && !sidecar.show) {
      bump('song', 1, 'audio default');
    }
  } else if (parsed.kind === 'video') {
    if (parsed.season !== null || parsed.episode !== null) {
      bump('series', 3, `episode marker S${parsed.season ?? '?'}E${parsed.episode ?? '?'}`);
    } else {
      bump('film', 1, 'feature-length video default');
    }
    if (/anime|ova|ona|subbed|dubbed/i.test(`${parsed.title} ${hint} ${sidecar.genre || ''}`)) {
      bump('anime', 3, 'anime marker');
    }
  }

  let category = clusters.length ? clusters[0].id : 'film';
  let bestScore = 0;
  for (const cluster of clusters) {
    const score = scores.get(cluster.id) || 0;
    if (score > bestScore) {
      bestScore = score;
      category = cluster.id;
    }
  }
  const total = [...scores.values()].reduce((sum, value) => sum + value, 0) || 1;
  const confidence = bestScore > 0 ? Math.min(1, bestScore / total + 0.25) : 0.35;

  return {
    category,
    confidence: Math.round(confidence * 100) / 100,
    reasons
  };
}
