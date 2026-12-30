export type MediaCategory = 'movie' | 'tv' | 'anime' | 'music' | 'podcast' | 'other';

export type RoomFocus =
  | 'ambient'
  | 'search'
  | 'collections'
  | 'transfers'
  | 'ai-lens'
  | 'blueprint'
  | 'screening';

export type PlatformMode = 'desktop' | 'mobile' | 'tv';

export type PlaybackStatus = 'playing' | 'paused' | 'completed' | 'empty';

export type DownloadStatus = 'active' | 'paused' | 'completed' | 'failed';

export interface MediaChapter {
  id: string;
  title: string;
  startSec: number;
}

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  translatedText?: string;
}

export interface SubtitleTrack {
  id: string;
  language: string;
  label: string;
  isAiGenerated?: boolean;
  cues: SubtitleCue[];
}

export interface AudioTrackOption {
  id: string;
  language: string;
  codec: string;
  channels: string;
}

export interface TranscriptLine {
  id: string;
  timeSec: number;
  speaker: string;
  text: string;
}

export interface MediaItem {
  id: string;
  title: string;
  subtitle: string;
  category: MediaCategory;
  durationSec: number;
  progressSec: number;
  year: number;
  artwork?: string;
  accentHue: string;
  codec: string;
  resolutionOrBitrate: string;
  fileName: string;
  folderPath: string;
  fileSizeLabel: string;
  isDownloaded: boolean;
  isFavorite: boolean;
  lastPlayedAt?: string;
  addedAt: string;
  aiRecognizedSource?: string;
  aiTags: string[];
  season?: number;
  episode?: number;
  seriesTitle?: string;
  albumTitle?: string;
  artistOrHost?: string;
  chapters?: MediaChapter[];
  subtitles?: SubtitleTrack[];
  audioTracks?: AudioTrackOption[];
  lyrics?: { timeSec: number; line: string }[];
  transcript?: TranscriptLine[];
  description: string;
}

export interface DownloadItem {
  id: string;
  title: string;
  fileName: string;
  sourceUrl: string;
  category: MediaCategory;
  destinationFolder: string;
  status: DownloadStatus;
  progressPct: number;
  speedMbps: number;
  totalSizeMb: number;
  downloadedMb: number;
  addedAt: string;
  errorReason?: string;
  linkedMediaId?: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  kind: 'manual' | 'ai' | 'favorites' | 'recent' | 'mood';
  mood?: string;
  itemIds: string[];
  createdAt: string;
}

export interface LocalFolderNode {
  id: string;
  path: string;
  label: string;
  itemCount: number;
  totalSizeLabel: string;
  autoCategory: MediaCategory | 'mixed';
}

export interface StoryboardSpec {
  id: string;
  title: string;
  trigger: string;
  durationMs: number;
  easing: string;
  properties: string[];
  choreography: string[];
}
