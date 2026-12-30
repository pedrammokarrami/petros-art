import {
  DownloadItem,
  MediaCategory,
  MediaItem,
  PlaybackStatus,
  Playlist,
} from '../types/media';

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function getCategoryLabel(category: MediaCategory): string {
  switch (category) {
    case 'movie':
      return 'Movies';
    case 'tv':
      return 'TV Shows';
    case 'anime':
      return 'Anime';
    case 'music':
      return 'Music';
    case 'podcast':
      return 'Podcasts';
    case 'other':
      return 'Other Media';
  }
}

export type SearchFilterScope =
  | 'all'
  | MediaCategory
  | 'downloaded'
  | 'folders';

export interface GroupedSearchResults {
  category: MediaCategory;
  label: string;
  items: MediaItem[];
}

export function searchMediaGrouped(
  items: MediaItem[],
  query: string,
  scope: SearchFilterScope = 'all'
): GroupedSearchResults[] {
  const q = query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (scope === 'downloaded' && !item.isDownloaded) return false;
    if (
      scope !== 'all' &&
      scope !== 'downloaded' &&
      scope !== 'folders' &&
      item.category !== scope
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.title,
      item.subtitle,
      item.fileName,
      item.folderPath,
      item.codec,
      item.seriesTitle ?? '',
      item.albumTitle ?? '',
      item.artistOrHost ?? '',
      item.aiRecognizedSource ?? '',
      ...item.aiTags,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const order: MediaCategory[] = ['movie', 'tv', 'anime', 'music', 'podcast', 'other'];
  const groups: GroupedSearchResults[] = [];

  for (const cat of order) {
    const catItems = filtered.filter((i) => i.category === cat);
    if (catItems.length > 0) {
      groups.push({
        category: cat,
        label: getCategoryLabel(cat),
        items: catItems,
      });
    }
  }
  return groups;
}

export function inferCategoryFromFilename(fileName: string): {
  category: MediaCategory;
  folder: string;
} {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.flac') || lower.endsWith('.mp3') || lower.endsWith('.wav')) {
    return { category: 'music', folder: '/Volumes/Lossless/Inbox' };
  }
  if (lower.includes('pod') || lower.endsWith('.opus')) {
    return { category: 'podcast', folder: '/Volumes/Podcasts/Subscribed' };
  }
  if (lower.includes('anime') || lower.includes('sub') || lower.includes('kmg')) {
    return { category: 'anime', folder: '/Volumes/Cinema/Anime' };
  }
  if (/s\d{1,2}e\d{1,2}/i.test(lower)) {
    return { category: 'tv', folder: '/Volumes/Cinema/TV Shows' };
  }
  if (lower.endsWith('.mkv') || lower.endsWith('.mp4') || lower.endsWith('.mov')) {
    return { category: 'movie', folder: '/Volumes/Cinema/Feature Films' };
  }
  return { category: 'other', folder: '/Volumes/Inbox' };
}

export function createDownloadFromUrl(
  rawUrl: string,
  customFolder?: string
): { ok: true; item: DownloadItem } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a direct media URL to start downloading.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Please enter a valid http:// or https:// media URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// stream URLs are supported.' };
  }

  const pathPart = parsed.pathname.split('/').filter(Boolean).pop() || 'stream_capture.mkv';
  const cleanFile = decodeURIComponent(pathPart);
  const inferred = inferCategoryFromFilename(cleanFile);
  const title = cleanFile
    .replace(/\.(mkv|mp4|mov|flac|mp3|opus|wav)$/i, '')
    .replace(/[._-]+/g, ' ')
    .trim();

  return {
    ok: true,
    item: {
      id: `dl-${Date.now()}`,
      title: title || 'New Media Transfer',
      fileName: cleanFile,
      sourceUrl: trimmed,
      category: inferred.category,
      destinationFolder: customFolder?.trim() || inferred.folder,
      status: 'active',
      progressPct: 4,
      speedMbps: 14.2,
      totalSizeMb: 860,
      downloadedMb: 34,
      addedAt: new Date().toISOString(),
    },
  };
}

export function transitionDownloadStatus(
  item: DownloadItem,
  action: 'pause' | 'resume' | 'retry'
): DownloadItem {
  if (action === 'pause' && item.status === 'active') {
    return { ...item, status: 'paused', speedMbps: 0 };
  }
  if (action === 'resume' && item.status === 'paused') {
    return { ...item, status: 'active', speedMbps: 15.6 };
  }
  if (action === 'retry' && item.status === 'failed') {
    return {
      ...item,
      status: 'active',
      speedMbps: 12.8,
      errorReason: undefined,
    };
  }
  return item;
}

export function advanceActiveDownloads(downloads: DownloadItem[]): DownloadItem[] {
  return downloads.map((dl) => {
    if (dl.status !== 'active') return dl;
    const incrementMb = 38;
    const nextDownloaded = Math.min(dl.totalSizeMb, dl.downloadedMb + incrementMb);
    const nextPct = Math.min(100, Math.round((nextDownloaded / dl.totalSizeMb) * 100));
    if (nextPct >= 100) {
      return {
        ...dl,
        downloadedMb: dl.totalSizeMb,
        progressPct: 100,
        speedMbps: 0,
        status: 'completed',
      };
    }
    return {
      ...dl,
      downloadedMb: nextDownloaded,
      progressPct: nextPct,
      speedMbps: Number((14 + (nextPct % 6) * 0.9).toFixed(1)),
    };
  });
}

export function shiftSubtitleTimestamp(seconds: number, offsetMs: number): number {
  return Math.max(0, Number((seconds + offsetMs / 1000).toFixed(2)));
}

export function generateAiMoodPlaylist(
  moodQuery: string,
  allMedia: MediaItem[]
): Playlist {
  const q = moodQuery.trim().toLowerCase();
  const matched = allMedia.filter((item) => {
    const scoreText = `${item.title} ${item.description} ${item.aiTags.join(' ')} ${item.category}`.toLowerCase();
    if (!q) return item.isFavorite;
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.some((tok) => scoreText.includes(tok));
  });

  const selectedIds = (matched.length >= 2 ? matched : allMedia.slice(0, 3)).map(
    (m) => m.id
  );

  const formattedMood = moodQuery.trim()
    ? moodQuery.trim().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Evening Analog';

  return {
    id: `pl-ai-${Date.now()}`,
    title: `${formattedMood} Mix`,
    description: `AI-sequenced collection matching "${moodQuery.trim() || 'Evening Analog'}" acoustic profile and pacing.`,
    kind: 'ai',
    mood: formattedMood,
    itemIds: selectedIds,
    createdAt: new Date().toISOString(),
  };
}

export interface PlayerSessionState {
  activeItemId: string | null;
  status: PlaybackStatus;
  positionSec: number;
  queueIds: string[];
}

export function reducePlayerSession(
  state: PlayerSessionState,
  action:
    | { type: 'PLAY_ITEM'; item: MediaItem; queueIds?: string[] }
    | { type: 'TOGGLE_PLAY_PAUSE' }
    | { type: 'SEEK'; seconds: number; durationSec: number }
    | { type: 'MARK_COMPLETED'; durationSec: number }
    | { type: 'CLEAR_HISTORY' }
): PlayerSessionState {
  switch (action.type) {
    case 'PLAY_ITEM': {
      const startAt =
        action.item.progressSec > 0 && action.item.progressSec < action.item.durationSec - 5
          ? action.item.progressSec
          : 0;
      return {
        activeItemId: action.item.id,
        status: 'playing',
        positionSec: startAt,
        queueIds: action.queueIds ?? state.queueIds,
      };
    }
    case 'TOGGLE_PLAY_PAUSE': {
      if (!state.activeItemId || state.status === 'empty') return state;
      if (state.status === 'completed') {
        return { ...state, status: 'playing', positionSec: 0 };
      }
      return {
        ...state,
        status: state.status === 'playing' ? 'paused' : 'playing',
      };
    }
    case 'SEEK': {
      if (!state.activeItemId) return state;
      const clamped = Math.max(0, Math.min(action.durationSec, action.seconds));
      const isEnd = clamped >= action.durationSec;
      return {
        ...state,
        positionSec: clamped,
        status: isEnd ? 'completed' : state.status === 'completed' ? 'paused' : state.status,
      };
    }
    case 'MARK_COMPLETED':
      if (!state.activeItemId) return state;
      return {
        ...state,
        positionSec: action.durationSec,
        status: 'completed',
      };
    case 'CLEAR_HISTORY':
      return {
        activeItemId: null,
        status: 'empty',
        positionSec: 0,
        queueIds: [],
      };
  }
}
