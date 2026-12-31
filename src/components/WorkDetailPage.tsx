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
import { SUBTITLE_LANGUAGES, languageByCode } from '../data/subtitleLanguages';
import { Cue, subtitlesFor } from '../utils/subtitles';
import { atmosphereFor, factOrderFor, layoutFor, layoutTitle, WorkLayout } from '../utils/workAtmosphere';
import { WorkItem, rememberPick } from '../utils/petrosAiSearch';

const WAVE_COUNT = 44;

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
}: {
  work: WorkItem;
  similar: WorkItem[];
  onBack: () => void;
  onOpen: (work: WorkItem) => void;
  onRelated: (query: string) => void;
}) {
  const layout: WorkLayout = layoutFor(work);
  const atmosphere = atmosphereFor(work);
  const isAudioRoom = layout === 'music' || layout === 'dj' || layout === 'podcast' || layout === 'audiobook';
  const hasRate = layout === 'podcast' || layout === 'audiobook';
  const [rate, setRate] = useState(1);
  const [looping, setLooping] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [askText, setAskText] = useState('');
  const [askAnswer, setAskAnswer] = useState('');
  const [askBusy, setAskBusy] = useState(false);
  const [queue, setQueue] = useState<PlayableStream[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [notice, setNotice] = useState('');
  const [subOpen, setSubOpen] = useState(false);
  const [subOn, setSubOn] = useState(false);
  const [subLang, setSubLang] = useState('fa');
  const [subCues, setSubCues] = useState<Cue[]>([]);
  const [subStatus, setSubStatus] = useState('');
  const [subLoading, setSubLoading] = useState(false);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const stream = queue[index] || null;

  useEffect(() => {
    rememberPick(work);
  }, [work]);

  // A new work starts from silence and a clean player.
  useEffect(() => {
    setQueue([]);
    setIndex(0);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setNotice('');
    setSubCues([]);
    setSubOn(false);
    setSubOpen(false);
    setSubStatus('');
  }, [work.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  const advance = () => {
    setIndex((value) => (value + 1 < queue.length ? value + 1 : value));
  };

  // Once a stream is ready the element plays it. When a file does not start
  // (broken, huge or refused), the next stream in the queue is tried, and the
  // YouTube embed is the last resort.
  useEffect(() => {
    if (!stream) return;
    if (stream.media === 'embed') {
      setNotice(`Playing from ${stream.label}`);
      setPlaying(true);
      return;
    }
    const element = mediaRef.current;
    if (!element) return;
    setNotice(`Playing from ${stream.label}`);
    const attempt = element.play();
    if (attempt && typeof attempt.then === 'function') {
      attempt
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
    const watchdog = window.setTimeout(() => {
      if (element.readyState === 0) advance();
    }, 9000);
    return () => window.clearTimeout(watchdog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream]);

  const togglePlay = async () => {
    if (stream?.kind === 'archive' && mediaRef.current) {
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
    if (stream?.kind === 'youtube') {
      setPlaying((value) => !value);
      return;
    }
    setLoading(true);
    setNotice('Looking for a free stream of this work…');
    const found = await findStreams(work.title, work.kind === 'video');
    setLoading(false);
    if (!found.length) {
      setNotice('No free stream was found for this work.');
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

  // Subtitles: the captions of the work are taken from the Archive item, then
  // translated by the Petros AI into the language picked, and kept on the
  // device so the same work opens with them again with no network.
  const prepareSubtitles = async (code: string) => {
    setSubLang(code);
    setSubLoading(true);
    setSubStatus('Finding subtitles for this work…');
    try {
      let identifier = stream?.identifier || '';
      if (!identifier) {
        const item = await findArchiveItem(work.title, work.kind === 'video');
        identifier = item?.identifier || '';
      }
      if (!identifier) {
        setSubCues([]);
        setSubStatus('No subtitle source was found for this work.');
        return;
      }
      const language = languageByCode(code) || SUBTITLE_LANGUAGES[0];
      const { cues, fromMemory } = await subtitlesFor(
        work.id,
        identifier,
        language,
        (done, total) => {
          if (done < total) setSubStatus(`Translating subtitles into ${language.name}… ${done}/${total}`);
        },
        work.title
      );
      if (!cues.length) {
        setSubCues([]);
        setSubStatus('This work has no caption file to translate.');
        return;
      }
      setSubCues(cues);
      setSubOn(true);
      setSubStatus(
        fromMemory
          ? `Subtitles ready from this device — ${language.name}.`
          : `Subtitles ready in ${language.name}, kept on this device.`
      );
      // Subtitles follow the direct player; an embed cannot be overlapped.
      if (stream && stream.media === 'embed') {
        const direct = queue.findIndex((one, i) => i > index && one.media !== 'embed');
        if (direct > index) setIndex(direct);
      }
    } catch {
      setSubStatus('The subtitles could not be prepared.');
    } finally {
      setSubLoading(false);
    }
  };

  // Ask Petros AI about this work, from the work's own page.
  const askAbout = async () => {
    const said = askText.trim();
    if (!said || askBusy) return;
    setAskBusy(true);
    setAskAnswer('');
    try {
      const response = await fetch('https://aipetros.xyz/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'petros-auto',
          temperature: 0.5,
          max_tokens: 420,
          stream: false,
          messages: [
            {
              role: 'system',
              content: [
                'You are the companion of PETROS -ART, a cultural media encyclopedia.',
                `The reader is on the page of "${work.title}" (${work.typeLabel}, ${
                  work.year || 'year unknown'
                }${work.genre ? `, ${work.genre}` : ''}). ${work.synopsis || ''}`,
                'Answer about this work only, in English, in under 110 words, without spoiling later events unless asked.',
              ].join(' '),
            },
            { role: 'user', content: said },
          ],
        }),
      });
      const body = await response.json();
      const text = String(body?.choices?.[0]?.message?.content || '').trim();
      setAskAnswer(text || 'Petros AI gave no answer this time.');
    } catch {
      setAskAnswer('Petros AI could not be reached.');
    } finally {
      setAskBusy(false);
    }
  };

  const liveCue = subOn
    ? subCues.find((cue) => current >= cue.start && current <= cue.end) || null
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Work details: ${work.title}`}
      className="gd-page"
      data-layout={layout}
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
          <button type="button" onClick={onBack} className="gd-back" aria-label="Back to results">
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
          >
            {stream?.kind === 'archive' && stream.media === 'video' ? (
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

            {stream?.kind === 'archive' && stream.media === 'audio' ? (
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
                key={stream.url}
                src={stream.url}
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
              <div className="gd-subs" aria-live="polite">
                {liveCue.translated || liveCue.text}
              </div>
            ) : null}

            <span className="gd-frame-tag">{work.typeLabel}</span>

            <button
              type="button"
              className="gd-frame-play"
              onClick={() => void togglePlay()}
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
                  Captions come from the work's Archive record and are translated by Petros AI into the
                  language you pick; every language is kept on this device.
                </p>
                {subLoading ? (
                  <p className="gd-notice flex items-center gap-2">
                    <span className="gd-spin" aria-hidden="true" />
                    {subStatus}
                  </p>
                ) : subStatus ? (
                  <p className="gd-notice">{subStatus}</p>
                ) : null}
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

            {work.synopsis ? (
              <p className="gd-synopsis">{work.synopsis}</p>
            ) : work.reason ? (
              <p className="gd-synopsis">{work.reason}</p>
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
              href={work.sourceUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Open on {work.sourceName}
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
              <button
                type="button"
                className="gd-action"
                onClick={() => setAskOpen((value) => !value)}
                aria-expanded={askOpen}
              >
                Ask about this work
              </button>
            </div>

            {askOpen ? (
              <div className="gd-ask">
                <form
                  className="gd-ask-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void askAbout();
                  }}
                >
                  <input
                    type="text"
                    value={askText}
                    onChange={(event) => setAskText(event.target.value)}
                    placeholder={`Ask about ${work.title}…`}
                    className="gd-ask-input"
                    aria-label="Ask about this work"
                    autoComplete="off"
                    enterKeyHint="send"
                  />
                  <button type="submit" className="gd-ask-go" disabled={askBusy}>
                    {askBusy ? '…' : 'Ask'}
                  </button>
                </form>
                {askAnswer ? <p className="gd-ask-answer">{askAnswer}</p> : null}
              </div>
            ) : null}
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
      </div>
    </div>
  );
}
