import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { parseMediaName } from '../src/core/metadata.js';
import { classifyRecord } from '../src/core/classifier.js';
import { buildIndex } from '../src/core/indexer.js';
import { buildClusters } from '../src/core/cluster.js';
import { runPipeline, runPipelineAll } from '../src/core/pipeline.js';
import { createPlayer } from '../src/core/player.js';
import { waveformBars, seededRandom } from '../src/core/waveform.js';
import { formatBytes, formatClock, formatDuration, formatPercent, formatRemaining, slugify, hashString } from '../src/core/format.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function readJSON(relative) {
  return JSON.parse(await readFile(path.join(root, relative), 'utf8'));
}

const clusters = (await readJSON('data/clusters.json')).clusters;
const library = (await readJSON('data/library.json')).records;
const motion = await readJSON('data/motion.json');
const canvas = await readJSON('data/canvas.json');
const html = await readFile(path.join(root, 'index.html'), 'utf8');

test('filename parser extracts title, year, episode markers and quality', () => {
  const movie = parseMediaName('Meridian.of.Dust.2024.2160p.WEB-DL.x265.mkv');
  assert.equal(movie.title, 'Meridian of Dust');
  assert.equal(movie.year, 2024);
  assert.equal(movie.quality, '2160p');
  assert.equal(movie.kind, 'video');

  const episode = parseMediaName('Northline.S02E04.1080p.WEB-DL.mkv');
  assert.equal(episode.title, 'Northline');
  assert.equal(episode.season, 2);
  assert.equal(episode.episode, 4);

  const podcast = parseMediaName('Glass.Station.Nine.Episode.10.mp3');
  assert.equal(podcast.title, 'Glass Station Nine');
  assert.equal(podcast.episode, 10);
  assert.equal(podcast.kind, 'audio');

  const track = parseMediaName('03 - Ember Drift.flac');
  assert.equal(track.title, 'Ember Drift');
  assert.equal(track.kind, 'audio');
});

test('classifier files every fixture into the right cluster', () => {
  const expected = {
    'meridian-of-dust': 'film',
    'nine-lanterns': 'anime',
    northline: 'series',
    'static-harbor': 'series',
    'paper-comet': 'anime',
    'the-long-quiet': 'film',
    'in-the-end': 'song',
    'ember-drift': 'song',
    'midnight-glass': 'song',
    'glass-station-nine': 'podcast',
    'dust-and-signal': 'podcast',
    'atlas-of-ash': 'anime'
  };
  for (const record of library) {
    const verdict = classifyRecord(record, clusters);
    assert.equal(verdict.category, expected[record.id], `${record.id} classified as ${verdict.category}`);
    assert.ok(verdict.confidence > 0 && verdict.confidence <= 1);
    assert.ok(verdict.reasons.length > 0);
  }
});

test('indexer builds items, folder plans and per-category counts', () => {
  const index = buildIndex(library, clusters);
  assert.equal(index.items.length, 12);
  assert.deepEqual(index.byCategory, { film: 2, series: 2, anime: 3, song: 3, podcast: 2 });

  const hero = index.items.find((item) => item.id === 'meridian-of-dust');
  assert.equal(hero.progress, 0.62);
  assert.ok(hero.folderPath.startsWith('Media/Films/Meridian of Dust (2024)/'));

  const podcast = index.items.find((item) => item.id === 'glass-station-nine');
  assert.ok(podcast.folderPath.startsWith('Media/Podcasts/Glass Station Nine (2026)/'));

  const track = index.items.find((item) => item.id === 'ember-drift');
  assert.equal(track.artist, 'Nova Vale');
  assert.ok(track.folderPath.startsWith('Media/Music/Ember Drift (2024)/'));
});

test('cluster builder groups items and produces a graph', () => {
  const index = buildIndex(library, clusters);
  const model = buildClusters(index, clusters);
  assert.equal(model.clusters.length, 5);
  assert.deepEqual(
    model.clusters.map((cluster) => [cluster.id, cluster.count]),
    [['film', 2], ['series', 2], ['anime', 3], ['song', 3], ['podcast', 2]]
  );
  assert.equal(model.graph.nodes.length, 5);
  assert.equal(model.summary.indexed, 12);
  for (const cluster of model.clusters) {
    for (const item of cluster.items) assert.equal(item.category, cluster.id);
  }
});

test('post-download pipeline reports its stages and output', () => {
  const sample = {
    file: 'Unknown.Film.2021.1080p.WEB-DL.mkv',
    hint: 'Movies',
    sidecar: { genre: 'Documentary' }
  };
  const result = runPipeline(sample, clusters);
  assert.deepEqual(
    result.steps.map((step) => step.stage),
    ['download', 'extract-metadata', 'classify', 'folder-plan', 'index']
  );
  assert.equal(result.item.category, 'film');
  assert.equal(result.item.title, 'Unknown Film');
  assert.equal(result.item.year, 2021);
  assert.ok(result.item.folderPath.startsWith('Media/Films/Unknown Film (2021)/'));

  const all = runPipelineAll(library, clusters);
  assert.equal(all.runs.length, 12);
  assert.equal(all.index.items.length, 12);
});

test('player keeps progress and volume across sessions', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value))
  };
  const player = createPlayer({ storage, volume: 0.5 });
  const item = { id: 'in-the-end', durationSec: 216 };

  const seen = [];
  const off = player.subscribe((snapshot) => seen.push(snapshot.currentId));

  player.load(item, { position: 0.25 });
  assert.equal(player.progressOf('in-the-end'), 0.25);
  player.play();
  assert.equal(player.snapshot().isPlaying, true);
  player.seek(0.5);
  player.setVolume(0.9);
  player.pause();
  assert.equal(player.snapshot().isPlaying, false);
  assert.ok(seen.includes('in-the-end'));
  off();

  const restored = createPlayer({ storage });
  assert.equal(restored.progressOf('in-the-end'), 0.5);
  assert.equal(restored.snapshot().volume, 0.9);
  assert.equal(restored.snapshot().currentId, 'in-the-end');
  assert.ok(restored.snapshot().recent.includes('in-the-end'));

  const broken = createPlayer({
    storage: {
      getItem: () => '{not json',
      setItem: () => {
        throw new Error('quota');
      }
    }
  });
  assert.equal(broken.progressOf('anything'), 0);
});

test('waveform generator is deterministic and bounded', () => {
  const a = waveformBars({ seed: 1234, count: 56 });
  const b = waveformBars({ seed: 1234, count: 56 });
  const c = waveformBars({ seed: 4321, count: 56 });
  assert.equal(a.length, 56);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const value of a) assert.ok(value >= 0 && value <= 1);

  const random = seededRandom(7);
  const first = random();
  assert.ok(first >= 0 && first < 1);
  assert.equal(hashString('petros-art'), hashString('petros-art'));
  assert.notEqual(hashString('petros-art'), hashString('petros-arts'));
});

test('formatters produce readable strings', () => {
  assert.equal(formatBytes(13841203200), '12.9 GB');
  assert.equal(formatClock(216), '3:36');
  assert.equal(formatClock(3725), '1:02:05');
  assert.equal(formatDuration(6120), '1h 42m');
  assert.equal(formatPercent(0.62), '62%');
  assert.equal(formatRemaining(6120, 0.62), '39m left');
  assert.equal(slugify('The Long Quiet (2022)'), 'the-long-quiet-2022');
});

test('motion timeline matches the designed entrance windows', () => {
  const expected = {
    ambience: [0, 350],
    header: [120, 360],
    search: [220, 340],
    hero: [300, 460],
    arena: [420, 400],
    movies: [520, 400],
    clusters: [560, 400],
    music: [600, 380],
    downloads: [680, 420],
    explore: [720, 400]
  };
  for (const [id, [delay, duration]] of Object.entries(expected)) {
    const spec = motion.entrance[id];
    assert.ok(spec, `missing motion spec for ${id}`);
    assert.equal(spec.delay, delay, `${id} delay`);
    assert.equal(spec.duration, duration, `${id} duration`);
    assert.ok(spec.delay + spec.duration <= motion.settle.at, `${id} finishes before settle`);
    assert.ok(typeof spec.easing === 'string' && spec.easing.includes('cubic-bezier'));
  }
  assert.equal(motion.settle.at, 1180);
  assert.equal(motion.settle.mode, 'on-demand');
});

test('canvas data and index.html stay in sync', () => {
  const ids = canvas.cards.map((card) => card.id);
  assert.equal(ids.length, 9);
  for (const id of ids) {
    assert.ok(html.includes(`data-card="${id}"`), `index.html is missing the ${id} zone`);
    assert.ok(motion.entrance[id], `motion.json is missing the ${id} entrance`);
  }
  for (const label of [
    'Meridian of Dust',
    'S1 · E3: The Lost Threshold',
    'Resume',
    'Arena / Live Stream',
    'Movies &amp; Anime',
    'Cinema &amp; Shows',
    'Open Cinema',
    'Search &amp; AI Clusters',
    'AI Recommendations',
    'In the End — Linkin Park',
    'Podcasts &amp; Downloads',
    'Glass Station Nine — Episode 10',
    'Explore All Media',
    'Search movies, music, anime, podcasts...'
  ]) {
    assert.ok(html.includes(label), `index.html is missing "${label}"`);
  }
  assert.ok(html.includes('styles/motion.css'));
  assert.ok(html.includes('src/main.js'));
  assert.ok(!/role="tablist"[\s\S]*bottom-nav/.test(html));
});

test('every element id the UI modules ask for exists in index.html', async () => {
  const htmlIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  const modules = [
    'src/main.js',
    'src/ui/motion.js',
    'src/ui/ambience.js',
    'src/ui/hydrate.js',
    'src/ui/search.js',
    'src/ui/archive.js',
    'src/ui/audio.js',
    'src/ui/downloads.js',
    'src/ui/covers.js'
  ];
  for (const module of modules) {
    const source = await readFile(path.join(root, module), 'utf8');
    for (const match of source.matchAll(/getElementById\('([^']+)'\)/g)) {
      assert.ok(htmlIds.has(match[1]), `${module} asks for #${match[1]}, which index.html does not have`);
    }
    for (const match of source.matchAll(/data-(card|cover|download)="([a-z]+)"/g)) {
      assert.ok(
        html.includes(`data-${match[1]}="${match[2]}"`),
        `${module} asks for data-${match[1]}="${match[2]}", which index.html does not have`
      );
    }
  }
});
