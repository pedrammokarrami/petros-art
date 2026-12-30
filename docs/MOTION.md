# Motion — staggered spatial entrance

All timings live in [`data/motion.json`](../data/motion.json) and nothing else: the
entrance is played by `src/ui/motion.js` with the **Web Animations API**
(`element.animate(keyframes, options)`), so no duration, delay or easing is repeated in CSS.
`styles/motion.css` only hides the page while waiting for the module (`.motion-pending`,
with a 1.6 s fallback timer in `index.html`) and flattens blend modes while moving
(`.entering`).

## Timeline

| Window | Beat | Selector | Delay | Duration | Easing | Motion |
| --- | --- | --- | --- | --- | --- | --- |
| 0 – 350 ms | ambience | `#ambience` | 0 ms | 350 ms | `cubic-bezier(0.33, 0, 0.2, 1)` | opacity 0 → 1, dark canvas and ambient lighting come up |
| 120 – 480 ms | header | `[data-card="header"]` | 120 ms | 360 ms | `cubic-bezier(0.22, 0.8, 0.3, 1)` | `translateY(-12px) → 0` + fade |
| 220 – 560 ms | search capsule | `.search-shell` | 220 ms | 340 ms | `cubic-bezier(0.25, 0.9, 0.3, 1)` | `scaleX(0.62) → 1` from the left edge + fade; `#search-go` fades in 60 ms later |
| 300 – 760 ms | hero | `[data-card="hero"]` | 300 ms | 460 ms | `cubic-bezier(0.16, 0.84, 0.28, 1)` | `scale(0.96) → 1` reverse zoom, opacity 0.6 → 1 |
| 420 – 820 ms | arena strip | `[data-card="arena"]` | 420 ms | 400 ms | `cubic-bezier(0.2, 0.86, 0.24, 1)` | `translateX(-56px) → 0` + fade |
| 520 – 920 ms | movies column | `[data-card="movies"]` | 520 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | `translateY(18px) → 0`, subtle spring (4 % overshoot) |
| 560 – 960 ms | cluster card | `[data-card="clusters"]` | 560 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | second stagger step |
| 600 – 980 ms | music module | `[data-card="music"]` | 600 ms | 380 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | third stagger step |
| 680 – 1100 ms | downloads panel | `[data-card="downloads"]` | 680 ms | 420 ms | `cubic-bezier(0.2, 0.84, 0.3, 1)` | `translateY(22px) → 0` + fade |
| 720 – 1120 ms | explore capsule | `[data-card="explore"]` | 720 ms | 400 ms | `cubic-bezier(0.22, 1.04, 0.3, 1)` | `translateY(14px) → 0` + fade |

Settle at **1180 ms** (`motion.settle.at`). `buildBeatPlan(motion)` in `src/ui/motion.js`
turns this file into one `element.animate()` per beat and is unit-tested in
`tests/core.test.mjs` (every beat present, timings equal to the JSON).

## When it runs

The entrance runs **on every visit**:

- on every page load, started only after the data is loaded and the covers, cluster mark
  and waveforms are already in the DOM (nothing pops in mid-animation);
- when the page is restored from the back/forward cache (`pageshow` with `persisted`);
- when the tab/app comes back after being hidden for more than 45 seconds;
- on demand: `PetrosArt.replayEntrance()` or `?entrance=replay`.

## After the entrance (on-demand rendering)

When the last animation finishes (or the settle timer fires):

1. every animation is cancelled (`animation.cancel()`), so no fill layer stays alive;
2. `html` loses `entering` / `entrance-hold` and gains `is-settled`;
3. `petros:settled` is dispatched: the ambience canvas stops its loop and paints one
   static frame, the arena waveform draws once;
4. waveforms only redraw while the music is actually playing or on a state change; the
   download panel ticks its text at most once every 1.2 s and pauses when the tab is hidden.

## Reduced motion, hold and replay

- `prefers-reduced-motion: reduce`: the same beats run as a single 160 ms opacity fade
  (no transforms), so content still appears gently instead of snapping.
- `?entrance=hold=520` pauses every animation at that millisecond (`entrance-hold` class):
  handy to screenshot a single beat (`hold=0`, `hold=350`, `hold=760`, `hold=1120`).
- `PetrosArt.replayEntrance()` replays the whole entrance without reloading.
