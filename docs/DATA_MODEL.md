# Data model — cards, clusters and the index

Three JSON files drive the page. Their schemas are in [`docs/schema/`](schema):
`canvas.schema.json`, `clusters.schema.json`, `library.schema.json`.

## 1 · Canvas card (`data/canvas.json`)

Describes each of the nine zones: where it sits in the grid, what it is for, and which
control ids belong to it. `index.html` renders the copy and controls; this file is the
contract the docs, tests and future views read.

```json
{
  "schema": "petros-art.canvas/v1",
  "grid": { "columns": 1, "maxWidth": "470px" },
  "cards": [
    {
      "id": "hero",
      "title": "Meridian of Dust",
      "subtitle": "S1 · E3: The Lost Threshold",
      "kind": "hero",
      "layout": "title, episode line, slider with knob and percent, warm Resume pill on the left; desert ruins artwork on the right",
      "action": {
        "label": "Resume",
        "controls": ["hero-resume"],
        "progress": "#hero-progress-fill"
      }
    },
    {
      "id": "music",
      "title": "Music & Waveform",
      "kind": "stepped-audio-module",
      "sample": { "title": "In the End", "artist": "Linkin Park", "time": "03:36" },
      "action": {
        "label": "Play",
        "controls": ["music-toggle", "music-prev", "music-next", "music-volume-down", "music-volume-up"],
        "waveform": "#music-wave"
      }
    }
  ]
}
```

Card ids: `header`, `search`, `hero`, `arena`, `movies`, `clusters`, `music`,
`downloads`, `explore`. The DOM carries each id as `data-card="…"`, which is what
`src/ui/motion.js` and the entrance CSS target.

## 2 · Cluster taxonomy (`data/clusters.json`)

One entry per cluster. `keywords` feed the classifier, `folder` feeds the folder plan,
`accent` tints the archive chip, the graph node and the generated covers.

```json
{
  "id": "podcast",
  "label": "Podcast",
  "folder": "Podcasts",
  "accent": "#b5895a",
  "icon": "mic",
  "order": 5,
  "keywords": ["podcast", "podcasts", "radio", "talk", "episode", "episodes"]
}
```

### Computed cluster (what the UI consumes)

`buildClusters(index, clusters)` returns:

```json
{
  "clusters": [
    {
      "id": "anime",
      "label": "Anime",
      "folder": "Anime",
      "accent": "#e8c894",
      "icon": "spark",
      "order": 3,
      "count": 3,
      "bytes": 8375186224,
      "items": ["…whole index items…"]
    }
  ],
  "graph": {
    "nodes": [{ "id": "anime", "label": "Anime", "accent": "#e8c894", "weight": 3 }],
    "edges": [{ "from": "anime", "to": "film", "shared": ["drama"] }]
  },
  "summary": { "clusters": 5, "indexed": 12, "populated": 5 }
}
```

`edges` exist only when two clusters really share a genre or tag token — nothing is
invented for the graph card.

## 3 · Library record (`data/library.json`)

What a finished download looks like before indexing:

```json
{
  "id": "glass-station-nine",
  "file": "Glass.Station.Nine.Episode.10.mp3",
  "hint": "Podcasts",
  "sizeBytes": 48234496,
  "downloadedAt": "2026-12-30T08:15:00Z",
  "sidecar": {
    "show": "Glass Station Nine",
    "episodeTitle": "Episode 10",
    "title": "Glass Station Nine",
    "year": 2026,
    "durationSec": 2740,
    "description": "A slow radio signal from a station that should not exist.",
    "tags": ["radio", "podcast"]
  }
}
```

Records may omit `sidecar` entirely; the filename parser and classifier then work from
the name and the folder hint alone (for example `Northline.S02E04.1080p.WEB-DL.mkv` or
`03 - Ember Drift.flac`).

## 4 · Indexed item (produced by `core/indexer.js`)

```json
{
  "id": "meridian-of-dust",
  "title": "Meridian of Dust",
  "year": 2024,
  "category": "film",
  "confidence": 0.83,
  "reasons": ["film: +4 (folder hint \"Movies\")", "film: +1 (feature-length video default)"],
  "kind": "video",
  "ext": "mkv",
  "quality": "2160p HDR",
  "season": null,
  "episode": null,
  "genre": "Sci-Fi Drama",
  "description": "A surveyor crosses a desert of glass towers, following a sunset that refuses to end.",
  "artist": null,
  "album": null,
  "show": null,
  "episodeTitle": null,
  "episodes": null,
  "durationSec": 6120,
  "sizeBytes": 13841203200,
  "downloadedAt": "2026-12-28T19:42:00Z",
  "hint": "Movies",
  "fileName": "Meridian.of.Dust.2024.2160p.WEB-DL.x265.mkv",
  "progress": 0.62,
  "tags": ["desert", "architecture", "drama"],
  "seed": 3141592653,
  "featuredMovies": false,
  "folder": "Media/Films/Meridian of Dust (2024)",
  "folderPath": "Media/Films/Meridian of Dust (2024)/Meridian.of.Dust.2024.2160p.WEB-DL.x265.mkv"
}
```

## 5 · Motion timeline (`data/motion.json`)

See [MOTION.md](MOTION.md). Shape:

```json
{
  "schema": "petros-art.motion/v1",
  "entrance": {
    "header": {
      "delay": 120,
      "duration": 360,
      "easing": "cubic-bezier(0.22, 0.8, 0.3, 1)",
      "from": "translateY(-12px) + fade",
      "to": "translateY(0) + opaque",
      "role": "brand header and PETROS -ART identity"
    }
  },
  "settle": { "at": 1180, "mode": "on-demand", "rule": "…" }
}
```
