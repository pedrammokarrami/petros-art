// The PETROS -ART search brain.
//
// A query is sent to the Petros AI API (https://aipetros.xyz/v1, model
// petros-auto) with the visitor's taste profile, and the answer is split into
// two lists — video (film, series, anime, documentary) and audio (music,
// podcast, audiobook, DJ). Every suggestion names a free source from the FMHY
// list (src/data/fmhySources.ts) that can play or download it, and the link to
// that source is built here, never by the model. When the API cannot answer,
// the visitor still gets the works of the app's own library, marked as such.

import { FREE_SOURCES, findSource, WorkKind } from '../data/fmhySources';
import { MEDIA_ITEMS } from '../data/sampleMedia';
import { apiFetch } from './loadingScreen';

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const TIMEOUT_MS = 12000;
const TASTE_KEY = 'petros-art.taste';
const HISTORY_KEY = 'petros-art.history';
const PERSONALISE_KEY = 'petros-art.personalise';
const SEARCH_CACHE_KEY = 'petros-art.search.v1';
const SEARCH_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_PER_KIND = 12;

export interface WorkFact {
  label: string;
  value: string;
}

export interface WorkItem {
  id: string;
  kind: WorkKind;
  typeLabel: string;
  title: string;
  subtitle: string;
  year: number | null;
  genre: string;
  rating: number | null;
  durationLabel: string;
  synopsis: string;
  reason: string;
  sourceId: string;
  sourceLabel: string;
  sourceName: string;
  accessLabel: string;
  accessName: string;
  sourceUrl: string;
  badges: string[];
  hue: number;
  facts: WorkFact[];
  /** The AI's first pick for this person: shown as بهترین انتخاب. */
  best?: boolean;
}

export interface SearchResult {
  video: WorkItem[];
  audio: WorkItem[];
  offline: boolean;
}

export interface Taste {
  kinds: string[];
  titles: string[];
  searches: string[];
}

const TYPE_LABELS: Record<string, string> = {
  film: 'Film',
  movie: 'Film',
  cinema: 'Film',
  series: 'Series',
  tv: 'Series',
  show: 'Series',
  anime: 'Anime',
  documentary: 'Documentary',
  doc: 'Documentary',
  music: 'Music',
  album: 'Album',
  track: 'Track',
  song: 'Track',
  soundtrack: 'Soundtrack',
  podcast: 'Podcast',
  audiobook: 'Audiobook',
  book: 'Audiobook',
  dj: 'DJ set',
  'dj set': 'DJ set',
};

const ACCESS_NAMES: Record<string, string> = {
  stream: 'Stream',
  download: 'Download',
  'stream & download': 'Stream & download',
};

const AUDIO_TYPES = new Set([
  'music', 'album', 'track', 'song', 'soundtrack', 'podcast', 'audiobook', 'book', 'dj', 'dj set',
]);

function hashOf(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 1000003;
  }
  return hash;
}

function typeLabelOf(rawType: string, kind: WorkKind): string {
  const key = String(rawType || '').trim().toLowerCase();
  if (TYPE_LABELS[key]) return TYPE_LABELS[key];
  return kind === 'video' ? 'Video work' : 'Audio work';
}

function kindOf(rawKind: string, rawType: string): WorkKind {
  if (rawKind === 'audio' || rawKind === 'video') return rawKind;
  return AUDIO_TYPES.has(String(rawType || '').trim().toLowerCase()) ? 'audio' : 'video';
}

// The visitor's taste: what they opened and what they searched for. It travels
// with every request so the AI tunes its picks to this person, not to nobody.
export function personalisationOn(): boolean {
  try {
    return localStorage.getItem(PERSONALISE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setPersonalisation(on: boolean): void {
  try {
    localStorage.setItem(PERSONALISE_KEY, on ? 'on' : 'off');
  } catch {
    /* a private page keeps the choice for this visit only */
  }
}

export function readTaste(): Taste {
  if (!personalisationOn()) return { kinds: [], titles: [], searches: [] };
  try {
    const raw = localStorage.getItem(TASTE_KEY);
    if (!raw) return { kinds: [], titles: [], searches: [] };
    const parsed = JSON.parse(raw);
    return {
      kinds: Array.isArray(parsed.kinds) ? parsed.kinds.slice(0, 12) : [],
      titles: Array.isArray(parsed.titles) ? parsed.titles.slice(0, 12) : [],
      searches: Array.isArray(parsed.searches) ? parsed.searches.slice(0, 8) : [],
    };
  } catch {
    return { kinds: [], titles: [], searches: [] };
  }
}

function remember(key: keyof Taste, value: string): void {
  const clean = String(value || '').trim().slice(0, 80);
  if (!clean) return;
  try {
    const taste = readTaste();
    const list = [clean, ...taste[key].filter((one) => one !== clean)].slice(0, 12);
    taste[key] = list;
    localStorage.setItem(TASTE_KEY, JSON.stringify(taste));
  } catch {
    /* a private page keeps the taste for this visit only */
  }
}

export function rememberSearch(query: string): void {
  remember('searches', query);
}

export function rememberPick(work: WorkItem): void {
  remember('kinds', work.typeLabel);
  remember('titles', work.title);
  recordHistory(work);
}

export interface HistoryEntry {
  title: string;
  type: string;
  kind: WorkKind;
  genre: string;
  at: number;
}

export function recordHistory(work: WorkItem): void {
  try {
    const list = readHistory().filter((one) => one.title !== work.title);
    const entry: HistoryEntry = {
      title: work.title,
      type: work.typeLabel,
      kind: work.kind,
      genre: work.genre,
      at: Date.now(),
    };
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...list].slice(0, 60)));
  } catch {
    /* a private page keeps the history for this visit only */
  }
}

export function readHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Turns one work of an AI answer into a real card of the app. */
export function toWorkItem(raw: Record<string, unknown>, kind: WorkKind, index = 0): WorkItem | null {
  return buildWork(raw, kind, index);
}

// ---------------------------------------------------------- Art DNA: progress
// The second a work stopped at, so the visitor can pick it up again.

const PROGRESS_KEY = 'petros-art.progress';

export interface ProgressEntry {
  id: string;
  title: string;
  type: string;
  positionSec: number;
  durationSec: number;
  at: number;
  /** The work itself, so Continue opens its page again at that second. */
  work?: WorkItem;
}

export function saveProgress(
  work: WorkItem,
  positionSec: number,
  durationSec: number
): void {
  try {
    const list = readProgress().filter((one) => one.id !== work.id);
    const entry: ProgressEntry = {
      id: work.id,
      title: work.title,
      type: work.typeLabel,
      positionSec: Math.max(0, Math.floor(positionSec)),
      durationSec: Math.max(0, Math.floor(durationSec)),
      at: Date.now(),
      work,
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify([entry, ...list].slice(0, 40)));
  } catch {
    /* a private page keeps the position for this visit only */
  }
}

export function readProgress(): ProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProgressEntry[]) : [];
  } catch {
    return [];
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    /* nothing to clear */
  }
}

function sourceOrDefault(sourceId: string, kind: WorkKind) {
  const named = findSource(sourceId);
  if (named && (named.kind === 'both' || named.kind === kind)) return named;
  const fallback = FREE_SOURCES.find((one) => one.kind === 'both' || one.kind === kind);
  return fallback || FREE_SOURCES[0];
}

function badgesFor(kind: WorkKind, accessName: string): string[] {
  if (kind === 'audio') return ['24-bit / 96kHz FLAC', 'Hi-Res Master', accessName];
  return ['4K HDR', 'Dolby Atmos', accessName];
}

function buildWork(raw: Record<string, unknown>, fallbackKind: WorkKind, index: number): WorkItem | null {
  const title = String(raw.title ?? '').trim();
  if (!title) return null;
  const rawType = String(raw.type ?? '').trim();
  const kind = kindOf(String(raw.kind ?? '').trim(), rawType || (fallbackKind === 'audio' ? 'music' : 'film'));
  const typeLabel = typeLabelOf(rawType, kind);
  const source = sourceOrDefault(String(raw.source ?? '').trim(), kind);
  const yearNumber = Number(raw.year);
  const ratingNumber = Number(raw.rating);
  const genre = String(raw.genre ?? '').trim();
  const durationLabel = String(raw.duration ?? raw.durationLabel ?? '').trim();
  const synopsis = String(raw.synopsis ?? '').trim();
  const reason = String(raw.reason ?? '').trim();
  const query = [title, Number.isFinite(yearNumber) && yearNumber > 1800 ? yearNumber : '']
    .filter(Boolean)
    .join(' ');

  const accessName = ACCESS_NAMES[source.access] || source.access;
  const facts: WorkFact[] = [
    { label: 'Type', value: typeLabel },
    { label: 'Release year', value: Number.isFinite(yearNumber) && yearNumber > 1800 ? String(yearNumber) : '—' },
    { label: 'Genre', value: genre || '—' },
    {
      label: 'Rating',
      value: Number.isFinite(ratingNumber) && ratingNumber > 0 ? `IMDb ${ratingNumber}/10` : '—',
    },
    { label: 'Duration', value: durationLabel || '—' },
    { label: 'Free source', value: `${source.name} · ${accessName}` },
  ].filter((fact) => (fact.value && fact.value !== '—') || fact.label === 'Type');

  return {
    id: `${kind}-${hashOf(`${title}-${yearNumber || index}`)}`,
    kind,
    typeLabel,
    title,
    subtitle: genre || typeLabel,
    year: Number.isFinite(yearNumber) && yearNumber > 1800 ? yearNumber : null,
    genre,
    rating: Number.isFinite(ratingNumber) && ratingNumber > 0 ? ratingNumber : null,
    durationLabel: durationLabel || '',
    synopsis,
    reason,
    sourceId: source.id,
    sourceLabel: source.label,
    sourceName: source.name,
    accessLabel: source.accessLabel,
    accessName,
    sourceUrl: source.searchUrl(query),
    badges: badgesFor(kind, accessName),
    hue: hashOf(title) % 360,
    facts,
  };
}

// The prompt shape the Petros AI answers most reliably: one list of works to
// sort out here. A request for new or many works asks for more films and series.
function asksForMany(query: string): boolean {
  return /\b(new|latest|recent|top|best|many|more|ten|10|list)\b|جدید|تازه|بهترین|بیشتر|لیست/i.test(query);
}

function systemPrompt(count: number): string {
  const sites = FREE_SOURCES.map((one) => one.id).join('|');
  return [
    'You pick works for a reader of PETROS -ART, a cultural media encyclopedia.',
    `Reply with ONLY a JSON object: {"text": string, "works": [item]} — the works list must hold ${count} different works, never fewer, the best first.`,
    `item = {"title":string,"type":"film|series|anime|documentary|music|album|track|podcast|audiobook|dj","year":number,"genre":string,"rating":number,"duration":string,"source":"${sites}","reason":string}`,
    'The text is one short English sentence; every reason is one short English sentence; titles keep their original name; only works that can be played or downloaded free. No links, nothing outside the JSON.',
  ].join(' ');
}

function workFromQuery(query: string, kind: WorkKind, sourceId: string): WorkItem {
  const source = sourceOrDefault(sourceId, kind);
  const typeLabel = kind === 'video' ? 'Video search' : 'Audio search';
  const accessName = ACCESS_NAMES[source.access] || source.access;
  return {
    id: `find-${kind}-${source.id}-${hashOf(query)}`,
    kind,
    typeLabel,
    title: query,
    subtitle: `Search on ${source.name}`,
    year: null,
    genre: kind === 'video' ? 'Film & series' : 'Music & podcast',
    rating: null,
    durationLabel: '',
    synopsis: '',
    reason: `Look this title up directly on ${source.name}; free to ${accessName.toLowerCase()}.`,
    sourceId: source.id,
    sourceLabel: source.label,
    sourceName: source.name,
    accessLabel: source.accessLabel,
    accessName,
    sourceUrl: source.searchUrl(query),
    badges: badgesFor(kind, accessName),
    hue: hashOf(`${query}${source.id}`) % 360,
    facts: [
      { label: 'Search for', value: query },
      { label: 'Free source', value: `${source.name} · ${accessName}` },
    ],
  };
}

// What the panel shows at once, before the AI answers: a search already made
// in the last twelve hours, else the query on the two best free sources of
// each kind and any work of the app's library that fits.
export function instantSuggestions(query: string): SearchResult {
  const said = String(query || '').trim();
  if (!said) return { video: [], audio: [], offline: false };
  const library = localSuggestions(said);
  const needle = said.toLowerCase();
  const hit = (one: WorkItem) =>
    `${one.title} ${one.subtitle} ${one.genre}`.toLowerCase().includes(needle);

  const video = [
    ...library.video.filter(hit),
    workFromQuery(said, 'video', 'youtube'),
    workFromQuery(said, 'video', 'archive'),
  ].slice(0, MAX_PER_KIND);
  const audio = [
    ...library.audio.filter(hit),
    workFromQuery(said, 'audio', 'soundcloud'),
    workFromQuery(said, 'audio', 'bandcamp'),
  ].slice(0, MAX_PER_KIND);

  return { video, audio, offline: true };
}

// The last answer of the AI for a query is kept on the device: a repeated
// search shows its picks at once while the AI refreshes them in the background.
interface CachedSearch {
  at: number;
  video: WorkItem[];
  audio: WorkItem[];
}

function cacheKey(query: string): string {
  return String(query || '').trim().toLowerCase().slice(0, 120);
}

export function cachedSearch(query: string): { video: WorkItem[]; audio: WorkItem[] } | null {
  const key = cacheKey(query);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(SEARCH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, CachedSearch>;
    const entry = parsed?.[key];
    if (!entry || Date.now() - Number(entry.at || 0) > SEARCH_CACHE_TTL_MS) return null;
    if (!Array.isArray(entry.video) || !Array.isArray(entry.audio)) return null;
    return { video: entry.video, audio: entry.audio };
  } catch {
    return null;
  }
}

function writeSearchCache(query: string, result: { video: WorkItem[]; audio: WorkItem[] }): void {
  const key = cacheKey(query);
  if (!key || (!result.video.length && !result.audio.length)) return;
  try {
    const raw = localStorage.getItem(SEARCH_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, CachedSearch>) : {};
    const kept = Object.entries(parsed)
      .filter(([, value]) => value && Date.now() - Number(value.at || 0) <= SEARCH_CACHE_TTL_MS)
      .sort((a, b) => Number(b[1].at) - Number(a[1].at))
      .slice(0, 60);
    const next = Object.fromEntries(kept) as Record<string, CachedSearch>;
    next[key] = { at: Date.now(), video: result.video.slice(0, MAX_PER_KIND), audio: result.audio.slice(0, MAX_PER_KIND) };
    localStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(next));
  } catch {
    /* the device store is full: the answer still shows for this visit */
  }
}

export async function searchWorks(query: string, signal?: AbortSignal): Promise<SearchResult> {
  const said = String(query || '').trim();
  if (!said) return { video: [], audio: [], offline: false };
  if (signal?.aborted) return { video: [], audio: [], offline: false };

  const taste = readTaste();
  const many = asksForMany(said);
  const wantVideo = many ? 10 : 5;
  const wantAudio = many ? 4 : 5;

  // Each attempt carries its own timer, so one slow answer never delays the
  // other; a request the visitor moved on from is aborted at once.
  const ask = async (temperature: number, maxTokens: number): Promise<SearchResult> => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), TIMEOUT_MS) : 0;
    const relay = () => controller?.abort();
    if (signal) signal.addEventListener('abort', relay, { once: true });
    try {
      const response = await apiFetch(`${PETROS_V1}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          temperature,
          max_tokens: maxTokens,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt(wantVideo + wantAudio) },
            {
              role: 'user',
              content: `The reader searched for: ${said}. Give ${wantVideo} films or series and ${wantAudio} songs or podcasts about it.${
                taste.kinds.length
                  ? ` The reader usually opens ${taste.kinds.slice(0, 4).join(', ')}.`
                  : ''
              }`,
            },
          ],
        }),
        signal: controller ? controller.signal : undefined,
      });
      if (!response.ok) throw new Error(`the Petros AI API answered ${response.status}`);
      const body = await response.json();
      const text = String(body?.choices?.[0]?.message?.content ?? '');
      const parsed = parseJsonObject(text);
      if (!parsed) throw new Error('the answer held no JSON');

      const raw = parsed.works;
      const works = Array.isArray(raw) ? raw : [];
      const built = works
        .map((entry, index) =>
          entry && typeof entry === 'object'
            ? buildWork(entry as Record<string, unknown>, 'video', index)
            : null
        )
        .filter((one): one is WorkItem => Boolean(one));
      const video = built.filter((one) => one.kind === 'video').slice(0, MAX_PER_KIND);
      const audio = built.filter((one) => one.kind === 'audio').slice(0, MAX_PER_KIND);
      if (!video.length && !audio.length) throw new Error('the answer named no work');
      if (video[0]) video[0].best = true;
      if (audio[0]) audio[0].best = true;
      return { video, audio, offline: false };
    } finally {
      if (timer) window.clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', relay);
    }
  };

  // Two attempts run side by side — one straight, one cooler a moment later —
  // and the first usable answer wins, so a search answers in seconds.
  const firstOf = (attempts: Promise<SearchResult>[]): Promise<SearchResult | null> =>
    new Promise((resolve) => {
      let left = attempts.length;
      let settled = false;
      for (const attempt of attempts) {
        attempt
          .then((value) => {
            left -= 1;
            if (!settled && value.video.length + value.audio.length > 0) {
              settled = true;
              resolve(value);
            } else if (!left) {
              resolve(null);
            }
          })
          .catch(() => {
            left -= 1;
            if (!left) resolve(null);
          });
      }
    });

  try {
    // A second and a third attempt start while the first is still thinking, so
    // a slow or unusable answer never leaves the visitor with nothing.
    const later = (waitMs: number, temperature: number, maxTokens: number): Promise<SearchResult> =>
      new Promise((resolve, reject) => {
        window.setTimeout(() => {
          if (signal?.aborted) {
            reject(new Error('aborted'));
            return;
          }
          ask(temperature, maxTokens).then(resolve, reject);
        }, waitMs);
      });
    const result = await firstOf([
      ask(0.4, 1500),
      later(5000, 0.55, 1300),
      later(9000, 0.25, 1100),
    ]);
    if (!result) return { video: [], audio: [], offline: true };
    rememberSearch(said);
    writeSearchCache(said, result);
    return result;
  } catch (error) {
    if (error && (error as Error).name === 'AbortError' && signal?.aborted) {
      return { video: [], audio: [], offline: false };
    }
    return { video: [], audio: [], offline: true };
  }
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const source = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(source.slice(start, end + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// When the API is out of reach the visitor still gets a real answer from the
// app's own library, and the panel says where it came from.
function localSuggestions(query: string): { video: WorkItem[]; audio: WorkItem[] } {
  const needle = query.toLowerCase();
  const scored = MEDIA_ITEMS.map((item) => {
    const haystack = `${item.title} ${item.subtitle} ${item.description} ${item.aiTags.join(' ')} ${
      item.artistOrHost || ''
    }`.toLowerCase();
    return { item, hit: needle && haystack.includes(needle) ? 2 : 0 };
  }).sort((a, b) => b.hit - a.hit);

  const toWork = (item: (typeof MEDIA_ITEMS)[number]): WorkItem => {
    const kind: WorkKind = item.category === 'music' || item.category === 'podcast' ? 'audio' : 'video';
    const source = sourceOrDefault('archive', kind);
    return {
      id: `lib-${item.id}`,
      kind,
      typeLabel:
        item.category === 'movie'
          ? 'Film'
          : item.category === 'tv'
            ? 'Series'
            : item.category === 'anime'
              ? 'Anime'
              : item.category === 'music'
                ? 'Music'
                : item.category === 'podcast'
                  ? 'Podcast'
                  : 'Work',
      title: item.title,
      subtitle: item.subtitle,
      year: item.year,
      genre: item.aiTags[0] || '',
      rating: null,
      durationLabel: '',
      synopsis: item.description,
      reason: 'From the PETROS -ART library (the AI did not answer this time).',
      sourceId: source.id,
      sourceLabel: source.label,
      sourceName: source.name,
      accessLabel: source.accessLabel,
      accessName: ACCESS_NAMES[source.access] || source.access,
      sourceUrl: source.searchUrl(`${item.title} ${item.year}`),
      badges: badgesFor(kind, ACCESS_NAMES[source.access] || source.access),
      hue: hashOf(item.title) % 360,
      facts: [
        { label: 'Type', value: typeLabelOf(item.category, kind) },
        { label: 'Release year', value: String(item.year) },
        { label: 'Free source', value: `${source.name} · ${ACCESS_NAMES[source.access] || source.access}` },
      ],
    };
  };

  const works = scored.slice(0, 8).map((entry) => toWork(entry.item));
  return {
    video: works.filter((one) => one.kind === 'video').slice(0, MAX_PER_KIND),
    audio: works.filter((one) => one.kind === 'audio').slice(0, MAX_PER_KIND),
  };
}
