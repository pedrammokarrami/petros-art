# Motion — staggered spatial entrance

All timings live in [`data/motion.json`](../data/motion.json). `src/ui/motion.js` copies
them onto each `[data-card]` as `--enter-delay`, `--enter-duration` and `--enter-ease`;
`styles/motion.css` carries the same numbers as fallbacks and the keyframes. CI asserts
the table below against the file.

| Window | Zone | Delay | Duration | Easing | Motion |
| --- | --- | --- | --- | --- | --- |
| 0 – 350 ms | ambience (`#ambience`) | 0 ms | 350 ms | `cubic-bezier(0.33, 0, 0.2, 1)` | opacity 0 → 1, dark canvas and ambient lighting come up |
| 120 – 480 ms | header | 120 ms | 360 ms | `cubic-bezier(0.22, 0.8, 0.3, 1)` | `translateY(-12px) → 0` + fade |
| 220 – 560 ms | search capsule | 220 ms | 340 ms | `cubic-bezier(0.25, 0.9, 0.3, 1)` | `scaleX(0.62) → 1` from the left edge + fade |
| 300 – 760 ms | hero | 300 ms | 460 ms | `cubic-bezier(0.16, 0.84, 0.28, 1)` | `scale(0.96) → 1` reverse zoom + fade |
| 420 – 820 ms | arena strip | 420 ms | 400 ms | `cubic-bezier(0.2, 0.86, 0.24, 1)` | `translateX(-56px) → 0` + fade, waveform revealed with it |
| 520 – 920 ms | movies column | 520 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | `translateY(18px) → 0`, subtle spring (4 % overshoot) |
| 560 – 960 ms | cluster card | 560 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | second stagger step |
| 600 – 980 ms | music module | 600 ms | 380 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | third stagger step |
| 680 – 1100 ms | downloads panel | 680 ms | 420 ms | `cubic-bezier(0.2, 0.84, 0.3, 1)` | `translateY(22px) → 0` + fade |
| 720 – 1120 ms | explore capsule | 720 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | `translateY(14px) → 0` + fade |

Settle at **1180 ms** (`motion.settle.at`).

## On-demand rendering after the entrance

When the timer fires (or immediately under `prefers-reduced-motion: reduce`):

1. `html` drops `motion-armed` and gains `is-settled`.
2. CSS removes every entrance animation and every `will-change` hint
   (`.is-settled [data-card] { animation: none; will-change: auto; }`).
3. `petros:settled` is dispatched. The ambience canvas cancels its `requestAnimationFrame`
   loop and paints one last static frame — no idle loop remains.
4. Waveforms draw a single static frame. They only redraw while the visitor is actually
   playing media (music module) or on resize / state change.
5. The download panel updates text at most once every 1200 ms and pauses while the tab is
   hidden.

This is what keeps the canvas light on weak hardware (Android TV boxes, low-end phones):
after ~1.2 s the page does no continuous painting unless the visitor is interacting.

## Reduced motion

`@media (prefers-reduced-motion: reduce)` disables the entrance animations in CSS and
`initMotion` settles at 0 ms; archive/detail transitions are disabled in `archive.css`.
