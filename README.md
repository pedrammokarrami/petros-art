# PETROS -ART

Smoked-glass single-page media canvas of the PETROS -ART media house. The frontend is taken from
[`pedrammokarrami/Ui-art`](https://github.com/pedrammokarrami/Ui-art) (React 19 + Vite + Tailwind v4,
container-query scaled) and keeps every card shape and proportion of the reference: orb header with
unequal bell and HU badge, capsule search with its round arrow, the *Meridian of Dust* hero, the
*Arena / Live Stream* strip, the asymmetric Movies & Anime + Search & AI Clusters + sculpted audio deck
pair, and the Podcasts & Downloads card with its glass orb — plus the
context sheet and immersive player it ships with. At the bottom sits the reactor dock
(`ai-dock-reactor.jpg`, clipped to its silhouette) as the portal to the PETROS -ART AI world in
`public/ai/`. The canvas paints its own backdrop (`petros-art-backdrop.svg`) and carries its own
icon (`public/favicon.svg`).

## The AI world (`public/ai/`)

A three.js core with two modes, both exclusive to the PETROS -ART business:

- **Ask** — answers PETROS -ART questions only (the media worlds, the canvas, playback, downloads
  and the AI features) through the Petros AI API (`https://aipetros.xyz/v1`, model `petros-auto`)
  and steers anything else back to a film, series, album, podcast or DJ set.
- **Advisor** — the Art Advisor: reads a style, a title or a photo and recommends works in film,
  series, anime, music, podcast, documentary, audiobook and DJ culture, returned as a structured
  list the visitor can tick off.
- The idle marks of the core (`src/ai/logo-art.js`) are original PETROS -ART glyphs of the house's
  two worlds: cinema (film, reel, clapperboard, cinema, screen, movie camera, subtitles, 3D glasses)
  and music (music, vinyl, headphones, microphone, sound, speaker, DJ, play). No third-party game or
  brand logo appears anywhere.
- The page loads its modules with a `?v=<n>` query (`ai/index.html` → `src/main.js` → `logo-cycle.js`
  → `logo-art.js`, and the two stylesheets). Bump the number in those four places whenever one of
  those files changes, so a phone that cached the old copy picks up the new one.

On top of that frontend, the staggered spatial entrance is preserved and applied to the new UI:

## The search, the AI suggestions and the work page

- `src/data/fmhySources.ts` — the free sources of the FMHY list (`https://fmhy.net`) that play or
  download a work without an account (Internet Archive, YouTube, Tubi, Vimeo, Dailymotion,
  SoundCloud, Bandcamp, Free Music Archive, LibriVox), each with its own search link.
- `src/utils/petrosAiSearch.ts` — sends the query to the Petros AI API with the visitor's taste
  profile (the kinds they open and what they searched, kept in `localStorage`) and reads back two
  lists: **video** (film, series, anime, documentary) and **audio** (music, podcast, audiobook, DJ).
  Two attempts race for the fastest answer, and the last answer for a query is kept on the device
  so a repeated search shows its picks at once.
  Every suggestion carries the free source it can be played or downloaded on, with a link built here.
  When the API is out of reach the app answers from its own library and says so.
- `src/utils/archivePlay.ts` — playback that is verified before it is offered: the Petros AI refines
  the lookup, then Dailymotion's embed, the Internet Archive's embed and files, Deezer's preview for
  music and Wikimedia Commons' public-domain film are checked against the work's own title, and only
  what exists is returned. The work page resolves its streams as it opens, offers the other sources
  as chips, and falls back to the next stream when one errors.
- `src/components/AiSearchPanel.tsx` — the search panel: the query field, the All / Video / Audio
  filters, the two sections, and a card per work that opens its page.
- `src/components/WorkDetailPage.tsx` — the English glassmorphic work page: the top bar, the
  layered hero panel with the player bar (progress, waveform, status pills), the metadata facts,
  the synopsis (written by Petros AI when the card had none), the technical badges and the
  similar-picks shelf.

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
