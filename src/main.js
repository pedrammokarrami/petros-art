import { loadCanvasData } from './core/loader.js';
import { runPipelineAll } from './core/pipeline.js';
import { buildClusters } from './core/cluster.js';
import { createPlayer } from './core/player.js';
import { initMotion } from './ui/motion.js';
import { initAmbience } from './ui/ambience.js';
import { hydrate } from './ui/hydrate.js';
import { initSearch } from './ui/search.js';
import { initAudio } from './ui/audio.js';
import { initDownloads } from './ui/downloads.js';
import { initArenaWave } from './ui/waves.js';
import { initArchive } from './ui/archive.js';

function safeStorage() {
  try {
    const storage = window.localStorage;
    const probe = '__petros_art_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

function showBootError(error) {
  const host = document.createElement('div');
  host.className = 'boot-error';
  host.setAttribute('role', 'alert');
  host.textContent = `The canvas data could not be loaded (${error && error.message ? error.message : 'unknown error'}). Reload the page to try again.`;
  document.body.appendChild(host);
}

async function boot() {
  const data = await loadCanvasData();
  const clusterDefs = (data.clusters && data.clusters.clusters) || [];
  const records = (data.library && data.library.records) || [];

  const { index } = runPipelineAll(records, clusterDefs);
  const clusterModel = buildClusters(index, clusterDefs);
  const player = createPlayer({ storage: safeStorage() });

  initAmbience(data.motion);
  const entrance = initMotion(data.motion);
  const mounted = hydrate({ index, clusterModel, player });
  const archive = initArchive({ index, clusterModel, player });
  initSearch({ index, clusterModel, archive });
  initAudio({ index, clusterModel, player });
  initArenaWave();
  initDownloads({ index });
  // The entrance starts only once the covers, cluster mark and waveforms are in the DOM,
  // and it runs on every visit (plus back/forward cache restores and ?entrance=replay).
  entrance.run();

  const heroButton = document.getElementById('hero-resume');
  if (heroButton) {
    heroButton.addEventListener('click', () => {
      const heroCard = document.querySelector('[data-card="hero"]');
      const heroId = (heroCard && heroCard.dataset.heroItem) || 'meridian-of-dust';
      const hero = index.items.find((item) => item.id === heroId) || mounted.hero;
      if (!hero) return;
      const stored = player.progressOf(hero.id);
      const position = stored > 0 ? stored : hero.progress || 0;
      player.load(hero, { position }).play();
      heroButton.classList.add('is-playing');
      const label = heroButton.querySelector('.btn-label');
      if (label) label.textContent = 'Playing';
    });
  }

  const moviesOpen = document.getElementById('movies-open');
  if (moviesOpen) moviesOpen.addEventListener('click', () => archive.open({ category: 'cinema' }));

  const movieCover = document.querySelector('[data-cover="movies"]');
  if (movieCover) {
    movieCover.addEventListener('click', () => archive.open({ category: 'cinema' }));
  }

  const clustersExplore = document.getElementById('clusters-explore');
  if (clustersExplore) clustersExplore.addEventListener('click', () => archive.open({}));

  const exploreAll = document.getElementById('explore-all');
  if (exploreAll) exploreAll.addEventListener('click', () => archive.open({}));

  const dlOpen = document.getElementById('dl-open');
  if (dlOpen) dlOpen.addEventListener('click', () => archive.open({ category: 'podcast' }));

  window.PetrosArt = {
    version: '1.1.0',
    data,
    index,
    clusters: clusterModel,
    player,
    entrance,
    replayEntrance: () => entrance.replay(),
    openArchive: (options) => archive.open(options)
  };
}

boot().catch((error) => {
  console.error('[petros-art] boot failed', error);
  showBootError(error);
});
