import React, { useState } from 'react';
import {
  Layers,
  Monitor,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
  X,
} from 'lucide-react';
import { MOTION_STORYBOARD } from '../data/sampleMedia';
import { PlatformMode } from '../types/media';

interface SpatialBlueprintModalProps {
  isOpen: boolean;
  platformMode: PlatformMode;
  onChangePlatformMode: (mode: PlatformMode) => void;
  onClose: () => void;
}

export const SpatialBlueprintModal: React.FC<SpatialBlueprintModalProps> = ({
  isOpen,
  platformMode,
  onChangePlatformMode,
  onClose,
}) => {
  const [replayingId, setReplayingId] = useState<string | null>(null);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Spatial UX architecture and specifications"
      className="fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto px-5 md:px-10 pb-28 animate-spatial-emerge"
    >
      <div className="max-w-[1160px] mx-auto optical-glass-foreground rounded-[28px] p-6 md:p-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <p className="text-xs text-[#E09155] font-medium">
              Spatial UX Paradigm · Architecture &amp; Motion Blueprint
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F4F1EA]">
              One Continuous Environment, Three Physical Depth Planes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            <span>Return to Screening Room</span>
          </button>
        </div>

        {/* DELIVERABLE 1 & 3: UX ARCHITECTURE DIAGRAM + 3-LAYER SPATIAL COMPOSITION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive SVG Architecture Schematic */}
          <div className="lg:col-span-7 rounded-2xl bg-[#090A0D]/75 border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                Unified Spatial UX Architecture (No Page Routing)
              </h3>
              <span className="font-mono-num text-[11px] text-[#E09155]">
                Z-Axis State Morph
              </span>
            </div>

            <svg
              viewBox="0 0 640 280"
              className="w-full h-auto"
              role="img"
              aria-label="Diagram comparing traditional tabbed apps with Vesper's single 3-layer spatial screening room"
            >
              {/* Layer 1: Background Environment */}
              <rect
                x="24"
                y="24"
                width="592"
                height="232"
                rx="18"
                fill="rgba(255,255,255,0.03)"
                stroke="rgba(255,255,255,0.12)"
              />
              <text
                x="42"
                y="48"
                fill="#9A968E"
                fontSize="11"
                fontFamily="monospace"
              >
                LAYER 1 · BACKGROUND ENVIRONMENT (Z = -180px to -60px · Ambient Room &amp; Receding Depth)
              </text>

              {/* Layer 2: Floating Content Plane */}
              <rect
                x="48"
                y="68"
                width="544"
                height="122"
                rx="14"
                fill="rgba(224,145,85,0.07)"
                stroke="rgba(224,145,85,0.35)"
              />
              <text
                x="64"
                y="90"
                fill="#E09155"
                fontSize="11"
                fontFamily="monospace"
              >
                LAYER 2 · ASYMMETRIC FLOATING OBJECTS (Z = 0px to +45px)
              </text>

              {/* Distinct Shape Nodes in Layer 2 */}
              <rect
                x="64"
                y="106"
                width="176"
                height="66"
                rx="10"
                fill="rgba(255,255,255,0.08)"
                stroke="rgba(255,255,255,0.22)"
              />
              <text x="78" y="135" fill="#F4F1EA" fontSize="12" fontWeight="600">
                Cinema Monolith
              </text>
              <text x="78" y="153" fill="#9A968E" fontSize="10">
                16:9 Stage · Floor Bounce
              </text>

              <circle
                cx="296"
                cy="139"
                r="33"
                fill="rgba(224,145,85,0.16)"
                stroke="rgba(224,145,85,0.55)"
              />
              <text
                x="296"
                y="136"
                textAnchor="middle"
                fill="#F4F1EA"
                fontSize="11"
                fontWeight="600"
              >
                Vinyl
              </text>
              <text
                x="296"
                y="150"
                textAnchor="middle"
                fill="#9A968E"
                fontSize="9"
              >
                Audio Totem
              </text>

              <rect
                x="352"
                y="108"
                width="112"
                height="26"
                rx="13"
                fill="rgba(255,255,255,0.07)"
                stroke="rgba(255,255,255,0.2)"
              />
              <text x="366" y="125" fill="#F4F1EA" fontSize="10">
                Transfer Strand
              </text>

              <rect
                x="352"
                y="144"
                width="112"
                height="26"
                rx="8"
                fill="rgba(255,255,255,0.07)"
                stroke="rgba(255,255,255,0.2)"
              />
              <text x="366" y="161" fill="#F4F1EA" fontSize="10">
                Collection Spines
              </text>

              <rect
                x="480"
                y="108"
                width="96"
                height="62"
                rx="10"
                fill="rgba(115,169,138,0.12)"
                stroke="rgba(115,169,138,0.45)"
              />
              <text x="492" y="135" fill="#F4F1EA" fontSize="10" fontWeight="600">
                Contextual AI
              </text>
              <text x="492" y="152" fill="#9A968E" fontSize="9">
                Subs &amp; Match
              </text>

              {/* Layer 3: Foreground Interaction */}
              <rect
                x="68"
                y="202"
                width="504"
                height="40"
                rx="20"
                fill="rgba(255,255,255,0.1)"
                stroke="rgba(255,255,255,0.3)"
              />
              <text
                x="320"
                y="226"
                textAnchor="middle"
                fill="#F4F1EA"
                fontSize="11"
                fontWeight="600"
              >
                LAYER 3 · FOREGROUND (Search Aperture · Contextual Drawers · Playback Orb)
              </text>
            </svg>
          </div>

          {/* 3-Layer Depth Explanation */}
          <div className="lg:col-span-5 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#E09155]" />
              <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                How Depth Replaces Navigation Tabs
              </h3>
            </div>
            <ul className="space-y-3 text-xs text-[#9A968E] leading-relaxed">
              <li>
                <strong className="text-[#F4F1EA]">Layer 1 (Room Atmosphere):</strong>{' '}
                Ambient light bounces dynamically from the active artwork. When Search, Collections, Transfers, or AI Lens activate, Layer 1+2 recede along the Z-axis (<span className="font-mono-num">translateZ(-90px)</span> + optical blur).
              </li>
              <li>
                <strong className="text-[#F4F1EA]">Layer 2 (Asymmetric Media Objects):</strong>{' '}
                Cinema Monolith (16:9 slab), Audio Vinyl Totem (circular disc), Transfer Strand (slender ribbon), and Staggered Collection Spines live simultaneously with distinct shapes and shadows.
              </li>
              <li>
                <strong className="text-[#F4F1EA]">Layer 3 (Foreground Action):</strong>{' '}
                Focused overlays and the Persistent Playback Orb float closest to the viewer, expanding physically in 3D before morphing into full-screen playback.
              </li>
            </ul>
          </div>
        </section>

        {/* DELIVERABLE 8: CROSS-PLATFORM ADAPTATIONS */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
            Cross-Platform Spatial Adaptations (Live Preview Switcher)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                id: 'desktop' as const,
                title: 'macOS, Windows & Tablets',
                detail:
                  'Pointer-reactive 3D perspective parallax, `/` keyboard Search Aperture, and asymmetric dual-axis room constellation.',
                Icons: [Monitor, Tablet],
              },
              {
                id: 'mobile' as const,
                title: 'iPhone & Android Phones',
                detail:
                  'Zero bottom tab bar. Vertical spatial scroll stack with top Search Aperture and thumb-reachable corner Playback Orb.',
                Icons: [Smartphone],
              },
              {
                id: 'tv' as const,
                title: 'Android TV (10-Foot D-Pad)',
                detail:
                  'High-contrast focus rings, large spatial targets, zero hover dependency, and directional remote focus across depth planes.',
                Icons: [Tv],
              },
            ].map(({ id, title, detail, Icons }) => {
              const active = platformMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangePlatformMode(id)}
                  className={`text-left rounded-2xl p-4 border space-y-2 transition-colors ${
                    active
                      ? 'bg-[#E09155]/15 border-[#E09155] text-[#F4F1EA]'
                      : 'bg-white/[0.03] border-white/[0.08] text-[#9A968E] hover:text-[#F4F1EA]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {Icons.map((Ic, idx) => (
                        <Ic
                          key={idx}
                          className={`w-4 h-4 ${
                            active ? 'text-[#E09155]' : 'text-[#9A968E]'
                          }`}
                        />
                      ))}
                    </div>
                    {active && (
                      <span className="text-[11px] font-semibold text-[#E09155]">
                        Active View
                      </span>
                    )}
                  </div>
                  <p className="font-display text-sm font-semibold text-[#F4F1EA]">
                    {title}
                  </p>
                  <p className="text-xs leading-relaxed">{detail}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* DELIVERABLE 5 & 7: INTERACTION STORYBOARDS & MOTION SPECIFICATIONS */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E09155]" />
            <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Interaction Storyboards &amp; Entrance / Exit / 3D Expansion Specs
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {MOTION_STORYBOARD.slice(0, 6).map((spec) => (
              <article
                key={spec.id}
                className={`rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 flex flex-col justify-between gap-3 ${
                  replayingId === spec.id ? 'animate-orb-3d' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold text-[#F4F1EA]">
                      {spec.title}
                    </p>
                    <span className="font-mono-num text-[11px] text-[#E09155]">
                      {spec.durationMs}ms
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9A968E]">{spec.trigger}</p>
                  <ul className="space-y-1 pt-2 border-t border-white/[0.06] text-[11px] text-[#9A968E]">
                    {spec.choreography.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReplayingId(null);
                    setTimeout(() => setReplayingId(spec.id), 20);
                  }}
                  className="py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[11px] font-medium text-[#F4F1EA]"
                >
                  Preview Depth Motion
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
