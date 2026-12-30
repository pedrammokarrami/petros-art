import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { MediaItem, PlaybackStatus, PlatformMode } from '../types/media';
import { formatTimecode } from '../utils/mediaEngine';
import { MediaArtwork } from './MediaArtwork';

interface PersistentPlaybackOrbProps {
  activeItem: MediaItem | null;
  status: PlaybackStatus;
  positionSec: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onEnterFullPlayer: () => void;
  onDismiss: () => void;
  platformMode: PlatformMode;
}

export const PersistentPlaybackOrb: React.FC<PersistentPlaybackOrbProps> = ({
  activeItem,
  status,
  positionSec,
  expanded,
  onToggleExpand,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onEnterFullPlayer,
  onDismiss,
  platformMode,
}) => {
  // Never render an empty or broken floating object when there is no playback history
  if (!activeItem || status === 'empty') {
    return null;
  }

  const pct =
    activeItem.durationSec > 0
      ? Math.min(100, Math.max(0, (positionSec / activeItem.durationSec) * 100))
      : 0;

  const statusText =
    status === 'playing'
      ? 'Playing'
      : status === 'completed'
        ? 'Completed'
        : 'Last Resumable';

  const isTv = platformMode === 'tv';

  // EXPANDED 3D FOREGROUND CONSOLE
  if (expanded) {
    return (
      <section
        aria-label="Expanded spatial playback object"
        data-testid="persistent-player-expanded"
        className={`fixed z-50 animate-orb-3d ${
          isTv
            ? 'bottom-8 right-8 w-[440px]'
            : 'bottom-5 right-4 left-4 sm:left-auto sm:w-[400px]'
        }`}
      >
        <div className="optical-glass-foreground rounded-[26px] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span
                className={
                  status === 'playing'
                    ? 'text-[#E09155] font-semibold'
                    : status === 'completed'
                      ? 'text-[#73A98A] font-semibold'
                      : 'text-[#F4F1EA]/80 font-medium'
                }
              >
                {statusText}
              </span>
              <span aria-hidden="true" className="text-[#9A968E]">
                ·
              </span>
              <span className="capitalize text-[#9A968E]">
                {activeItem.category}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleExpand}
                aria-label="Collapse playback object"
                className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-[#9A968E] hover:text-[#F4F1EA] hover:bg-white/[0.08]"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Clear playback history"
                className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-[#9A968E] hover:text-[#D96B6B] hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <MediaArtwork
              src={activeItem.artwork}
              title={activeItem.title}
              category={activeItem.category}
              accentHue={activeItem.accentHue}
              className={`shrink-0 shadow-2xl border border-white/15 ${
                activeItem.category === 'music'
                  ? 'w-20 h-20 rounded-full'
                  : 'w-28 h-20 rounded-2xl'
              }`}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-display text-base font-semibold text-[#F4F1EA] truncate">
                {activeItem.title}
              </h3>
              <p className="text-xs text-[#9A968E] truncate">
                {activeItem.subtitle}
              </p>
              <p className="font-mono-num text-[11px] text-[#9A968E]/80 truncate">
                {activeItem.codec}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <input
              type="range"
              aria-label="Playback object timeline"
              min={0}
              max={activeItem.durationSec}
              value={Math.min(positionSec, activeItem.durationSec)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full h-1.5 accent-[#E09155] cursor-pointer"
            />
            <div className="flex justify-between font-mono-num text-[11px] text-[#9A968E]">
              <span>{formatTimecode(positionSec)}</span>
              <span>{formatTimecode(activeItem.durationSec)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous media"
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#F4F1EA]/85 hover:bg-white/[0.08]"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={status === 'playing' ? 'Pause' : 'Play'}
                className="min-h-[42px] px-4 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] text-xs font-semibold flex items-center gap-1.5"
              >
                {status === 'playing' ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    <span>Pause</span>
                  </>
                ) : status === 'completed' ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Replay</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next media"
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#F4F1EA]/85 hover:bg-white/[0.08]"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onEnterFullPlayer}
              className="min-h-[40px] px-3.5 rounded-full bg-white/[0.09] hover:bg-white/[0.17] border border-white/[0.14] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Screen</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // COLLAPSED FLOATING FOREGROUND ORB (Layer 3 — No bottom tab clutter!)
  return (
    <aside
      aria-label="Persistent floating playback object"
      data-testid="persistent-player-collapsed"
      className={`fixed z-50 transition-transform duration-300 ${
        isTv ? 'bottom-8 right-8' : 'bottom-5 right-4 sm:right-6'
      }`}
    >
      <div className="optical-glass-foreground rounded-full p-1.5 pr-2.5 flex items-center gap-2.5 max-w-[330px]">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={`Expand playback object for ${activeItem.title}`}
          className="flex items-center gap-2.5 min-w-0 text-left rounded-full p-0.5 hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E09155]"
        >
          {/* Circular Artwork with SVG Progress Ring */}
          <div className="relative w-11 h-11 shrink-0">
            <svg
              aria-hidden="true"
              className="absolute inset-0 w-11 h-11 -rotate-90"
              viewBox="0 0 44 44"
            >
              <circle
                cx="22"
                cy="22"
                r="20"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="2"
              />
              <circle
                cx="22"
                cy="22"
                r="20"
                fill="none"
                stroke="#E09155"
                strokeWidth="2"
                strokeDasharray={2 * Math.PI * 20}
                strokeDashoffset={2 * Math.PI * 20 * (1 - pct / 100)}
                strokeLinecap="round"
              />
            </svg>
            <MediaArtwork
              src={activeItem.artwork}
              title={activeItem.title}
              category={activeItem.category}
              className="w-9 h-9 rounded-full m-1"
            />
          </div>

          <div className="min-w-0 pr-1">
            <p className="text-xs font-semibold text-[#F4F1EA] truncate max-w-[145px]">
              {activeItem.title}
            </p>
            <p className="text-[11px] text-[#9A968E] truncate">
              <span
                className={
                  status === 'playing'
                    ? 'text-[#E09155]'
                    : status === 'completed'
                      ? 'text-[#73A98A]'
                      : 'text-[#9A968E]'
                }
              >
                {statusText}
              </span>{' '}
              · <span className="font-mono-num">{formatTimecode(positionSec)}</span>
            </p>
          </div>
          <ChevronUp className="w-3.5 h-3.5 text-[#9A968E] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onTogglePlayPause}
          aria-label={status === 'playing' ? 'Pause playback' : 'Resume playback'}
          className="min-h-[38px] min-w-[38px] rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] flex items-center justify-center shrink-0 transition-colors"
        >
          {status === 'playing' ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : status === 'completed' ? (
            <RotateCcw className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>
    </aside>
  );
};
