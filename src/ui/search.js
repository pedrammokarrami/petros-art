import { escapeHTML } from '../core/format.js';

function itemSubtitle(item) {
  return [item.year, item.artist || item.show || item.genre || item.category].filter(Boolean).join(' · ');
}

export function initSearch({ index, clusterModel, archive }) {
  const input = document.getElementById('search-input');
  const go = document.getElementById('search-go');
  const panel = document.getElementById('search-panel');
  const zone = document.querySelector('[data-card="search"]');
  if (!input || !go || !panel) return;

  let rows = [];
  let active = -1;
  let debounce = 0;

  function matches(query) {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return index.items.filter((item) => {
      if (terms.length === 0) return true;
      const haystack = [item.title, item.artist, item.show, item.genre, item.year, item.category, item.episodeTitle]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }

  function paintActive() {
    rows.forEach((row, i) => row.classList.toggle('is-active', i === active));
    if (rows[active] && rows[active].scrollIntoView) rows[active].scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const query = input.value;
    const list = matches(query);
    const groups = clusterModel.clusters
      .map((cluster) => ({ cluster, items: list.filter((item) => item.category === cluster.id).slice(0, 3) }))
      .filter((group) => group.items.length > 0);

    if (groups.length === 0) {
      panel.innerHTML = `<p class="search-empty">No film, series, anime, song or podcast matches “${escapeHTML(query.trim())}”.</p>`;
      panel.hidden = false;
      rows = [];
      active = -1;
      return;
    }

    panel.innerHTML = groups
      .map(
        ({ cluster, items }) => `<div class="search-group">
          <span class="search-group-label" style="--accent: ${escapeHTML(cluster.accent)}">${escapeHTML(cluster.label)}</span>
          <ul class="search-list">${items
            .map(
              (item) => `<li><button type="button" class="search-row" data-item="${escapeHTML(item.id)}">
                <span class="search-row-title">${escapeHTML(item.title)}</span>
                <span class="search-row-meta">${escapeHTML(itemSubtitle(item))}</span>
              </button></li>`
            )
            .join('')}</ul>
        </div>`
      )
      .join('');

    panel.hidden = false;
    rows = [...panel.querySelectorAll('.search-row')];
    active = rows.length ? 0 : -1;
    paintActive();
  }

  function closePanel() {
    panel.hidden = true;
    active = -1;
  }

  function commit(itemId) {
    const query = input.value;
    closePanel();
    archive.open(itemId ? { query, itemId } : { query });
  }

  input.addEventListener('input', () => {
    window.clearTimeout(debounce);
    debounce = window.setTimeout(render, 120);
  });

  input.addEventListener('focus', render);

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (rows.length) {
        active = (active + 1) % rows.length;
        paintActive();
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (rows.length) {
        active = (active - 1 + rows.length) % rows.length;
        paintActive();
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0 && rows[active]) commit(rows[active].dataset.item || null);
      else commit(null);
    } else if (event.key === 'Escape') {
      closePanel();
      input.blur();
    }
  });

  panel.addEventListener('click', (event) => {
    const row = event.target.closest('.search-row');
    if (!row) return;
    commit(row.dataset.item || null);
  });

  go.addEventListener('click', () => {
    commit(null);
  });

  document.addEventListener('pointerdown', (event) => {
    if (zone && !zone.contains(event.target)) closePanel();
  });
}
