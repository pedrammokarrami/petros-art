import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Film,
  Headphones,
  Pause,
  Play,
  Search,
  Star,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayableStream, findArchiveItem, findStreams } from '../utils/archivePlay';
import { saveProgress } from '../utils/petrosAiSearch';
import { SUBTITLE_LANGUAGES, languageByCode } from '../data/subtitleLanguages';
import {
  Cue,
  DEFAULT_SUBTITLE_STYLE,
  SubtitleStyle,
  explainLine,
  loadCues,
  loadSyncOffset,
  parseCaptions,
  readSubtitleStyle,
  saveCues,
  saveSubtitleStyle,
  saveSyncOffset,
  subtitlesFor,
} from '../utils/subtitles';
import { atmosphereFor, factOrderFor, layoutFor, layoutTitle, WorkLayout } from '../utils/workAtmosphere';
import { ArtConnections } from './ArtConnections';
import { PetrosCompanion } from './PetrosCompanion';
import { synopsisFor } from '../utils/artConnections';
import { haptic, publishMetadata, startInMini } from '../utils/nativePlayer';
import { WorkItem, rememberPick } from '../utils/petrosAiSearch';

const WAVE_COUNT = 44;

const SOURCE_NAMES: Record<string, string> = {
  archive: 'Internet Archive',
  dailymotion: 'Dailymotion',
  deezer: 'Deezer preview',
  commons: 'Wikimedia Commons',
  youtube: 'YouTube',
};

function iconFor(work: WorkItem) {
  if (work.kind === 'audio') return Headphones;
  return work.typeLabel === 'Series' ? Tv : Film;
}

function clock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** "03:36", "1:02:03" or "216 sec" as a number of seconds; 0 when unknown. */
function secondsOf(label: string): number {
  const said = String(label || '');
  const parts = /(\d+):(\d{2})(?::(\d{2}))?/.exec(said);
  if (parts) {
    const a = Number(parts[1]);
    const b = Number(parts[2]);
    const c = parts[3] ? Number(parts[3]) : null;
    return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
  }
  const mins = /(\d+)\s*min/i.exec(said);
  return mins ? Number(mins[1]) * 60 : 0;
}

/** The performer of a song, from its facts or a "Track — Artist" title. */
function artistOf(work: WorkItem): string {
  const fact = work.facts.find((one) => /^(artist|singer|band|performer|composer|author|by)$/i.test(one.label));
  if (fact?.value) return fact.value;
  const parts = String(work.title || '').split(/\s+[—–-]\s+/);
  return parts.length > 1 ? parts.slice(1).join(' ') : '';
}

function youtubeIdOf(stream: PlayableStream | null): string {
  if (!stream || stream.kind !== 'youtube') return '';
  const match = /\/embed\/([A-Za-z0-9_-]{11})/.exec(stream.url);
  return match ? match[1] : '';
}

/**
 * The address an embedded player is given. A YouTube frame always speaks the
 * widget protocol (and is told the origin it runs on), so its clock comes back
 * to the page and the subtitles stay in time with the picture.
 */
function embedSrcFor(stream: PlayableStream, started: boolean): string {
  if (!started && stream.kind !== 'youtube') return stream.url;
  const join = (url: string, params: string) => `${url}${url.includes('?') ? '&' : '?'}${params}`;
  const origin =
    typeof window !== 'undefined' && window.location?.origin && /^https?:/.test(window.location.origin)
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const youtube = stream.kind === 'youtube' ? `&enablejsapi=1${origin}` : '';
  return join(stream.url, `${started ? 'autoplay=1' : 'autoplay=0'}${youtube}`);
}

function Waveform({ hue, playing }: { hue: number; playing: boolean }) {
  const bars = useMemo(
    () => Array.from({ length: WAVE_COUNT }, (_, i) => 22 + ((i * 17 + hue) % 62)),
    [hue]
  );
  return (
    <div className={`gd-wave ${playing ? 'is-live' : ''}`} aria-hidden="true">
      {bars.map((height, index) => (
        <span
          key={index}
          style={{
            height: `${height}%`,
            animationDelay: `${(index % 9) * 0.09}s`,
            opacity: 0.45 + ((index * 13) % 40) / 100,
          }}
        />
      ))}
    </div>
  );
}

function ShelfCard({ work, onOpen }: { work: WorkItem; onOpen: (work: WorkItem) => void }) {
  const Icon = iconFor(work);
  return (
    <button type="button" className="gd-shelf-card" onClick={() => onOpen(work)} aria-label={work.title}>
      <span
        className="gd-shelf-visual"
        style={{
          background: `radial-gradient(circle at 32% 24%, hsla(${work.hue} 76% 64% / 0.65), hsla(${
            (work.hue + 46) % 360
          } 62% 24% / 0.75) 60%, rgba(6, 9, 14, 0.96) 100%)`,
        }}
      >
        <Icon className="w-5 h-5 text-white/80" />
      </span>
      <span className="gd-shelf-body">
        <span className="gd-shelf-title" dir="auto">
          {work.title}
        </span>
        <span className="gd-shelf-meta">
          {work.typeLabel}
          {work.rating ? ` · IMDb ${work.rating}` : ''}
        </span>
        <span className="gd-shelf-wave" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <i key={i} style={{ height: `${30 + ((i * 19 + work.hue) % 60)}%` }} />
          ))}
        </span>
        <span className="gd-shelf-time">{work.durationLabel || '—'}</span>
      </span>
    </button>
  );
}

export function WorkDetailPage({
  work,
  similar,
  onBack,
  onOpen,
  onRelated,
  startAt,
}: {
  work: WorkItem;
  similar: WorkItem[];
  onBack: () => void;
  onOpen: (work: WorkItem) => void;
  onRelated: (query: string) => void;
  startAt?: number;
}) {
  const layout: WorkLayout = layoutFor(work);
  const atmosphere = atmosphereFor(work);
  const isAudioRoom = layout === 'music' || layout === 'dj' || layout === 'podcast' || layout === 'audiobook';
  const hasRate = layout === 'podcast' || layout === 'audiobook';
  const [rate, setRate] = useState(1);
  const [looping, setLooping] = useState(false);
  const [queue, setQueue] = useState<PlayableStream[]>([]);
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const leaveRef = useRef<() => void>(() => {});
  const wantPlayRef = useRef(false);
  const [resolving, setResolving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [embedNonce, setEmbedNonce] = useState(0);
  const [embedStarted, setEmbedStarted] = useState(false);
  const embedRef = useRef<HTMLIFrameElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [notice, setNotice] = useState('');
  const [subOpen, setSubOpen] = useState(false);
  const [subOn, setSubOn] = useState(false);
  const [subLang, setSubLang] = useState('fa');
  const [subCues, setSubCues] = useState<Cue[]>([]);
  const [subCues2, setSubCues2] = useState<Cue[]>([]);
  const [subSource, setSubSource] = useState<Cue[]>([]);
  const [subStyle, setSubStyle] = useState<SubtitleStyle>(DEFAULT_SUBTITLE_STYLE);
  const [subExplain, setSubExplain] = useState('');
  const [subNote, setSubNote] = useState('');
  const [subStatus, setSubStatus] = useState('');
  const [subLoading, setSubLoading] = useState(false);
  const [synopsis, setSynopsis] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const stream = queue[index] || null;

  useEffect(() => {
    rememberPick(work);
  }, [work]);

  // A new work starts from silence and a clean player, and its playable
  // streams are resolved at once, so pressing Play answers without waiting.
  useEffect(() => {
    let alive = true;
    wantPlayRef.current = false;
    setQueue([]);
    setIndex(0);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setNotice('');
    setSubCues([]);
    setSubCues2([]);
    setSubSource([]);
    setSubExplain('');
    setSubNote('');
    setSubOn(false);
    setSubOpen(false);
    setSubStatus('');
    // The work keeps its own subtitle sync offset, and the language last read
    // on this device opens straight away when it is already translated.
    setSubStyle((value) => ({ ...value, delaySec: loadSyncOffset(work.id) }));
    const ready = loadCues(work.id, subLang);
    if (ready) {
      setSubCues(ready);
      setSubOn(true);
    }
    setResolving(true);
    setNotice('Finding a playable stream…');
    void findStreams(work)
      .then((found) => {
        if (!alive) return;
        setQueue(found);
        setIndex(0);
        if (!found.length) setNotice(`No free stream answered for this work — open it on ${work.sourceName}.`);
        else if (wantPlayRef.current) setPlaying(true);
      })
      .catch(() => {
        if (alive) setNotice(`No free stream answered for this work — open it on ${work.sourceName}.`);
      })
      .finally(() => {
        if (alive) setResolving(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work.id]);

  // The studio settings live on the device and come back with the app.
  useEffect(() => {
    setSubStyle(readSubtitleStyle());
  }, []);

  // A work whose search card carried no synopsis gets one from the Petros AI,
  // kept on the device with the work.
  useEffect(() => {
    let alive = true;
    setSynopsis(work.synopsis || '');
    if (work.synopsis) return;
    void synopsisFor(work)
      .then((text) => {
        if (alive && text) setSynopsis(text);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [work]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        leaveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const advance = () => {
    setIndex((value) => (value + 1 < queue.length ? value + 1 : value));
  };

  // Once a stream is ready the element plays it. When a file does not start
  // (broken, huge or refused), the next stream in the queue is tried, and the
  // YouTube embed is the last resort.
  useEffect(() => {
    if (!stream) return;
    publishMetadata(work.title, work.typeLabel);
    if (stream.media === 'embed') {
      // An embed stays silent until the visitor taps Play: the tap remounts
      // the frame with autoplay inside the gesture, which a phone browser allows.
      setEmbedStarted(false);
      setEmbedNonce(0);
      setPlaying(false);
      setNotice(`Tap Play to start · ${stream.label}`);
      return;
    }
    const element = mediaRef.current;
    if (!element) return;
    setNotice(`Playing from ${stream.label}`);
    if (startAt && startAt > 0) {
      const seekTo = () => {
        try {
          element.currentTime = startAt;
        } catch {
          /* not seekable yet */
        }
      };
      if (element.readyState >= 1) seekTo();
      else element.addEventListener('loadedmetadata', seekTo, { once: true });
    }
    const attempt = element.play();
    if (attempt && typeof attempt.then === 'function') {
      attempt
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
    const watchdog = window.setTimeout(() => {
      // A file the browser cannot start at all moves on; a slow one gets its time.
      if (element.error || element.readyState === 0) advance();
    }, 15000);
    return () => window.clearTimeout(watchdog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream]);

  // A YouTube embed answers the widget protocol: its clock is read back, so the
  // subtitles and the player bar follow the picture even inside the frame.
  useEffect(() => {
    if (!stream || stream.media !== 'embed' || stream.kind !== 'youtube') return;
    const onMessage = (event: MessageEvent) => {
      let data: unknown = event.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || typeof data !== 'object') return;
      const packet = data as { event?: string; info?: { currentTime?: number; duration?: number; playerState?: number } };
      if (packet.event !== 'infoDelivery' || !packet.info) return;
      if (typeof packet.info.currentTime === 'number') setCurrent(packet.info.currentTime);
      if (typeof packet.info.duration === 'number' && packet.info.duration > 0) {
        setDuration(packet.info.duration);
      }
      if (packet.info.playerState === 1) setPlaying(true);
      else if (packet.info.playerState === 2 || packet.info.playerState === 0) setPlaying(false);
    };
    window.addEventListener('message', onMessage);
    const ask = () => {
      try {
        embedRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'listening', id: 'petros-subtitles', channel: 'widget' }),
          '*'
        );
      } catch {
        /* the frame keeps its own controls */
      }
    };
    ask();
    const timer = window.setInterval(ask, 4000);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(timer);
    };
  }, [stream]);

  const togglePlay = async () => {
    if (stream && stream.media !== 'embed' && mediaRef.current) {
      const element = mediaRef.current;
      if (element.paused) {
        try {
          await element.play();
          setPlaying(true);
        } catch {
          advance();
        }
      } else {
        element.pause();
        setPlaying(false);
      }
      return;
    }
    if (stream && stream.media === 'embed') {
      if (!embedStarted) {
        setEmbedStarted(true);
        setPlaying(true);
        setEmbedNonce((value) => value + 1);
        // A phone browser may keep a cross-origin player waiting for a tap of
        // its own, so the line says where that play button is.
        setNotice(`Playing from ${stream.label} — if the picture stays still, tap ▶ inside the player`);
        return;
      }
      // Pause and resume the frame itself; the embed's own controls stay there too.
      const frame = embedRef.current;
      const send = (payload: Record<string, unknown>) => {
        try {
          frame?.contentWindow?.postMessage(JSON.stringify(payload), '*');
        } catch {
          /* the frame takes its own controls */
        }
      };
      if (playing) {
        send({ event: 'command', func: 'pauseVideo', args: [] });
        send({ event: 'command', command: 'pause', argument: [] });
        setPlaying(false);
      } else {
        send({ event: 'command', func: 'playVideo', args: [] });
        send({ event: 'command', command: 'play', argument: [] });
        setPlaying(true);
      }
      return;
    }
    if (stream) {
      setPlaying((value) => !value);
      return;
    }
    if (resolving) {
      // The streams are on their way: start the first one the moment it lands.
      wantPlayRef.current = true;
      setNotice('Starting the stream…');
      return;
    }
    setLoading(true);
    setNotice('Looking for a free stream of this work…');
    const found = await findStreams(work);
    setLoading(false);
    if (!found.length) {
      setNotice(`No free stream answered for this work — open it on ${work.sourceName}.`);
      return;
    }
    setQueue(found);
    setIndex(0);
  };

  const seek = (ratio: number) => {
    const element = mediaRef.current;
    if (!element || !duration) return;
    element.currentTime = Math.max(0, Math.min(duration, ratio * duration));
    setCurrent(element.currentTime);
  };

  const toggleMute = () => {
    const element = mediaRef.current;
    setMuted((value) => {
      const next = !value;
      if (element) element.muted = next;
      return next;
    });
  };

  // Picture-in-picture, where the browser offers it for the video element.
  const enterPip = async () => {
    const element = mediaRef.current;
    const doc = document as Document & {
      pictureInPictureEnabled?: boolean;
      pictureInPictureElement?: Element | null;
      exitPictureInPicture?: () => Promise<void>;
    };
    if (!element || !doc.pictureInPictureEnabled) {
      setNotice('Picture-in-picture is not available on this device.');
      return;
    }
    haptic(8);
    try {
      if (doc.pictureInPictureElement) await doc.exitPictureInPicture?.();
      else await (element as HTMLVideoElement).requestPictureInPicture();
    } catch {
      setNotice('Picture-in-picture did not start.');
    }
  };

  // Subtitles: the work's own captions (Archive, YouTube or the song's synced
  // lyrics) are translated by the Petros AI into the language picked, and kept
  // on the device with the work's own sync offset.
  const ensureIdentifier = async (): Promise<string> => {
    if (stream?.identifier) return stream.identifier;
    const item = await findArchiveItem(work).catch(() => null);
    return item?.identifier || '';
  };

  const captionSubject = (): {
    artist: string;
    durationSec: number;
    youtubeId: string;
    preferLyrics: boolean;
  } => ({
    artist: artistOf(work),
    durationSec: secondsOf(work.durationLabel) || (duration > 0 ? Math.round(duration) : 0),
    youtubeId: youtubeIdOf(stream),
    preferLyrics: work.kind === 'audio' || isAudioRoom,
  });

  const loadForLanguage = async (code: string, target: 'main' | 'second'): Promise<boolean> => {
    const identifier = await ensureIdentifier();
    const language = languageByCode(code) || SUBTITLE_LANGUAGES[0];
    const { cues, fromMemory, origin } = await subtitlesFor(
      work.id,
      identifier,
      language,
      (done, total) => {
        if (done < total) setSubStatus(`Translating subtitles into ${language.name}… ${done}/${total}`);
      },
      work.title,
      captionSubject()
    );
    if (!cues.length) {
      setSubStatus(
        'No captions or lyrics were found for this work yet — you can import a .srt or .vtt file below.'
      );
      return false;
    }
    if (target === 'main') setSubCues(cues);
    else setSubCues2(cues);
    const where =
      origin === 'lyrics'
        ? "the song's own synced lyrics"
        : origin === 'youtube'
          ? "the player's own caption track"
          : "the work's captions";
    setSubStatus(
      fromMemory && origin === 'memory'
        ? `Subtitles ready from this device — ${language.name}.`
        : `Subtitles ready in ${language.name}, from ${where}, kept on this device.`
    );
    return true;
  };

  const updateStyle = (patch: Partial<SubtitleStyle>) => {
    setSubStyle((value) => {
      const next = { ...value, ...patch };
      saveSubtitleStyle(next);
      if (typeof patch.delaySec === 'number') saveSyncOffset(work.id, next.delaySec);
      return next;
    });
  };

  // Sync now: whichever line is on screen becomes the line that starts at this
  // very second of the playback, so the whole file snaps onto the player.
  const syncNow = () => {
    const at = current - subStyle.delaySec;
    const line = subOn ? subCues.find((cue) => at >= cue.start && at <= cue.end) || null : null;
    if (!line) {
      setSubNote('Play until a line you can recognise is on screen, then tap Sync here.');
      return;
    }
    const next = Math.round((current - line.start) * 10) / 10;
    updateStyle({ delaySec: next });
    setSubNote(
      `Synced on this line at ${clock(current)}${next ? ` (${next > 0 ? '+' : ''}${next}s)` : ''}.`
    );
  };

  const prepareSubtitles = async (code: string) => {
    setSubLang(code);
    setSubLoading(true);
    setSubStatus('Finding subtitles for this work…');
    setSubExplain('');
    try {
      const ok = await loadForLanguage(code, 'main');
      if (!ok) {
        setSubCues([]);
        return;
      }
      setSubOn(true);
      // Subtitles follow the direct player; an embed cannot be overlapped, and a
      // YouTube frame keeps its own caption-free picture with the overlay above it.
      if (stream && stream.media === 'embed' && stream.kind !== 'youtube') {
        const direct = queue.findIndex((one, i) => i > index && one.media !== 'embed');
        if (direct > index) setIndex(direct);
      }
    } catch {
      setSubStatus('The subtitles could not be prepared.');
    } finally {
      setSubLoading(false);
    }
  };

  const prepareSecond = async (code: string) => {
    updateStyle({ secondLang: code, dual: code !== 'off' });
    if (code === 'off') {
      setSubCues2([]);
      return;
    }
    setSubLoading(true);
    setSubStatus('Preparing the second language…');
    try {
      await loadForLanguage(code, 'second');
    } finally {
      setSubLoading(false);
    }
  };

  const importCaptions = async (file: File) => {
    try {
      const text = await file.text();
      const cues = parseCaptions(text);
      if (!cues.length) {
        setSubNote('That file held no timed lines.');
        return;
      }
      saveCues(work.id, 'source', cues);
      setSubSource(cues);
      setSubCues(cues);
      setSubOn(true);
      setSubNote(`Loaded ${cues.length} lines from ${file.name} (original language).`);
    } catch {
      setSubNote('That caption file could not be read.');
    }
  };

  const explainCue = async (cue: Cue) => {
    setSubExplain('…');
    const answer = await explainLine(cue.translated || cue.text, subLang);
    setSubExplain(answer || 'Petros AI could not explain this line.');
  };

  const cueTime = current - subStyle.delaySec;
  // The position is remembered on the device, so the work can be picked up again.
  useEffect(() => {
    if (!playing || current < 5) return;
    const timer = window.setTimeout(() => {
      saveProgress(work, current, duration || 0);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [playing, current, duration, work]);

  // Leaving the page: a playing audio work is handed to the mini player, which
  // keeps it going while the reader browses the rest of the app.
  const leave = () => {
    const element = mediaRef.current;
    if (element && stream?.media === 'audio' && !element.paused && stream.url) {
      startInMini({
        title: work.title,
        subtitle: `${work.typeLabel} · PETROS -ART`,
        url: stream.url,
        position: element.currentTime,
      });
      element.pause();
    }
    haptic(6);
    onBack();
  };
  leaveRef.current = leave;

  const liveCue = subOn
    ? subCues.find((cue) => cueTime >= cue.start && cueTime <= cue.end) || null
    : null;
  const liveSource =
    subOn && subStyle.dual
      ? subSource.find((cue) => cueTime >= cue.start && cueTime <= cue.end) || null
      : null;
  const liveCue2 =
    subOn && subStyle.dual && subCues2.length
      ? subCues2.find((cue) => cueTime >= cue.start && cueTime <= cue.end) || null
      : null;

  const scrollShelf = (direction: 1 | -1) => {
    const node = shelfRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.7, behavior: 'smooth' });
  };

  const Icon = iconFor(work);
  const ratio = duration ? current / duration : 0;
  const totalLabel = duration ? clock(duration) : work.durationLabel || '—';
  const kindLine = `${work.typeLabel} · ${work.genre || (work.kind === 'audio' ? 'audio' : 'video')}`;
  // Every source and every quality that answered, the best picture first, so
  // each work carries all its options on its own page. One chip per source and
  // quality: the same picture twice is no choice at all.
  const sourceChoices = queue
    .map((one, at) => ({ stream: one, index: at }))
    .filter(
      (one, _at, all) =>
        all.findIndex(
          (other) =>
            other.stream.url === one.stream.url ||
            `${other.stream.kind}|${other.stream.quality || ''}` ===
              `${one.stream.kind}|${one.stream.quality || ''}`
        ) === _at
    )
    .slice(0, 6);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Work details: ${work.title}`}
      className="gd-page"
      data-layout={layout}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (start === null) return;
        const end = event.changedTouches[0]?.clientX ?? start;
        // A swipe from the left edge goes back, the way a native screen does.
        if (end - start > 90 && start < 70) leaveRef.current();
      }}
      style={
        {
          '--gd-a': atmosphere.from,
          '--gd-b': atmosphere.to,
        } as React.CSSProperties
      }
    >
      <div className="mx-auto w-full max-w-[560px] px-4 pt-4 pb-12">
        {/* 1. Top bar */}
        <header className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => leaveRef.current()} className="gd-back" aria-label="Back to results">
            <ChevronLeft className="w-4 h-4" />
            <span>Work details</span>
          </button>
          <span className="gd-pill-soft hidden sm:inline-flex">
            {layoutTitle(layout)} • {atmosphere.label}
          </span>
          <div className="flex items-center gap-2">
            <span className="gd-icon-btn" aria-hidden="true">
              <Search className="w-4 h-4" />
            </span>
            <span className="gd-icon-btn" aria-hidden="true">
              <Bookmark className="w-4 h-4" />
            </span>
          </div>
        </header>

        {/* 2. The glass hero panel */}
        <section className="gd-hero mt-4">
          <div
            className={`gd-frame ${isAudioRoom ? 'is-cover' : 'is-wide'}`}
            style={{
              background: `radial-gradient(circle at 26% 18%, rgba(${atmosphere.from} / 0.5), rgba(${atmosphere.to} / 0.14) 42%, rgba(5, 8, 13, 0.98) 100%)`,
            }}
            onClick={
              stream && stream.media === 'embed' && !embedStarted
                ? () => {
                    haptic(8);
                    void togglePlay();
                  }
                : undefined
            }
          >
            {stream && stream.media === 'video' ? (
              <video
                ref={(node) => {
                  mediaRef.current = node;
                }}
                src={stream.url}
                playsInline
                controls
                className="gd-media"
                onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
                onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
                onEnded={() => setPlaying(false)}
                onError={() => advance()}
              />
            ) : null}

            {stream && stream.media === 'audio' ? (
              <audio
                ref={(node) => {
                  mediaRef.current = node;
                }}
                src={stream.url}
                onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
                onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
                onEnded={() => setPlaying(false)}
                onError={() => advance()}
              />
            ) : null}

            {stream && stream.media === 'embed' ? (
              <iframe
                key={`${stream.url}|${embedNonce}`}
                ref={embedRef}
                src={embedSrcFor(stream, embedNonce > 0)}
                title={`Player: ${work.title}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="gd-media"
              />
            ) : null}

            {!stream || stream.media === 'audio' ? (
              <>
                <span className="gd-frame-glow" aria-hidden="true" />
                <span className="gd-frame-dust" aria-hidden="true" />
                <Icon className="gd-frame-icon" />
              </>
            ) : null}

            {liveCue ? (
              <button
                type="button"
                className={`gd-subs is-${subStyle.position} bg-${subStyle.background} size-${subStyle.size}`}
                style={{ color: subStyle.colour }}
                onClick={() => void explainCue(liveCue)}
                aria-label="Explain this subtitle line"
              >
                {subStyle.dual && liveSource ? <span className="gd-subs-orig">{liveSource.text}</span> : null}
                <span>{liveCue.translated || liveCue.text}</span>
                {subStyle.dual && liveCue2 ? <span className="gd-subs-second">{liveCue2.translated || liveCue2.text}</span> : null}
              </button>
            ) : null}

            <span className="gd-frame-tag">{work.typeLabel}</span>

            <button
              type="button"
              className={`gd-frame-play ${stream && stream.media === 'embed' ? 'is-over-embed' : ''}`}
              onClick={() => {
                haptic(8);
                void togglePlay();
              }}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {loading ? (
                <span className="gd-spin" aria-hidden="true" />
              ) : playing ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5" />
              )}
            </button>

            {!(stream && stream.media === 'embed') ? (
              <button
                type="button"
                className="gd-frame-vol"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <i />
                <i />
                <i />
              </button>
            ) : null}
          </div>

          {/* The player bar */}
          <div className="gd-player">
            <div className="gd-progress">
              <div className="gd-track">
                <div className="gd-fill" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                <span className="gd-knob" style={{ left: `${Math.min(100, ratio * 100)}%` }} />
              </div>
              <span className="gd-time">
                {clock(current)} / {totalLabel}
              </span>
            </div>
            {isAudioRoom ? <Waveform hue={work.hue} playing={playing} /> : null}
            <div className="flex items-center justify-between gap-2">
              <span className="gd-pill-soft">Hi-Res Audio | Dolby Atmos • 4K HDR</span>
              <div className="flex items-center gap-2">
                <span className="gd-pill-soft gd-pill-amber">{work.accessName}</span>
                <button
                  type="button"
                  className={`gd-cc ${subOn ? 'is-on' : ''}`}
                  onClick={() => {
                    setSubOpen((value) => !value);
                    if (!subCues.length && !subLoading) void prepareSubtitles(subLang);
                  }}
                  aria-label="Subtitles in any language"
                  aria-pressed={subOn}
                >
                  CC
                </button>
              </div>
            </div>
            {subOpen ? (
              <div className="gd-subs-panel">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-white">Subtitles</span>
                  <button
                    type="button"
                    className="gd-pill-soft gd-pill-amber"
                    onClick={() => setSubOn((value) => !value)}
                    aria-pressed={subOn}
                  >
                    {subOn ? 'On' : 'Off'}
                  </button>
                </div>
                <select
                  className="gd-lang"
                  value={subLang}
                  aria-label="Subtitle language"
                  onChange={(event) => void prepareSubtitles(event.target.value)}
                >
                  {SUBTITLE_LANGUAGES.map((language) => (
                    <option key={language.code} value={language.code}>
                      {language.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10.5px] text-[#8e99a8]">
                  Subtitles come from the work itself — its caption file, the player's caption track or
                  the song's own synced lyrics — and Petros AI translates them into the language you
                  pick. Sync is kept for each work and each language stays on this device.
                </p>

                {/* Petros Vision: two languages, size, colour, background, position, delay */}
                <div className="gd-studio">
                  <div className="gd-studio-row">
                    <span className="gd-studio-label">Second language</span>
                    <select
                      className="gd-rate"
                      value={subStyle.secondLang}
                      aria-label="Second subtitle language"
                      onChange={(event) => void prepareSecond(event.target.value)}
                    >
                      <option value="off">Off</option>
                      {SUBTITLE_LANGUAGES.map((language) => (
                        <option key={language.code} value={language.code}>
                          {language.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="gd-studio-row">
                    <span className="gd-studio-label">Size</span>
                    {(['sm', 'md', 'lg'] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`gd-chip ${subStyle.size === size ? 'is-on' : ''}`}
                        onClick={() => updateStyle({ size })}
                        aria-pressed={subStyle.size === size}
                      >
                        {size === 'sm' ? 'A' : size === 'md' ? 'A' : 'A'}
                      </button>
                    ))}
                    <span className="gd-studio-label">Position</span>
                    {(['top', 'middle', 'bottom'] as const).map((position) => (
                      <button
                        key={position}
                        type="button"
                        className={`gd-chip ${subStyle.position === position ? 'is-on' : ''}`}
                        onClick={() => updateStyle({ position })}
                        aria-pressed={subStyle.position === position}
                      >
                        {position}
                      </button>
                    ))}
                  </div>

                  <div className="gd-studio-row">
                    <span className="gd-studio-label">Colour</span>
                    {['#ffffff', '#f5d09c', '#8fd0e0', '#ffd166', '#ff8a8a'].map((colour) => (
                      <button
                        key={colour}
                        type="button"
                        className={`gd-swatch ${subStyle.colour === colour ? 'is-on' : ''}`}
                        style={{ background: colour }}
                        onClick={() => updateStyle({ colour })}
                        aria-label={`Subtitle colour ${colour}`}
                      />
                    ))}
                    <span className="gd-studio-label">Behind</span>
                    {(['none', 'shade', 'box'] as const).map((background) => (
                      <button
                        key={background}
                        type="button"
                        className={`gd-chip ${subStyle.background === background ? 'is-on' : ''}`}
                        onClick={() => updateStyle({ background })}
                        aria-pressed={subStyle.background === background}
                      >
                        {background}
                      </button>
                    ))}
                  </div>

                  <div className="gd-studio-row">
                    <span className="gd-studio-label">Timing</span>
                    <button
                      type="button"
                      className="gd-chip"
                      onClick={() => updateStyle({ delaySec: Math.round((subStyle.delaySec - 0.5) * 10) / 10 })}
                    >
                      −0.5s
                    </button>
                    <button
                      type="button"
                      className="gd-chip"
                      onClick={() => updateStyle({ delaySec: Math.round((subStyle.delaySec - 0.1) * 10) / 10 })}
                    >
                      −0.1s
                    </button>
                    <span className="gd-chip is-on" aria-live="polite">
                      {subStyle.delaySec > 0 ? '+' : ''}
                      {subStyle.delaySec}s
                    </span>
                    <button
                      type="button"
                      className="gd-chip"
                      onClick={() => updateStyle({ delaySec: Math.round((subStyle.delaySec + 0.1) * 10) / 10 })}
                    >
                      +0.1s
                    </button>
                    <button
                      type="button"
                      className="gd-chip"
                      onClick={() => updateStyle({ delaySec: Math.round((subStyle.delaySec + 0.5) * 10) / 10 })}
                    >
                      +0.5s
                    </button>
                    <button
                      type="button"
                      className="gd-chip gd-chip-sync"
                      onClick={syncNow}
                      aria-label="Sync the subtitles to this moment of the playback"
                    >
                      Sync here
                    </button>
                    <button
                      type="button"
                      className="gd-chip"
                      onClick={() => fileRef.current?.click()}
                    >
                      Import .srt
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".srt,.vtt,text/vtt"
                      hidden
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void importCaptions(file);
                        event.target.value = '';
                      }}
                    />
                  </div>
                </div>

                {subLoading ? (
                  <p className="gd-notice flex items-center gap-2">
                    <span className="gd-spin" aria-hidden="true" />
                    {subStatus}
                  </p>
                ) : subStatus ? (
                  <p className="gd-notice">{subStatus}</p>
                ) : null}
                {subNote ? <p className="gd-notice">{subNote}</p> : null}
                {subExplain ? (
                  <p className="gd-ask-answer">
                    <span className="text-[10.5px] text-[#8e99a8] block">Petros AI on that line</span>
                    {subExplain}
                  </p>
                ) : null}
              </div>
            ) : null}
            {stream?.media === 'video' ? (
              <div className="gd-controls">
                <button type="button" className="gd-pill-soft" onClick={() => void enterPip()}>
                  Picture-in-picture
                </button>
              </div>
            ) : null}
            {hasRate || layout === 'music' || layout === 'dj' ? (
              <div className="gd-controls">
                {hasRate ? (
                  <>
                    <button
                      type="button"
                      className="gd-pill-soft"
                      onClick={() => {
                        const element = mediaRef.current;
                        if (element) element.currentTime = Math.max(0, element.currentTime - 15);
                      }}
                    >
                      −15s
                    </button>
                    <button
                      type="button"
                      className="gd-pill-soft"
                      onClick={() => {
                        const element = mediaRef.current;
                        if (element) element.currentTime = element.currentTime + 15;
                      }}
                    >
                      +15s
                    </button>
                    <select
                      className="gd-rate"
                      value={rate}
                      aria-label="Playback speed"
                      onChange={(event) => {
                        const value = Number(event.target.value) || 1;
                        setRate(value);
                        if (mediaRef.current) mediaRef.current.playbackRate = value;
                      }}
                    >
                      {[0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
                        <option key={value} value={value}>
                          {value}x
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <button
                    type="button"
                    className={`gd-pill-soft ${looping ? 'gd-pill-amber' : ''}`}
                    aria-pressed={looping}
                    onClick={() => {
                      setLooping((value) => {
                        const next = !value;
                        if (mediaRef.current) mediaRef.current.loop = next;
                        return next;
                      });
                    }}
                  >
                    {looping ? 'Repeat on' : 'Repeat off'}
                  </button>
                )}
              </div>
            ) : null}
            {sourceChoices.length > 0 ? (
              <div className="gd-controls" role="group" aria-label="Playback source">
                {sourceChoices.map((choice) => (
                  <button
                    key={`${choice.stream.kind}-${choice.stream.url}`}
                    type="button"
                    className={`gd-pill-soft ${choice.index === index ? 'gd-pill-amber' : ''}`}
                    aria-pressed={choice.index === index}
                    onClick={() => {
                      setPlaying(true);
                      setIndex(choice.index);
                    }}
                  >
                    {SOURCE_NAMES[choice.stream.kind] || choice.stream.kind}
                    {choice.stream.quality ? ` · ${choice.stream.quality}` : ''}
                  </button>
                ))}
              </div>
            ) : null}
            {notice ? (
              <p className="gd-notice" role="status">
                {notice}
              </p>
            ) : null}
          </div>

          {/* The record */}
          <div className="mt-4">
            <p className="gd-kicker">
              {kindLine}
              {work.year ? ` | ${work.year}` : ''}
            </p>
            <h1 className="gd-title" dir="auto">
              {work.title}
            </h1>
            {work.subtitle ? (
              <p className="gd-subtitle" dir="auto">
                {work.subtitle}
              </p>
            ) : null}

            {work.rating ? (
              <div className="gd-rating">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>IMDb {work.rating}/10</span>
                <span className="gd-rating-note">Top rated of the year</span>
              </div>
            ) : null}

            <dl className="gd-facts">
              {[...work.facts]
                .sort((a, b) => {
                  const order = factOrderFor(layout);
                  const ia = order.indexOf(a.label);
                  const ib = order.indexOf(b.label);
                  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
                })
                .map((fact) => (
                  <div key={fact.label} className="gd-fact">
                    <dt>{fact.label}</dt>
                    <dd dir="auto">{fact.value}</dd>
                  </div>
                ))}
            </dl>

            {synopsis || work.synopsis || work.reason ? (
              <p className="gd-synopsis">{synopsis || work.synopsis || work.reason}</p>
            ) : null}

            <div className="gd-badges">
              {work.badges.map((badge) => (
                <span key={badge} className="gd-badge">
                  {badge}
                </span>
              ))}
            </div>

            <a
              className="gd-source"
              href={stream?.link || work.sourceUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Open on {stream ? SOURCE_NAMES[stream.kind] || work.sourceName : work.sourceName}
            </a>

            {/* What this kind of work lets you do next */}
            <div className="gd-actions">
              {isAudioRoom ? (
                <button
                  type="button"
                  className="gd-action"
                  onClick={() => onRelated(`${work.genre || work.title} similar music`)}
                >
                  Continue this mood
                </button>
              ) : (
                <button
                  type="button"
                  className="gd-action"
                  onClick={() => onRelated(`${work.title} soundtrack`)}
                >
                  Music from this work
                </button>
              )}
              {layout === 'series' || layout === 'anime' ? (
                <button type="button" className="gd-action" onClick={() => onRelated(`${work.title} episodes order`)}>
                  Episodes &amp; watch order
                </button>
              ) : null}
            </div>

            <PetrosCompanion work={work} positionSec={current} onOpen={onOpen} />
          </div>
        </section>

        {/* 3. Similar picks */}
        {similar.length > 0 ? (
          <section className="mt-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="gd-shelf-title-main">Similar picks (film, music &amp; podcast)</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="gd-icon-btn"
                  onClick={() => scrollShelf(-1)}
                  aria-label="Previous picks"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  className="gd-icon-btn"
                  onClick={() => scrollShelf(1)}
                  aria-label="Next picks"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div ref={shelfRef} className="gd-shelf mt-3">
              {similar.map((one) => (
                <ShelfCard key={one.id} work={one} onOpen={onOpen} />
              ))}
            </div>
          </section>
        ) : null}
        {/* 4. Art connections */}
        <ArtConnections work={work} onOpen={onOpen} onRelated={onRelated} />
      </div>
    </div>
  );
}
