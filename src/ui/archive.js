import { escapeHTML, formatBytes, formatDuration, formatPercent } from '../core/format.js';
import { coverSVG } from './covers.js';
import { upgradeCover } from './cover-api.js';

const CINEMA = ['film', 'series', 'anime'];

export function initArchive({ index, clusterModel, player }) {
  const view = document.getElementById('archive');
  const grid = document.getElementById('archive-grid');
  const filters = document.getElementById('archive-filters');
  const countLabel = document.getElementById('archive-count');
  const queryHost = document.getElementById('archive-query');
  const detail = document.getElementById('archive-detail');
  const back = document.getElementById('archive-back');
  if (!view || !grid) {
    return { open() {}, close() {}, get isOpen() { return false; } };
  }

  const byId = new Map(index.items.map((item) => [item.id, item]));
  const clustersById = new Map(clusterModel.clusters.map((cluster) => [cluster.id, cluster]));
  const state = { open: false, category: 'all', query: '', selectedId: null };

  function filtered() {
    const terms = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return index.items
      .filter((item) => {
        if (state.category === 'cinema' && !CINEMA.includes(item.category)) return false;
        if (state.category !== 'all' && state.category !== 'cinema' && item.category !== state.category) return false;
        if (terms.length === 0) return true;
        const haystack = [item.title, item.artist, item.show, item.genre, item.year, item.category, item.episodeTitle, item.folderPath]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .sort((a, b) => String(b.downloadedAt || '').localeCompare(String(a.downloadedAt || '')));
  }

  function chipLabel() {
    if (state.category === 'cinema') return 'Cinema';
    if (state.category === 'all') return 'the archive';
    const cluster = clustersById.get(state.category);
    return cluster ? cluster.label : state.category;
  }

  function renderFilters() {
    if (!filters) return;
    const cinemaCount = CINEMA.reduce((sum, id) => sum + (index.byCategory[id] || 0), 0);
    const chips = [
      { id: 'all', label: 'All', count: index.items.length },
      { id: 'cinema', label: 'Cinema', count: cinemaCount }
    ].concat(clusterModel.clusters.map((cluster) => ({ id: cluster.id, label: cluster.label, count: cluster.count })));

    filters.innerHTML = chips
      .map(
        (chip) => `<button type="button" class="chip${chip.id === state.category ? ' is-active' : ''}" role="tab" aria-selected="${chip.id === state.category}" data-cluster="${escapeHTML(chip.id)}">
          <span>${escapeHTML(chip.label)}</span><em>${chip.count}</em>
        </button>`
      )
      .join('');
  }

  function renderQuery() {
    if (!queryHost) return;
    const query = state.query.trim();
    if (!query) {
      queryHost.hidden = true;
      queryHost.innerHTML = '';
      return;
    }
    queryHost.hidden = false;
    queryHost.innerHTML = `<span class="query-pill">“${escapeHTML(query)}”<button type="button" class="query-clear" aria-label="Clear search">×</button></span>`;
  }

  function renderGrid() {
    const items = filtered();
    if (countLabel) {
      countLabel.textContent = `${items.length} item${items.length === 1 ? '' : 's'} · ${chipLabel()}`;
    }
    if (items.length === 0) {
      grid.innerHTML = `<p class="archive-empty">Nothing in ${escapeHTML(chipLabel())}${
        state.query.trim() ? ` for “${escapeHTML(state.query.trim())}”` : ''
      } yet. New downloads are classified and filed here automatically.</p>`;
      return;
    }
    grid.innerHTML = items
      .map((item) => {
        const cluster = clustersById.get(item.category);
        const accent = cluster ? cluster.accent : '#f0a54a';
        const progress = item.progress > 0 && item.progress < 1 ? formatPercent(item.progress) : null;
        return `<button type="button" class="archive-item${item.id === state.selectedId ? ' is-selected' : ''}" data-item="${escapeHTML(item.id)}">
          <span class="archive-cover" data-cover-id="${escapeHTML(item.id)}">${coverSVG(item, { ratio: item.kind === 'audio' ? 'square' : 'poster' })}</span>
          <span class="archive-item-body">
            <span class="archive-item-title">${escapeHTML(item.title)}</span>
            <span class="archive-item-meta">${escapeHTML(
              [cluster ? cluster.label : item.category, item.year, item.artist || item.show || item.quality]
                .filter(Boolean)
                .join(' · ')
            )}</span>
            <span class="archive-item-foot">
              <span class="pill" style="--pill: ${escapeHTML(accent)}">${escapeHTML(cluster ? cluster.label : item.category)}</span>
              ${progress ? `<span class="archive-item-progress">${progress}</span>` : ''}
            </span>
          </span>
        </button>`;
      })
      .join('');
    for (const host of grid.querySelectorAll('.archive-cover[data-cover-id]')) {
      const item = byId.get(host.dataset.coverId);
      if (item) upgradeCover(host, item);
    }
  }

  function detailRows(item) {
    const cluster = clustersById.get(item.category);
    const rows = [
      ['Category', cluster ? cluster.label : item.category],
      item.year ? ['Year', String(item.year)] : null,
      item.genre ? ['Genre', item.genre] : null,
      item.artist ? ['Artist', item.artist] : null,
      item.album ? ['Album', item.album] : null,
      item.show ? ['Show', item.show] : null,
      item.episodeTitle ? ['Episode', item.episodeTitle] : null,
      item.season && item.episode
        ? ['Marker', `S${String(item.season).padStart(2, '0')}E${String(item.episode).padStart(2, '0')}`]
        : null,
      item.episodes ? ['Episodes', String(item.episodes)] : null,
      item.durationSec ? ['Duration', formatDuration(item.durationSec)] : null,
      item.sizeBytes ? ['Size', formatBytes(item.sizeBytes)] : null,
      item.quality ? ['Quality', item.quality] : null,
      item.folderPath ? ['Folder', item.folderPath] : null,
      item.downloadedAt ? ['Added', String(item.downloadedAt).slice(0, 10)] : null
    ].filter(Boolean);

    return rows
      .map(
        ([label, value]) =>
          `<div class="detail-row"><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`
      )
      .join('');
  }

  function openDetail(id) {
    const item = byId.get(id);
    if (!item || !detail) return;
    state.selectedId = id;
    const cluster = clustersById.get(item.category);
    const accent = cluster ? cluster.accent : '#f0a54a';
    const stored = player.progressOf(item.id);
    const progress = stored > 0 ? stored : item.progress || 0;
    const label = progress > 0 && progress < 1 ? `Resume from ${formatPercent(progress)}` : 'Play';

    detail.hidden = false;
    detail.innerHTML = `<div class="detail-sheet" style="--pill: ${escapeHTML(accent)}">
      <button type="button" class="detail-close" data-action="close" aria-label="Close details">×</button>
      <div class="detail-cover" data-cover-id="${escapeHTML(item.id)}">${coverSVG(item, { ratio: item.kind === 'audio' ? 'square' : 'poster' })}</div>
      <div class="detail-body">
        <p class="eyebrow">${escapeHTML(cluster ? cluster.label : item.category)}${item.year ? ` · ${escapeHTML(String(item.year))}` : ''}</p>
        <h3 class="detail-title">${escapeHTML(item.title)}</h3>
        ${item.description ? `<p class="detail-description">${escapeHTML(item.description)}</p>` : ''}
        <dl class="detail-rows">${detailRows(item)}</dl>
        <div class="detail-actions">
          <button type="button" class="btn-amber" data-action="play" data-item="${escapeHTML(item.id)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>
            <span class="btn-label">${escapeHTML(label)}</span>
          </button>
          <button type="button" class="btn-ghost" data-action="close">Back</button>
        </div>
      </div>
    </div>`;

    renderGrid();
    const detailCover = detail.querySelector('.detail-cover[data-cover-id]');
    if (detailCover) upgradeCover(detailCover, item);
    const focusTarget = detail.querySelector('[data-action="play"]');
    if (focusTarget) focusTarget.focus();
  }

  function closeDetail() {
    if (!detail || detail.hidden) return;
    const previous = state.selectedId;
    detail.hidden = true;
    detail.innerHTML = '';
    state.selectedId = null;
    renderGrid();
    if (previous) {
      const row = grid.querySelector(`[data-item="${previous}"]`);
      if (row) row.focus();
    }
  }

  function render() {
    renderFilters();
    renderQuery();
    renderGrid();
  }

  function open({ query = '', category = 'all', itemId = null } = {}) {
    state.open = true;
    state.category = category || 'all';
    state.query = query || '';
    state.selectedId = null;
    if (detail) {
      detail.hidden = true;
      detail.innerHTML = '';
    }
    render();
    view.hidden = false;
    document.body.classList.add('archive-open');
    if (back) back.focus();
    if (itemId) openDetail(itemId);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    state.selectedId = null;
    if (detail) {
      detail.hidden = true;
      detail.innerHTML = '';
    }
    view.hidden = true;
    document.body.classList.remove('archive-open');
    const explore = document.getElementById('explore-all');
    if (explore) explore.focus();
  }

  filters &&
    filters.addEventListener('click', (event) => {
      const chip = event.target.closest('.chip');
      if (!chip) return;
      state.category = chip.dataset.cluster || 'all';
      renderFilters();
      renderGrid();
    });

  grid.addEventListener('click', (event) => {
    const row = event.target.closest('.archive-item');
    if (!row) return;
    openDetail(row.dataset.item);
  });

  if (queryHost) {
    queryHost.addEventListener('click', (event) => {
      if (!event.target.closest('.query-clear')) return;
      state.query = '';
      renderQuery();
      renderGrid();
    });
  }

  if (detail) {
    detail.addEventListener('click', (event) => {
      const closeButton = event.target.closest('[data-action="close"]');
      if (closeButton) {
        closeDetail();
        return;
      }
      const playButton = event.target.closest('[data-action="play"]');
      if (!playButton) return;
      const item = byId.get(playButton.dataset.item);
      if (!item) return;
      const stored = player.progressOf(item.id);
      const position = stored > 0 ? stored : item.progress || 0;
      player.load(item, { position }).play();
      const label = playButton.querySelector('.btn-label');
      if (label) label.textContent = 'Playing';
      playButton.classList.add('is-playing');
    });
  }

  if (back) back.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !state.open) return;
    const active = document.activeElement;
    if (active && active.id === 'search-input') return;
    if (detail && !detail.hidden) {
      closeDetail();
    } else {
      close();
    }
  });

  return {
    open,
    close,
    get isOpen() {
      return state.open;
    }
  };
}
