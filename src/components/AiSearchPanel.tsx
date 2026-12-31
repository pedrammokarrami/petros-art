import React, { useEffect, useRef, useState } from 'react';
import { BookAudio, Film, Headphones, Loader2, Music2, Radio, Search, Sparkles, Star, Tv, X } from 'lucide-react';
import { FREE_SOURCES } from '../data/fmhySources';
import { cachedSearch, instantSuggestions, readTaste, searchWorks, WorkItem } from '../utils/petrosAiSearch';
import { findStreams } from '../utils/archivePlay';

type Scope = 'all' | 'video' | 'audio';

// Where the reader had scrolled to in these results, kept while a work page is
// open, so going back lands on the same row.
let scrollMemory: { query: string; top: number } | null = null;

function iconFor(work: WorkItem) {
  if (work.kind === 'video') {
    if (work.typeLabel === 'Series') return Tv;
    return Film;
  }
  if (work.typeLabel === 'Podcast') return Radio;
  if (work.typeLabel === 'Audiobook') return BookAudio;
  return Headphones;
}

export function AiSearchPanel({
  initialQuery,
  onOpen,
  onClose,
}: {
  initialQuery: string;
  onOpen: (work: WorkItem, results: WorkItem[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<Scope>('all');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [offline, setOffline] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [video, setVideo] = useState<WorkItem[]>([]);
  const [audio, setAudio] = useState<WorkItem[]>([]);
  // The query the panel opened with is already asked, so the live typing
  // effect does not run it a second time and abort the first answer.
  const [asked, setAsked] = useState(initialQuery.trim());
  const runId = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // One card per work, whatever the list it came from.
  const dedupe = (list: WorkItem[]) => {
    const seen = new Set<string>();
    return list.filter((one) => {
      const key = `${one.kind}:${one.title.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const run = async (value: string) => {
    const said = value.trim();
    setAsked(said);
    if (abort.current) abort.current.abort();
    if (!said) {
      setVideo([]);
      setAudio([]);
      setOffline(false);
      setUnverified(false);
      setLoading(false);
      setChecking(false);
      return;
    }
    // A search made in the last twelve hours shows its AI picks at once; the
    // AI then refreshes them in the background. Otherwise the direct links
    // answer at once, so the panel is never left empty.
    const remembered = cachedSearch(said);
    const quick = remembered && (remembered.video.length || remembered.audio.length)
      ? remembered
      : instantSuggestions(said);
    setVideo(dedupe(quick.video));
    setAudio(dedupe(quick.audio));
    setOffline(!remembered);
    setLoading(true);

    runId.current += 1;
    const mine = runId.current;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    abort.current = controller;
    const result = await searchWorks(said, controller?.signal);
    if (mine !== runId.current) return;
    const candidates = dedupe([...result.video, ...result.audio]);
    if (!candidates.length) {
      setVideo(dedupe(quick.video));
      setAudio(dedupe(quick.audio));
      setOffline(true);
      setUnverified(false);
      setLoading(false);
      setChecking(false);
      return;
    }
    // Only works that really play are listed: every pick is looked up on the
    // free sources first and dropped when no stream answers for it.
    setLoading(false);
    setChecking(true);
    setOffline(false);
    setUnverified(false);
    setVideo([]);
    setAudio([]);
    const order = new Map(candidates.map((one, at) => [one.id, at]));
    const shownVideo: WorkItem[] = [];
    const shownAudio: WorkItem[] = [];
    const queue = [...candidates];
    const byOrder = (list: WorkItem[]) =>
      [...list].sort((a, b) => (order.get(a.id) || 0) - (order.get(b.id) || 0));
    const worker = async () => {
      for (;;) {
        if (mine !== runId.current) return;
        const next = queue.shift();
        if (!next) return;
        const streams = await findStreams(next, true).catch(() => []);
        if (mine !== runId.current) return;
        if (!streams.length) continue;
        if (next.kind === 'video') {
          shownVideo.push(next);
          setVideo(byOrder(shownVideo));
        } else {
          shownAudio.push(next);
          setAudio(byOrder(shownAudio));
        }
      }
    };
    await Promise.all(Array.from({ length: 4 }, () => worker()));
    if (mine !== runId.current) return;
    setChecking(false);
    if (!shownVideo.length && !shownAudio.length) {
      // Nothing verified: the direct links on the free sources are the answer.
      setVideo(dedupe(quick.video));
      setAudio(dedupe(quick.audio));
      setOffline(true);
      setUnverified(true);
    }
  };

  useEffect(() => {
    if (initialQuery.trim()) void run(initialQuery);
    // Going back to the same search puts the reader where they were.
    const restore = window.setTimeout(() => {
      if (scrollMemory && scrollMemory.query === initialQuery.trim() && panelRef.current) {
        panelRef.current.scrollTop = scrollMemory.top;
      }
    }, 900);
    return () => {
      window.clearTimeout(restore);
      abort.current?.abort();
    };
    // The panel opens from the canvas search capsule and searches what was typed there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live search: the results follow what is being typed, without pressing enter.
  useEffect(() => {
    const said = query.trim();
    if (said.length < 2 || said === asked) return;
    const timer = window.setTimeout(() => {
      void run(said);
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const taste = readTaste();
  const total = video.length + audio.length;
  const showVideo = scope !== 'audio';
  const showAudio = scope !== 'video';
  const all = [...video, ...audio];

  const renderCard = (work: WorkItem) => {
    const Icon = iconFor(work);
    return (
      <button
        key={work.id}
        type="button"
        onClick={() => onOpen(work, all)}
        className="ar-card group"
        aria-label={`${work.typeLabel}: ${work.title}`}
      >
        <span
          className="ar-cover"
          style={{
            background: `radial-gradient(circle at 30% 22%, hsla(${work.hue} 70% 62% / 0.55), hsla(${
              (work.hue + 40) % 360
            } 60% 22% / 0.7) 58%, rgba(8, 11, 16, 0.95) 100%)`,
          }}
        >
          <Icon className="w-6 h-6 text-white/85" />
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="flex items-center gap-1.5">
            <span className="text-[15px] font-semibold text-white truncate" dir="auto">
              {work.title}
            </span>
            {work.best ? (
              <span className="ar-best">
                <Star className="w-2.5 h-2.5 fill-current" />
                Best pick
              </span>
            ) : null}
          </span>
          <span className="block text-[11.5px] text-[#9aa4b2] truncate" dir="auto">
            {work.typeLabel}
            {work.year ? ` · ${work.year}` : ''}
            {work.genre ? ` · ${work.genre}` : ''}
          </span>
          {work.reason ? (
            <span className="block text-[11.5px] text-[#c9b18a] mt-1 line-clamp-2" dir="auto">
              {work.reason}
            </span>
          ) : null}
          <span className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#8fd0e0]">
            <Sparkles className="w-3 h-3" />
            {work.sourceName}
            {work.accessName ? ` · ${work.accessName}` : ''}
          </span>
        </span>
        <span className="ar-chevron" aria-hidden="true">
          ›
        </span>
      </button>
    );
  };

  return (
    <div
      ref={panelRef}
      onScroll={() => {
        scrollMemory = {
          query: asked || initialQuery.trim(),
          top: panelRef.current?.scrollTop || 0,
        };
      }}
      role="dialog"
      aria-modal="true"
      aria-label="PETROS -ART smart search"
      className="ar-panel fixed inset-0 z-[70] overflow-y-auto"
    >
      <div className="mx-auto w-full max-w-[540px] px-4 pb-24 flex flex-col gap-3">
        <div className="ar-head">
          <header className="flex items-center justify-between gap-3 pt-4">
            <div className="min-w-0">
              <p className="text-[10.5px] tracking-[0.14em] text-[#ebae67]">PETROS -ART</p>
              <h1 className="text-[18px] font-bold text-white leading-tight">Smart search</h1>
            </div>
            <button type="button" onClick={onClose} aria-label="Close search" className="ar-close">
              <X className="w-4 h-4" />
            </button>
          </header>

          <form
            className="ar-search mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(query);
            }}
          >
            <Search className="w-4 h-4 text-[#93a0ae] shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Film, series, song, podcast or a mood…"
              className="ar-input w-full bg-transparent text-[16px] text-white placeholder:text-[#7c8695] focus:outline-none"
              aria-label="Search a work"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            <button type="submit" className="ar-go" aria-label="Search">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'video', label: 'Video' },
              { id: 'audio', label: 'Audio' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setScope(chip.id)}
              aria-pressed={scope === chip.id}
              className={`ar-chip ${scope === chip.id ? 'is-on' : ''}`}
            >
              {chip.id === 'video' ? <Film className="w-3.5 h-3.5" /> : null}
              {chip.id === 'audio' ? <Music2 className="w-3.5 h-3.5" /> : null}
              {chip.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] leading-5 text-[#8e99a8]">
          Picks are chosen by Petros AI from your taste on the{' '}
          <span className="text-[#a9b6c5]">fmhy.net</span> sources ({FREE_SOURCES.length} sites). Only
          the works that really play are listed: each one is checked on its free source before it appears.
        </p>

        {loading ? (
          <div className="ar-note flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Finding the best video and audio picks… (the links below are ready)</span>
          </div>
        ) : null}

        {!loading && checking ? (
          <div className="ar-note flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Checking that each pick really plays… ({total} so far)</span>
          </div>
        ) : null}

        {!loading && offline && total > 0 ? (
          <div className="ar-note">
            {unverified
              ? 'No pick could be matched to its own video or track on a free source this time; these are the direct search links.'
              : 'These are direct search links on the free sources; the AI did not answer this time.'}
          </div>
        ) : null}

        {!total && !checking ? (
          <div className="ar-state">
            <span>
              {asked
                ? 'Nothing playable turned up for that; try another title or style.'
                : 'Type something and I will suggest the works that fit.'}
            </span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 min-h-[40vh]">
          {showVideo && video.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <h2 className="ar-section">
                <Tv className="w-4 h-4" />
                Video · film, series, anime, documentary
                <span className="ar-count">{video.length}</span>
              </h2>
              {video.map(renderCard)}
            </section>
          ) : null}

          {showAudio && audio.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <h2 className="ar-section">
                <Headphones className="w-4 h-4" />
                Audio · music, podcast, audiobook, DJ
                <span className="ar-count">{audio.length}</span>
              </h2>
              {audio.map(renderCard)}
            </section>
          ) : null}
        </div>

        {taste.kinds.length > 0 || taste.searches.length > 0 ? (
          <p className="text-[11px] text-[#7f8a99] border-t border-white/[0.08] pt-3" dir="auto">
            Your taste: {taste.kinds.slice(0, 4).join(' · ')}
            {taste.kinds.length && taste.searches.length ? ' · ' : ''}
            {taste.searches.slice(0, 3).join(' · ')}
          </p>
        ) : null}
      </div>
    </div>
  );
}
