import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Pause,
  Play,
  Radio,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { DownloadItem, MediaItem } from '../types/media';
import { formatTimecode, searchMediaGrouped } from '../utils/mediaEngine';

export type PetrosSheetMode =
  | null
  | 'search'
  | 'cinema'
  | 'arena'
  | 'ai'
  | 'downloads'
  | 'all'
  | 'notifications'
  | 'profile';

const ARENA_CHANNELS = [
  {
    id: 'ar-1',
    title: 'Arena 01 · Acoustic Desert Telemetry',
    host: 'Live Mastering Desk · 24-bit/96kHz',
    listeners: '1,420 listening',
  },
  {
    id: 'ar-2',
    title: 'Arena 02 · Kyoto Kamigamo Rain Feed',
    host: 'Binaural Field Relay · FLAC Stream',
    listeners: '892 listening',
  },
  {
    id: 'ar-3',
    title: 'Arena 03 · Nocturne Tape Loop',
    host: 'Studer A80 Continuous Broadcast',
    listeners: '640 listening',
  },
];

export function PetrosContextSheet({
  mode,
  searchQuery,
  mediaItems,
  downloads,
  activeArenaId,
  onClose,
  onSearchQueryChange,
  onPlayMedia,
  onSelectArena,
  onToggleDownloadPause,
  onAdvanceDownloads,
}: {
  mode: PetrosSheetMode;
  searchQuery: string;
  mediaItems: MediaItem[];
  downloads: DownloadItem[];
  activeArenaId: string;
  onClose: () => void;
  onSearchQueryChange: (q: string) => void;
  onPlayMedia: (item: MediaItem) => void;
  onSelectArena: (id: string) => void;
  onToggleDownloadPause: (id: string) => void;
  onAdvanceDownloads: () => void;
}) {
  const [selectedCluster, setSelectedCluster] = useState<'all' | 'sci-fi' | 'anime' | 'audio'>('all');
  const [hwDecode, setHwDecode] = useState(true);
  const [whisperSync, setWhisperSync] = useState(true);

  const groupedSearch = useMemo(
    () => searchMediaGrouped(mediaItems, searchQuery),
    [mediaItems, searchQuery]
  );

  if (!mode) return null;

  const titleMap: Record<Exclude<PetrosSheetMode, null>, string> = {
    search: 'Search Media & Filenames',
    cinema: 'Movies & Anime · Cinema & Shows',
    arena: 'Arena / Live Stream Channels',
    ai: 'Search & AI Clusters',
    downloads: 'Podcasts & Downloads Queue',
    all: 'All PETROS -ART Media',
    notifications: 'Activity & Sync Alerts',
    profile: 'HU · Studio Workspace',
  };

  const filteredList = (() => {
    if (mode === 'cinema') {
      return mediaItems.filter(
        (m) => m.category === 'movie' || m.category === 'anime' || m.category === 'tv'
      );
    }
    if (mode === 'ai') {
      if (selectedCluster === 'sci-fi') {
        return mediaItems.filter((m) => m.category === 'movie' || m.category === 'tv');
      }
      if (selectedCluster === 'anime') {
        return mediaItems.filter((m) => m.category === 'anime');
      }
      if (selectedCluster === 'audio') {
        return mediaItems.filter((m) => m.category === 'music' || m.category === 'podcast');
      }
    }
    return mediaItems;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[mode]}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] max-h-[82vh] smoked-panel-amber rounded-[28px] p-5 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.09]">
          <div>
            <p className="text-[10.5px] tracking-[0.16em] uppercase text-[#ebae67]">
              PETROS -ART · MEDIA
            </p>
            <h2 className="text-[17px] font-semibold text-white mt-0.5">
              {titleMap[mode]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close overlay"
            className="w-9 h-9 rounded-full smoked-circle flex items-center justify-center text-white/80 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1 space-y-3">
          {mode === 'search' && (
            <>
              <div className="smoked-panel rounded-full px-3.5 py-2.5 flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#98a0ac]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="Search movies, music, anime, podcast..."
                  className="bg-transparent text-sm text-white placeholder:text-[#7e8794] focus:outline-none w-full"
                />
              </div>

              {groupedSearch.every((g) => g.items.length === 0) ? (
                <p className="text-sm text-[#98a0ac] py-6 text-center">
                  No media matches "{searchQuery}".
                </p>
              ) : (
                groupedSearch.map((group) => (
                  <div key={group.category} className="space-y-2">
                    <p className="text-[11px] font-medium text-[#ebae67]">
                      {group.label} · {group.items.length}
                    </p>
                    {group.items.map((item) => (
                      <MediaRow key={item.id} item={item} onPlay={onPlayMedia} />
                    ))}
                  </div>
                ))
              )}
            </>
          )}

          {(mode === 'cinema' || mode === 'all' || mode === 'ai') && (
            <>
              {mode === 'ai' && (
                <div className="flex flex-wrap gap-1.5 pb-1">
                  {(
                    [
                      { id: 'all', label: 'All Clusters' },
                      { id: 'sci-fi', label: 'Dune / Dark Atmospheric' },
                      { id: 'anime', label: 'AniDB Kyoto Rain' },
                      { id: 'audio', label: '24-bit Lossless' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCluster(c.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        selectedCluster === c.id
                          ? 'bg-[#ebae67] text-[#090c11]'
                          : 'bg-white/[0.06] text-[#c7cdd6] hover:bg-white/[0.12]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredList.map((item) => (
                <MediaRow key={item.id} item={item} onPlay={onPlayMedia} />
              ))}
            </>
          )}

          {mode === 'arena' && (
            <div className="space-y-2.5">
              {ARENA_CHANNELS.map((ch) => {
                const active = ch.id === activeArenaId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSelectArena(ch.id)}
                    className={`w-full text-left p-3.5 rounded-[18px] border transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#ebae67]/12 border-[#ebae67]/45'
                        : 'bg-white/[0.04] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Radio
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#ebae67]' : 'text-[#72c4d4]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {ch.title}
                        </p>
                        <p className="text-xs text-[#98a0ac] truncate">
                          {ch.host} · {ch.listeners}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#ebae67] shrink-0">
                      {active ? 'Live' : 'Tune'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {mode === 'downloads' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#98a0ac]">
                  Active queue &amp; offline episodes
                </span>
                <button
                  type="button"
                  onClick={onAdvanceDownloads}
                  className="px-3 py-1 rounded-full smoked-capsule text-xs text-white"
                >
                  Simulate +10%
                </button>
              </div>
              {downloads.map((dl) => (
                <div
                  key={dl.id}
                  className="p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {dl.title}
                      </p>
                      <p className="text-[11px] text-[#98a0ac] truncate">
                        {dl.status === 'active'
                          ? `${dl.speedMbps.toFixed(1)} MB/s • Downloading`
                          : dl.status === 'completed'
                            ? 'Completed • Ready offline'
                            : dl.status === 'paused'
                              ? 'Paused'
                              : dl.errorReason ?? 'Transfer paused'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleDownloadPause(dl.id)}
                      className="w-8 h-8 rounded-full smoked-circle flex items-center justify-center text-white shrink-0"
                      aria-label={dl.status === 'active' ? 'Pause transfer' : 'Resume transfer'}
                    >
                      {dl.status === 'active' ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full amber-progress-track">
                      <div
                        className="h-full rounded-full amber-progress-fill transition-[width] duration-300"
                        style={{ width: `${dl.progressPct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#c5ccd6]">
                      {dl.progressPct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {mode === 'notifications' && (
            <div className="space-y-2.5">
              {[
                {
                  title: 'AniDB Fingerprint Matched',
                  detail: 'Glass Station Nine · Ep. 09 synced with dual-audio chapters.',
                },
                {
                  title: 'Meridian of Dust Resumable',
                  detail: 'Saved at 42% · S1 • E3: The Lost Threshold.',
                },
                {
                  title: 'Whisper Subtitles Indexed',
                  detail: 'English & Spanish tracks aligned at 0ms offset.',
                },
              ].map((note, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] flex items-start gap-2.5"
                >
                  <Sparkles className="w-4 h-4 text-[#ebae67] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-white">{note.title}</p>
                    <p className="text-xs text-[#98a0ac] mt-0.5">{note.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {mode === 'profile' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] flex items-center gap-3">
                <div className="w-11 h-11 rounded-full border-2 border-[#ebae67] flex items-center justify-center font-semibold text-sm text-[#f5d09c]">
                  HU
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    HU Studio Profile
                  </p>
                  <p className="text-xs text-[#98a0ac]">
                    Cross-platform VLC Core + AI Media Library
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHwDecode((v) => !v)}
                className="w-full p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    Hardware HEVC / AV1 Decode
                  </p>
                  <p className="text-xs text-[#98a0ac]">
                    Zero-drop 10-bit GPU playback pipeline
                  </p>
                </div>
                <span className="text-xs font-medium text-[#ebae67]">
                  {hwDecode ? 'Enabled' : 'Software'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setWhisperSync((v) => !v)}
                className="w-full p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] flex items-center justify-between text-left"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    AI Whisper Subtitle Sync
                  </p>
                  <p className="text-xs text-[#98a0ac]">
                    Auto-align external .srt tracks to speech
                  </p>
                </div>
                <span className="text-xs font-medium text-[#72c4d4] flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5" />
                  {whisperSync ? 'Active' : 'Manual'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaRow({
  item,
  onPlay,
}: {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
}) {
  return (
    <div className="p-2.5 rounded-[16px] bg-white/[0.04] border border-white/[0.08] hover:border-[#ebae67]/35 transition-colors flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-12 h-12 rounded-[10px] overflow-hidden bg-[#131720] border border-white/[0.12] shrink-0 flex items-center justify-center">
          {item.artwork ? (
            <img
              src={item.artwork}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <Film className="w-4 h-4 text-[#98a0ac]" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{item.title}</p>
          <p className="text-[11px] text-[#98a0ac] truncate">
            {item.codec} · {formatTimecode(item.durationSec)}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onPlay(item)}
        aria-label={`Play ${item.title}`}
        className="px-3.5 py-1.5 rounded-full smoked-capsule-amber text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0"
      >
        <Play className="w-3 h-3 fill-current" />
        <span>Play</span>
      </button>
    </div>
  );
}
