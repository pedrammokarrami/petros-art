import { useEffect, useLayoutEffect, useState } from 'react';
import { ArrowRight, Bell, Search } from 'lucide-react';
import { INITIAL_DOWNLOADS, MEDIA_ITEMS } from './data/sampleMedia';
import { DownloadItem, MediaItem } from './types/media';
import { advanceActiveDownloads, transitionDownloadStatus } from './utils/mediaEngine';
import { ImmersivePlayer } from './components/ImmersivePlayer';
import { PetrosContextSheet, PetrosSheetMode } from './components/PetrosContextSheet';
import {
  ArenaStreamBar,
  AsymmetricMiddleGrid,
  AudioTrackState,
  FilmDossiersBar,
  HeroMediaCard,
  HeroMediaState,
  PodcastsDownloadsCard,
} from './components/PetrosSculptedCards';
import { IridescentGlassOrb } from './components/PetrosVisuals';
import { AiSearchPanel } from './components/AiSearchPanel';
import { WorkDetailPage } from './components/WorkDetailPage';
import { MiniPlayer } from './components/MiniPlayer';
import { applyDeviceMode } from './utils/nativePlayer';
import { WorkItem } from './utils/petrosAiSearch';
import {
  PlayerHandoff,
  openPlayer,
  readLastVideo,
  readPlayerHandoff,
  savePlayerHandoff,
} from './utils/playerHandoff';
import { runReveal } from './motion/reveal';

const DEMO_HERO: HeroMediaState = {
  title: 'Meridian of Dust',
  subtitle: 'S1 • E3: The Lost Threshold',
  progressPct: 42,
  isPlaying: true,
  artwork: './src/assets/images/cinema_hero_still_1798629063140.jpg',
};

/** The picture a last-played work is shown with: its own poster, else a fitting still. */
function artworkForLastPlay(one: PlayerHandoff): string {
  if (one.poster) return one.poster;
  return one.kind === 'audio'
    ? './src/assets/images/album_analog_vinyl_1798629063796.jpg'
    : './src/assets/images/cinema_hero_still_1798629063140.jpg';
}

/** The hero card shows the last thing that was played, from the second it stopped. */
function heroFromLastPlay(one: PlayerHandoff | null): HeroMediaState | null {
  if (!one || !one.title) return null;
  const duration = one.durationSec || 0;
  const at = one.startAt || 0;
  const pct = duration > 0 ? Math.min(100, Math.max(0, Math.round((at / duration) * 100))) : 0;
  return {
    title: one.title,
    subtitle: one.subtitle || (one.kind === 'audio' ? 'Last played track' : 'Last played video'),
    progressPct: pct,
    isPlaying: false,
    artwork: artworkForLastPlay(one),
  };
}

interface AudioDeckPreset {
  id: string;
  title: string;
  displayTitle: string;
  artist: string;
  durationSec: number;
  durationLabel: string;
  artwork: string;
}

const AUDIO_DECK_TRACKS: AudioDeckPreset[] = [
  {
    id: 'track-in-the-end',
    title: 'In the End — Linkin Park',
    displayTitle: 'In the End — Li...',
    artist: 'Linkin Park',
    durationSec: 216,
    durationLabel: '03:36',
    artwork: './src/assets/images/album_analog_vinyl_1798629063796.jpg',
  },
  {
    id: 'track-brass-basalt',
    title: 'Brushed Brass & Basalt',
    displayTitle: 'Brushed Brass...',
    artist: 'Kaelen Vance',
    durationSec: 312,
    durationLabel: '05:12',
    artwork: './src/assets/images/album_nocturne_piano_1798629063984.jpg',
  },
];

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchNonce, setSearchNonce] = useState(0);
  const [sheetMode, setSheetMode] = useState<PetrosSheetMode>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<WorkItem[]>([]);
  const [detailWork, setDetailWork] = useState<WorkItem | null>(null);
  const [detailStartAt, setDetailStartAt] = useState<number | undefined>(undefined);
  const [screeningItem, setScreeningItem] = useState<MediaItem | null>(null);
  const [screeningPlaying, setScreeningPlaying] = useState(true);
  const [screeningPosSec, setScreeningPosSec] = useState(4180);

  const [hero, setHero] = useState<HeroMediaState>(DEMO_HERO);
  const [lastPlay, setLastPlay] = useState<PlayerHandoff | null>(() => readPlayerHandoff());
  const [lastVideo, setLastVideo] = useState<PlayerHandoff | null>(() => readLastVideo());

  // Coming back from a player (or the tab regaining focus): the hero card shows
  // whatever was played last, and Open Cinema the last film, at the second the
  // player reached.
  useEffect(() => {
    const sync = () => {
      setLastPlay(readPlayerHandoff());
      setLastVideo(readLastVideo());
    };
    sync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    const fromLast = heroFromLastPlay(lastPlay);
    if (fromLast) setHero(fromLast);
  }, [lastPlay]);

  const [audioIdx, setAudioIdx] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(true);
  const [audioProgressRatio, setAudioProgressRatio] = useState(0.46);
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioBoost, setAudioBoost] = useState(false);

  const [activeArenaId, setActiveArenaId] = useState('ar-1');
  const [downloads, setDownloads] = useState<DownloadItem[]>(INITIAL_DOWNLOADS);
  const [bannerDlPaused, setBannerDlPaused] = useState(false);
  const [bannerDlPct, setBannerDlPct] = useState(84);

  const [tick, setTick] = useState(0);

  // Light mode for weak devices, save-data connections and reduced motion.
  useEffect(() => {
    applyDeviceMode();
  }, []);

  // Subtle 1Hz tick for active audio waveform modulation & screening playback
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((t) => t + 1);
      if (screeningItem && screeningPlaying) {
        setScreeningPosSec((prev) =>
          prev + 1 >= screeningItem.durationSec ? 0 : prev + 1
        );
      }
      if (audioPlaying && !audioMuted) {
        setAudioProgressRatio((r) => (r + 0.004 >= 1 ? 0 : r + 0.004));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screeningItem, screeningPlaying, audioPlaying, audioMuted]);

  // Escape closes any open sheet or screening view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailWork) {
          setDetailWork(null);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (screeningItem) {
          setScreeningItem(null);
        } else if (sheetMode) {
          setSheetMode(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screeningItem, sheetMode, searchOpen, detailWork]);

  // Staggered spatial entrance: every card reveals on each visit to the canvas.
  // useLayoutEffect starts the beats before the first paint, so nothing flashes.
  useLayoutEffect(() => {
    if (screeningItem) return;
    void runReveal();
  }, [screeningItem]);

  const currentTrack = AUDIO_DECK_TRACKS[audioIdx];
  const audioState: AudioTrackState = {
    title: currentTrack.title,
    displayTitle: currentTrack.displayTitle,
    artist: currentTrack.artist,
    durationLabel: currentTrack.durationLabel,
    progressRatio: audioProgressRatio,
    isPlaying: audioPlaying,
    isMuted: audioMuted,
    volumeBoost: audioBoost,
    artwork: currentTrack.artwork,
  };

  const handleOpenScreening = (item: MediaItem) => {
    setSheetMode(null);
    setScreeningItem(item);
    setScreeningPosSec(
      item.id === 'mov-meridian-dust'
        ? Math.round((hero.progressPct / 100) * item.durationSec)
        : item.progressSec
    );
    setScreeningPlaying(true);
  };

  const handleStepAudio = (dir: 1 | -1) => {
    setAudioIdx((idx) => (idx + dir + AUDIO_DECK_TRACKS.length) % AUDIO_DECK_TRACKS.length);
    setAudioProgressRatio(0.18);
    setAudioPlaying(true);
  };

  const handleToggleBannerDownload = () => {
    setBannerDlPaused((p) => !p);
  };

  return (
    <div className="petros-shell w-full bg-[#080b10] text-[#f4f3ef] relative overflow-x-hidden flex flex-col items-center">
      {/* Unified Ambient Graphite & Smoked Lighting Backdrop (No artificial frame/bezel) */}
      <div
        aria-hidden="true"
        data-card="ambience"
        className="pointer-events-none fixed inset-0 overflow-hidden bg-[#080b10]"
      >
        {/* PETROS -ART's own smoked-glass backdrop */}
        <img
          src="./src/assets/images/petros-art-backdrop.svg"
          alt=""
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ objectPosition: 'center 42%', opacity: 0.9, transform: 'scale(1.03)' }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 42% at 50% 8%, rgba(117, 194, 240, 0.16) 0%, transparent 64%), linear-gradient(180deg, rgba(10, 16, 24, 0.56) 0%, rgba(10, 16, 24, 0.24) 48%, rgba(7, 12, 19, 0.86) 100%)',
          }}
        />
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[460px] opacity-60"
          style={{
            background:
              'radial-gradient(ellipse at 54% 38%, rgba(44, 72, 92, 0.28) 0%, rgba(28, 38, 52, 0.14) 48%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[22%] left-1/2 -translate-x-1/2 w-[620px] h-[340px] opacity-55"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(210, 148, 78, 0.14) 0%, transparent 68%)',
          }}
        />
        <div
          className="absolute bottom-[-120px] left-1/2 -translate-x-1/2 w-[780px] h-[360px] opacity-55"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(84, 168, 194, 0.14) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* FULL-SCREEN IMMERSIVE PLAYER WHEN ACTIVE */}
      {screeningItem ? (
        <main className="relative z-20 w-full max-w-[1280px] mx-auto px-4 md:px-10 py-6">
          <ImmersivePlayer
            item={screeningItem}
            status={screeningPlaying ? 'playing' : 'paused'}
            positionSec={screeningPosSec}
            onBack={() => {
              if (screeningItem.id === 'mov-meridian-dust') {
                const pct = Math.round(
                  (screeningPosSec / screeningItem.durationSec) * 100
                );
                setHero((prev) => ({
                  ...prev,
                  progressPct: Math.max(1, Math.min(100, pct)),
                  isPlaying: screeningPlaying,
                }));
              }
              setScreeningItem(null);
            }}
            onTogglePlayPause={() => setScreeningPlaying((p) => !p)}
            onSeek={(sec) => setScreeningPosSec(sec)}
            onNext={() => {
              const idx = MEDIA_ITEMS.findIndex((m) => m.id === screeningItem.id);
              const next = MEDIA_ITEMS[(idx + 1) % MEDIA_ITEMS.length];
              handleOpenScreening(next);
            }}
            onPrev={() => {
              const idx = MEDIA_ITEMS.findIndex((m) => m.id === screeningItem.id);
              const prev =
                MEDIA_ITEMS[(idx - 1 + MEDIA_ITEMS.length) % MEDIA_ITEMS.length];
              handleOpenScreening(prev);
            }}
          />
        </main>
      ) : (
        /* EXACT LOCKED PETROS -ART SINGLE-PAGE CANVAS */
        <main
          className="petros-canvas relative z-10 w-full mx-auto flex flex-col"
          style={{ gap: '2.2cqw' }}
        >
          {/* 1. TOP HEADER: Left Glass Orb + PETROS -ART / MEDIA | Right Unequal Circular Bell & HU Badge */}
          <header data-card="header" className="flex items-center justify-between gap-[2.5cqw] px-[0.5cqw]">
            <div className="flex items-center gap-[2.8cqw] min-w-0">
              <div style={{ width: '10.2cqw', height: '10.2cqw' }} className="shrink-0">
                <IridescentGlassOrb size={44} className="!w-full !h-full" />
              </div>
              <div className="min-w-0">
                <div
                  className="font-display font-bold tracking-[0.04em] text-white leading-none whitespace-nowrap"
                  style={{ fontSize: '4.5cqw' }}
                >
                  PETROS -ART
                </div>
                <div
                  className="tracking-[0.1em] text-[#98a1ae] font-medium mt-[0.9cqw] leading-none"
                  style={{ fontSize: '2.7cqw' }}
                >
                  MEDIA
                </div>
              </div>
            </div>

            <div className="flex items-center gap-[2.3cqw] shrink-0">
              {/* Smaller Bell Circle */}
              <button
                type="button"
                onClick={() => setSheetMode('notifications')}
                aria-label="Open notifications"
                className="rounded-full smoked-circle flex items-center justify-center text-[#dce2ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
                style={{ width: '9.2cqw', height: '9.2cqw' }}
              >
                <Bell style={{ width: '3.9cqw', height: '3.9cqw' }} />
              </button>

              {/* Larger HU Badge with Amber Rim & Perimeter Status Dot */}
              <button
                type="button"
                onClick={() => setSheetMode('profile')}
                aria-label="Open HU studio profile"
                className="relative rounded-full flex items-center justify-center font-semibold tracking-wider text-[#f3ece0] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
                style={{
                  width: '11.4cqw',
                  height: '11.4cqw',
                  fontSize: '3.4cqw',
                  background:
                    'radial-gradient(circle at 38% 30%, rgba(44, 42, 42, 0.92), rgba(18, 20, 26, 0.96))',
                  border: '1.8px solid rgba(226, 179, 114, 0.72)',
                  boxShadow:
                    'inset 0 0 10px rgba(235, 174, 103, 0.16), 0 0 20px -4px rgba(235, 174, 103, 0.34)',
                }}
              >
                <span>HU</span>
                <span
                  aria-hidden="true"
                  className="absolute rounded-full bg-[#f0b96e] border-[1.5px] border-[#0a0d13] shadow-[0_0_8px_rgba(240,185,110,0.9)]"
                  style={{
                    bottom: '0.2cqw',
                    right: '0.2cqw',
                    width: '2.3cqw',
                    height: '2.3cqw',
                  }}
                />
              </button>
            </div>
          </header>

          {/* 2. SEARCH BAR: Elongated Smoked Pill + Equal-Height Circular → Button */}
          <form
            data-card="search"
            onSubmit={(e) => {
              e.preventDefault();
              // Let the field go, so the keyboard closes and the panel opens steady.
              (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
              setSheetMode(null);
              setDetailWork(null);
              setSearchNonce((n) => n + 1);
              setSearchOpen(true);
            }}
            className="flex items-center gap-[2.3cqw]"
          >
            <div
              className="flex-1 rounded-full smoked-panel px-[3.6cqw] flex items-center gap-[2.4cqw]"
              style={{ height: '10.2cqw' }}
            >
              <Search
                className="text-[#8d96a4] shrink-0"
                style={{ width: '3.7cqw', height: '3.7cqw' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search movies, music, anime, podcast"
                placeholder="Search movies, music, anime, podcast"
                autoComplete="off"
                autoCapitalize="off"
                enterKeyHint="search"
                className="w-full bg-transparent text-white placeholder:text-[#86909e] focus:outline-none truncate"
                style={{ fontSize: 'max(16px, 3cqw)' }}
              />
            </div>

            <button
              type="submit"
              aria-label="Submit media search"
              className="rounded-full smoked-circle flex items-center justify-center text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ebae67]"
              style={{ width: '10.2cqw', height: '10.2cqw' }}
            >
              <ArrowRight style={{ width: '3.9cqw', height: '3.9cqw' }} />
            </button>
          </form>

          {/* 3. HERO CARD: the last thing that was played, resumed in its own player */}
          <HeroMediaCard
            hero={hero}
            onTogglePlay={() =>
              setHero((prev) => ({ ...prev, isPlaying: !prev.isPlaying }))
            }
            onOpenCinemaPlayer={() => {
              if (lastPlay) openPlayer(lastPlay);
              else handleOpenScreening(MEDIA_ITEMS[0]);
            }}
            onSeekPct={(pct) => {
              setHero((prev) => ({ ...prev, progressPct: pct }));
              if (!lastPlay) return;
              const duration = lastPlay.durationSec || 0;
              const startAt = duration > 0 ? Math.round((pct / 100) * duration) : lastPlay.startAt || 0;
              const next = { ...lastPlay, startAt, at: Date.now() };
              savePlayerHandoff(next);
              setLastPlay(next);
              if (next.kind === 'video') setLastVideo(next);
            }}
          />

          {/* 4. MIDDLE STRIP: Sound Universe — the holographic door to NAVA-NEGAR */}
          <ArenaStreamBar isLiveActive={true} tick={tick} />

          {/* 5. ASYMMETRIC TWO-COLUMN GRID: Left Movies & Anime | Right AI Clusters + Sculpted Audio */}
          <AsymmetricMiddleGrid
            audio={audioState}
            tick={tick}
            lastVideo={
              lastVideo
                ? {
                    title: lastVideo.title,
                    subtitle:
                      lastVideo.subtitle ||
                      (lastVideo.durationSec
                        ? `Last played video · ${Math.floor((lastVideo.startAt || 0) / 60)} min in`
                        : 'Last played video'),
                    artwork: artworkForLastPlay(lastVideo),
                  }
                : null
            }
            onOpenLastVideo={lastVideo ? () => openPlayer(lastVideo) : undefined}
            onOpenCinema={() => setSheetMode('cinema')}
            onOpenAiExplore={() => setSheetMode('ai')}
            onToggleAudioPlay={() => setAudioPlaying((p) => !p)}
            onPrevTrack={() => handleStepAudio(-1)}
            onNextTrack={() => handleStepAudio(1)}
            onSeekAudioRatio={(ratio) => setAudioProgressRatio(ratio)}
            onToggleMute={() => setAudioMuted((m) => !m)}
            onToggleVolumeBoost={() => setAudioBoost((b) => !b)}
          />

          {/* 6. BOTTOM CARD: Podcasts & Downloads */}
          <PodcastsDownloadsCard
            download={{
              title: 'Glass Station Nine — Episode 10',
              speedLabel: bannerDlPaused ? '0.0 MB/s' : '4.2 MB/s',
              statusLabel: bannerDlPaused ? 'Paused' : 'Downloading',
              progressPct: bannerDlPct,
              artwork: './src/assets/images/anime_rain_station_1798629065368.jpg',
              isPaused: bannerDlPaused,
            }}
            onOpenDownloads={() => setSheetMode('downloads')}
            onTogglePauseDownload={handleToggleBannerDownload}
          />

          {/* 7. FILM DOSSIERS STRIP — the cinema door to CLASSIFIED_NET, right above the AI portal */}
          <FilmDossiersBar />

          {/* 8. PETROS -ART AI PORTAL — the reactor dock photo, clipped to its silhouette */}
          <a
            data-card="portal"
            href="./ai/"
            aria-label="Enter the Petros AI world"
            className="petros-dock focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67e8f9]"
          >
            <svg width="0" height="0" className="petros-dock-clip-defs" aria-hidden="true">
              <defs>
                <clipPath id="petrosDockSilhouette" clipPathUnits="objectBoundingBox">
                  <path d="M 0,0.44 L 0.085,0.23 Q 0.16,0.175 0.275,0.155 L 0.285,0.105 L 0.365,0.105 L 0.376,0.16 C 0.402,0.03 0.452,0 0.5,0 C 0.548,0 0.598,0.03 0.624,0.16 L 0.635,0.105 L 0.715,0.105 L 0.725,0.155 Q 0.84,0.175 0.915,0.23 L 1,0.44 L 1,1 L 0,1 Z" />
                </clipPath>
              </defs>
            </svg>
            <div className="petros-dock-photo-wrap">
              <img
                src="./src/assets/images/ai-dock-reactor.jpg"
                alt=""
                className="petros-dock-photo"
              />
            </div>
            <span className="petros-dock-orb" aria-hidden="true" />
          </a>
        </main>
      )}

      {/* IN-CONTEXT SMOKED GLASS OVERLAY SHEET */}
      <PetrosContextSheet
        mode={sheetMode}
        searchQuery={searchQuery}
        mediaItems={MEDIA_ITEMS}
        downloads={downloads}
        activeArenaId={activeArenaId}
        onClose={() => setSheetMode(null)}
        onSearchQueryChange={setSearchQuery}
        onPlayMedia={handleOpenScreening}
        onSelectArena={(id) => setActiveArenaId(id)}
        onToggleDownloadPause={(id) =>
          setDownloads((prev) =>
            prev.map((dl) =>
              dl.id === id
                ? transitionDownloadStatus(
                    dl,
                    dl.status === 'active'
                      ? 'pause'
                      : dl.status === 'failed'
                        ? 'retry'
                        : 'resume'
                  )
                : dl
            )
          )
        }
        onAdvanceDownloads={() => {
          setDownloads((prev) => advanceActiveDownloads(prev));
          setBannerDlPct((p) => (p >= 100 ? 84 : Math.min(100, p + 8)));
        }}
        onSearchQuery={(next) => {
          setSheetMode(null);
          setSearchQuery(next);
          setDetailWork(null);
          setSearchNonce((n) => n + 1);
          setSearchOpen(true);
        }}
      />

      {/* PETROS -ART AI SEARCH: results split into video and audio, each work opens its page */}
      {searchOpen && !detailWork ? (
        <AiSearchPanel
          key={`${searchQuery}|${searchNonce}`}
          initialQuery={searchQuery}
          onOpen={(work, results) => {
            setSearchResults(results);
            setDetailWork(work);
          }}
          onClose={() => setSearchOpen(false)}
        />
      ) : null}

      {detailWork ? (
        <WorkDetailPage
          work={detailWork}
          similar={searchResults.filter((one) => one.id !== detailWork.id)}
          onBack={() => {
            setDetailWork(null);
            setDetailStartAt(undefined);
          }}
          onOpen={(work) => {
            setDetailStartAt(undefined);
            setDetailWork(work);
          }}
          onRelated={(next) => {
            setSearchQuery(next);
            setDetailWork(null);
            setDetailStartAt(undefined);
            setSearchOpen(true);
          }}
          startAt={detailStartAt}
        />
      ) : null}

      <MiniPlayer />
    </div>
  );
}
