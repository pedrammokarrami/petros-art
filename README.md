# PETROS -ART

A single-page glass media canvas drawn as one phone-width column (max 470px), every zone
keeping its own shape: a navy-black glass board with teal spheres, warm amber progress and
waveforms, and no bottom tab bar, no hamburger and no row of equal buttons.

The page is built to the supplied mockup, top to bottom: the PETROS -ART sphere header with
bell and gold-ringed avatar; the capsule search with a separate round arrow button and
clustered Film / Series / Anime / Song / Podcast suggestions; the *Meridian of Dust* hero
with episode line, slider and percent, warm Resume pill and desert-ruins artwork; the
*Arena / Live Stream* strip with orbit icon, equalizer waveform and round arrow; the pair
of *Movies & Anime* (cover, Cinema & Shows, trending line, Open Cinema pill) and
*Search & AI Clusters* (bubble mark, AI Recommendations, Explore pill); the stepped
*Music & Waveform* panel (*In the End — Linkin Park*, album sleeve, dual waveform, amber
main button, prev/next and volume pills); the *Podcasts & Downloads* panel (*Glass Station
Nine — Episode 10*, progress knob, speed and percent, teal glass sphere); and the centred
`Explore All Media` capsule that opens the archive view.

Every film, series, anime, song and podcast resolves its own cover from an online API at
run time (iTunes Search via JSONP, Wikipedia page image as fallback) and caches the URL
locally for 14 days; the generated SVG art stays as the instant/offline fallback. The
staggered entrance runs on every visit through the Web Animations API, driven by
`data/motion.json`, and settles into on-demand rendering after 1180 ms
(see [Motion](docs/MOTION.md)).

Live at **https://aipetros.xyz/petros-art/**.

## Files

```
index.html                 the nine zones, the desert scene, the archive shell
styles/base.css            tokens, navy-black background, glass surface, pills, sliders, spheres
styles/canvas.css          the one-column canvas and the shape of every zone
styles/motion.css          entrance keyframes + on-demand settle rules
styles/archive.css         archive view and detail sheet
data/canvas.json           the nine canvas zones (layout contract)
data/clusters.json         cluster taxonomy: labels, accents, folders, classifier keywords
data/library.json          development fixtures: download records + sidecars
data/motion.json           entrance delays, durations, easings and the settle point
src/core/                  pure logic (no DOM): metadata, classifier, indexer, cluster, pipeline, player, waveform, cover-provider
src/ui/                    DOM only: covers, cover-api, hydrate, search, archive, audio, downloads, waves, motion, ambience
tests/core.test.mjs        node:test suite for the core, the cover provider, the entrance plan and the data/HTML contract
docs/                      ARCHITECTURE.md, MOTION.md, DATA_MODEL.md, schema/*.json
```

## Run locally

Any static server works, for example from the repository root:

```bash
python3 -m http.server 8080
# open http://localhost:8080/
```

`fetch` is used for `data/*.json`, so opening `index.html` from `file://` shows the static
canvas with a boot notice instead of the hydrated cards.

## Verify

```bash
node --check src/main.js
node --test tests/core.test.mjs
```

CI (`.github/workflows/ci.yml`) runs the same checks on every push: syntax check of every
module, JSON parse of every data file, and the core test suite — including a test that
proves `index.html`, `data/canvas.json` and `data/motion.json` stay in sync.

## Deploy

The page is plain static files served at `/petros-art/`:

- **aipetros.xyz/petros-art/** — the `petros-art` branch of the deploy workflow in
  `code-studio` (`.github/workflows/deploy-petros-art.yml`) pulls these files from this
  public repository, syntax checks them, writes them into the `aipetros.xyz` nginx web root
  under `petros-art/` and reads the live page back.
- **Preview** — the repository is tagged as a web app, so Run publishes it to the
  FreeMilk preview link.

## Extending

- Add a media kind: add a cluster in `data/clusters.json`, then a fixture in
  `data/library.json`. The classifier, folder plan, archive filter, cluster graph and
  search suggestions pick it up.
- Add a download: push a record shaped like `docs/schema/library.schema.json` through
  `runPipeline(download, clusters)` (exported on `window.PetrosArt`) and re-render.
- Change the entrance: edit `data/motion.json` only; `docs/MOTION.md` documents the
  contract.

Docs: [Architecture](docs/ARCHITECTURE.md) · [Motion](docs/MOTION.md) ·
[Data model](docs/DATA_MODEL.md).
