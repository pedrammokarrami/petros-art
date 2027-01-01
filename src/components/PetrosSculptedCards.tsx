import React, { useId } from 'react';
import {
  ArrowRight,
  Download,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AiClusterGraphic,
  AudioWaveform,
  IridescentGlassOrb,
  PlanetOrbitIcon,
} from './PetrosVisuals';

export interface HeroMediaState {
  title: string;
  subtitle: string;
  progressPct: number;
  isPlaying: boolean;
  artwork: string;
}

export interface AudioTrackState {
  title: string;
  displayTitle: string;
  artist: string;
  durationLabel: string;
  progressRatio: number;
  isPlaying: boolean;
  isMuted: boolean;
  volumeBoost: boolean;
  artwork: string;
}

export interface DownloadBannerState {
  title: string;
  speedLabel: string;
  statusLabel: string;
  progressPct: number;
  artwork: string;
  isPaused: boolean;
}

export function HeroMediaCard({
  hero,
  onTogglePlay,
  onOpenCinemaPlayer,
  onSeekPct,
}: {
  hero: HeroMediaState;
  onTogglePlay: () => void;
  onOpenCinemaPlayer: () => void;
  onSeekPct: (pct: number) => void;
}) {
  return (
    <section
      aria-label="Featured media continuation"
      data-card="hero"
      className="smoked-panel-amber rounded-[6.4cqw] overflow-hidden relative px-[4.6cqw] py-[4cqw] flex flex-col justify-between"
      style={{ minHeight: '44cqw' }}
    >
      {/* Subtle amber specular highlight along top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/4 right-1/4 h-[1.5px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(248, 212, 160, 0.85) 50%, transparent 100%)',
        }}
      />

      {/* Full-bleed right-focused desert ruins still with seamless mask fade (zero seam) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          WebkitMaskImage:
            'linear-gradient(90deg, transparent 16%, rgba(0,0,0,0.42) 38%, rgba(0,0,0,0.92) 60%, #000 100%)',
          maskImage:
            'linear-gradient(90deg, transparent 16%, rgba(0,0,0,0.42) 38%, rgba(0,0,0,0.92) 60%, #000 100%)',
        }}
      >
        <img
          src={hero.artwork}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-right opacity-85 scale-[1.02]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16, 20, 27, 0.38) 0%, transparent 28%, transparent 72%, rgba(12, 15, 21, 0.7) 100%)',
          }}
        />
      </div>

      {/* Left Foreground Content */}
      <div className="relative z-10 max-w-[63%]">
        <h1
          className="font-display font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm whitespace-nowrap"
          style={{ fontSize: '6cqw' }}
        >
          {hero.title}
        </h1>
        <p
          className="text-[#c5ccd6] mt-[1cqw] tracking-[0.01em] whitespace-nowrap truncate"
          style={{ fontSize: '2.9cqw' }}
        >
          {hero.subtitle}
        </p>

        {/* Interactive Glowing Amber Progress Bar */}
        <div className="mt-[4cqw] flex items-center gap-[2.8cqw]">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Hero playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={hero.progressPct}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.round(
                Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))
              );
              onSeekPct(pct);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                onSeekPct(Math.min(100, hero.progressPct + 4));
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                onSeekPct(Math.max(0, hero.progressPct - 4));
              }
            }}
            className="relative flex-1 rounded-full amber-progress-track cursor-pointer"
            style={{ height: '1.2cqw' }}
          >
            <div
              className="h-full rounded-full amber-progress-fill transition-[width] duration-200"
              style={{ width: `${hero.progressPct}%` }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full amber-progress-knob"
              style={{ left: `${hero.progressPct}%`, width: '3.2cqw', height: '3.2cqw' }}
            />
          </div>
          <span
            className="font-mono-num font-medium text-[#d2d7df] shrink-0"
            style={{ fontSize: '2.9cqw' }}
          >
            {hero.progressPct}%
          </span>
        </div>

        {/* Action Capsule: ▶ Playing → */}
        <div className="mt-[4cqw] flex items-center">
          <button
            type="button"
            onClick={() => {
              onTogglePlay();
              onOpenCinemaPlayer();
            }}
            className="smoked-capsule-amber rounded-full inline-flex items-center font-semibold text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
            style={{
              padding: '2cqw 4.8cqw',
              gap: '2.2cqw',
              fontSize: '3.3cqw',
            }}
          >
            {hero.isPlaying ? (
              <Play
                className="fill-[#e5c18d] text-[#e5c18d] shrink-0"
                style={{ width: '3.2cqw', height: '3.2cqw' }}
              />
            ) : (
              <Pause
                className="fill-[#e5c18d] text-[#e5c18d] shrink-0"
                style={{ width: '3.2cqw', height: '3.2cqw' }}
              />
            )}
            <span>{hero.isPlaying ? 'Playing' : 'Paused'}</span>
            <ArrowRight
              className="text-[#f0c588] shrink-0"
              style={{ width: '3.2cqw', height: '3.2cqw' }}
            />
          </button>
        </div>
      </div>
    </section>
  );
}

export function ArenaStreamBar({
  isLiveActive,
  tick,
}: {
  isLiveActive: boolean;
  tick: number;
}) {
  return (
    <a
      href="./sound/?autostart=1"
      aria-label="Enter the Sound Universe — NAVA-NEGAR music, live rooms and chat"
      data-card="arena"
      className="sound-universe rounded-[5cqw] px-[3.2cqw] py-[2.6cqw] flex items-center justify-between gap-[2cqw] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67e8f9]"
    >
      <span className="sound-universe-sheen" aria-hidden="true" />
      <span className="sound-universe-ring" aria-hidden="true" />

      <span className="flex items-center gap-[2.6cqw] min-w-0 relative">
        <span
          className="sound-universe-core shrink-0"
          aria-hidden="true"
          style={{ width: '8.4cqw', height: '8.4cqw' }}
        >
          <i />
          <i />
          <i />
        </span>
        <span className="min-w-0 block">
          <span
            className="sound-universe-title block font-semibold leading-tight whitespace-nowrap"
            style={{ fontSize: '3.5cqw' }}
          >
            Sound Universe
          </span>
          <span
            className="block text-[#9fe9f5] whitespace-nowrap mt-[0.5cqw] tracking-[0.05em]"
            style={{ fontSize: '2.4cqw' }}
          >
            NAVA-NEGAR · music, live rooms &amp; chat
          </span>
        </span>
      </span>

      <span className="relative shrink-0 block" style={{ width: '15cqw' }}>
        <AudioWaveform variant="arena" isPlaying={isLiveActive} tick={tick} />
      </span>

      <span
        className="sound-universe-go shrink-0"
        aria-hidden="true"
        style={{ width: '8.8cqw', height: '8.8cqw' }}
      >
        <ArrowRight style={{ width: '3.8cqw', height: '3.8cqw' }} />
      </span>
    </a>
  );
}

export function FilmDossiersBar() {
  return (
    <a
      href="./film/?autostart=1"
      aria-label="Enter the Film Dossiers — CLASSIFIED_NET, the film world of visuals and words"
      data-card="film"
      className="film-universe rounded-[5cqw] px-[3.2cqw] py-[2.6cqw] flex items-center justify-between gap-[2cqw] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b06a]"
    >
      <span className="film-universe-sheen" aria-hidden="true" />
      <span className="film-universe-ring" aria-hidden="true" />

      <span className="flex items-center gap-[2.6cqw] min-w-0 relative">
        <span
          className="film-universe-core shrink-0"
          aria-hidden="true"
          style={{ width: '8.4cqw', height: '8.4cqw' }}
        >
          <i />
          <i />
          <i />
        </span>
        <span className="min-w-0 block">
          <span
            className="film-universe-title block font-semibold leading-tight whitespace-nowrap"
            style={{ fontSize: '3.5cqw' }}
          >
            Film Dossiers
          </span>
          <span
            className="block text-[#f3c08c] whitespace-nowrap mt-[0.5cqw] tracking-[0.05em]"
            style={{ fontSize: '2.4cqw' }}
          >
            CLASSIFIED_NET · visuals &amp; words
          </span>
        </span>
      </span>

      <span
        className="film-universe-strip shrink-0"
        aria-hidden="true"
        style={{ width: '15cqw', height: '5cqw' }}
      />

      <span
        className="film-universe-go shrink-0"
        aria-hidden="true"
        style={{ width: '8.8cqw', height: '8.8cqw' }}
      >
        <ArrowRight style={{ width: '3.8cqw', height: '3.8cqw' }} />
      </span>
    </a>
  );
}

export function AsymmetricMiddleGrid({
  audio,
  tick,
  lastVideo,
  onOpenLastVideo,
  onOpenCinema,
  onOpenAiExplore,
  onToggleAudioPlay,
  onPrevTrack,
  onNextTrack,
  onSeekAudioRatio,
  onToggleMute,
  onToggleVolumeBoost,
}: {
  audio: AudioTrackState;
  tick: number;
  /** The last film or video that was played, shown in place of the demo cinema. */
  lastVideo?: { title: string; subtitle: string; artwork: string } | null;
  onOpenLastVideo?: () => void;
  onOpenCinema: () => void;
  onOpenAiExplore: () => void;
  onToggleAudioPlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeekAudioRatio: (ratio: number) => void;
  onToggleMute: () => void;
  onToggleVolumeBoost: () => void;
}) {
  const uid = useId().replace(/:/g, '');

  // Exact SVG paths matching IMG_5364_bd501e89.jpeg
  const aiClusterPath =
    'M 18 1 H 222 A 17 17 0 0 1 239 18 V 89 A 17 17 0 0 1 222 106 H 134 C 118 106 114 78 96 78 H 18 A 17 17 0 0 1 1 61 V 18 A 17 17 0 0 1 18 1 Z';

  const audioModulePath =
    'M 38 2 H 84 C 96 2 98 30 112 30 H 222 A 17 17 0 0 1 239 47 V 95 A 16 16 0 0 1 223 111 H 168 C 152 111 144 128 132 144 C 125 153 117 155 105 155 H 18 A 17 17 0 0 1 1 138 V 45 A 15 15 0 0 1 16 30 C 26 30 26 2 38 2 Z';

  const peanutPath =
    'M 17 1 C 26 1 31 4 38 4 C 45 4 50 1 59 1 A 16 16 0 0 1 59 33 C 50 33 45 30 38 30 C 31 30 26 33 17 33 A 16 16 0 0 1 17 1 Z';

  return (
    <section
      aria-label="Cinema, AI recommendations and music deck"
      className="flex gap-[2.4cqw] items-stretch"
    >
      {/* LEFT COLUMN (41.5%): Taller Movies & Anime Card */}
      <div data-card="movies" className="petros-left-col w-[41.5%] smoked-panel rounded-[5.2cqw] p-[3cqw] flex flex-col justify-between">
        <div>
          <h2
            className="font-semibold text-white tracking-tight leading-tight whitespace-nowrap"
            style={{ fontSize: '8.4cqw' }}
          >
            Movies &amp; Anime
          </h2>

          {/* Landscape Artwork — the last played video's own picture when there is one */}
          <div className="mt-[5cqw] rounded-[7cqw] overflow-hidden border border-white/[0.14] aspect-[16/10] bg-[#121620] relative">
            <img
              src={lastVideo?.artwork || './src/assets/images/anime_rain_station_1798629065368.jpg'}
              alt={lastVideo ? lastVideo.title : 'Anime cinema artwork'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
            />
          </div>

          <h3
            className="mt-[6.5cqw] font-semibold text-white leading-tight whitespace-nowrap truncate"
            style={{ fontSize: lastVideo ? '6.2cqw' : '8cqw' }}
          >
            {lastVideo ? lastVideo.title : 'Cinema & Shows'}
          </h3>
          <p
            className="text-[#98a1ae] mt-[1.5cqw] whitespace-nowrap truncate"
            style={{ fontSize: lastVideo ? '4.4cqw' : '6cqw' }}
          >
            {lastVideo ? lastVideo.subtitle : 'Trending: Dune / Dark'}
          </p>
        </div>

        <button
          type="button"
          onClick={lastVideo && onOpenLastVideo ? onOpenLastVideo : onOpenCinema}
          className="w-full rounded-full smoked-capsule flex items-center justify-center font-semibold text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
          style={{
            padding: '5.5cqw 4cqw',
            gap: '2.5cqw',
            fontSize: '7.2cqw',
          }}
        >
          <span>Open Cinema</span>
          <ArrowRight
            className="text-white/90 shrink-0"
            style={{ width: '7cqw', height: '7cqw' }}
          />
        </button>
      </div>

      {/* RIGHT COLUMN (58.5%): Exact Sculpted Interlocking SVG Silhouettes */}
      <div className="petros-right-col flex-1 flex flex-col justify-start">
        {/* TOP SCULPTED BLOCK: Search & AI Clusters (240:108 exact silhouette) */}
        <div
          data-card="clusters"
          className="relative w-full"
          style={{ aspectRatio: '240 / 108' }}
        >
          <svg
            viewBox="0 0 240 108"
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`ai-bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(30, 36, 46, 0.88)" />
                <stop offset="55%" stopColor="rgba(16, 20, 27, 0.94)" />
                <stop offset="100%" stopColor="rgba(11, 14, 20, 0.97)" />
              </linearGradient>
              <linearGradient id={`ai-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.24)" />
                <stop offset="48%" stopColor="rgba(255, 255, 255, 0.1)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.18)" />
              </linearGradient>
            </defs>
            <path
              d={aiClusterPath}
              fill={`url(#ai-bg-${uid})`}
              stroke={`url(#ai-rim-${uid})`}
              strokeWidth="1.15"
            />
          </svg>

          {/* Content Overlay Inside Sculpted Search & AI Clusters */}
          <div className="relative z-10 w-full h-full flex flex-col justify-between">
            <div
              className="flex items-center"
              style={{
                paddingTop: '5.6cqw',
                paddingLeft: '5.4cqw',
                paddingRight: '4.6cqw',
                gap: '3.6cqw',
              }}
            >
              <div
                className="shrink-0 flex items-center justify-center"
                style={{ width: '16.5cqw', height: '16.5cqw' }}
              >
                <AiClusterGraphic />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  className="font-semibold text-white leading-tight whitespace-nowrap"
                  style={{ fontSize: '6.2cqw' }}
                >
                  Search &amp; AI Clusters
                </h2>
                <p
                  className="text-[#98a1ae] mt-[1cqw] whitespace-nowrap"
                  style={{ fontSize: '4.6cqw' }}
                >
                  AI Recommendations
                </p>
              </div>
            </div>

            {/* Stepped Bottom-Right Lobe Explore Button */}
            <div
              className="flex justify-end items-end"
              style={{
                paddingRight: '4.2cqw',
                paddingBottom: '2.8cqw',
              }}
            >
              <button
                type="button"
                onClick={onOpenAiExplore}
                className="smoked-capsule rounded-full inline-flex items-center justify-center font-semibold text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
                style={{
                  padding: '2.3cqw 4.8cqw',
                  gap: '1.8cqw',
                  fontSize: '4.9cqw',
                }}
              >
                <span>Explore</span>
                <ArrowRight
                  className="shrink-0"
                  style={{ width: '4.6cqw', height: '4.6cqw' }}
                />
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM SCULPTED BLOCK: Interlocking Audio Module (240:156 exact silhouette) */}
        <div
          data-card="music"
          className="relative w-full"
          style={{
            aspectRatio: '240 / 156',
            marginTop: '-10.4cqw',
          }}
        >
          <svg
            viewBox="0 0 240 156"
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`aud-bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(34, 41, 52, 0.9)" />
                <stop offset="52%" stopColor="rgba(17, 22, 30, 0.94)" />
                <stop offset="100%" stopColor="rgba(12, 16, 22, 0.97)" />
              </linearGradient>
              <linearGradient id={`aud-rim-${uid}`} x1="15%" y1="0%" x2="88%" y2="100%">
                <stop offset="0%" stopColor="rgba(245, 208, 156, 0.35)" />
                <stop offset="32%" stopColor="rgba(255, 255, 255, 0.22)" />
                <stop offset="68%" stopColor="rgba(128, 208, 224, 0.38)" />
                <stop offset="100%" stopColor="rgba(128, 208, 224, 0.42)" />
              </linearGradient>
            </defs>
            <path
              d={audioModulePath}
              fill={`url(#aud-bg-${uid})`}
              stroke={`url(#aud-rim-${uid})`}
              strokeWidth="1.2"
            />
          </svg>

          {/* 1. Top-Left Canopy Dome Mini Waveform (seated inside x:38..84, y:2..28) */}
          <div
            className="absolute z-10 flex items-center justify-center"
            style={{
              left: '13.5cqw',
              top: '1.8cqw',
              width: '25cqw',
              height: '9.5cqw',
            }}
          >
            <AudioWaveform
              variant="crest"
              isPlaying={audio.isPlaying}
              tick={tick}
              className="w-full"
            />
          </div>

          {/* 2. Middle Row: Square Album Cover + Main Waveform + Title & Time */}
          <div
            className="absolute z-10 flex items-center"
            style={{
              left: '5cqw',
              right: '4.5cqw',
              top: '16.5cqw',
              gap: '3.6cqw',
            }}
          >
            <div
              className="overflow-hidden border border-white/[0.18] shrink-0 bg-[#12151c]"
              style={{
                width: '17.5cqw',
                height: '17.5cqw',
                borderRadius: '3.6cqw',
              }}
            >
              <img
                src={audio.artwork}
                alt={audio.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0">
              <AudioWaveform
                variant="audio"
                progressRatio={audio.progressRatio}
                isPlaying={audio.isPlaying}
                tick={tick}
                onSeekRatio={onSeekAudioRatio}
                className="w-full"
              />
              <div
                className="mt-[2.2cqw] flex items-center justify-between gap-[1.5cqw]"
                style={{ fontSize: '4.4cqw' }}
              >
                <span className="text-[#eceef2] font-medium whitespace-nowrap truncate">
                  {audio.displayTitle}
                </span>
                <span className="font-mono-num text-[#9ca5b2] shrink-0">
                  {audio.durationLabel}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Lower-Left Wing: Amber Play/Pause Circle + Peanut Figure-8 Prev/Next Capsule */}
          <div
            className="absolute z-10 flex items-center"
            style={{
              left: '4.8cqw',
              bottom: '3.4cqw',
              gap: '2.6cqw',
            }}
          >
            <button
              type="button"
              onClick={onToggleAudioPlay}
              aria-label={audio.isPlaying ? 'Pause audio' : 'Play audio'}
              className="rounded-full flex items-center justify-center text-[#f5ce96] shrink-0 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
              style={{
                width: '15.2cqw',
                height: '15.2cqw',
                background:
                  'radial-gradient(circle at 35% 30%, rgba(74, 58, 42, 0.92), rgba(24, 21, 22, 0.96))',
                border: '1.2px solid rgba(235, 174, 103, 0.56)',
                boxShadow:
                  'inset 0 1px 0 rgba(255, 228, 184, 0.34), 0 0 16px rgba(235, 174, 103, 0.28)',
              }}
            >
              {audio.isPlaying ? (
                <Pause
                  className="fill-current"
                  style={{ width: '6cqw', height: '6cqw' }}
                />
              ) : (
                <Play
                  className="fill-current ml-[0.6cqw]"
                  style={{ width: '6cqw', height: '6cqw' }}
                />
              )}
            </button>

            {/* Exact Peanut / Figure-8 Prev/Next Dual-Circle Control */}
            <div
              className="relative flex items-center justify-between shrink-0"
              style={{ width: '31.5cqw', height: '14cqw' }}
            >
              <svg
                viewBox="0 0 76 34"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={`pnt-bg-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="rgba(48, 56, 68, 0.85)" />
                    <stop offset="100%" stopColor="rgba(22, 26, 34, 0.96)" />
                  </linearGradient>
                  <linearGradient id={`pnt-rim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="rgba(255, 255, 255, 0.28)" />
                    <stop offset="100%" stopColor="rgba(255, 255, 255, 0.08)" />
                  </linearGradient>
                </defs>
                <path
                  d={peanutPath}
                  fill={`url(#pnt-bg-${uid})`}
                  stroke={`url(#pnt-rim-${uid})`}
                  strokeWidth="1.2"
                />
              </svg>

              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Previous track"
                className="relative z-10 w-1/2 h-full flex items-center justify-center text-[#e4e7ec] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ebae67] rounded-l-full"
              >
                <SkipBack
                  className="fill-current"
                  style={{ width: '5.2cqw', height: '5.2cqw' }}
                />
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Next track"
                className="relative z-10 w-1/2 h-full flex items-center justify-center text-[#e4e7ec] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#ebae67] rounded-r-full"
              >
                <SkipForward
                  className="fill-current"
                  style={{ width: '5.2cqw', height: '5.2cqw' }}
                />
              </button>
            </div>
          </div>

          {/* 4. Open Bottom-Right Pocket OUTSIDE Diagonal Bevel: Two Circular Volume Buttons */}
          <div
            className="absolute z-10 flex items-center justify-end"
            style={{
              right: '1cqw',
              bottom: '1.8cqw',
              gap: '3.2cqw',
            }}
          >
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audio.isMuted ? 'Unmute audio' : 'Mute audio'}
              className={`rounded-full smoked-circle flex items-center justify-center ${
                audio.isMuted ? 'text-[#ebae67] border-[#ebae67]/50' : 'text-[#c2c9d4]'
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]`}
              style={{ width: '13.5cqw', height: '13.5cqw' }}
            >
              {audio.isMuted ? (
                <VolumeX style={{ width: '5.4cqw', height: '5.4cqw' }} />
              ) : (
                <Volume2
                  className="opacity-80"
                  style={{ width: '5.4cqw', height: '5.4cqw' }}
                />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleVolumeBoost}
              aria-label="Toggle studio volume gain"
              className={`rounded-full smoked-circle flex items-center justify-center ${
                audio.volumeBoost ? 'text-[#72c4d4] border-[#72c4d4]/50' : 'text-[#e2e6ec]'
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72c4d4]`}
              style={{ width: '13.5cqw', height: '13.5cqw' }}
            >
              <Volume2 style={{ width: '5.4cqw', height: '5.4cqw' }} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PodcastsDownloadsCard({
  download,
  onOpenDownloads,
  onTogglePauseDownload,
}: {
  download: DownloadBannerState;
  onOpenDownloads: () => void;
  onTogglePauseDownload: () => void;
}) {
  return (
    <section
      aria-label="Podcasts and downloads"
      data-card="downloads"
      className="smoked-panel rounded-[5.2cqw] p-[3.4cqw] flex items-center justify-between gap-[2.6cqw]"
    >
      <div className="flex-1 min-w-0">
        <h2
          className="font-semibold text-white leading-tight whitespace-nowrap"
          style={{ fontSize: '3.6cqw' }}
        >
          Podcasts &amp; Downloads
        </h2>
        <p
          className="text-[#b4bcc8] mt-[0.8cqw] truncate"
          style={{ fontSize: '2.9cqw' }}
        >
          {download.title}
        </p>

        <div className="mt-[2.6cqw] flex items-center gap-[2.5cqw]">
          <button
            type="button"
            onClick={onTogglePauseDownload}
            aria-label={download.isPaused ? 'Resume episode download' : 'Pause episode download'}
            className="overflow-hidden border border-white/[0.16] relative shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
            style={{ width: '8.8cqw', height: '8.8cqw', borderRadius: '2.2cqw' }}
          >
            <img
              src={download.artwork}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80"
            />
            <span className="absolute inset-0 bg-black/45 flex items-center justify-center text-white group-hover:text-[#f5d09c] transition-colors">
              <Download style={{ width: '3.8cqw', height: '3.8cqw' }} />
            </span>
          </button>

          <div className="flex-1 min-w-0">
            <p
              className="text-[#9aa3b0] truncate"
              style={{ fontSize: '2.6cqw' }}
            >
              {download.speedLabel} • {download.statusLabel}
            </p>
            <div className="mt-[1.4cqw] flex items-center gap-[2.2cqw]">
              <div
                className="relative flex-1 rounded-full amber-progress-track"
                style={{ height: '1cqw' }}
              >
                <div
                  className="h-full rounded-full amber-progress-fill transition-[width] duration-300"
                  style={{ width: `${download.progressPct}%` }}
                />
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full amber-progress-knob"
                  style={{ left: `${download.progressPct}%`, width: '2.4cqw', height: '2.4cqw' }}
                />
              </div>
              <span
                className="font-mono-num text-[#b8c0cc] shrink-0"
                style={{ fontSize: '2.6cqw' }}
              >
                {download.progressPct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-[2.4cqw] shrink-0">
        <div style={{ width: '13.2cqw', height: '13.2cqw' }} className="shrink-0">
          <IridescentGlassOrb size={56} className="!w-full !h-full" />
        </div>
        <button
          type="button"
          onClick={onOpenDownloads}
          aria-label="Open Podcasts and Downloads drawer"
          className="rounded-full smoked-circle flex items-center justify-center text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72c4d4]"
          style={{ width: '9cqw', height: '9cqw' }}
        >
          <ArrowRight style={{ width: '3.8cqw', height: '3.8cqw' }} />
        </button>
      </div>
    </section>
  );
}
