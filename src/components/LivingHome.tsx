import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Compass, Film, Headphones, PlayCircle, Radio, Sparkles, Tv } from 'lucide-react';
import { WorkItem, readProgress, readTaste } from '../utils/petrosAiSearch';
import { CompanionReply, homePicks } from '../utils/artConnections';
import { freshNow, liveNow, playableOnly } from '../utils/archivePlay';

const HOME_CACHE_KEY = 'petros-art.home.v2';
const HOME_CACHE_TTL_MS = 20 * 60 * 1000;

interface HomeCache {
  at: number;
  forYou?: CompanionReply;
  fresh?: CompanionReply;
  live?: WorkItem[];
}

function readHomeCache(): HomeCache | null {
  try {
    const raw = localStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeCache & { fresh?: CompanionReply | WorkItem[] };
    if (!parsed || Date.now() - Number(parsed.at || 0) > HOME_CACHE_TTL_MS) return null;
    // A row stored by an older build was a plain list of works.
    if (Array.isArray(parsed.fresh)) {
      parsed.fresh = { text: '', works: parsed.fresh };
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeHomeCache(patch: Partial<HomeCache>): void {
  try {
    const current = readHomeCache() || { at: Date.now() };
    localStorage.setItem(HOME_CACHE_KEY, JSON.stringify({ ...current, ...patch, at: Date.now() }));
  } catch {
    /* the device store is full: the rows still show for this visit */
  }
}

interface Moment {
  mood: string;
  line: string;
  query: string;
}

const MOMENTS: { from: number; to: number; moment: Moment }[] = [
  { from: 5, to: 11, moment: { mood: 'Morning', line: 'Something clear to wake up to', query: 'morning classical music' } },
  { from: 11, to: 17, moment: { mood: 'Afternoon', line: 'A documentary or a podcast for the day', query: 'science documentary podcast' } },
  { from: 17, to: 22, moment: { mood: 'Evening', line: 'A film for the evening', query: 'great films to watch' } },
  { from: 22, to: 24, moment: { mood: 'Late night', line: 'Quiet music for the night', query: 'ambient late night music' } },
  { from: 0, to: 5, moment: { mood: 'Late night', line: 'Quiet music for the night', query: 'ambient late night music' } },
];

const MOODS: { label: string; query: string }[] = [
  { label: 'Slow evening', query: 'slow ambient evening music' },
  { label: 'Deep focus', query: 'focus instrumental music' },
  { label: 'Feel-good', query: 'feel good classic songs' },
  { label: 'Dark & tense', query: 'dark thriller film' },
  { label: 'Laugh out loud', query: 'best comedy film' },
  { label: 'A true story', query: 'biographical documentary' },
];

function WorkCard({
  work,
  onOpen,
}: {
  work: WorkItem;
  onOpen: (work: WorkItem) => void;
}) {
  const Icon = work.kind === 'audio' ? Headphones : work.typeLabel === 'Series' ? Tv : Film;
  return (
    <button type="button" className="home-card" onClick={() => onOpen(work)} aria-label={work.title}>
      <span
        className="home-cover"
        style={{
          background: `radial-gradient(circle at 30% 22%, hsla(${work.hue} 72% 60% / 0.6), rgba(9, 13, 19, 0.96) 72%)`,
        }}
      >
        <Icon className="w-6 h-6 text-white/85" />
      </span>
      <span className="home-card-body">
        <span className="home-card-title" dir="auto">
          {work.title}
        </span>
        <span className="home-card-meta">
          {work.typeLabel}
          {work.year ? ` · ${work.year}` : ''}
        </span>
        {work.reason ? <span className="home-card-reason">{work.reason}</span> : null}
      </span>
    </button>
  );
}

export function LivingHome({
  onSearch,
  onOpenWork,
}: {
  onSearch: (query: string) => void;
  onOpenWork: (work: WorkItem, startAt?: number) => void;
}) {
  const moment = useMemo(() => {
    const hour = new Date().getHours();
    return (MOMENTS.find((one) => hour >= one.from && hour < one.to) || MOMENTS[0]).moment;
  }, []);
  const progress = useMemo(
    () => readProgress().filter((one) => one.durationSec > 5 && one.positionSec > 5 && one.positionSec < one.durationSec * 0.96),
    []
  );
  const cached = useMemo(() => readHomeCache(), []);
  const [forYou, setForYou] = useState<CompanionReply | null>(cached?.forYou ?? null);
  const [fresh, setFresh] = useState<CompanionReply | null>(cached?.fresh ?? null);
  const [live, setLive] = useState<WorkItem[] | null>(cached?.live ?? null);

  useEffect(() => {
    let alive = true;
    const taste = readTaste();
    const tasteLine = taste.kinds.length ? ` The reader usually opens: ${taste.kinds.slice(0, 4).join(', ')}.` : '';
    // A row that was read in the last twenty minutes shows at once; the fresh
    // answer replaces it quietly in the background. Every row lists only works
    // that really play: each one is checked on its free source before it shows.
    void homePicks(`It is ${moment.mood.toLowerCase()} (${new Date().getHours()}:00). Pick works for this moment.${tasteLine}`)
      .then(async (answer) => {
        if (!alive) return;
        let playable = await playableOnly(answer.works, 8).catch(() => [] as WorkItem[]);
        if (!alive) return;
        // When too few of the AI's picks can really be played, the newest
        // playable films of the Archive fill the row rather than leave it empty.
        if (playable.length < 3) {
          const extra = await freshNow(6).catch(() => [] as WorkItem[]);
          if (!alive) return;
          const seen = new Set(playable.map((one) => one.id));
          playable = [...playable, ...extra.filter((one) => !seen.has(one.id))].slice(0, 6);
        }
        if (playable.length) {
          const row = { text: answer.text, works: playable };
          setForYou(row);
          writeHomeCache({ forYou: row });
        } else if (!cached?.forYou) {
          setForYou({ text: answer.text, works: [] });
        }
      })
      .catch(() => {
        if (alive && !cached?.forYou) setForYou({ text: '', works: [] });
      });
    // New films and series come from the Petros AI; the newest playable films
    // the Internet Archive took in top the row up to ten.
    void homePicks(
      'New films and series of the last two years: films, series, anime and documentaries, the newest and best first.',
      10
    )
      .then(async (answer) => {
        if (!alive) return;
        const playable = await playableOnly(answer.works, 10).catch(() => [] as WorkItem[]);
        if (!alive) return;
        let works = playable;
        if (works.length < 8) {
          const extra = await freshNow(10).catch(() => [] as WorkItem[]);
          if (!alive) return;
          const seen = new Set(works.map((one) => one.id));
          works = [...works, ...extra.filter((one) => !seen.has(one.id))].slice(0, 10);
        }
        if (works.length) {
          const row: CompanionReply = { text: answer.text, works };
          setFresh(row);
          writeHomeCache({ fresh: row });
        } else if (!cached?.fresh) {
          setFresh({ text: '', works: [] });
        }
      })
      .catch(() => {
        if (alive && !cached?.fresh) setFresh({ text: '', works: [] });
      });
    void liveNow(6)
      .then(async (works) => {
        if (!alive) return;
        const playable = await playableOnly(works, 4).catch(() => [] as WorkItem[]);
        if (!alive) return;
        const row = playable.length ? playable : works.slice(0, 2);
        if (row.length) {
          setLive(row);
          writeHomeCache({ live: row });
        } else if (!cached?.live) {
          setLive([]);
        }
      })
      .catch(() => {
        if (alive && !cached?.live) setLive([]);
      });
    return () => {
      alive = false;
    };
    // One load per visit: the rows do not refetch on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="living-home" aria-label="Living home">
      {/* 1. A hero that follows the hour */}
      <div className="home-hero">
        <p className="home-kicker">{moment.mood}</p>
        <h2 className="home-title">{moment.line}</h2>
        <button type="button" className="gd-action" onClick={() => onSearch(moment.query)}>
          <PlayCircle className="w-4 h-4 inline mr-1.5" />
          Open the pick
        </button>
      </div>

      {/* 2. Continue: the exact second each work stopped */}
      {progress.length ? (
        <div className="home-row">
          <h3 className="home-row-title">
            <Clock className="w-4 h-4" />
            Continue
          </h3>
          <div className="home-scroll">
            {progress.slice(0, 6).map((one) => (
              <button
                key={one.id}
                type="button"
                className="home-card"
                onClick={() => (one.work ? onOpenWork(one.work, one.positionSec) : onSearch(one.title))}
              >
                <span className="home-cover" style={{ background: 'rgba(20, 26, 36, 0.9)' }}>
                  <PlayCircle className="w-6 h-6 text-[#ebae67]" />
                </span>
                <span className="home-card-body">
                  <span className="home-card-title" dir="auto">
                    {one.title}
                  </span>
                  <span className="home-card-meta">{one.type}</span>
                  <span className="home-progress">
                    <span
                      className="home-progress-fill"
                      style={{ width: `${Math.round((one.positionSec / one.durationSec) * 100)}%` }}
                    />
                  </span>
                  <span className="home-card-reason">
                    Resume at {Math.floor(one.positionSec / 60)}:
                    {String(Math.floor(one.positionSec % 60)).padStart(2, '0')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* 3. For You: Petros AI picks with a reason each */}
      <div className="home-row">
        <h3 className="home-row-title">
          <Sparkles className="w-4 h-4" />
          For you
        </h3>
        {forYou === null ? (
          <p className="home-note">Petros AI is choosing for this moment…</p>
        ) : forYou.works.length ? (
          <>
            {forYou.text ? <p className="home-note">{forYou.text}</p> : null}
            <div className="home-scroll">
              {forYou.works.map((one) => (
                <WorkCard key={one.id} work={one} onOpen={onOpenWork} />
              ))}
            </div>
          </>
        ) : (
          <p className="home-note">No picks came back this time.</p>
        )}
      </div>

      {/* 4. Live Now: real recordings from the Archive */}
      <div className="home-row">
        <h3 className="home-row-title">
          <Radio className="w-4 h-4" />
          Live now
        </h3>
        {live === null ? (
          <p className="home-note">Looking for live recordings…</p>
        ) : live.length ? (
          <div className="home-scroll">
            {live.map((one) => (
              <WorkCard key={one.id} work={one} onOpen={onOpenWork} />
            ))}
          </div>
        ) : (
          <p className="home-note">No live recording answered this time.</p>
        )}
      </div>

      {/* 5. Discover by mood */}
      <div className="home-row">
        <h3 className="home-row-title">
          <Compass className="w-4 h-4" />
          Discover by mood
        </h3>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((one) => (
            <button key={one.label} type="button" className="gd-action" onClick={() => onSearch(one.query)}>
              {one.label}
            </button>
          ))}
        </div>
      </div>

      {/* 6. New films & series: ten fresh picks from the Petros AI */}
      <div className="home-row">
        <h3 className="home-row-title">
          <Sparkles className="w-4 h-4" />
          New films &amp; series
        </h3>
        {fresh === null ? (
          <p className="home-note">Looking for what is new…</p>
        ) : Array.isArray(fresh.works) && fresh.works.length ? (
          <>
            {fresh.text ? <p className="home-note">{fresh.text}</p> : null}
            <div className="home-scroll">
              {fresh.works.map((one) => (
                <WorkCard key={one.id} work={one} onOpen={onOpenWork} />
              ))}
            </div>
          </>
        ) : (
          <p className="home-note">Nothing new came back this time.</p>
        )}
      </div>
    </section>
  );
}
