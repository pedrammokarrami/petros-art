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
import {
  buildCoverQuery,
  getCachedCover,
  pickArtwork,
  pickTvmazeImage,
  pickWikipediaThumbnail,
  providerFor,
  saveCachedCover,
  tvmazeSearchUrl,
  upgradeArtworkUrl,
  wikipediaSearchUrl
} from '../src/core/cover-provider.js';
import { buildBeatPlan } from '../src/ui/motion.js';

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
    dune: 'film',
    severance: 'series',
    dark: 'series',
    'spirited-away': 'anime',
    'your-name': 'anime',
    'princess-mononoke': 'anime',
    'in-the-end': 'song',
    numb: 'song',
    teardrop: 'song',
    'glass-station-nine': 'podcast',
    'dust-and-signal': 'podcast'
  };
  assert.equal(library.length, Object.keys(expected).length);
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
  assert.equal(hero.progress, 0.42);
  assert.ok(hero.folderPath.startsWith('Media/Films/Meridian of Dust (2024)/'));

  const podcast = index.items.find((item) => item.id === 'glass-station-nine');
  assert.ok(podcast.folderPath.startsWith('Media/Podcasts/Glass Station Nine (2026)/'));

  const track = index.items.find((item) => item.id === 'teardrop');
  assert.equal(track.artist, 'Massive Attack');
  assert.ok(track.folderPath.startsWith('Media/Music/Teardrop (1998)/'));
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

test('canvas data and index.html stay in sync', () => {  const ids = canvas.cards.map((card) => card.id);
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
    'src/ui/covers.js',
    'src/ui/waves.js',
    'src/ui/cover-api.js'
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

test('cover provider builds a distinct online query per item and upgrades artwork', () => {
  const index = buildIndex(library, clusters);
  const seen = new Set();
  for (const item of index.items) {
    const query = buildCoverQuery(item);
    assert.ok(query, `${item.id} has no cover query`);
    assert.ok(query.term.length > 0);
    assert.ok(['movie', 'tvShow', 'music', 'podcast'].includes(query.media));
    const key = `${query.media}:${query.term}`;
    assert.ok(!seen.has(key), `${item.id} shares the cover query ${key}`);
    seen.add(key);
  }

  const song = index.items.find((item) => item.id === 'in-the-end');
  assert.deepEqual(buildCoverQuery(song), { term: 'In the End Linkin Park', media: 'music', entity: 'song' });
  assert.equal(providerFor(song), 'itunes');
  const film = index.items.find((item) => item.id === 'dune');
  assert.equal(buildCoverQuery(film).media, 'movie');
  assert.equal(buildCoverQuery(film).term, 'Dune 2021');
  assert.equal(providerFor(film), 'wikipedia');
  const series = index.items.find((item) => item.id === 'severance');
  assert.equal(buildCoverQuery(series).media, 'tvShow');
  assert.equal(providerFor(series), 'tvmaze');
  const anime = index.items.find((item) => item.id === 'spirited-away');
  assert.equal(providerFor(anime), 'wikipedia');
  const podcast = index.items.find((item) => item.id === 'glass-station-nine');
  assert.equal(buildCoverQuery(podcast).media, 'podcast');
  assert.equal(providerFor(podcast), 'itunes');

  assert.equal(
    upgradeArtworkUrl('https://is1-ssl.mzstatic.com/image/thumb/a/b/100x100bb.jpg'),
    'https://is1-ssl.mzstatic.com/image/thumb/a/b/600x600bb.jpg'
  );

  const picked = pickArtwork(
    {
      results: [
        { trackName: 'Unrelated', artistName: 'Nobody', artworkUrl100: 'https://x/100x100bb.jpg' },
        {
          trackName: 'In the End',
          artistName: 'Linkin Park',
          artworkUrl100: 'https://is1.mzstatic.com/cover/100x100bb.jpg'
        }
      ]
    },
    { title: 'In the End', artist: 'Linkin Park' }
  );
  assert.equal(picked, 'https://is1.mzstatic.com/cover/600x600bb.jpg');
  assert.equal(pickArtwork({ results: [] }, { title: 'Nothing' }), null);

  const wikiUrl = wikipediaSearchUrl(film);
  assert.ok(wikiUrl.startsWith('https://en.wikipedia.org/w/api.php?'));
  assert.ok(wikiUrl.includes('origin=*'));
  assert.ok(wikiUrl.includes('pilicense=any'));
  assert.equal(wikipediaSearchUrl(song), null);
  assert.equal(
    pickWikipediaThumbnail({ query: { pages: { 1: { thumbnail: { source: 'https://upload.wikimedia.org/poster.jpg' } } } } }),
    'https://upload.wikimedia.org/poster.jpg'
  );
  assert.equal(pickWikipediaThumbnail({ query: { pages: { 1: { thumbnail: { source: 'http://insecure' } } } } }), null);

  assert.equal(tvmazeSearchUrl(series), 'https://api.tvmaze.com/singlesearch/shows?q=Severance');
  assert.equal(tvmazeSearchUrl(song), null);
  assert.equal(pickTvmazeImage({ image: { medium: 'https://static.tvmaze.com/a.jpg', original: 'https://static.tvmaze.com/b.jpg' } }), 'https://static.tvmaze.com/b.jpg');
  assert.equal(pickTvmazeImage({ image: null }), null);

  const cache = { items: {} };
  saveCachedCover(cache, 'dune', 'https://cdn/cover.jpg', 'itunes', 1000);
  assert.equal(getCachedCover(cache, 'dune', 2000, 10000), 'https://cdn/cover.jpg');
  assert.equal(getCachedCover(cache, 'dune', 20000, 10000), null);
  assert.equal(getCachedCover(null, 'dune'), null);
});

test('entrance plan builds a Web Animation for every beat from motion.json', () => {
  const plan = buildBeatPlan(motion);
  const byId = new Map(plan.map((beat) => [beat.id, beat]));
  const expected = ['header', 'search', 'hero', 'arena', 'movies', 'clusters', 'music', 'downloads', 'explore', 'search-arrow', 'ambience'];
  for (const id of expected) assert.ok(byId.has(id), `plan is missing the ${id} beat`);
  for (const beat of plan) {
    assert.ok(beat.selector.length > 0, `${beat.id} has no selector`);
    assert.ok(Array.isArray(beat.keyframes) && beat.keyframes.length === 2, `${beat.id} needs two keyframes`);
    assert.equal(beat.keyframes[1].opacity, 1);
    assert.ok(Number.isFinite(beat.delay) && beat.delay >= 0);
    assert.ok(Number.isFinite(beat.duration) && beat.duration > 0);
  }
  assert.equal(byId.get('search').selector, '.search-shell');
  assert.equal(byId.get('search').origin, 'left center');
  assert.equal(byId.get('hero').keyframes[0].transform, 'scale(0.96)');
  assert.equal(byId.get('arena').keyframes[0].transform, 'translateX(-56px)');
  assert.equal(byId.get('header').keyframes[0].transform, 'translateY(-12px)');
  assert.equal(byId.get('search-arrow').keyframes[0].transform, undefined);
  for (const beat of plan) {
    const spec = motion.entrance[beat.id];
    if (spec) {
      assert.equal(beat.delay, spec.delay);
      assert.equal(beat.duration, spec.duration);
      assert.equal(beat.easing, spec.easing);
    }
  }
});
