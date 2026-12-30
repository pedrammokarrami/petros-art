# PETROS -ART

Smoked-glass single-page media canvas. The frontend is taken from
[`pedrammokarrami/Ui-art`](https://github.com/pedrammokarrami/Ui-art) (React 19 + Vite + Tailwind v4,
container-query scaled) and keeps every card shape and proportion of the reference: orb header with
unequal bell and HU badge, capsule search with its round arrow, the *Meridian of Dust* hero, the
*Arena / Live Stream* strip, the asymmetric Movies & Anime + Search & AI Clusters + sculpted audio deck
pair, and the Podcasts & Downloads card with its glass orb — plus the
context sheet and immersive player it ships with. At the bottom sits the aigameria.com reactor dock
(`ai-dock-reactor.jpg`, clipped to its silhouette) as the portal to the PETROS -ART AI world in
`public/ai/`.

On top of that frontend, the staggered spatial entrance is preserved and applied to the new UI:

- `src/motion/timeline.json` — the exact windows (0–350 ms ambient, 120–480 header, 220–560 search,
  300–760 hero, 420–820 arena, 520–980 cards, 680–1120 downloads and the AI portal, settle 1180 ms).
- `src/motion/reveal.ts` — plays one Web Animation per card (`[data-card]` beats) when the canvas
  mounts and again on every return from the immersive player, cancels every animation at settle
  (on-demand rendering), swaps to a 160 ms fade under `prefers-reduced-motion`, and supports
  `?reveal=hold=<ms>` to pause the entrance for review.
- `data-card` attributes in `src/App.tsx` and `src/components/PetrosSculptedCards.tsx` mark the beats.

Live: https://aipetros.xyz/petros-art/ · Preview: run the project or open its preview link.

## Run and check

```bash
npm install
npm run dev      # local dev server
npm run build    # production build into dist/
node --test tests/reveal.test.mjs
```

CI runs install + build + the reveal tests. The deploy workflow in `code-studio`
(`.github/workflows/deploy-petros-art.yml`) downloads the repository, builds it with Vite and copies
`dist/` into the `aipetros.xyz` web root under `/petros-art/`.
