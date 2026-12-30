# Architecture — PETROS -ART

A single-page canvas with no build step: `index.html`, four stylesheets, data files as
JSON and plain ES modules. Every dependency points one way — the display layer never
decides how something is classified, and the data layer never touches the DOM.

## Layers

```mermaid
flowchart TB
  subgraph L1["1 · Data layer"]
    D1["data/library.json<br/>download records + sidecars"]
    D2["data/clusters.json<br/>cluster taxonomy + folder plan"]
    D3["data/canvas.json<br/>nine canvas zones"]
    D4["data/motion.json<br/>entrance timeline"]
  end
  subgraph L2["2 · Index & clustering layer (pure, no DOM)"]
    P1["core/metadata.js<br/>filename → title, year, season, episode, quality"]
    P2["core/classifier.js<br/>scored film / series / anime / song / podcast"]
    P3["core/indexer.js<br/>item, folder path, stats"]
    P4["core/cluster.js<br/>clusters, graph nodes and edges"]
    P5["core/pipeline.js<br/>download → metadata → classify → folder → index"]
  end
  subgraph L3["3 · Playback layer (pure, no DOM)"]
    PB1["core/player.js<br/>current item, progress, volume, recent"]
    PB2["core/waveform.js<br/>seeded deterministic signal"]
  end
  subgraph L3B["4 · Cover provider (online, cached)"]
    CP1["core/cover-provider.js<br/>query per item, artwork pick, cache shape"]
    CP2["ui/cover-api.js<br/>iTunes Search (JSONP) → Wikipedia fallback → SVG fallback"]
  end
  subgraph L4["5 · Presentation layer (DOM only)"]
    U1["ui/covers.js<br/>procedural SVG fallback art"]
    U2["ui/hydrate.js<br/>hero, movies, cluster mark, download card"]
    U3["ui/search.js · ui/archive.js<br/>capsule search, archive view, detail sheet"]
    U4["ui/audio.js · ui/downloads.js · ui/waves.js<br/>music controls, download progress, equalizer"]
    U5["ui/motion.js · ui/ambience.js<br/>Web Animations entrance, on-demand settle"]
  end
  D2 --> P2
  D1 --> P1 --> P2
  P2 --> P3 --> P4
  D3 --> U5
  D4 --> U5
  P5 --> P3
  P4 --> U2
  P3 --> U3
  P3 --> CP1 --> CP2
  CP2 --> U2
  CP2 --> U4
  PB1 --> U4
  PB2 --> U4
  U1 --> CP2
```

ASCII view of the same graph:

```
data/*.json ──► metadata ──► classifier ──► indexer ──► clusters ──► ui/hydrate, ui/archive
                   │              ▲            │            │
                   └── pipeline ──┴── clusters.json        └── cluster graph card
player (state) ◄─► ui/audio, ui/archive detail, hero Resume   (no DOM in core)
motion.json + canvas.json ──► ui/motion ──► settle event ──► on-demand rendering
```

## Decoupling rules

| Concern | Module | Knows about | Never touches |
| --- | --- | --- | --- |
| Data | `data/*.json` | nothing | logic, DOM |
| Index & clustering | `core/metadata.js`, `classifier.js`, `indexer.js`, `cluster.js`, `pipeline.js` | data shapes only | DOM, timers, playback |
| Playback | `core/player.js`, `core/waveform.js` | item ids and durations | DOM, classification |
| Presentation | `ui/*.js`, `styles/*.css` | DOM and the model passed into it | classification rules, file layout |

## Cover provider (online artwork)

Every film, series, anime, song and podcast resolves its own cover from an online service at
run time — no cover images are bundled in the project:

1. `core/cover-provider.js` (pure, unit-tested) chooses a provider per category and
   builds one distinct query per item: songs → iTunes `media=music&entity=song` with
   `title + artist`, podcasts → `media=podcast`, series → TVMaze `singlesearch/shows`,
   films and anime → Wikipedia search (`prop=pageimages`, `pilicense=any`). It upgrades
   `artworkUrl100` to `600x600` and ranks iTunes results by title, album and artist match.
2. `ui/cover-api.js` runs that chain at run time: iTunes through JSONP (keyless, no CORS
   issue), TVMaze and Wikipedia through plain `fetch` (both send CORS headers), and caches
   the resolved URL for 14 days in `localStorage` (`petros-art.covers.v1`) so repeat visits
   are instant and work offline.
3. The resolved URL is loaded into an `Image` with `referrerpolicy="no-referrer"` and
   swapped into the `.cover` host only after it decodes; until then (or when the provider
   has no match, the device is offline or the request times out) the deterministic SVG
   fallback from `ui/covers.js` stays visible.

Because the query is derived from each item's own title/artist, every card and archive row
gets a different artwork, and the provider chain knows nothing about playback or layout.

Because `core/` has no DOM dependency it is unit-tested under `node:test` in CI
(`tests/core.test.mjs`), and the same modules could run in a Service Worker or on the
server if indexing moves off the client later. The page never re-renders a heavy scene
per user: covers are deterministic SVGs generated from the item seed, waveforms are
computed from the same seed, and the ambience canvas draws one animated frame sequence
and then freezes.

## Post-download pipeline

```mermaid
flowchart LR
  A["Download finished<br/>(file + optional sidecar + folder hint)"] --> B["metadata.js<br/>parse filename"]
  B --> C["classifier.js<br/>score clusters from hint, genre, extension, episode markers"]
  C --> D{"cluster"}
  D -->|film| E1["Media/Films/Title (Year)/file"]
  D -->|series| E2["Media/Series/Title (Year)/file"]
  D -->|anime| E3["Media/Anime/Title (Year)/file"]
  D -->|song| E4["Media/Music/Title (Year)/file"]
  D -->|podcast| E5["Media/Podcasts/Title (Year)/file"]
  E1 & E2 & E3 & E4 & E5 --> F["indexer.js<br/>index item with metadata"]
  F --> G["cluster.js<br/>cluster membership + graph"]
  G --> H["UI clusters, archive, search suggestions"]
```

The same classification drives both the folder plan stored on each item
(`item.folderPath`) and the UI clusters, so a file can never appear in one place on disk
and another in the interface. `runPipeline(download, clusters)` returns
`{ record, parsed, verdict, item, steps }` and is exported on `window.PetrosArt` for the
future download worker to call directly.

## Stereo of a request

1. `src/main.js` loads the four JSON files with `fetch` (relative paths, so the app works
   at `/` and at `/petros-art/`).
2. `runPipelineAll` classifies every record and `buildClusters` builds the clusters.
3. `initAmbience` paints the lighting; `initMotion` builds the beat plan from
   `data/motion.json` but does not start yet.
4. `hydrate` fills the cards from the index — covers (fallback SVG now, online artwork when
   the provider answers), featured title, cluster mark, hero progress from `player` — and
   `initSearch`, `initArchive`, `initAudio`, `initArenaWave`, `initDownloads` bind behaviour
   to the already-rendered canvas.
5. `entrance.run()` plays the staggered entrance once the DOM is complete, and cancels
   every animation at settle (on-demand rendering). The same run happens on every visit:
   page load, back/forward cache, returns after 45 s hidden, and `?entrance=replay`.

## Viewing the page with no JavaScript

`index.html` carries the complete static structure and copy for all nine zones, so a
missing module degrades to a readable page: the `motion-pending` class is dropped by a
fallback timer in the head, and a failed data load is reported in a small `.boot-error`
notice.

## Extension points

- Add a cluster: append to `data/clusters.json` — classifier keywords, folder name,
  archive chip, folder plan and tests follow from it.
- Add media: append to `data/library.json` (or push records from `runPipeline`).
- Change entrance timing: edit `data/motion.json` only.
- Serve real files: swap `ui/covers.js` for the real thumbnail and set `item.artUrl`.
- Replace fixtures with the server API: call `window.PetrosArt` modules with the
  server's records in the shape of `docs/schema/library.schema.json`.
