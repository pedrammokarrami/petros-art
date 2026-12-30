import { clamp01 } from './format.js';

const STORAGE_KEY = 'petros-art.playback.v2';

export function createPlayer({ storage = null, volume = 0.7 } = {}) {
  const listeners = new Set();
  const state = {
    currentId: null,
    isPlaying: false,
    volume: clamp01(volume),
    positions: {},
    recent: []
  };

  if (storage) {
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (saved.positions && typeof saved.positions === 'object') {
          for (const [key, value] of Object.entries(saved.positions)) {
            if (Number.isFinite(value)) state.positions[key] = clamp01(value);
          }
        }
        if (Number.isFinite(saved.volume)) state.volume = clamp01(saved.volume);
        if (typeof saved.currentId === 'string') state.currentId = saved.currentId;
        if (Array.isArray(saved.recent)) state.recent = saved.recent.filter((id) => typeof id === 'string').slice(0, 12);
      }
    } catch {
      /* a corrupt store falls back to defaults */
    }
  }

  function persist() {
    if (!storage) return;
    try {
      storage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          currentId: state.currentId,
          volume: state.volume,
          positions: state.positions,
          recent: state.recent
        })
      );
    } catch {
      /* storage may be full or blocked: playback still works in memory */
    }
  }

  function snapshot() {
    return {
      currentId: state.currentId,
      isPlaying: state.isPlaying,
      volume: state.volume,
      positions: { ...state.positions },
      recent: state.recent.slice()
    };
  }

  function emit() {
    const snap = snapshot();
    for (const listener of [...listeners]) {
      try {
        listener(snap);
      } catch (error) {
        console.error('[petros-art] playback listener failed', error);
      }
    }
  }

  const api = {
    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot());
      return () => listeners.delete(listener);
    },

    snapshot,

    progressOf(id) {
      const saved = state.positions[id];
      return Number.isFinite(saved) ? saved : 0;
    },

    load(item, { position } = {}) {
      if (!item) return api;
      state.currentId = item.id;
      if (Number.isFinite(position)) state.positions[item.id] = clamp01(position);
      state.recent = [item.id, ...state.recent.filter((id) => id !== item.id)].slice(0, 12);
      state.isPlaying = false;
      persist();
      emit();
      return api;
    },

    play() {
      if (!state.currentId) return api;
      state.isPlaying = true;
      emit();
      return api;
    },

    pause() {
      state.isPlaying = false;
      persist();
      emit();
      return api;
    },

    toggle() {
      if (!state.currentId) return api;
      state.isPlaying = !state.isPlaying;
      if (!state.isPlaying) persist();
      emit();
      return api;
    },

    seek(fraction) {
      if (!state.currentId) return api;
      state.positions[state.currentId] = clamp01(fraction);
      persist();
      emit();
      return api;
    },

    setVolume(value) {
      state.volume = clamp01(value);
      persist();
      emit();
      return api;
    }
  };

  return api;
}
