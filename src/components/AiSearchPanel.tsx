import React, { useEffect, useRef, useState } from 'react';
import { BookAudio, Film, Headphones, Loader2, Music2, Radio, Search, Sparkles, Star, Tv, X } from 'lucide-react';
import { FREE_SOURCES } from '../data/fmhySources';
import {
  instantSuggestions,
  readTaste,
  searchWorks,
  WorkItem,
} from '../utils/petrosAiSearch';
import { toFa } from '../utils/fa';

type Scope = 'all' | 'video' | 'audio';

function iconFor(work: WorkItem) {
  if (work.kind === 'video') {
    if (work.typeLabel === 'سریال') return Tv;
    return Film;
  }
  if (work.typeLabel === 'پادکست') return Radio;
  if (work.typeLabel === 'کتاب صوتی') return BookAudio;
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
  const [offline, setOffline] = useState(false);
  const [video, setVideo] = useState<WorkItem[]>([]);
  const [audio, setAudio] = useState<WorkItem[]>([]);
  const [asked, setAsked] = useState('');
  const runId = useRef(0);
  const abort = useRef<AbortController | null>(null);

  const run = async (value: string) => {
    const said = value.trim();
    setAsked(said);
    if (abort.current) abort.current.abort();
    if (!said) {
      setVideo([]);
      setAudio([]);
      setOffline(false);
      setLoading(false);
      return;
    }
    // The search links and the library answer at once; the AI's picks replace
    // them the moment they arrive, so the panel is never left empty.
    const quick = instantSuggestions(said);
    setVideo(quick.video);
    setAudio(quick.audio);
    setOffline(true);
    setLoading(true);

    runId.current += 1;
    const mine = runId.current;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    abort.current = controller;
    const result = await searchWorks(said, controller?.signal);
    if (mine !== runId.current) return;
    // A kind the AI left empty keeps the instant search links, so both lists
    // always hold something to open.
    if (result.video.length) {
      setVideo(result.video);
    } else {
      setVideo(quick.video);
    }
    if (result.audio.length) {
      setAudio(result.audio);
    } else {
      setAudio(quick.audio);
    }
    setOffline(!result.video.length && !result.audio.length);
    setLoading(false);
  };

  useEffect(() => {
    if (initialQuery.trim()) void run(initialQuery);
    return () => abort.current?.abort();
    // The panel opens from the canvas search capsule and searches what was typed there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        <span className="min-w-0 flex-1 text-right">
          <span className="flex items-center gap-1.5">
            <span className="text-[15px] font-semibold text-white truncate" dir="auto">
              {work.title}
            </span>
            {work.best ? (
              <span className="ar-best">
                <Star className="w-2.5 h-2.5 fill-current" />
                بهترین انتخاب
              </span>
            ) : null}
          </span>
          <span className="block text-[11.5px] text-[#9aa4b2] truncate">
            {work.typeLabel}
            {work.year ? ` · ${toFa(work.year)}` : ''}
            {work.genre ? ` · ${work.genre}` : ''}
          </span>
          {work.reason ? (
            <span className="block text-[11.5px] text-[#c9b18a] mt-1 line-clamp-2">{work.reason}</span>
          ) : null}
          <span className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#8fd0e0]">
            <Sparkles className="w-3 h-3" />
            {work.sourceLabel} · {work.accessLabel}
          </span>
        </span>
        <span className="ar-chevron" aria-hidden="true">
          ‹
        </span>
      </button>
    );
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی هوشمند PETROS -ART"
      className="ar-panel fa-font fixed inset-0 z-[70] overflow-y-auto"
    >
      <div className="mx-auto w-full max-w-[540px] px-4 pb-24 flex flex-col gap-3">
        <div className="ar-head">
          <header className="flex items-center justify-between gap-3 pt-4">
            <div className="min-w-0">
              <p className="text-[10.5px] tracking-[0.14em] text-[#ebae67]">PETROS -ART</p>
              <h1 className="text-[18px] font-bold text-white leading-tight">جستجوی هوشمند آثار</h1>
            </div>
            <button type="button" onClick={onClose} aria-label="بستن جستجو" className="ar-close">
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
              placeholder="نام فیلم، سریال، آهنگ، پادکست یا حال‌وهوایی که می‌خواهی…"
              className="ar-input w-full bg-transparent text-[16px] text-white placeholder:text-[#7c8695] focus:outline-none"
              aria-label="جستجوی اثر"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            <button type="submit" className="ar-go" aria-label="جستجو">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'video', label: 'تصویری' },
              { id: 'audio', label: 'صوتی' },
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
          پیشنهادها را هوش مصنوعی Petros بر پایهٔ سلیقهٔ شما انتخاب می‌کند و هر اثر از سایت‌های رایگان فهرست{' '}
          <span dir="ltr" className="text-[#a9b6c5]">fmhy.net</span> قابل پخش یا دانلود است (
          {toFa(FREE_SOURCES.length)} منبع).
        </p>

        {loading ? (
          <div className="ar-note flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>در حال یافتن بهترین پیشنهاد تصویری و صوتی… (نتیجه‌های زیر آماده است)</span>
          </div>
        ) : null}

        {!loading && offline && total > 0 ? (
          <div className="ar-note">
            این نتیجه‌ها پیوند جست‌وجوی مستقیم روی منبع‌های رایگان است؛ هوش مصنوعی در دسترس نبود.
          </div>
        ) : null}

        {!total ? (
          <div className="ar-state">
            <span>
              {asked
                ? 'برای این درخواست چیزی پیدا نشد؛ نام یا سبک دیگری را امتحان کن.'
                : 'چیزی بنویس تا آثار تصویری و صوتی مرتبط را پیشنهاد بدهم.'}
            </span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 min-h-[40vh]">
          {showVideo && video.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <h2 className="ar-section">
                <Tv className="w-4 h-4" />
                تصویری · فیلم، سریال، انیمه، مستند
                <span className="ar-count">{toFa(video.length)}</span>
              </h2>
              {video.map(renderCard)}
            </section>
          ) : null}

          {showAudio && audio.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <h2 className="ar-section">
                <Headphones className="w-4 h-4" />
                صوتی · موسیقی، پادکست، کتاب صوتی، DJ
                <span className="ar-count">{toFa(audio.length)}</span>
              </h2>
              {audio.map(renderCard)}
            </section>
          ) : null}
        </div>

        {taste.kinds.length > 0 || taste.searches.length > 0 ? (
          <p className="text-[11px] text-[#7f8a99] border-t border-white/[0.08] pt-3">
            سلیقهٔ شما:{' '}
            {[...taste.kinds, ...taste.searches.slice(0, 2)].slice(0, 6).map((one) => `«${one}»`).join(' · ')}
          </p>
        ) : null}
      </div>
    </div>
  );
}
