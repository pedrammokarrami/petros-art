import React from 'react';

export function IridescentGlassOrb({
  size = 46,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  return (
    <div
      className={`relative shrink-0 rounded-full select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Subtle outer atmospheric halo */}
      <div
        className="absolute -inset-1.5 rounded-full pointer-events-none opacity-65"
        style={{
          background:
            'radial-gradient(circle, rgba(114, 198, 224, 0.28) 0%, rgba(118, 102, 196, 0.14) 55%, transparent 74%)',
        }}
      />
      <svg
        viewBox="0 0 100 100"
        className="relative w-full h-full rounded-full overflow-visible"
      >
        <defs>
          <radialGradient id={`orb-base-${id}`} cx="36%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#d7f6ff" stopOpacity="0.92" />
            <stop offset="22%" stopColor="#7ecce0" stopOpacity="0.72" />
            <stop offset="56%" stopColor="#3c6e9c" stopOpacity="0.68" />
            <stop offset="84%" stopColor="#272c58" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#121728" stopOpacity="0.98" />
          </radialGradient>
          <radialGradient id={`orb-caustic-${id}`} cx="72%" cy="74%" r="54%">
            <stop offset="0%" stopColor="#8fa8f8" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#58a4c4" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f1522" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`orb-rim-${id}`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#e2fbff" stopOpacity="0.78" />
            <stop offset="45%" stopColor="#82cee0" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#948ef2" stopOpacity="0.48" />
          </linearGradient>
        </defs>

        <circle
          cx="50"
          cy="50"
          r="46"
          fill={`url(#orb-base-${id})`}
          stroke={`url(#orb-rim-${id})`}
          strokeWidth="1.6"
        />
        <circle cx="50" cy="50" r="45" fill={`url(#orb-caustic-${id})`} />
        {/* Inner optical refraction wave */}
        <path
          d="M14 58 C 30 34, 62 72, 86 44"
          fill="none"
          stroke="rgba(182, 240, 255, 0.34)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M22 72 C 42 52, 66 78, 84 62"
          fill="none"
          stroke="rgba(154, 150, 245, 0.25)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Specular upper-left highlight */}
        <ellipse
          cx="35"
          cy="29"
          rx="15"
          ry="9"
          transform="rotate(-24 35 29)"
          fill="rgba(255, 255, 255, 0.56)"
        />
        <circle cx="25" cy="40" r="3" fill="rgba(255,255,255,0.45)" />
      </svg>
    </div>
  );
}

export function PlanetOrbitIcon({ size = 34 }: { size?: number }) {
  const id = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="w-full h-full shrink-0"
    >
      <defs>
        <radialGradient id={`pl-${id}`} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#94e6f5" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#35708a" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#142230" stopOpacity="0.95" />
        </radialGradient>
      </defs>
      {/* Back arc of tilted ring */}
      <ellipse
        cx="22"
        cy="22"
        rx="18"
        ry="6.6"
        transform="rotate(-28 22 22)"
        stroke="rgba(130, 224, 242, 0.42)"
        strokeWidth="1.6"
      />
      {/* Planet sphere */}
      <circle
        cx="22"
        cy="22"
        r="10.2"
        fill={`url(#pl-${id})`}
        stroke="rgba(164, 238, 252, 0.55)"
        strokeWidth="1.1"
      />
      {/* Front tilted ring highlight */}
      <path
        d="M7.5 30.2 C 14.5 29.8, 30.2 21.4, 36.8 14.2"
        stroke="rgba(148, 236, 252, 0.85)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Warm amber orbiting satellite dot */}
      <circle
        cx="31.5"
        cy="17.8"
        r="2.4"
        fill="#f0b66c"
        stroke="#fff3dd"
        strokeWidth="0.6"
      />
    </svg>
  );
}

export function AiClusterGraphic() {
  const dots = [
    { cx: 20, cy: 20, r: 5.8, fill: '#9bc4d1', opacity: 0.65, ring: true },
    { cx: 34, cy: 13, r: 2.8, fill: '#d6a468', opacity: 0.85, ring: false },
    { cx: 34, cy: 25, r: 3.1, fill: '#8898ab', opacity: 0.55, ring: false },
    { cx: 20, cy: 33, r: 4.5, fill: '#e8b36d', opacity: 0.72, ring: true },
    { cx: 10, cy: 13, r: 2.7, fill: '#7a8a9c', opacity: 0.52, ring: false },
    { cx: 9, cy: 24, r: 2.2, fill: '#80b5c7', opacity: 0.58, ring: false },
    { cx: 11, cy: 34, r: 3.2, fill: '#748294', opacity: 0.5, ring: false },
    { cx: 28, cy: 37, r: 2.3, fill: '#cfa067', opacity: 0.6, ring: false },
    { cx: 21, cy: 8, r: 2.4, fill: '#91b4c4', opacity: 0.55, ring: false },
  ];

  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="w-full h-full shrink-0"
    >
      {dots.map((d, i) => (
        <g key={i}>
          <circle
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill={d.fill}
            fillOpacity={d.opacity}
          />
          {d.ring && (
            <circle
              cx={d.cx}
              cy={d.cy}
              r={d.r}
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="0.7"
            />
          )}
        </g>
      ))}
    </svg>
  );
}

const ARENA_WAVE_HEIGHTS = [
  14, 18, 28, 20, 42, 60, 36, 78, 95, 68, 48, 84, 58, 34, 46, 28, 18, 24, 16,
  12,
];

const AUDIO_CREST_HEIGHTS = [
  24, 42, 64, 38, 88, 96, 56, 74, 40, 28,
];

const AUDIO_MAIN_HEIGHTS = [
  22, 34, 52, 40, 74, 92, 62, 86, 48, 66, 38, 54, 32, 44, 70, 50, 82, 58, 94,
  72, 46, 62, 34, 24,
];

export function AudioWaveform({
  variant = 'audio',
  progressRatio = 0.5,
  isPlaying = false,
  tick = 0,
  onSeekRatio,
  className = '',
}: {
  variant?: 'arena' | 'crest' | 'audio';
  progressRatio?: number;
  isPlaying?: boolean;
  tick?: number;
  onSeekRatio?: (ratio: number) => void;
  className?: string;
}) {
  const heights =
    variant === 'arena'
      ? ARENA_WAVE_HEIGHTS
      : variant === 'crest'
        ? AUDIO_CREST_HEIGHTS
        : AUDIO_MAIN_HEIGHTS;

  const containerHeight =
    variant === 'crest' ? '100%' : variant === 'arena' ? '6.2cqw' : '11cqw';

  return (
    <div
      role={onSeekRatio ? 'slider' : undefined}
      aria-label={onSeekRatio ? 'Audio waveform seek bar' : undefined}
      aria-valuemin={onSeekRatio ? 0 : undefined}
      aria-valuemax={onSeekRatio ? 100 : undefined}
      aria-valuenow={onSeekRatio ? Math.round(progressRatio * 100) : undefined}
      tabIndex={onSeekRatio ? 0 : undefined}
      onClick={(e) => {
        if (!onSeekRatio) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.min(
          1,
          Math.max(0, (e.clientX - rect.left) / rect.width)
        );
        onSeekRatio(ratio);
      }}
      onKeyDown={(e) => {
        if (!onSeekRatio) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onSeekRatio(Math.min(1, progressRatio + 0.05));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onSeekRatio(Math.max(0, progressRatio - 0.05));
        }
      }}
      className={`flex items-center justify-between gap-[1.5px] select-none ${
        onSeekRatio ? 'cursor-pointer' : ''
      } ${className}`}
      style={{ height: containerHeight }}
    >
      {heights.map((baseH, idx) => {
        const mod = isPlaying
          ? ((Math.sin(tick * 1.4 + idx * 0.9) + 1) * 0.16 + 0.84)
          : 1;
        const pct = Math.max(16, Math.min(100, Math.round(baseH * mod)));
        const barRatio = idx / (heights.length - 1);

        let colorClass = '';
        if (variant === 'crest') {
          colorClass = 'bg-gradient-to-t from-[#b77d3d] via-[#efc27e] to-[#fff0d4]';
        } else if (variant === 'arena') {
          const distFromPeak = Math.abs(barRatio - 0.44);
          colorClass =
            distFromPeak < 0.2
              ? 'bg-gradient-to-t from-[#c68b46] via-[#f1c482] to-[#fff2d6]'
              : distFromPeak < 0.34
                ? 'bg-gradient-to-t from-[#6b7888] to-[#c4b199]'
                : 'bg-white/25';
        } else {
          // Reference audio waveform: warm amber on left-center, cool cyan-teal on right
          const isAmberZone = barRatio < 0.48;
          const isActive = barRatio <= progressRatio + 0.04;
          if (isAmberZone) {
            colorClass = isActive
              ? 'bg-gradient-to-t from-[#b87a38] via-[#edc07c] to-[#fff1d4]'
              : 'bg-[#e3aa66]/45';
          } else {
            colorClass =
              barRatio < 0.84
                ? 'bg-gradient-to-t from-[#407e94] via-[#7ecad9] to-[#c2f0f7]'
                : 'bg-[#73b6c6]/45';
          }
        }

        return (
          <span
            key={idx}
            className={`w-[2px] rounded-full transition-[height] duration-200 ${colorClass}`}
            style={{ height: `${pct}%` }}
          />
        );
      })}
    </div>
  );
}
