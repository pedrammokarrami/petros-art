import React, { useEffect, useState } from 'react';
import { Pause, Play, X } from 'lucide-react';
import { NowPlaying, nowPlaying, stopMini, subscribeMini, toggleMini } from '../utils/nativePlayer';

// The bar that keeps the music going after the work page is closed.
export function MiniPlayer() {
  const [current, setCurrent] = useState<NowPlaying | null>(nowPlaying());

  useEffect(() => {
    setCurrent(nowPlaying());
    return subscribeMini(() => setCurrent(nowPlaying() ? { ...nowPlaying()! } : null));
  }, []);

  if (!current || !current.url) return null;

  const ratio = current.duration ? Math.min(100, (current.position / current.duration) * 100) : 0;

  return (
    <div className="mini-player" role="region" aria-label="Now playing">
      <button
        type="button"
        className="mini-toggle"
        onClick={() => toggleMini()}
        aria-label={current.playing ? 'Pause' : 'Play'}
      >
        {current.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
      </button>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-semibold text-white truncate" dir="auto">
          {current.title}
        </span>
        <span className="block text-[10.5px] text-[#9aa4b2] truncate">{current.subtitle}</span>
        <span className="mini-track">
          <span className="mini-fill" style={{ width: `${ratio}%` }} />
        </span>
      </span>
      <button type="button" className="mini-toggle" onClick={() => stopMini()} aria-label="Close player">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
