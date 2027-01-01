// Real playback for a suggested work.
//
// Every work the app offers has to play. The player asks the Petros AI API
// (https://aipetros.xyz/v1, model petros-auto) for a refined search line and
// any identifier it knows, then verifies every hint against the source itself
// and keeps only streams that exist: Dailymotion's own embed, the Internet
// Archive's embed and files, Deezer's preview for music and Wikimedia Commons
// for public domain film. A hint that fails verification is dropped, so a
// wrong answer from the model never becomes a dead player.

import { WorkItem, toWorkItem } from './petrosAiSearch';
import { apiFetch } from './loadingScreen';

export type StreamKind = 'archive' | 'dailymotion' | 'deezer' | 'commons' | 'youtube';

export interface PlayableStream {
  kind: StreamKind;
  /** Which element plays it: a video, an audio, or an embed. */
  media: 'video' | 'audio' | 'embed';
  /** The file URL for a direct stream, or the embed URL. */
  url: string;
  label: string;
  /** The Internet Archive item the stream belongs to, when there is one. */
  identifier?: string;
  /** The page of this stream on its own source, for a player that will not embed. */
  link?: string;
  /** The picture quality this option plays at, when the source tells us. */
  quality?: string;
  /** The same quality as a number of lines, for sorting the best first. */
  height?: number;
}

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const HINT_TIMEOUT_MS = 6000;
const LOOKUP_TIMEOUT_MS = 8000;
const CACHE_KEY = 'petros-art.streams.v8';
const CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000;

function withTimeout(timeoutMs: number): { signal?: AbortSignal; done: () => void } {
  if (typeof AbortController !== 'function') return { signal: undefined, done: () => {} };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, done: () => window.clearTimeout(timer) };
}

// ------------------------------------------------------------ title matching
// A candidate only counts when it carries the work's own title: the Archive's
// search matches any word of a title, so without this the film "Inception"
// opened a news clip about sanction "inception".

const SMALL_WORDS = new Set([
  'the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'de', 'la', 'le', 'el', 'los', 'las', 'y',
]);

function tokens(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .split(' ')
    .filter((one) => one.length > 1);
}

function coreTokens(text: string): string[] {
  const all = tokens(text);
  const core = all.filter((one) => !SMALL_WORDS.has(one));
  return core.length ? core : all;
}

/**
 * 0..1: how well the candidate title is this work. Both sides are weighed — a
 * title that carries the work's words among many others ("Cutting Through The
 * Matrix", "The Matrix Reloaded") scores below the work's own title.
 */
function titleScore(want: string, got: string): number {
  const clean = (text: string): string[] =>
    coreTokens(text).filter((one) => !/^\d{4}$/.test(one) && one.length > 1);
  const wanted = clean(want);
  if (!wanted.length) return 0;
  const have = clean(got);
  if (!have.length) return 0;
  const haveSet = new Set(have);
  const hit = wanted.filter(
    (one) => haveSet.has(one) || have.some((other) => one.length >= 4 && other.startsWith(one))
  ).length;
  if (!hit) return 0;
  const recall = hit / wanted.length;
  const precision = hit / have.length;
  return (2 * precision * recall) / (precision + recall);
}

/** Words that mark a clip around the work rather than the work itself. */
const SIDE_PIECE = /\b(trailer|teaser|clip|interview|review|reaction|commentary|behind the scenes|making of|gameplay|recap|ending explained)\b/i;
/** Hashtags and long identifier-like tokens: a clip, not the work. */
const CLIP_MARK = /#|\b[A-Za-z0-9]{8,}\b/;

// ------------------------------------------------------------- exact identity
// A source may only be played when its title names this very work. An upload
// called "Lax Inception" is not the film "Inception", and "The Matrix Reloaded"
// is another film, so neither may ever be played in its place.

/** Words that sit beside a title without naming another work. */
const NEUTRAL = new Set([
  'the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'for', 'with', 'de', 'la', 'le', 'el', 'los', 'las', 'y',
  'official', 'officiel', 'oficial', 'trailer', 'trailers', 'teaser', 'teasers', 'full', 'movie', 'movies',
  'film', 'films', 'video', 'videos', 'clip', 'clips', 'hd', 'hq', '4k', '8k', '1080p', '720p', '2160p', '480p',
  '360p', 'remaster', 'remastered', 'remasterizado', 'version', 'versi', 'original', 'complete', 'ep', 'episode',
  'season', 's', 'music', 'audio', 'lyric', 'lyrics', 'letra', 'sub', 'subtitulado', 'subtitled', 'espanol',
  'spanish', 'english', 'eng', 'vo', 'vf', 'vostfr', 'live', 'concert', 'show', 'track', 'album', 'song',
  'soundtrack', 'ost', 'edit', 'mix', 'mv', 'hdr', 'x264', 'x265', 'hevc', 'aac', 'mp4', 'webm', 'ogv', 'ogg',
  'avi', 'mkv', 'file', 'web', 'rip', 'webrip', 'bluray', 'brrip', 'quality', 'stereo', 'mono',
]);

/** The words of a title that name the work itself: no small word, year or upload word. */
function distinctive(text: string): string[] {
  return tokens(text).filter((one) => {
    if (NEUTRAL.has(one)) return false;
    if (/^\d{4}$/.test(one)) return false;
    return true;
  });
}

/**
 * True when the candidate is this very work: every word of its title is there
 * and the candidate adds no other subject. A song may carry its artist's name
 * beside the title, so it is allowed that one name; anything else means the
 * player would be playing the wrong thing.
 */
export function isExactWork(want: string, got: string, allowExtra = 0): boolean {
  const wanted = distinctive(want).length ? distinctive(want) : tokens(want);
  if (!wanted.length) return false;
  const have = tokens(got);
  if (!have.length) return false;
  const haveSet = new Set(have);
  // Every word of the title has to be there as it is: "Darkness" is not "Dark".
  if (!wanted.every((one) => haveSet.has(one))) return false;
  const extra = distinctive(got).filter((one) => !wanted.includes(one));
  return extra.length <= allowExtra;
}

function allowExtraFor(wantVideo: boolean): number {
  // A song is usually listed with its artist beside it; a film is its own title.
  return wantVideo ? 0 : 2;
}

function durationSecOf(work: WorkItem): number {
  const label = String(work.durationLabel || '').toLowerCase();
  const hours = Number(label.match(/(\d+)\s*h/)?.[1] || 0);
  const minutes = Number(label.match(/(\d+)\s*m(?:in)?/)?.[1] || 0);
  const clock = label.match(/(\d+):(\d{2})/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  return hours * 3600 + minutes * 60;
}

/** How sure we are that a candidate is the work itself, and how well it looks. */
function candidateScore(
  work: WorkItem,
  title: string,
  seconds: number,
  wantVideo: boolean,
  height = 0,
  views = 0
): number {
  const similarity = titleScore(work.title, title);
  // The work's own title, nothing more, is always the best match.
  let score = similarity + (similarity >= 0.98 ? 0.12 : 0);
  if (CLIP_MARK.test(title)) score -= 0.15;
  if (SIDE_PIECE.test(title)) score -= wantVideo ? 0.18 : 0.05;
  const wanted = durationSecOf(work);
  if (wantVideo && wanted > 600 && seconds > 60) {
    const fit = 1 - Math.min(1, Math.abs(seconds - wanted) / Math.max(wanted, 600));
    score += fit * 0.35;
  } else if (wantVideo && seconds > 300) {
    // With no length to compare against, a long upload beats a short clip.
    score += Math.min(0.2, seconds / 9000);
  }
  // A few seconds of a film is a clip, never the film.
  if (wantVideo && seconds > 0 && seconds < 180) score -= 0.12;
  if (!wantVideo && seconds > 60) score += 0.15;
  // Better picture first, then what other people actually watched.
  if (wantVideo) score += qualityBonus(height);
  if (views > 0) score += Math.min(0.06, Math.log10(views + 1) / 100);
  return score;
}

/** How much a better picture is worth when two sources carry the same work. */
function qualityBonus(height: number): number {
  if (height >= 2160) return 0.3;
  if (height >= 1080) return 0.26;
  if (height >= 720) return 0.2;
  if (height >= 480) return 0.12;
  if (height >= 360) return 0.05;
  return 0;
}

// ------------------------------------------------------------- the AI hints

interface Hints {
  query: string;
  archiveId: string;
  youtubeId: string;
}

async function aiHints(work: WorkItem): Promise<Hints> {
  const fallback: Hints = { query: work.title, archiveId: '', youtubeId: '' };
  if (typeof AbortController !== 'function') return fallback;
  const { signal, done } = withTimeout(HINT_TIMEOUT_MS);
  try {
    const response = await apiFetch(`${PETROS_V1}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.1,
        max_tokens: 180,
        stream: false,
        messages: [
          {
            role: 'system',
            content: [
              'You are the playback librarian of PETROS -ART.',
              'For the work given, reply with ONLY a JSON object: {"query": string, "archive_id": string, "youtube_id": string}.',
              'query: the exact search words (title plus artist, author or director) that find this work on Dailymotion, Deezer or the Internet Archive.',
              'archive_id: the Internet Archive item identifier, or "" when you are not certain of it.',
              'youtube_id: the 11-character YouTube video id, or "" when you are not certain of it.',
              'Never invent an identifier: an empty string is better than a guess. No links, nothing outside the JSON.',
            ].join(' '),
          },
          {
            role: 'user',
            content: `The work: "${work.title}" (${work.typeLabel}${work.year ? `, ${work.year}` : ''}${
              work.genre ? `, ${work.genre}` : ''
            }).`,
          },
        ],
      }),
      signal,
    });
    if (!response.ok) return fallback;
    const body = await response.json();
    const text = String(body?.choices?.[0]?.message?.content ?? '');
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return fallback;
    const parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const query = String(parsed.query ?? '').trim();
    const archiveId = String(parsed.archive_id ?? '').trim();
    const youtubeId = String(parsed.youtube_id ?? '').trim();
    return {
      query: query.length >= 2 ? query.slice(0, 120) : fallback.query,
      archiveId: /^[A-Za-z0-9._-]{2,80}$/.test(archiveId) ? archiveId : '',
      youtubeId: /^[A-Za-z0-9_-]{11}$/.test(youtubeId) ? youtubeId : '',
    };
  } catch {
    return fallback;
  } finally {
    done();
  }
}

// ---------------------------------------------------------- Internet Archive

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  mediatype?: string;
  item_size?: number;
  downloads?: number;
}

interface ArchiveFile {
  name?: string;
  format?: string;
  size?: string;
  height?: string | number;
  width?: string | number;
  length?: string;
}

const VIDEO_FORMATS = ['h.264', 'mpeg4', '512kb mpeg4', 'ogg video', 'webm', 'h.264 ia'];
const AUDIO_FORMATS = ['vbr mp3', 'mp3', 'ogg vorbis', 'flac', 'aac', '64kbps mp3'];

function formatScore(format: string, wantVideo: boolean): number {
  const key = String(format || '').trim().toLowerCase();
  const primary = wantVideo ? VIDEO_FORMATS : AUDIO_FORMATS;
  const index = primary.indexOf(key);
  if (index >= 0) return 100 - index;
  // A film whose only clean file is its soundtrack still plays, and a music
  // work never jumps to a video file.
  if (wantVideo) {
    const fallback = AUDIO_FORMATS.indexOf(key);
    if (fallback >= 0) return 50 - fallback;
  }
  if (wantVideo && /(mp4|webm|ogv|mov)$/i.test(key)) return 90;
  if (!wantVideo && /(mp3|ogg|m4a|aac|opus|flac)$/i.test(key)) return 90;
  return 0;
}

async function archiveSearch(title: string, wantVideo: boolean): Promise<ArchiveDoc[]> {
  const query = `${title}`.replace(/["\\]/g, ' ').trim();
  if (!query) return [];
  const params = new URLSearchParams();
  params.set('q', `title:("${query}") AND mediatype:(${wantVideo ? 'movies' : 'audio'})`);
  params.set('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'mediatype');
  params.append('fl[]', 'item_size');
  params.append('fl[]', 'downloads');
  params.set('rows', '20');
  params.set('page', '1');
  params.set('output', 'json');
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    return (docs as ArchiveDoc[])
      .filter((doc) => Number(doc?.item_size || 0) < 12_000_000_000)
      .slice(0, 12);
  } catch {
    return [];
  } finally {
    done();
  }
}

async function archiveFiles(identifier: string): Promise<{ title: string; files: ArchiveFile[] }> {
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal,
    });
    if (!response.ok) return { title: '', files: [] };
    const body = await response.json();
    return {
      title: String(body?.metadata?.title ?? ''),
      files: Array.isArray(body?.files) ? (body.files as ArchiveFile[]) : [],
    };
  } catch {
    return { title: '', files: [] };
  } finally {
    done();
  }
}

// How many lines of picture a file carry, when the record says so.
function heightOf(file: ArchiveFile): number {
  const height = Number(file?.height) || 0;
  if (height > 0) return height;
  const format = String(file?.format || '').toLowerCase();
  if (format.includes('1080')) return 1080;
  if (format.includes('720')) return 720;
  if (format.includes('480')) return 480;
  if (format.includes('512kb') || format.includes('mpeg4')) return 240;
  return 0;
}

function qualityLabel(height: number): string {
  if (!height) return '';
  if (height >= 2160) return '4K';
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  if (height >= 480) return '480p';
  return '360p';
}

interface DirectCandidate {
  url: string;
  height: number;
}

function directCandidates(files: ArchiveFile[], identifier: string, wantVideo: boolean): DirectCandidate[] {
  const ranked = files
    .map((file) => {
      const name = String(file?.name || '');
      if (!name || /\.(torrent|xml|zip|json|sfv|md5|srt|vtt)$/i.test(name)) return null;
      const score = formatScore(String(file?.format || ''), wantVideo);
      if (!score) return null;
      return { name, score, size: Number(file?.size) || 0, height: heightOf(file) };
    })
    .filter((one): one is { name: string; score: number; size: number; height: number } => Boolean(one))
    // The best picture first; among equals the smaller file starts playing sooner.
    .sort((a, b) => b.height - a.height || b.score - a.score || a.size - b.size)
    .slice(0, 3);
  return ranked.map((one) => ({
    url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(one.name)}`,
    height: one.height,
  }));
}

function archiveStreamsFor(
  identifier: string,
  itemTitle: string,
  files: ArchiveFile[],
  wantVideo: boolean
): PlayableStream[] {
  const playable = files.filter((file) => formatScore(String(file?.format || ''), wantVideo) > 0);
  if (!playable.length) return [];
  const label = `Internet Archive · ${itemTitle || identifier}`;
  const best = playable.reduce((top, file) => Math.max(top, heightOf(file)), 0);
  const streams: PlayableStream[] = [
    // The Archive's own embed player first: it seeks and starts on every
    // browser, without the file ever crossing origins.
    {
      kind: 'archive',
      media: 'embed',
      url: `https://archive.org/embed/${encodeURIComponent(identifier)}`,
      label,
      identifier,
      link: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      quality: best ? qualityLabel(best) : 'auto',
      height: best || undefined,
    },
  ];
  for (const candidate of directCandidates(files, identifier, wantVideo)) {
    const isVideo = /\.(mp4|webm|ogv|m4v|mov)$/i.test(candidate.url);
    streams.push({
      kind: 'archive',
      media: isVideo ? 'video' : 'audio',
      url: candidate.url,
      label,
      identifier,
      link: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      quality: qualityLabel(candidate.height) || undefined,
      height: candidate.height || undefined,
    });
  }
  return streams;
}

// --------------------------------------------------------------- Dailymotion

interface DailymotionItem {
  id?: string;
  title?: string;
  duration?: number;
  allow_embed?: boolean;
  height?: number;
  width?: number;
  views_total?: number;
}

async function dailymotionSearch(query: string): Promise<DailymotionItem[]> {
  const said = String(query || '').trim();
  if (!said) return [];
  const params = new URLSearchParams({
    search: said,
    fields: 'id,title,duration,allow_embed,height,width,views_total',
    limit: '12',
  });
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://api.dailymotion.com/videos?${params.toString()}`, { signal });
    if (!response.ok) return [];
    const body = await response.json();
    return Array.isArray(body?.list) ? (body.list as DailymotionItem[]) : [];
  } catch {
    return [];
  } finally {
    done();
  }
}

function pickVideo(
  items: DailymotionItem[],
  work: WorkItem,
  wantVideo: boolean
): { item: DailymotionItem; score: number } | null {
  let best: { item: DailymotionItem; score: number } | null = null;
  for (const item of items) {
    const id = String(item?.id || '').trim();
    const title = String(item?.title || '').trim();
    if (!/^[A-Za-z0-9]{4,20}$/.test(id) || !title) continue;
    // A video the uploader does not allow to be embedded would show a dead frame.
    if (item?.allow_embed === false) continue;
    // Only an upload whose title names this very work may be played.
    if (!isExactWork(work.title, title, allowExtraFor(wantVideo))) continue;
    const score = candidateScore(
      work,
      title,
      Number(item?.duration) || 0,
      wantVideo,
      Number(item?.height) || 0,
      Number(item?.views_total) || 0
    );
    if (score < 0.5) continue;
    if (!best || score > best.score) best = { item, score };
  }
  return best;
}

// -------------------------------------------------------------------- Deezer
// Deezer's search answers JSONP, which a phone browser can read where a plain
// cross-origin request is refused. Its 30-second preview is a real MP3 of the
// exact track, so a song always starts.

function jsonp<T>(url: string, timeoutMs = 6000): Promise<T | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const name = `__petrosJsonp${Math.floor(Math.random() * 1e9)}`;
    const script = document.createElement('script');
    let settled = false;
    const finish = (value: T | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        delete (window as unknown as Record<string, unknown>)[name];
      } catch {
        /* the callback is gone with the script */
      }
      script.remove();
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    (window as unknown as Record<string, unknown>)[name] = (data: T) => finish(data);
    script.onerror = () => finish(null);
    script.src = url.replace('CALLBACK', encodeURIComponent(name));
    document.head.appendChild(script);
  });
}

interface DeezerTrack {
  title?: string;
  duration?: number;
  preview?: string;
  artist?: { name?: string };
}

async function deezerStream(query: string, work: WorkItem): Promise<PlayableStream[]> {
  const said = String(query || '').trim();
  if (!said) return [];
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(said)}&limit=8&output=jsonp&callback=CALLBACK`;
  const body = await jsonp<{ data?: DeezerTrack[] }>(url);
  const tracks = Array.isArray(body?.data) ? body.data : [];
  for (const track of tracks) {
    const preview = String(track?.preview || '').trim();
    const title = `${String(track?.title || '')} ${String(track?.artist?.name || '')}`.trim();
    if (!/^https:\/\//.test(preview) || !title) continue;
    // The track has to be this work; the artist's name may sit beside it.
    if (!isExactWork(work.title, title, 2)) continue;
    return [
      {
        kind: 'deezer',
        media: 'audio',
        url: preview,
        label: `Deezer 30-second preview · ${title}`,
        quality: '30s preview',
      },
    ];
  }
  return [];
}

// ---------------------------------------------------------- Wikimedia Commons

interface CommonsPage {
  title?: string;
  imageinfo?: { url?: string; mime?: string }[];
}

async function commonsStreams(work: WorkItem): Promise<PlayableStream[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `${work.title} filetype:video`,
    gsrnamespace: '6',
    gsrlimit: '8',
    prop: 'imageinfo',
    iiprop: 'url|mime',
    format: 'json',
    origin: '*',
  });
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, { signal });
    if (!response.ok) return [];
    const body = await response.json();
    const pages = Object.values((body?.query?.pages || {}) as Record<string, CommonsPage>);
    for (const page of pages) {
      const title = String(page?.title || '');
      const info = page?.imageinfo?.[0];
      const url = String(info?.url || '');
      const mime = String(info?.mime || '');
      if (!/^https:\/\//.test(url) || !/^video\/(webm|mp4|ogg)/.test(mime)) continue;
      if (!isExactWork(work.title, title, 0)) continue;
      return [
        {
          kind: 'commons',
          media: 'video',
          url,
          label: `Wikimedia Commons · ${title.replace(/^File:/, '')}`,
          link: url,
        },
      ];
    }
    return [];
  } catch {
    return [];
  } finally {
    done();
  }
}

// ------------------------------------------------------------------- YouTube

async function youtubeStream(id: string, work: WorkItem): Promise<PlayableStream[]> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return [];
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${id}`
      )}&format=json`,
      { signal }
    );
    if (!response.ok) return [];
    const body = await response.json();
    const title = String(body?.title || '');
    const author = String(body?.author_name || '');
    if (!isExactWork(work.title, title, 1) && !isExactWork(work.title, author, 1)) return [];
    return [
      {
        kind: 'youtube',
        media: 'embed',
        url: `https://www.youtube.com/embed/${id}?playsinline=1&rel=0`,
        label: `YouTube · ${title || work.title}`,
        link: `https://www.youtube.com/watch?v=${id}`,
      },
    ];
  } catch {
    return [];
  } finally {
    done();
  }
}

// --------------------------------------------------------------------- cache
// A work that played once opens at once next time; the preview links of Deezer
// expire, so only the stable sources are kept.

function readCache(workId: string): PlayableStream[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, { at: number; streams: PlayableStream[] }>;
    const entry = parsed?.[workId];
    if (!entry || !Array.isArray(entry.streams)) return [];
    if (Date.now() - Number(entry.at || 0) > CACHE_TTL_MS) return [];
    return entry.streams.filter((one) => one && one.kind !== 'deezer');
  } catch {
    return [];
  }
}

function writeCache(workId: string, streams: PlayableStream[]): void {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, { at: number; streams: PlayableStream[] }>) : {};
    const kept = Object.entries(parsed)
      .filter(([, value]) => value && Date.now() - Number(value.at || 0) <= CACHE_TTL_MS)
      .sort((a, b) => Number(b[1].at) - Number(a[1].at))
      .slice(0, 80);
    const next: Record<string, { at: number; streams: PlayableStream[] }> = Object.fromEntries(kept);
    next[workId] = { at: Date.now(), streams: streams.filter((one) => one.kind !== 'deezer').slice(0, 8) };
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    /* the device store is full: the player still uses what it resolved */
  }
}

// ---------------------------------------------------------------- public API

interface ArchivePick {
  identifier: string;
  title: string;
  streams: PlayableStream[];
  score: number;
}

/**
 * The Internet Archive item that really is this work: the title has to match,
 * a clip or a hashtag is worth less, and the item must hold a playable file.
 */
async function archivePick(work: WorkItem, query?: string): Promise<ArchivePick | null> {
  const said = String(query || work.title || '').trim();
  if (!said) return null;
  const wantVideo = work.kind === 'video';
  const extra = allowExtraFor(wantVideo);
  const docs = await archiveSearch(said, wantVideo);
  const ranked = docs
    // An item whose title names another subject is never this work.
    .filter((doc) => isExactWork(work.title, String(doc?.title || ''), extra))
    .map((doc) => {
      const title = String(doc?.title || '');
      const similarity = titleScore(work.title, title);
      let score = similarity + (similarity >= 0.98 ? 0.12 : 0);
      if (CLIP_MARK.test(title)) score -= 0.15;
      if (SIDE_PIECE.test(title)) score -= 0.1;
      score += Math.min(0.12, Math.log10(Number(doc?.downloads || 0) + 1) / 12);
      return { doc, score };
    })
    .filter((one) => one.score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  for (const entry of ranked) {
    const identifier = String(entry.doc?.identifier || '').trim();
    if (!identifier) continue;
    const meta = await archiveFiles(identifier);
    const title = meta.title || String(entry.doc?.title || identifier);
    // The record's own title has to be this work too, not only the search hit.
    if (meta.title && !isExactWork(work.title, meta.title, extra)) continue;
    const streams = archiveStreamsFor(identifier, title, meta.files, wantVideo);
    if (!streams.length) continue;
    const bestHeight = streams.reduce((top, one) => Math.max(top, one.height || 0), 0);
    return {
      identifier,
      title,
      streams,
      score: entry.score + (wantVideo ? qualityBonus(bestHeight) : 0),
    };
  }
  return null;
}

/** The best Internet Archive item for a work, so subtitles can be found on it. */
export async function findArchiveItem(work: WorkItem): Promise<{ identifier: string; title: string } | null> {
  const pick = await archivePick(work);
  return pick ? { identifier: pick.identifier, title: pick.title } : null;
}

/** The Archive's newest live concert recordings, for the home's Live Now row. */
export async function liveNow(limit = 4): Promise<WorkItem[]> {
  const params = new URLSearchParams({
    q: 'mediatype:(etree)',
    'fl[]': 'identifier',
    'sort[]': 'addeddate desc',
    rows: '16',
    output: 'json',
  });
  params.append('fl[]', 'title');
  params.append('fl[]', 'date');
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    const works: WorkItem[] = [];
    const seen = new Set<string>();
    for (const doc of docs as { identifier?: string; title?: string; date?: string }[]) {
      const title = String(doc?.title || '').trim();
      const identifier = String(doc?.identifier || '').trim();
      if (!title || !identifier || seen.has(title.toLowerCase())) continue;
      seen.add(title.toLowerCase());
      const year = Number(String(doc?.date || '').slice(0, 4));
      const work = toWorkItem(
        {
          title,
          type: 'dj',
          year: year > 1900 ? year : undefined,
          genre: 'live concert',
          source: 'archive',
          reason: 'A live recording kept on the Internet Archive.',
        },
        'audio',
        works.length
      );
      if (work) works.push(work);
      if (works.length >= limit) break;
    }
    return works;
  } catch {
    return [];
  } finally {
    done();
  }
}

/** Fresh, playable films the Archive took in lately, for the home's new row. */
export async function freshNow(limit = 6): Promise<WorkItem[]> {
  const params = new URLSearchParams({
    q: 'mediatype:(movies) AND downloads:[200 TO *]',
    'fl[]': 'identifier',
    'sort[]': 'addeddate desc',
    rows: '20',
    output: 'json',
  });
  params.append('fl[]', 'title');
  params.append('fl[]', 'year');
  const { signal, done } = withTimeout(LOOKUP_TIMEOUT_MS);
  try {
    const response = await apiFetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    const works: WorkItem[] = [];
    const seen = new Set<string>();
    const pool = (docs as { identifier?: string; title?: string; year?: string | number }[])
      .map((doc) => ({
        title: String(doc?.title || '').trim(),
        identifier: String(doc?.identifier || '').trim(),
        year: Number(doc?.year),
      }))
      .filter((one) => {
        if (!one.title || !one.identifier) return false;
        const key = one.title.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    // A few records are checked at a time, so the row fills in seconds.
    const CHUNK = 4;
    for (let at = 0; at < pool.length && works.length < limit; at += CHUNK) {
      const chunk = pool.slice(at, at + CHUNK);
      const answers = await Promise.all(
        chunk.map(async (one) => {
          const meta = await archiveFiles(one.identifier);
          const playable = archiveStreamsFor(one.identifier, meta.title || one.title, meta.files, true).length > 0;
          return playable ? one : null;
        })
      );
      for (const answer of answers) {
        if (!answer || works.length >= limit) continue;
        const work = toWorkItem(
          {
            title: answer.title,
            type: 'film',
            year: Number.isFinite(answer.year) && answer.year > 1890 ? answer.year : undefined,
            genre: 'film',
            source: 'archive',
            reason: 'Newly added to the Internet Archive, free to play.',
          },
          'video',
          works.length
        );
        if (work) works.push(work);
      }
    }
    return works;
  } catch {
    return [];
  } finally {
    done();
  }
}

/**
 * The streams to try for a work, in order, each one verified against its
 * source. Nothing unplayable is ever returned: the caller may offer the first
 * one at once.
 */
async function resolveStreams(work: WorkItem, fast = false): Promise<PlayableStream[]> {
  if (!work || !String(work.title || '').trim()) return [];
  const wantVideo = work.kind === 'video';
  const musicRoom = !wantVideo && !/podcast|audiobook/i.test(work.typeLabel);
  const cached = readCache(work.id);
  // A quick check — the one a list runs before showing a work — trusts what is
  // already known and asks the AI nothing, so it answers in a second or two.
  if (fast && cached.length) return cached;
  const hints: Hints = fast
    ? { query: work.title, archiveId: '', youtubeId: '' }
    : await Promise.race([
        aiHints(work),
        new Promise<Hints>((resolve) =>
          window.setTimeout(
            () => resolve({ query: work.title, archiveId: '', youtubeId: '' }),
            2500
          )
        ),
      ]);
  const query = String(hints.query || work.title || '').trim();

  const [archive, video, commons, deezer, youtube] = await Promise.all([
    (async (): Promise<ArchivePick | null> => {
      if (hints.archiveId) {
        const meta = await archiveFiles(hints.archiveId);
        // The AI's own suggestion is checked the same way: its title must be
        // this work, never something it only talks about.
        if (
          meta.files.length &&
          meta.title &&
          isExactWork(work.title, meta.title, allowExtraFor(wantVideo))
        ) {
          const streams = archiveStreamsFor(hints.archiveId, meta.title || work.title, meta.files, wantVideo);
          if (streams.length) {
            return {
              identifier: hints.archiveId,
              title: meta.title || work.title,
              streams,
              score: titleScore(work.title, meta.title || work.title),
            };
          }
        }
      }
      const picked = await archivePick(work, query);
      if (picked) return picked;
      if (query.toLowerCase() !== work.title.toLowerCase()) return archivePick(work, work.title);
      return null;
    })(),
    (async (): Promise<{ streams: PlayableStream[]; score: number }> => {
      const items = await dailymotionSearch(query);
      const picked = pickVideo(items, work, wantVideo);
      const id = String(picked?.item?.id || '').trim();
      if (!id) return { streams: [], score: 0 };
      return {
        score: picked?.score || 0,
        streams: [
          {
            kind: 'dailymotion',
            media: 'embed',
            url: `https://www.dailymotion.com/embed/video/${id}`,
            label: `Dailymotion · ${String(picked?.item?.title || work.title)}`,
            link: `https://www.dailymotion.com/video/${id}`,
            quality: qualityLabel(Number(picked?.item?.height) || 0) || 'auto',
            height: Number(picked?.item?.height) || undefined,
          },
        ],
      };
    })(),
    wantVideo ? commonsStreams(work) : Promise.resolve([] as PlayableStream[]),
    musicRoom ? deezerStream(query, work) : Promise.resolve([] as PlayableStream[]),
    hints.youtubeId ? youtubeStream(hints.youtubeId, work) : Promise.resolve([] as PlayableStream[]),
  ]);

  // The groups are ordered by how surely they are this work; inside a group
  // the best picture comes first, and every option stays on the page.
  const byQuality = (list: PlayableStream[]): PlayableStream[] =>
    [...list].sort((a, b) => (b.height || 0) - (a.height || 0));
  const groups: { rank: number; streams: PlayableStream[] }[] = [];
  const archiveStreams = archive?.streams || [];
  const archiveSure = archive ? archive.score : 0;
  const videoSure = video.score;
  if (wantVideo) {
    groups.push({ rank: videoSure, streams: byQuality(video.streams) });
    groups.push({ rank: archiveSure, streams: byQuality(archiveStreams.slice(0, 4)) });
    groups.push({ rank: 0.4, streams: byQuality(commons) });
    groups.push({ rank: 0.3, streams: byQuality(youtube) });
  } else {
    // Music and podcasts play their whole length first; the 30-second Deezer
    // preview comes after the full recordings, and YouTube last.
    groups.push({ rank: archiveSure, streams: byQuality(archiveStreams.slice(0, 4)) });
    groups.push({ rank: videoSure, streams: byQuality(video.streams) });
    groups.push({ rank: 0.35, streams: byQuality(deezer) });
    groups.push({ rank: 0.3, streams: byQuality(youtube) });
  }
  const ordered = groups
    .filter((group) => group.streams.length)
    .sort((a, b) => b.rank - a.rank)
    .flatMap((group) => group.streams);

  // A native <video> or <audio> answers a tap at once; an embedded player can
  // only be started from inside its own frame on a phone. So the native
  // streams come first, best picture first, and the embeds follow.
  const native = ordered.filter((one) => one.media !== 'embed');
  const embeds = ordered.filter((one) => one.media === 'embed');
  const ranked = [
    ...native.sort((a, b) => (b.height || 0) - (a.height || 0)),
    ...embeds.sort((a, b) => (b.height || 0) - (a.height || 0)),
  ];

  // The surest match of this visit plays first; a source kept from an earlier
  // visit follows as a fallback, so going back to a work is still quick.
  const merged: PlayableStream[] = [];
  const seen = new Set<string>();
  for (const one of [...ranked, ...cached]) {
    if (!one || !one.url || seen.has(one.url)) continue;
    seen.add(one.url);
    merged.push(one);
  }
  if (merged.length) writeCache(work.id, merged);
  return merged;
}

// One resolution per work at a time: the search warms the best pick while the
// work page asks for it, and both get the same answer.
const inFlight = new Map<string, Promise<PlayableStream[]>>();

export function findStreams(work: WorkItem, fast = false): Promise<PlayableStream[]> {
  const key = work?.id || String(work?.title || '');
  const running = inFlight.get(key);
  if (running) return running;
  const job = resolveStreams(work, fast).catch(() => [] as PlayableStream[]);
  inFlight.set(key, job);
  void job.finally(() => {
    inFlight.delete(key);
  });
  return job;
}

/**
 * The works of a list that really play. Each one is looked up on the free
 * sources and kept only when a stream answers, so a list never shows a work
 * that would open onto nothing. The first few are checked at a time.
 */
export async function playableOnly(works: WorkItem[], limit = 12): Promise<WorkItem[]> {
  const list = (Array.isArray(works) ? works : []).slice(0, 24);
  const keep: WorkItem[] = [];
  const CHUNK = 6;
  for (let at = 0; at < list.length && keep.length < limit; at += CHUNK) {
    const chunk = list.slice(at, at + CHUNK);
    const answers = await Promise.all(chunk.map((one) => findStreams(one, true)));
    chunk.forEach((one, index) => {
      if (answers[index].length && keep.length < limit) keep.push(one);
    });
  }
  return keep;
}

/** Resolves in the background while a work page opens, so Play answers at once. */
export function warmStreams(work: WorkItem): void {
  const cached = readCache(work.id);
  if (cached.length) return;
  void findStreams(work);
}
