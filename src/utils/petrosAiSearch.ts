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
import { toFa } from './fa';

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const TIMEOUT_MS = 45000;
const TASTE_KEY = 'petros-art.taste';
const MAX_PER_KIND = 5;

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
  accessLabel: string;
  sourceUrl: string;
  badges: string[];
  hue: number;
  facts: WorkFact[];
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
  film: 'فیلم',
  movie: 'فیلم',
  cinema: 'فیلم',
  series: 'سریال',
  tv: 'سریال',
  show: 'سریال',
  anime: 'انیمه',
  documentary: 'مستند',
  doc: 'مستند',
  music: 'موسیقی',
  album: 'آلبوم',
  track: 'آهنگ',
  song: 'آهنگ',
  soundtrack: 'موسیقی متن',
  podcast: 'پادکست',
  audiobook: 'کتاب صوتی',
  book: 'کتاب صوتی',
  dj: 'ست دی‌جی',
  'dj set': 'ست دی‌جی',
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
  return kind === 'video' ? 'اثر تصویری' : 'اثر صوتی';
}

function kindOf(rawKind: string, rawType: string): WorkKind {
  if (rawKind === 'audio' || rawKind === 'video') return rawKind;
  return AUDIO_TYPES.has(String(rawType || '').trim().toLowerCase()) ? 'audio' : 'video';
}

// The visitor's taste: what they opened and what they searched for. It travels
// with every request so the AI tunes its picks to this person, not to nobody.
export function readTaste(): Taste {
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
}

function sourceOrDefault(sourceId: string, kind: WorkKind) {
  const named = findSource(sourceId);
  if (named && (named.kind === 'both' || named.kind === kind)) return named;
  const fallback = FREE_SOURCES.find((one) => one.kind === 'both' || one.kind === kind);
  return fallback || FREE_SOURCES[0];
}

function badgesFor(kind: WorkKind, accessLabel: string): string[] {
  if (kind === 'audio') return ['24-bit / 96kHz FLAC', 'Hi-Res Master', accessLabel];
  return ['4K HDR', 'Dolby Atmos', accessLabel];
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

  const facts: WorkFact[] = [
    { label: 'نوع اثر', value: typeLabel },
    { label: 'سال انتشار', value: Number.isFinite(yearNumber) && yearNumber > 1800 ? toFa(yearNumber) : '—' },
    { label: 'سبک', value: genre || '—' },
    {
      label: 'امتیاز',
      value: Number.isFinite(ratingNumber) && ratingNumber > 0 ? `IMDb ${toFa(ratingNumber)}/۱۰` : '—',
    },
    { label: 'مدت زمان', value: durationLabel ? toFa(durationLabel) : '—' },
    { label: 'منبع رایگان', value: `${source.label} · ${source.accessLabel}` },
  ].filter((fact) => fact.value && fact.value !== '—' || fact.label === 'نوع اثر');

  return {
    id: `${kind}-${hashOf(`${title}-${yearNumber || index}`)}`,
    kind,
    typeLabel,
    title,
    subtitle: genre || typeLabel,
    year: Number.isFinite(yearNumber) && yearNumber > 1800 ? yearNumber : null,
    genre,
    rating: Number.isFinite(ratingNumber) && ratingNumber > 0 ? ratingNumber : null,
    durationLabel: durationLabel ? toFa(durationLabel) : kind === 'audio' ? '۰۴:۳۵' : '۱:۵۲:۰۰',
    synopsis,
    reason,
    sourceId: source.id,
    sourceLabel: source.label,
    accessLabel: source.accessLabel,
    sourceUrl: source.searchUrl(query),
    badges: badgesFor(kind, source.accessLabel),
    hue: hashOf(title) % 360,
    facts,
  };
}

function systemPrompt(): string {
  const sites = FREE_SOURCES.map((one) => `${one.name} (id: ${one.id}, ${one.access})`).join('; ');
  return [
    'You are the search engine and curator of PETROS -ART, a Persian-language cultural media encyclopedia.',
    'Split every answer into two lists: video (film, series, anime, documentary) and audio (music, podcast, audiobook, DJ set).',
    `Only suggest real works that can be played or downloaded for free on one of these sites of the FMHY list: ${sites}.`,
    'Read the visitor profile in the request and tune every pick to it (their taste, the kinds they open, their past searches).',
    'Reply with ONLY a JSON object, no text around it: {"video": [item, ...], "audio": [item, ...]} with 3 to 5 items per list.',
    'An item is {"title": string, "type": "film|series|anime|documentary|music|album|track|podcast|audiobook|dj", "year": number, "genre": string, "rating": number 0-10 (omit if unknown), "duration": string, "source": one of the source ids above, "access": "stream|download|stream & download", "reason": string, "synopsis": string}.',
    'Every Persian field is written in Persian (reason and synopsis one or two short sentences each). Work titles keep their original name, with the Persian name when it is known.',
    'Never name a site outside the list, never invent a work, and never write a link.',
  ].join(' ');
}

export async function searchWorks(query: string, signal?: AbortSignal): Promise<SearchResult> {
  const said = String(query || '').trim();
  if (!said) return { video: [], audio: [], offline: false };

  const taste = readTaste();
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), TIMEOUT_MS) : 0;
  if (controller && signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(`${PETROS_V1}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.5,
        max_tokens: 1400,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt() },
          {
            role: 'user',
            content: `درخواست کاربر: ${said}\n\nپروفایل کاربر: ${JSON.stringify(taste)}`,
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

    const sources = Array.isArray(parsed.sources) ? parsed.sources : [];
    void sources;
    const readList = (key: WorkKind): WorkItem[] => {
      const raw = parsed[key];
      if (!Array.isArray(raw)) return [];
      return raw
        .map((entry, index) =>
          entry && typeof entry === 'object'
            ? buildWork(entry as Record<string, unknown>, key, index)
            : null
        )
        .filter((one): one is WorkItem => Boolean(one))
        .slice(0, MAX_PER_KIND);
    };

    const video = readList('video');
    const audio = readList('audio');
    if (!video.length && !audio.length) throw new Error('the answer named no work');
    rememberSearch(said);
    return { video, audio, offline: false };
  } catch (error) {
    if (error && (error as Error).name === 'AbortError' && signal?.aborted) {
      return { video: [], audio: [], offline: false };
    }
    return { ...localSuggestions(said), offline: true };
  } finally {
    if (timer) window.clearTimeout(timer);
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
          ? 'فیلم'
          : item.category === 'tv'
            ? 'سریال'
            : item.category === 'anime'
              ? 'انیمه'
              : item.category === 'music'
                ? 'موسیقی'
                : item.category === 'podcast'
                  ? 'پادکست'
                  : 'اثر',
      title: item.title,
      subtitle: item.subtitle,
      year: item.year,
      genre: item.aiTags[0] || '',
      rating: null,
      durationLabel: toFa(item.resolutionOrBitrate || ''),
      synopsis: item.description,
      reason: 'از کتابخانه PETROS -ART؛ چون سرویس هوش مصنوعی در دسترس نبود.',
      sourceId: source.id,
      sourceLabel: source.label,
      accessLabel: source.accessLabel,
      sourceUrl: source.searchUrl(`${item.title} ${item.year}`),
      badges: badgesFor(kind, source.accessLabel),
      hue: hashOf(item.title) % 360,
      facts: [
        { label: 'نوع اثر', value: kind === 'video' ? 'فیلم / سریال' : 'موسیقی / پادکست' },
        { label: 'سال انتشار', value: toFa(item.year) },
        { label: 'مدت زمان', value: toFa(item.durationLabel || item.fileSizeLabel) },
        { label: 'منبع رایگان', value: `${source.label} · ${source.accessLabel}` },
      ],
    };
  };

  const works = scored.slice(0, 8).map((entry) => toWork(entry.item));
  return {
    video: works.filter((one) => one.kind === 'video').slice(0, MAX_PER_KIND),
    audio: works.filter((one) => one.kind === 'audio').slice(0, MAX_PER_KIND),
  };
}
