/*
 * Pure cover-resolution logic: which online query each item asks, how the
 * artwork URL is chosen/upgraded and how answers are cached. No DOM here.
 *
 * Provider choice comes from what each keyless service actually answers today:
 *   songs / podcasts  → iTunes Search (music entity=song, podcast) — keyless, JSONP
 *   series            → TVMaze (singlesearch) → Wikipedia page image
 *   films / anime     → Wikipedia page image (pilicense=any returns the poster)
 */

export const COVER_MEDIA_ENTITY = {
  movie: 'movie',
  tvShow: 'tvSeason',
  music: 'song',
  podcast: 'podcast'
};

export function providerFor(item) {
  if (!item) return null;
  if (item.category === 'song' || item.category === 'podcast') return 'itunes';
  if (item.category === 'series') return 'tvmaze';
  if (item.category === 'film' || item.category === 'anime') return 'wikipedia';
  return null;
}

export function buildCoverQuery(item) {
  if (!item) return null;
  const title = String(item.title || '').trim();
  if (!title) return null;
  if (item.category === 'song') {
    const term = [title, item.artist].filter(Boolean).join(' ').trim();
    return { term, media: 'music', entity: COVER_MEDIA_ENTITY.music };
  }
  if (item.category === 'podcast') {
    const term = [item.show || title, item.episodeTitle].filter(Boolean).join(' ').trim();
    return { term, media: 'podcast', entity: COVER_MEDIA_ENTITY.podcast };
  }
  if (item.category === 'series') {
    return { term: title, media: 'tvShow', entity: COVER_MEDIA_ENTITY.tvShow };
  }
  if (item.category === 'anime') {
    return { term: title, media: 'movie', entity: COVER_MEDIA_ENTITY.movie };
  }
  const term = [title, item.year].filter(Boolean).join(' ').trim();
  return { term, media: 'movie', entity: COVER_MEDIA_ENTITY.movie };
}

export function upgradeArtworkUrl(url) {
  const text = String(url || '');
  if (!text) return null;
  const upgraded = text.replace(/\/\d+x\d+(bb|sr|qw)?\.(jpg|jpeg|png|webp)/i, '/600x600$1.$2');
  return upgraded || null;
}

function normalise(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function pickArtwork(payload, item) {
  const results = payload && Array.isArray(payload.results) ? payload.results : [];
  const wanted = new Set(
    [item && item.title, item && item.album, item && item.show]
      .filter(Boolean)
      .map(normalise)
      .filter(Boolean)
  );
  const artist = normalise(item && item.artist);
  let best = null;
  let bestScore = -1;

  for (const entry of results) {
    const raw = entry && (entry.artworkUrl100 || entry.artworkUrl60 || entry.artworkUrl30);
    if (!raw) continue;
    const candidates = [entry.trackName, entry.collectionName, entry.trackCensoredName].filter(Boolean).map(normalise);
    let score = 0;
    for (const candidate of candidates) {
      for (const target of wanted) {
        if (candidate === target) score += 3;
        else if (candidate.includes(target) || target.includes(candidate)) score += 1;
      }
    }
    if (artist && normalise(entry.artistName) === artist) score += 2;
    if (score > bestScore) {
      bestScore = score;
      best = upgradeArtworkUrl(raw);
    }
  }
  return best;
}

export function wikipediaSearchUrl(item) {
  if (!item || !['film', 'series', 'anime'].includes(item.category)) return null;
  const title = String(item.title || '').trim();
  if (!title) return null;
  const suffix = item.category === 'series' ? 'TV series' : 'film';
  const query = item.category === 'series' ? `${title} ${suffix}` : [title, item.year, suffix].filter(Boolean).join(' ');
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '1',
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: '600',
    pilicense: 'any',
    format: 'json',
    origin: '*'
  });
  return `https://en.wikipedia.org/w/api.php?${params.toString()}`;
}

export function pickWikipediaThumbnail(payload) {
  const pages = payload && payload.query && payload.query.pages;
  if (!pages || typeof pages !== 'object') return null;
  for (const page of Object.values(pages)) {
    if (page && page.thumbnail && typeof page.thumbnail.source === 'string' && page.thumbnail.source.startsWith('https://')) {
      return page.thumbnail.source;
    }
  }
  return null;
}

export function tvmazeSearchUrl(item) {
  if (!item || !['series', 'anime'].includes(item.category)) return null;
  const title = String(item.title || '').trim();
  if (!title) return null;
  return `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(title)}`;
}

export function pickTvmazeImage(payload) {
  const image = payload && payload.image;
  if (!image || typeof image !== 'object') return null;
  for (const candidate of [image.original, image.medium]) {
    if (typeof candidate === 'string' && candidate.startsWith('https://')) return candidate;
  }
  return null;
}

export function getCachedCover(cache, id, now = Date.now(), ttl = 14 * 24 * 3600 * 1000) {
  if (!cache || !cache.items || typeof cache.items !== 'object') return null;
  const entry = cache.items[id];
  if (!entry || typeof entry.url !== 'string') return null;
  if (Number.isFinite(entry.at) && now - entry.at > ttl) return null;
  return entry.url;
}

export function saveCachedCover(cache, id, url, source = 'itunes', now = Date.now()) {
  if (!cache || typeof cache !== 'object') return cache;
  if (!cache.items || typeof cache.items !== 'object') cache.items = {};
  cache.items[id] = { url: String(url), source: String(source), at: now };
  return cache;
}
