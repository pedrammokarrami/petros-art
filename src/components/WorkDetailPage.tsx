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
} from 'lucide-react';
import { WorkItem, rememberPick } from '../utils/petrosAiSearch';
import { faClock, toFa } from '../utils/fa';

const WAVE_COUNT = 44;

function iconFor(work: WorkItem) {
  if (work.kind === 'audio') return Headphones;
  return work.typeLabel === 'Series' ? Tv : Film;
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

function ShelfCard({
  work,
  onOpen,
}: {
  work: WorkItem;
  onOpen: (work: WorkItem) => void;
}) {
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
          {work.rating ? ` · IMDb ${toFa(work.rating)}` : ''}
        </span>
        <span className="gd-shelf-wave" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <i key={i} style={{ height: `${30 + ((i * 19 + work.hue) % 60)}%` }} />
          ))}
        </span>
        <span className="gd-shelf-time">{work.durationLabel}</span>
      </span>
    </button>
  );
}

export function WorkDetailPage({
  work,
  similar,
  onBack,
  onOpen,
}: {
  work: WorkItem;
  similar: WorkItem[];
  onBack: () => void;
  onOpen: (work: WorkItem) => void;
}) {
  const [playing, setPlaying] = useState(true);
  const shelfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rememberPick(work);
  }, [work]);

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

  const elapsedRatio = 0.39;
  const elapsed = 134;

  const scrollShelf = (direction: 1 | -1) => {
    const node = shelfRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.7, behavior: 'smooth' });
  };

  const Icon = iconFor(work);
  const kindLine = `${work.typeLabel} · ${work.genre || (work.kind === 'audio' ? 'صوتی' : 'تصویری')}`;

  return (
    <div dir="rtl" role="dialog" aria-modal="true" aria-label={`جزئیات اثر ${work.title}`} className="gd-page fa-font">
      <div className="mx-auto w-full max-w-[560px] px-4 pt-4 pb-12">
        {/* ۱. نوار بالا */}
        <header className="flex items-center justify-between gap-2">
          <button type="button" onClick={onBack} className="gd-back" aria-label="بازگشت به نتایج">
            <ChevronRight className="w-4 h-4" />
            <span>جزئیات اثر</span>
          </button>
          <span className="gd-pill-soft hidden sm:inline-flex">شناسنامه اثر • موسیقی و تصویر</span>
          <div className="flex items-center gap-2">
            <span className="gd-icon-btn" aria-hidden="true">
              <Search className="w-4 h-4" />
            </span>
            <span className="gd-icon-btn" aria-hidden="true">
              <Bookmark className="w-4 h-4" />
            </span>
          </div>
        </header>

        {/* ۲. قاب اصلی شیشه‌ای */}
        <section className="gd-hero mt-4">
          {/* قاب رسانه */}
          <div
            className="gd-frame"
            style={{
              background: `radial-gradient(circle at 26% 18%, hsla(${work.hue} 78% 64% / 0.5), hsla(${
                (work.hue + 50) % 360
              } 60% 18% / 0.85) 52%, rgba(5, 8, 13, 0.98) 100%)`,
            }}
          >
            <span className="gd-frame-glow" aria-hidden="true" />
            <span className="gd-frame-dust" aria-hidden="true" />
            <Icon className="gd-frame-icon" />
            <span className="gd-frame-tag">{work.typeLabel}</span>
            <button
              type="button"
              className="gd-frame-play"
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? 'توقف پخش' : 'پخش'}
            >
              {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <span className="gd-frame-vol" aria-hidden="true">
              <Volume2 className="w-3.5 h-3.5" />
              <i />
              <i />
              <i />
            </span>
          </div>

          {/* نوار پخش شیشه‌ای */}
          <div className="gd-player">
            <div className="gd-progress">
              <div className="gd-track">
                <div className="gd-fill" style={{ width: `${elapsedRatio * 100}%` }} />
                <span className="gd-knob" style={{ insetInlineStart: `${elapsedRatio * 100}%` }} />
              </div>
              <span className="gd-time">
                {faClock(elapsed)} / {work.durationLabel}
              </span>
            </div>
            <Waveform hue={work.hue} playing={playing} />
            <div className="flex items-center justify-between gap-2">
              <span className="gd-pill-soft">Hi-Res Audio | Dolby Atmos • 4K HDR</span>
              <span className="gd-pill-soft gd-pill-amber">{work.accessLabel}</span>
            </div>
          </div>

          {/* اطلاعات اثر */}
          <div className="mt-4">
            <p className="gd-kicker">
              {kindLine}
              {work.year ? ` | ${toFa(work.year)}` : ''}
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
                <span>IMDb {toFa(work.rating)}/۱۰</span>
                <span className="gd-rating-note">امتیاز برتر سال</span>
              </div>
            ) : null}

            <dl className="gd-facts">
              {work.facts.map((fact) => (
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
          </div>
        </section>

        {/* ۳. قفسهٔ پیشنهادهای مشابه */}
        {similar.length > 0 ? (
          <section className="mt-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="gd-shelf-title-main">پیشنهادهای مشابه (فیلم، موسیقی و پادکست)</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="gd-icon-btn"
                  onClick={() => scrollShelf(1)}
                  aria-label="پیشنهادهای بعدی"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  className="gd-icon-btn"
                  onClick={() => scrollShelf(-1)}
                  aria-label="پیشنهادهای پیشین"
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
