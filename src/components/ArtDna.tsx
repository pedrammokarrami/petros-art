import React, { useMemo, useState } from 'react';
import { Clock, Dna, Subtitles, Trash2 } from 'lucide-react';
import {
  clearHistory,
  clearProgress,
  personalisationOn,
  readHistory,
  readProgress,
  setPersonalisation,
} from '../utils/petrosAiSearch';
import { savedSubtitleLanguages } from '../utils/subtitles';
import { languageByCode } from '../data/subtitleLanguages';

function relative(ms: number): string {
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

export function ArtDna({ onSearch }: { onSearch?: (query: string) => void }) {
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((value) => value + 1);
  const [personal, setPersonal] = useState(personalisationOn());

  const history = useMemo(() => readHistory(), [tick]);
  const progress = useMemo(
    () =>
      readProgress().filter(
        (one) => one.durationSec > 0 && one.positionSec > 5 && one.positionSec < one.durationSec * 0.95
      ),
    [tick]
  );
  const subtitleLanguages = useMemo(() => savedSubtitleLanguages(), [tick]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of history) map.set(entry.type, (map.get(entry.type) || 0) + 1);
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [history]);
  const top = Math.max(1, ...counts.map(([, count]) => count));

  return (
    <div className="space-y-4" aria-label="Your Art DNA">
      <p className="text-[11px] leading-5 text-[#98a0ac] flex items-start gap-2">
        <Dna className="w-4 h-4 text-[#ebae67] shrink-0 mt-0.5" />
        Everything here stays on this device: the kinds you open, when you opened them, where you
        stopped, and the subtitle languages you have kept.
      </p>

      <button
        type="button"
        onClick={() => {
          const next = !personal;
          setPersonalisation(next);
          setPersonal(next);
        }}
        aria-pressed={personal}
        className="w-full p-3.5 rounded-[18px] bg-white/[0.04] border border-white/[0.09] flex items-center justify-between text-left"
      >
        <span>
          <span className="block text-sm font-medium text-white">Personalise my picks</span>
          <span className="block text-xs text-[#98a0ac]">
            When off, Petros AI answers without reading your taste.
          </span>
        </span>
        <span className={`text-xs font-semibold ${personal ? 'text-[#ebae67]' : 'text-[#98a0ac]'}`}>
          {personal ? 'On' : 'Off'}
        </span>
      </button>

      <section>
        <p className="text-[11px] font-medium text-[#ebae67] mb-2">The worlds you open most</p>
        {counts.length ? (
          <div className="space-y-2">
            {counts.slice(0, 6).map(([type, count]) => (
              <div key={type} className="flex items-center gap-2.5">
                <span className="text-[11.5px] text-[#c7cdd6] w-24 truncate">{type}</span>
                <span className="flex-1 h-2 rounded-full bg-white/[0.07] overflow-hidden">
                  <span
                    className="block h-full rounded-full amber-progress-fill"
                    style={{ width: `${Math.round((count / top) * 100)}%` }}
                  />
                </span>
                <span className="font-mono-num text-[11px] text-[#98a0ac] w-5 text-right">{count}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[#98a0ac]">Nothing opened yet. Open a work and it appears here.</p>
        )}
      </section>

      {progress.length ? (
        <section>
          <p className="text-[11px] font-medium text-[#ebae67] mb-2 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Half-finished
          </p>
          <div className="space-y-2">
            {progress.slice(0, 5).map((one) => (
              <button
                key={one.id}
                type="button"
                onClick={() => onSearch?.(one.title)}
                className="w-full p-3 rounded-[16px] bg-white/[0.04] border border-white/[0.08] text-left"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-white truncate">{one.title}</span>
                  <span className="font-mono-num text-[11px] text-[#ebae67]">
                    {Math.round((one.positionSec / one.durationSec) * 100)}%
                  </span>
                </span>
                <span className="mt-2 block h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <span
                    className="block h-full rounded-full amber-progress-fill"
                    style={{ width: `${Math.round((one.positionSec / one.durationSec) * 100)}%` }}
                  />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <p className="text-[11px] font-medium text-[#ebae67] mb-2">Your history</p>
        {history.length ? (
          <div className="flex flex-wrap gap-1.5">
            {history.slice(0, 18).map((entry) => (
              <button
                key={`${entry.title}-${entry.at}`}
                type="button"
                onClick={() => onSearch?.(entry.title)}
                className="px-3 py-1.5 rounded-full text-[11px] bg-white/[0.06] text-[#c7cdd6] border border-white/[0.08]"
                title={`${entry.type} · ${relative(entry.at)}`}
              >
                {entry.title}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[#98a0ac]">No work opened yet.</p>
        )}
      </section>

      <section>
        <p className="text-[11px] font-medium text-[#ebae67] mb-2 flex items-center gap-1.5">
          <Subtitles className="w-3.5 h-3.5" />
          Subtitle languages kept on this device
        </p>
        {subtitleLanguages.length ? (
          <div className="flex flex-wrap gap-1.5">
            {subtitleLanguages.map((code) => (
              <span key={code} className="px-3 py-1.5 rounded-full text-[11px] bg-white/[0.06] text-[#c7cdd6] border border-white/[0.08]">
                {languageByCode(code)?.name || code}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[#98a0ac]">None saved yet.</p>
        )}
      </section>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            clearHistory();
            refresh();
          }}
          className="px-3 py-2 rounded-full text-[11px] smoked-capsule text-white inline-flex items-center gap-1.5"
        >
          <Trash2 className="w-3 h-3" />
          Clear history
        </button>
        <button
          type="button"
          onClick={() => {
            clearProgress();
            refresh();
          }}
          className="px-3 py-2 rounded-full text-[11px] smoked-capsule text-white inline-flex items-center gap-1.5"
        >
          <Trash2 className="w-3 h-3" />
          Clear positions
        </button>
      </div>

      <p className="text-[10px] text-[#6f7986]" dir="ltr">
        PETROS -ART · build {buildTag()}
      </p>
    </div>
  );
}

// Which bundle this page is running, so a stale copy is easy to spot.
function buildTag(): string {
  try {
    const script = document.querySelector('script[src*="/assets/index-"]');
    const src = script?.getAttribute('src') || '';
    const match = src.match(/index-([A-Za-z0-9_-]+)\.js/);
    return match ? match[1] : 'dev';
  } catch {
    return 'dev';
  }
}
