import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  FastForward,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Rewind,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
} from 'lucide-react';
import { MediaItem, PlaybackStatus } from '../types/media';
import { formatTimecode, shiftSubtitleTimestamp } from '../utils/mediaEngine';
import { MediaArtwork } from './MediaArtwork';

interface ImmersivePlayerProps {
  item: MediaItem;
  status: PlaybackStatus;
  positionSec: number;
  onBack: () => void;
  onTogglePlayPause: () => void;
  onSeek: (sec: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onTogglePiP?: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.8, 2];
const ASPECT_RATIOS = ['Native 2.39:1', '16:9 Fill', '4:3 Classic'] as const;
const EQ_BANDS = ['60Hz', '230Hz', '910Hz', '3.6k', '14k'];

export const ImmersivePlayer: React.FC<ImmersivePlayerProps> = ({
  item,
  status,
  positionSec,
  onBack,
  onTogglePlayPause,
  onSeek,
  onNext,
  onPrev,
  onTogglePiP,
}) => {
  const isMusic = item.category === 'music';
  const isPodcast = item.category === 'podcast';

  const [speed, setSpeed] = useState<number>(1);
  const [aspectRatio, setAspectRatio] = useState<(typeof ASPECT_RATIOS)[number]>('Native 2.39:1');
  const [subTrackId, setSubTrackId] = useState<string>(item.subtitles?.[0]?.id ?? 'off');
  const [audioTrackId, setAudioTrackId] = useState<string>(item.audioTracks?.[0]?.id ?? 'default');
  const [subOffsetMs, setSubOffsetMs] = useState<number>(0);
  const [isCinemaFull, setIsCinemaFull] = useState<boolean>(false);
  const [controlsMinimal, setControlsMinimal] = useState<boolean>(false);

  // Music Player States
  const [eqPreset, setEqPreset] = useState<'Reference' | 'Warm Analog' | 'Late Night'>('Warm Analog');
  const [eqGains, setEqGains] = useState<number[]>([2, 3, 1, 0, 2]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [spatialCrossfeed, setSpatialCrossfeed] = useState(true);

  // Podcast Player States
  const [voiceBoost, setVoiceBoost] = useState(true);
  const [trimSilence, setTrimSilence] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState('');

  const activeSubTrack = item.subtitles?.find((s) => s.id === subTrackId);
  const activeSubtitleCue = useMemo(() => {
    if (!activeSubTrack) return null;
    const adjustedPos = shiftSubtitleTimestamp(positionSec, -subOffsetMs);
    return (
      activeSubTrack.cues.find(
        (c) => adjustedPos >= c.startSec && adjustedPos <= c.endSec
      ) ?? activeSubTrack.cues[0] ?? null
    );
  }, [activeSubTrack, positionSec, subOffsetMs]);

  const applyEqPreset = (preset: 'Reference' | 'Warm Analog' | 'Late Night') => {
    setEqPreset(preset);
    if (preset === 'Reference') setEqGains([0, 0, 0, 0, 0]);
    if (preset === 'Warm Analog') setEqGains([3, 2, 0, -1, 1]);
    if (preset === 'Late Night') setEqGains([-2, 1, 3, 2, -1]);
  };

  // =========================================================================
  // B. MUSIC PLAYER EXPERIENCE (Audiophile Listening Room)
  // =========================================================================
  if (isMusic) {
    return (
      <div
        data-testid="immersive-music-player"
        className="min-h-[calc(100vh-5rem)] pb-24 md:pb-12 animate-orb-3d space-y-8"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F1EC] flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Previous View</span>
          </button>
          <span className="font-mono-num text-xs text-[#E2955A]">
            {item.codec} · {item.resolutionOrBitrate}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Album Art + Transport + Waveform */}
          <div className="lg:col-span-6 optical-glass rounded-3xl p-6 md:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <MediaArtwork
                src={item.artwork}
                title={item.title}
                category="music"
                accentHue={item.accentHue}
                className="w-48 h-48 sm:w-52 sm:h-52 rounded-2xl shadow-2xl shrink-0"
              />
              <div className="space-y-2 text-center sm:text-left min-w-0">
                <p className="text-xs text-[#E2955A] font-medium">
                  {item.albumTitle ?? 'Lossless Release'} · {item.year}
                </p>
                <h1 className="font-display text-2xl md:text-3xl font-bold text-[#F3F1EC]">
                  {item.title}
                </h1>
                <p className="text-sm text-[#98958D]">{item.artistOrHost}</p>
                <p className="text-xs text-[#98958D]/80 pt-1">
                  {item.description}
                </p>
              </div>
            </div>

            {/* Waveform Visualization */}
            <div
              aria-label="Audio waveform visualization"
              className="h-20 rounded-2xl bg-[#0D0E11]/70 border border-white/[0.06] px-4 flex items-center justify-between gap-1"
            >
              {Array.from({ length: 40 }).map((_, idx) => {
                const progressIdx = Math.floor(
                  (positionSec / Math.max(1, item.durationSec)) * 40
                );
                const heightPct = 24 + ((idx * 19 + (idx % 5) * 13) % 68);
                const passed = idx <= progressIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Seek to ${Math.round((idx / 40) * 100)}%`}
                    onClick={() =>
                      onSeek(Math.round((idx / 40) * item.durationSec))
                    }
                    className={`flex-1 rounded-full transition-colors ${
                      passed
                        ? 'bg-[#E2955A]'
                        : 'bg-white/15 hover:bg-white/30'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

            {/* Scrubber & Transport */}
            <div className="space-y-3">
              <input
                type="range"
                aria-label="Music track timeline"
                min={0}
                max={item.durationSec}
                value={Math.min(positionSec, item.durationSec)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full h-1.5 accent-[#E2955A] cursor-pointer"
              />
              <div className="flex justify-between font-mono-num text-xs text-[#98958D]">
                <span>{formatTimecode(positionSec)}</span>
                <span>{formatTimecode(item.durationSec)}</span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setShuffle((s) => !s)}
                  aria-label="Toggle shuffle"
                  className={`p-2.5 rounded-xl transition-colors ${
                    shuffle
                      ? 'bg-[#E2955A]/20 text-[#E2955A]'
                      : 'text-[#98958D] hover:text-[#F3F1EC]'
                  }`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label="Previous track"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F3F1EC]"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlayPause}
                    aria-label={status === 'playing' ? 'Pause music' : 'Play music'}
                    className="min-h-[52px] min-w-[52px] flex items-center justify-center rounded-2xl bg-[#E2955A] hover:bg-[#ECAB78] text-[#0D0E11] transition-colors"
                  >
                    {status === 'playing' ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    aria-label="Next track"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F3F1EC]"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setRepeat((r) => !r)}
                  aria-label="Toggle repeat"
                  className={`p-2.5 rounded-xl transition-colors ${
                    repeat
                      ? 'bg-[#E2955A]/20 text-[#E2955A]'
                      : 'text-[#98958D] hover:text-[#F3F1EC]'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Equalizer + Synchronized Lyrics */}
          <div className="lg:col-span-6 space-y-6">
            {/* Tactile 5-Band Equalizer */}
            <div className="optical-glass rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#E2955A]" />
                  <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
                    5-Band Studio Equalizer
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['Reference', 'Warm Analog', 'Late Night'] as const).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyEqPreset(preset)}
                        className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${
                          eqPreset === preset
                            ? 'bg-[#E2955A] text-[#0D0E11] font-semibold'
                            : 'bg-white/[0.06] text-[#98958D] hover:text-[#F3F1EC]'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-3 pt-2">
                {EQ_BANDS.map((band, i) => (
                  <div key={band} className="flex flex-col items-center gap-2">
                    <span className="font-mono-num text-[11px] text-[#E2955A]">
                      {eqGains[i] > 0 ? `+${eqGains[i]}` : eqGains[i]} dB
                    </span>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={1}
                      aria-label={`${band} gain`}
                      value={eqGains[i]}
                      onChange={(e) => {
                        const next = [...eqGains];
                        next[i] = Number(e.target.value);
                        setEqGains(next);
                      }}
                      className="w-full accent-[#E2955A]"
                    />
                    <span className="font-mono-num text-[11px] text-[#98958D]">
                      {band}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between">
                <span className="text-xs text-[#98958D]">
                  Headphone Spatial Crossfeed &amp; Tube Warmth
                </span>
                <button
                  type="button"
                  onClick={() => setSpatialCrossfeed((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    spatialCrossfeed
                      ? 'bg-[#73A98A]/20 text-[#73A98A]'
                      : 'bg-white/[0.06] text-[#98958D]'
                  }`}
                >
                  {spatialCrossfeed ? 'Crossfeed On' : 'Bypassed'}
                </button>
              </div>
            </div>

            {/* Synchronized Lyrics */}
            <div className="optical-glass rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
                Synchronized Lyrics &amp; Notes
              </h2>
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-2">
                {(item.lyrics ?? []).map((lyric, idx) => {
                  const nextTime = item.lyrics?.[idx + 1]?.timeSec ?? Infinity;
                  const active =
                    positionSec >= lyric.timeSec && positionSec < nextTime;
                  return (
                    <button
                      key={lyric.timeSec}
                      type="button"
                      onClick={() => onSeek(lyric.timeSec)}
                      className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-baseline gap-3 ${
                        active
                          ? 'bg-[#E2955A]/15 text-[#F3F1EC]'
                          : 'text-[#98958D] hover:text-[#F3F1EC] hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="font-mono-num text-[11px] text-[#E2955A] shrink-0">
                        {formatTimecode(lyric.timeSec)}
                      </span>
                      <span className="text-sm leading-snug">{lyric.line}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // C. PODCAST PLAYER EXPERIENCE (Editorial Spoken Broadcast Deck)
  // =========================================================================
  if (isPodcast) {
    const filteredTranscript = (item.transcript ?? []).filter(
      (t) =>
        !transcriptQuery.trim() ||
        t.text.toLowerCase().includes(transcriptQuery.toLowerCase()) ||
        t.speaker.toLowerCase().includes(transcriptQuery.toLowerCase())
    );

    return (
      <div
        data-testid="immersive-podcast-player"
        className="min-h-[calc(100vh-5rem)] pb-24 md:pb-12 animate-orb-3d space-y-8"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F1EC] flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Previous View</span>
          </button>
          <span className="font-mono-num text-xs text-[#98958D]">
            Resume Position: {formatTimecode(positionSec)}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Broadcast Console */}
          <div className="lg:col-span-5 optical-glass rounded-3xl p-6 md:p-7 space-y-6">
            <div className="flex items-center gap-4">
              <MediaArtwork
                src={item.artwork}
                title={item.title}
                category="podcast"
                className="w-24 h-24 rounded-2xl shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <p className="text-xs text-[#E2955A] font-medium">
                  {item.artistOrHost}
                </p>
                <h1 className="font-display text-xl font-bold text-[#F3F1EC] leading-snug">
                  {item.title}
                </h1>
              </div>
            </div>

            <p className="text-xs text-[#98958D] leading-relaxed">
              {item.description}
            </p>

            {/* Scrubber & Skip Controls */}
            <div className="space-y-3">
              <input
                type="range"
                aria-label="Podcast timeline"
                min={0}
                max={item.durationSec}
                value={Math.min(positionSec, item.durationSec)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full h-1.5 accent-[#E2955A] cursor-pointer"
              />
              <div className="flex justify-between font-mono-num text-xs text-[#98958D]">
                <span>{formatTimecode(positionSec)}</span>
                <span>{formatTimecode(item.durationSec)}</span>
              </div>

              <div className="flex items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onSeek(Math.max(0, positionSec - 15))}
                  aria-label="Skip back 15 seconds"
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono-num text-[#F3F1EC] flex items-center gap-1"
                >
                  <Rewind className="w-4 h-4" />
                  <span>-15s</span>
                </button>
                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  aria-label={status === 'playing' ? 'Pause episode' : 'Play episode'}
                  className="min-h-[52px] min-w-[52px] rounded-2xl bg-[#E2955A] hover:bg-[#ECAB78] text-[#0D0E11] flex items-center justify-center"
                >
                  {status === 'playing' ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSeek(Math.min(item.durationSec, positionSec + 30))
                  }
                  aria-label="Skip forward 30 seconds"
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono-num text-[#F3F1EC] flex items-center gap-1"
                >
                  <span>+30s</span>
                  <FastForward className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Speed & Vocal Processing */}
            <div className="pt-4 border-t border-white/[0.07] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#98958D]">Playback Speed</span>
                <div className="flex items-center gap-1">
                  {[1, 1.25, 1.5, 1.8].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`px-2.5 py-1 rounded-lg font-mono-num text-xs ${
                        speed === sp
                          ? 'bg-[#E2955A] text-[#0D0E11] font-semibold'
                          : 'bg-white/[0.06] text-[#98958D]'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVoiceBoost((v) => !v)}
                  className={`flex-1 py-2 rounded-xl text-xs font-medium transition-colors ${
                    voiceBoost
                      ? 'bg-[#E2955A]/20 text-[#E2955A]'
                      : 'bg-white/[0.05] text-[#98958D]'
                  }`}
                >
                  Voice Clarity: {voiceBoost ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setTrimSilence((v) => !v)}
                  className={`flex-1 py-2 rounded-xl text-xs font-medium transition-colors ${
                    trimSilence
                      ? 'bg-[#73A98A]/20 text-[#73A98A]'
                      : 'bg-white/[0.05] text-[#98958D]'
                  }`}
                >
                  Trim Silence: {trimSilence ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Chapters + Searchable AI Transcript */}
          <div className="lg:col-span-7 space-y-6">
            {item.chapters && (
              <div className="optical-glass rounded-3xl p-6 space-y-3">
                <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
                  Episode Chapters
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {item.chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSeek(ch.startSec)}
                      className="text-left px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="text-xs font-medium text-[#F3F1EC] truncate">
                        {ch.title}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#E2955A]">
                        {formatTimecode(ch.startSec)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="optical-glass rounded-3xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
                  AI Transcript &amp; Subtitles
                </h2>
                <input
                  type="text"
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="Filter transcript..."
                  aria-label="Filter podcast transcript"
                  className="px-3 py-1.5 rounded-xl bg-[#0D0E11]/80 border border-white/[0.1] text-xs text-[#F3F1EC] focus:outline-none focus:border-[#E2955A]"
                />
              </div>

              <div className="space-y-3">
                {filteredTranscript.map((line) => (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => onSeek(line.timeSec)}
                    className="w-full text-left p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.05] space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#E2955A]">
                        {line.speaker}
                      </span>
                      <span className="font-mono-num text-[#98958D]">
                        {formatTimecode(line.timeSec)}
                      </span>
                    </div>
                    <p className="text-sm text-[#F3F1EC]/90 leading-relaxed">
                      {line.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // A. VIDEO PLAYER EXPERIENCE (Cinema Screening Stage)
  // =========================================================================
  return (
    <div
      data-testid="immersive-video-player"
      className={`pb-24 md:pb-10 animate-orb-3d space-y-6 ${
        isCinemaFull ? 'max-w-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F1EC] flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Previous View</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[#9A968E]">
          <span className="font-medium text-[#F4F1EA]">{item.title}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{item.codec}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setControlsMinimal((v) => !v)}
            className="px-3 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[#F4F1EA] transition-colors"
          >
            {controlsMinimal ? 'Show Controls' : 'Pure Cinema'}
          </button>
        </div>
      </div>

      {/* Cinema Frame */}
      <section className="relative rounded-3xl overflow-hidden bg-black border border-white/[0.1] shadow-2xl">
        <div
          className={`relative w-full overflow-hidden flex items-center justify-center bg-black transition-all duration-300 ${
            isCinemaFull ? 'h-[72vh]' : 'h-[420px] md:h-[520px]'
          }`}
        >
          <MediaArtwork
            src={item.artwork}
            title={item.title}
            category={item.category}
            accentHue={item.accentHue}
            className="w-full h-full"
            imgClassName={
              aspectRatio === '16:9 Fill'
                ? 'w-full h-full object-cover'
                : aspectRatio === '4:3 Classic'
                  ? 'h-full aspect-[4/3] mx-auto object-cover'
                  : 'w-full h-full object-cover scale-x-105'
            }
          />

          {/* Subtitle Overlay */}
          {subTrackId !== 'off' && activeSubtitleCue && (
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 max-w-2xl px-5 py-2.5 rounded-xl bg-black/75 backdrop-blur-md text-center border border-white/10">
              <p className="text-sm md:text-base font-medium text-[#F3F1EC]">
                {activeSubtitleCue.text}
              </p>
            </div>
          )}

          {/* Floating Optical-Glass Video Transport Bar (Contextual — hidden in Pure Cinema mode) */}
          {!controlsMinimal && (
            <div className="absolute bottom-4 left-4 right-4 optical-glass-foreground rounded-2xl p-4 space-y-3 animate-spatial-emerge">
              <div className="space-y-1.5">
                <input
                  type="range"
                  aria-label="Video timeline"
                  min={0}
                  max={item.durationSec}
                  value={Math.min(positionSec, item.durationSec)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="w-full h-1.5 accent-[#E09155] cursor-pointer"
                />
                <div className="flex items-center justify-between font-mono-num text-[11px] text-[#9A968E]">
                  <span>{formatTimecode(positionSec)}</span>
                  <span>{formatTimecode(item.durationSec)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label="Previous video"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/[0.08] text-[#F4F1EA]"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlayPause}
                    aria-label={status === 'playing' ? 'Pause video' : 'Play video'}
                    className="min-h-[42px] px-4 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] font-semibold text-xs flex items-center gap-1.5"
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
                    aria-label="Next video"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/[0.08] text-[#F4F1EA]"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                {/* Contextual VLC-Grade Controls */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
                      setSpeed(SPEEDS[nextIdx]);
                    }}
                    className="px-3 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.13] font-mono-num text-[#F4F1EA]"
                  >
                    {speed}x
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx =
                        (ASPECT_RATIOS.indexOf(aspectRatio) + 1) %
                        ASPECT_RATIOS.length;
                      setAspectRatio(ASPECT_RATIOS[nextIdx]);
                    }}
                    className="px-3 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-[#F4F1EA]"
                  >
                    {aspectRatio}
                  </button>

                  {onTogglePiP && (
                    <button
                      type="button"
                      onClick={onTogglePiP}
                      aria-label="Collapse to floating Picture-in-Picture orb"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-[#F4F1EA]"
                    >
                      <PictureInPicture2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsCinemaFull((v) => !v)}
                    aria-label="Toggle cinema frame size"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-[#F4F1EA]"
                  >
                    {isCinemaFull ? (
                      <Minimize className="w-4 h-4" />
                    ) : (
                      <Maximize className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Subtitles, Audio Tracks & Chapters Below Stage */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Subtitle & Audio Controls */}
        <div className="lg:col-span-6 optical-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Captions className="w-4 h-4 text-[#E2955A]" />
              <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
                Subtitles &amp; Audio Tracks
              </h2>
            </div>
            <span className="font-mono-num text-xs text-[#98958D]">
              Sync: {subOffsetMs >= 0 ? `+${subOffsetMs}` : subOffsetMs} ms
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sub-select"
                className="text-xs text-[#98958D] block"
              >
                Subtitle Track
              </label>
              <select
                id="sub-select"
                value={subTrackId}
                onChange={(e) => setSubTrackId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#0D0E11] border border-white/[0.1] text-xs text-[#F3F1EC]"
              >
                <option value="off">Subtitles Off</option>
                {(item.subtitles ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="audio-select"
                className="text-xs text-[#98958D] block"
              >
                Audio Stream
              </label>
              <select
                id="audio-select"
                value={audioTrackId}
                onChange={(e) => setAudioTrackId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#0D0E11] border border-white/[0.1] text-xs text-[#F3F1EC]"
              >
                {(item.audioTracks ?? [
                  { id: 'default', language: 'Original', codec: item.codec, channels: '2.0' },
                ]).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.language} · {a.codec} {a.channels}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-[#98958D]">
              <Volume2 className="w-4 h-4" />
              <span>AI Subtitle Sync Offset</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubOffsetMs((m) => m - 100)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs font-mono-num"
              >
                -100ms
              </button>
              <button
                type="button"
                onClick={() => setSubOffsetMs(0)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs font-mono-num"
              >
                0ms
              </button>
              <button
                type="button"
                onClick={() => setSubOffsetMs((m) => m + 100)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs font-mono-num"
              >
                +100ms
              </button>
            </div>
          </div>
        </div>

        {/* Chapters */}
        <div className="lg:col-span-6 optical-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
            Chapter Navigation
          </h2>
          {item.chapters && item.chapters.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {item.chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSeek(ch.startSec)}
                  className="text-left px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="text-xs font-medium text-[#F3F1EC] truncate">
                    {ch.title}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#E2955A] shrink-0">
                    {formatTimecode(ch.startSec)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#98958D]">
              Single continuous reel ({formatTimecode(item.durationSec)}).
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
