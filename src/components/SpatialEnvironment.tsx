import React from 'react';
import {
  Disc3,
  Download,
  FolderOpen,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DownloadItem,
  MediaCategory,
  MediaItem,
  PlaybackStatus,
  PlatformMode,
  Playlist,
  RoomFocus,
} from '../types/media';
import { formatTimecode, getCategoryLabel } from '../utils/mediaEngine';
import { MediaArtwork } from './MediaArtwork';

interface SpatialEnvironmentProps {
  mediaItems: MediaItem[];
  downloads: DownloadItem[];
  playlists: Playlist[];
  activeItem: MediaItem | null;
  playbackStatus: PlaybackStatus;
  positionSec: number;
  platformMode: PlatformMode;
  pointerOffset: { x: number; y: number };
  isReceded: boolean;
  onFocusRoom: (focus: RoomFocus, collectionTab?: MediaCategory | 'all' | 'playlists' | 'folders') => void;
  onPlayItem: (item: MediaItem, enterImmersive?: boolean) => void;
  onTogglePlayPause: () => void;
  onSetPlaybackDemoState: (state: PlaybackStatus) => void;
}

export const SpatialEnvironment: React.FC<SpatialEnvironmentProps> = ({
  mediaItems,
  downloads,
  playlists,
  activeItem,
  playbackStatus,
  positionSec,
  platformMode,
  pointerOffset,
  isReceded,
  onFocusRoom,
  onPlayItem,
  onTogglePlayPause,
  onSetPlaybackDemoState,
}) => {
  const hasHistory = playbackStatus !== 'empty' && activeItem !== null;
  const heroMedia = activeItem ?? mediaItems[0];

  const musicTrack =
    mediaItems.find((m) => m.category === 'music') ?? mediaItems[4];
  const pianoTrack =
    mediaItems.find((m) => m.id === 'mus-nocturne-tape') ?? mediaItems[5];
  const podcastTrack =
    mediaItems.find((m) => m.category === 'podcast') ?? mediaItems[6];
  const animeItem =
    mediaItems.find((m) => m.category === 'anime') ?? mediaItems[1];
  const tvItem =
    mediaItems.find((m) => m.category === 'tv') ?? mediaItems[2];

  const activeDownloads = downloads.filter((d) => d.status === 'active');
  const failedDownloads = downloads.filter((d) => d.status === 'failed');
  const leadDownload = activeDownloads[0] ?? downloads[0];

  const isMobile = platformMode === 'mobile';
  const isTv = platformMode === 'tv';

  return (
    <div
      className={`spatial-plane relative max-w-[1400px] mx-auto px-5 md:px-10 pt-4 pb-28 ${
        isReceded ? 'spatial-plane-receded' : ''
      }`}
      style={{
        transform: isReceded
          ? undefined
          : `rotateY(${pointerOffset.x * 1.4}deg) rotateX(${-pointerOffset.y * 1.1}deg)`,
      }}
    >
      {/* ASYMMETRIC SPATIAL CONSTELLATION — NO UNIFORM GRID OF CARDS */}
      <div
        className={`grid gap-8 items-start ${
          isMobile
            ? 'grid-cols-1'
            : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* LEFT/CENTER SPATIAL AXIS (7 COLS): HERO CINEMA MONOLITH + LOWER TRANSFER STRAND */}
        <div className="lg:col-span-7 space-y-7">
          {/* 1. HERO CINEMA MONOLITH (Wide 16:9 Architectural Slab with Depth Shadow & Floor Reflection) */}
          <section aria-label="Primary screening stage" className="relative">
            {hasHistory ? (
              <div className="depth-monolith relative rounded-[26px] overflow-hidden optical-glass min-h-[360px] md:min-h-[430px] flex flex-col justify-end group">
                <MediaArtwork
                  src={heroMedia.artwork}
                  title={heroMedia.title}
                  category={heroMedia.category}
                  accentHue={heroMedia.accentHue}
                  className="absolute inset-0 w-full h-full"
                  imgClassName="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.025]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/55 to-black/15"
                />

                <div className="relative z-10 p-6 md:p-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#F4F1EA]/85">
                      <span className="font-semibold text-[#E09155]">
                        {playbackStatus === 'playing'
                          ? 'Now Screening'
                          : playbackStatus === 'completed'
                            ? 'Completed Screening'
                            : 'Suspended Frame'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getCategoryLabel(heroMedia.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{heroMedia.codec}</span>
                    </div>

                    {/* Discrete Playback State Preview Switcher */}
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-black/50 backdrop-blur-md border border-white/10">
                      {(
                        [
                          { id: 'playing', label: 'Playing' },
                          { id: 'paused', label: 'Paused' },
                          { id: 'completed', label: 'Completed' },
                          { id: 'empty', label: 'No History' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onSetPlaybackDemoState(st.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                            playbackStatus === st.id
                              ? 'bg-white/15 text-[#F4F1EA]'
                              : 'text-[#9A968E] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="max-w-xl space-y-1.5">
                    <h1 className="font-display text-3xl md:text-[40px] font-bold text-[#F4F1EA] leading-[1.08] tracking-tight">
                      {heroMedia.title}
                    </h1>
                    <p className="text-sm text-[#F4F1EA]/75 line-clamp-2">
                      {heroMedia.description}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPlayItem(heroMedia, true)}
                        className={`min-h-[44px] px-5 py-2.5 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] font-semibold text-sm flex items-center gap-2 whitespace-nowrap transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] ${
                          isTv ? 'ring-4 ring-[#E09155]/40' : ''
                        }`}
                      >
                        {playbackStatus === 'completed' ? (
                          <>
                            <RotateCcw className="w-4 h-4" />
                            <span>Screen Again</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current" />
                            <span>Enter Screening</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={onTogglePlayPause}
                        className="min-h-[44px] px-4 py-2.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.14] text-xs font-medium text-[#F4F1EA] flex items-center gap-2 whitespace-nowrap transition-colors"
                      >
                        {playbackStatus === 'playing' ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Quick Play</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-3 min-w-[180px]">
                      <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full bg-[#E09155] origin-left transition-transform duration-300"
                          style={{
                            transform: `scaleX(${Math.min(
                              1,
                              positionSec / Math.max(1, heroMedia.durationSec)
                            )})`,
                          }}
                        />
                      </div>
                      <span className="font-mono-num text-xs text-[#F4F1EA]/85 whitespace-nowrap">
                        {formatTimecode(positionSec)} / {formatTimecode(heroMedia.durationSec)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* NO PLAYBACK HISTORY — Architectural Empty Stage */
              <div className="depth-monolith rounded-[26px] optical-glass p-7 md:p-9 min-h-[340px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-[#E09155]">
                    Clean Room · Zero Active History
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetPlaybackDemoState('playing')}
                    className="px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs text-[#F4F1EA] transition-colors"
                  >
                    Restore Sample Session
                  </button>
                </div>

                <div className="max-w-lg space-y-2.5 my-6">
                  <h1 className="font-display text-3xl font-semibold text-[#F4F1EA] leading-tight">
                    Select any film, anime reel, or lossless disc to begin.
                  </h1>
                  <p className="text-sm text-[#9A968E]">
                    Because nothing has been played yet, the persistent playback object stays absent until media enters the room.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPlayItem(mediaItems[0], true)}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] font-semibold text-sm flex items-center gap-2 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Screen Meridian of Dust</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFocusRoom('collections', 'all')}
                    className="min-h-[44px] px-4 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-sm text-[#F4F1EA] transition-colors"
                  >
                    Open Spatial Collection
                  </button>
                </div>
              </div>
            )}

            {/* Subtle Ambient Floor Reflection Beneath Monolith */}
            <div
              aria-hidden="true"
              className="mx-10 h-5 rounded-b-full opacity-40 blur-xl pointer-events-none"
              style={{
                background: `linear-gradient(90deg, transparent, ${heroMedia.accentHue}66, transparent)`,
              }}
            />
          </section>

          {/* 2. LIVE TRANSFER STRAND (Slender Horizontal Conduit Ribbon — NOT a Card) */}
          <section aria-label="Live transfers conduit">
            <button
              type="button"
              onClick={() => onFocusRoom('transfers')}
              className="depth-strand w-full text-left optical-glass rounded-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:border-[#E09155]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#E09155]/15 border border-[#E09155]/40 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4 text-[#E09155]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F1EA] truncate">
                    {leadDownload
                      ? `Transfer Strand · ${leadDownload.title}`
                      : 'Transfer Conduit Ready'}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#9A968E] truncate">
                    {activeDownloads.length} active ({leadDownload?.speedMbps ?? 0} MB/s) ·{' '}
                    {failedDownloads.length} attention · Drop URL or inspect queue
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {leadDownload && (
                  <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden hidden sm:block">
                    <div
                      className="h-full bg-[#E09155] origin-left"
                      style={{ transform: `scaleX(${leadDownload.progressPct / 100})` }}
                    />
                  </div>
                )}
                <span className="font-mono-num text-xs text-[#E09155]">
                  {leadDownload ? `${leadDownload.progressPct}%` : 'Open'}
                </span>
              </div>
            </button>
          </section>

          {/* 3. CONTEXTUAL AI RECOGNITION PRISM (Floating Translucent Strip — NOT a Chatbot) */}
          <section aria-label="Contextual AI media intelligence">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 px-2 py-2">
              <div className="flex items-center gap-4 min-w-0">
                <MediaArtwork
                  src={animeItem.artwork}
                  title={animeItem.title}
                  category="anime"
                  className="w-16 h-16 rounded-2xl shrink-0 shadow-lg border border-white/10"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] text-[#E09155] font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AniDB 99.4% Matched · Bilingual Subtitles Synced</span>
                  </div>
                  <p className="font-display text-base font-semibold text-[#F4F1EC] truncate">
                    {animeItem.title}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#9A968E] truncate">
                    {animeItem.fileName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayItem(animeItem, true)}
                  className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-[#F4F1EA] transition-colors"
                >
                  Screen Anime
                </button>
                <button
                  type="button"
                  onClick={() => onFocusRoom('ai-lens')}
                  className="px-4 py-2 rounded-full border border-[#E09155]/45 text-xs font-medium text-[#E09155] hover:bg-[#E09155]/15 transition-colors"
                >
                  AI Subtitles &amp; Sync
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT SPATIAL AXIS (5 COLS): SCULPTURAL VINYL TOTEM + STAGGERED COLLECTION DEPTH STACK */}
        <div className="lg:col-span-5 space-y-8">
          {/* 4. SCULPTURAL AUDIO VINYL & SPOKEN WORD TOTEM (Circular Disc + Offset Sleeve Geometry) */}
          <section
            aria-label="Lossless music and spoken audio totem"
            className="depth-totem relative pt-2"
          >
            <div className="flex items-center justify-between mb-4 px-1">
              <div className="flex items-center gap-2 text-xs text-[#9A968E]">
                <Disc3 className="w-3.5 h-3.5 text-[#E09155]" />
                <span>Audio Sanctuary · 24-bit Lossless &amp; Spoken</span>
              </div>
              <button
                type="button"
                onClick={() => onFocusRoom('collections', 'music')}
                className="text-xs text-[#E09155] hover:underline underline-offset-4"
              >
                All Audio
              </button>
            </div>

            <div className="relative flex items-center gap-5">
              {/* Circular Vinyl Disc with Concentric Grooves */}
              <button
                type="button"
                aria-label={`Play lossless track ${musicTrack.title}`}
                onClick={() => onPlayItem(musicTrack, true)}
                className="group relative w-44 h-44 sm:w-48 sm:h-48 shrink-0 rounded-full p-2 optical-glass-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
              >
                <div
                  className={`relative w-full h-full rounded-full overflow-hidden border border-white/15 ${
                    playbackStatus === 'playing' && activeItem?.id === musicTrack.id
                      ? 'animate-vinyl-spin'
                      : ''
                  }`}
                >
                  <MediaArtwork
                    src={musicTrack.artwork}
                    title={musicTrack.title}
                    category="music"
                    className="w-full h-full rounded-full"
                  />
                  {/* Concentric Vinyl Groove Rings */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-3 rounded-full border border-white/15 pointer-events-none"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-8 rounded-full border border-white/10 pointer-events-none"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-9 h-9 rounded-full bg-[#090A0D]/90 border border-white/25 flex items-center justify-center text-[#E09155] group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>
              </button>

              {/* Offset Typographic Audio Stack */}
              <div className="min-w-0 flex-1 space-y-3">
                <button
                  type="button"
                  onClick={() => onPlayItem(musicTrack, true)}
                  className="w-full text-left group space-y-0.5"
                >
                  <p className="text-[11px] font-mono-num text-[#E09155]">
                    FLAC 96 kHz
                  </p>
                  <p className="font-display text-lg font-semibold text-[#F4F1EA] group-hover:text-[#E09155] transition-colors truncate">
                    {musicTrack.title}
                  </p>
                  <p className="text-xs text-[#9A968E] truncate">
                    {musicTrack.artistOrHost}
                  </p>
                </button>

                <div className="h-[1px] bg-white/[0.08]" />

                <button
                  type="button"
                  onClick={() => onPlayItem(pianoTrack, true)}
                  className="w-full text-left flex items-center gap-3 group"
                >
                  <MediaArtwork
                    src={pianoTrack.artwork}
                    title={pianoTrack.title}
                    category="music"
                    className="w-10 h-10 rounded-full shrink-0 border border-white/15"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F1EA] group-hover:text-[#E09155] truncate transition-colors">
                      {pianoTrack.title}
                    </p>
                    <p className="text-[11px] text-[#9A968E] truncate">
                      {pianoTrack.artistOrHost}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayItem(podcastTrack, true)}
                  className="w-full text-left flex items-center gap-3 group"
                >
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4 text-[#E09155]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F1EA] group-hover:text-[#E09155] truncate transition-colors">
                      {podcastTrack.title}
                    </p>
                    <p className="text-[11px] text-[#9A968E] truncate">
                      Podcast · Resume {formatTimecode(podcastTrack.progressSec)}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* 5. STAGGERED OVERLAPPING SPATIAL COLLECTION SPINES (Library, Series & Playlists in Context) */}
          <section aria-label="Spatial media collections" className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-[#9A968E]">
                Spatial Collections &amp; Local Volumes
              </span>
              <button
                type="button"
                onClick={() => onFocusRoom('collections', 'all')}
                className="text-xs text-[#E09155] hover:underline underline-offset-4"
              >
                Explore Room Archive
              </button>
            </div>

            {/* Overlapping Depth Posters + Folder Spine */}
            <div className="relative flex items-end gap-3 pt-1">
              {/* Angled Series Poster */}
              <button
                type="button"
                aria-label="Open TV series The Pale Harbor"
                onClick={() => onPlayItem(tvItem, true)}
                className="group relative w-[46%] h-48 rounded-2xl overflow-hidden optical-glass text-left flex flex-col justify-end p-4 transition-transform duration-300 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
              >
                <MediaArtwork
                  src={tvItem.artwork}
                  title={tvItem.title}
                  category="tv"
                  className="absolute inset-0 w-full h-full"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                <div className="relative z-10 space-y-0.5">
                  <span className="text-[10px] font-mono-num text-[#E09155]">
                    S02 · Dolby Vision
                  </span>
                  <p className="font-display text-base font-semibold text-[#F4F1EA]">
                    {tvItem.seriesTitle}
                  </p>
                </div>
              </button>

              {/* Elevated Playlist & Folder Spine Stack */}
              <div className="flex-1 space-y-3">
                <button
                  type="button"
                  onClick={() => onFocusRoom('collections', 'playlists')}
                  className="w-full text-left optical-glass-foreground rounded-2xl p-4 space-y-1 hover:border-[#E09155]/45 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
                >
                  <p className="text-[11px] text-[#E09155] font-medium">
                    Smart Playlists · {playlists.length} Mixes
                  </p>
                  <p className="font-display text-sm font-semibold text-[#F4F1EA] truncate">
                    {playlists[0]?.title ?? 'Late Night Resonance'}
                  </p>
                  <p className="text-[11px] text-[#9A968E] truncate">
                    Create, sequence &amp; play in room
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onFocusRoom('collections', 'folders')}
                  className="w-full text-left optical-glass rounded-2xl p-4 flex items-center justify-between gap-2 hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4F1EA] truncate">
                      Mounted Volumes
                    </p>
                    <p className="font-mono-num text-[11px] text-[#9A968E] truncate">
                      /Volumes/Cinema · 301 GB
                    </p>
                  </div>
                  <FolderOpen className="w-4 h-4 text-[#E09155] shrink-0" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
