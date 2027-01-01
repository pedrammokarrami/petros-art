// Subtitles for the player, in every language.
//
// A work's captions come from wherever it really has them: the Internet Archive
// item the player already found (.srt, .vtt or .lrc files are listed in the
// item's metadata), another Archive caption file with the same title, the
// YouTube caption track when the player is a YouTube one, or — for a song — its
// own synced lyrics. Each cue is translated by the Petros AI API
// (https://aipetros.xyz/v1, model petros-auto) into the language the reader
// picks, and everything — the source cues, the translation and the sync offset
// of the work — is kept on the device, so the same work in the same language
// opens with subtitles at once and works without a network.

import { isExactWork } from './archivePlay';
import { apiFetch } from './loadingScreen';

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const MEMORY_KEY = 'petros-art.subtitles.v1';
const SYNC_KEY = 'petros-art.subtitleSync.v1';
const BATCH_SIZE = 24;
const MAX_CUES = 800;
const REQUEST_TIMEOUT_MS = 45000;

export interface Cue {
  start: number;
  end: number;
  text: string;
  translated?: string;
}

interface MemoryEntry {
  at: number;
  cues: Cue[];
}

type Memory = Record<string, MemoryEntry>;

function timeToSeconds(stamp: string): number {
  const clean = String(stamp || '').trim().replace(',', '.');
  const parts = clean.split(':').map((part) => Number(part));
  if (!parts.length || parts.some((value) => Number.isNaN(value))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0];
}

/** Reads both SubRip (.srt) and WebVTT (.vtt) into timed cues. */
export function parseCaptions(raw: string): Cue[] {
  const source = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const lines = source.split('\n');
  const cues: Cue[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    const timing = /^((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})/.exec(
      line
    );
    if (!timing) {
      index += 1;
      continue;
    }
    const start = timeToSeconds(timing[1]);
    const end = timeToSeconds(timing[2]);
    index += 1;
    const text: string[] = [];
    while (index < lines.length && lines[index].trim() !== '') {
      const row = lines[index].trim();
      if (!/^\d+$/.test(row) || text.length) text.push(row.replace(/<[^>]+>/g, ''));
      index += 1;
    }
    const joined = text.join(' ').replace(/\s+/g, ' ').trim();
    if (joined && end > start) cues.push({ start, end, text: joined });
    if (cues.length >= MAX_CUES) break;
  }

  return cues;
}

/** Reads an LRC lyric file ([mm:ss.xx] line) into timed cues, one line after another. */
export function parseLrc(raw: string): Cue[] {
  const source = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const stamped: { at: number; text: string }[] = [];
  const STAMP = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/;

  for (const row of source.split('\n')) {
    // [ar:Artist] and [offset:120] carry no words of their own.
    const text = row
      .replace(/\[[a-z]{1,6}:[^\]]*\]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    const stamps = row.match(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g) || [];
    for (const stamp of stamps) {
      const parts = STAMP.exec(stamp);
      if (!parts) continue;
      const minutes = Number(parts[1]);
      const seconds = Number(parts[2]);
      const fraction = parts[3] ? Number(`0.${parts[3].padEnd(3, '0').slice(0, 3)}`) : 0;
      stamped.push({ at: minutes * 60 + seconds + fraction, text });
    }
  }

  stamped.sort((a, b) => a.at - b.at);
  const cues: Cue[] = [];
  for (let i = 0; i < stamped.length && cues.length < MAX_CUES; i += 1) {
    const now = stamped[i];
    const next = stamped[i + 1];
    const previous = cues[cues.length - 1];
    if (previous && previous.text === now.text) continue;
    const end = next ? Math.max(now.at + 0.9, next.at) : now.at + 4;
    if (end > now.at) cues.push({ start: now.at, end, text: now.text });
  }

  return cues;
}

/** Plain lyrics without timestamps, spread evenly across the track so they still follow the sound. */
function spreadLines(raw: string, durationSec: number): Cue[] {
  const lines = String(raw || '')
    .split('\n')
    .map((line) => line.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 160);
  if (lines.length < 2 || !(durationSec > 8)) return [];
  const each = (durationSec - 2) / lines.length;
  return lines.map((line, i) => ({
    start: Number((i * each).toFixed(2)),
    end: Number(((i + 1) * each).toFixed(2)),
    text: line,
  }));
}

function readMemory(): Memory {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Memory) : {};
  } catch {
    return {};
  }
}

function writeMemory(memory: Memory): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // The device store is full: drop the oldest half and try once more.
    try {
      const entries = Object.entries(memory).sort((a, b) => a[1].at - b[1].at);
      const kept = Object.fromEntries(entries.slice(Math.floor(entries.length / 2)));
      localStorage.setItem(MEMORY_KEY, JSON.stringify(kept));
    } catch {
      /* a private page keeps the subtitles for this visit only */
    }
  }
}

export function memoryKey(workId: string, lang: string): string {
  return `${workId}::${lang}`;
}

export function loadCues(workId: string, lang: string): Cue[] | null {
  const entry = readMemory()[memoryKey(workId, lang)];
  return entry && Array.isArray(entry.cues) && entry.cues.length ? entry.cues : null;
}

export function saveCues(workId: string, lang: string, cues: Cue[]): void {
  const memory = readMemory();
  memory[memoryKey(workId, lang)] = { at: Date.now(), cues: cues.slice(0, MAX_CUES) };
  writeMemory(memory);
}

// Another Archive item of the same work that carries a caption file.
async function captionsByTitle(title: string): Promise<Cue[]> {
  const said = String(title || '').replace(/"/g, ' ').trim();
  if (!said) return [];
  const params = new URLSearchParams();
  params.set(
    'q',
    `title:("${said}") AND (format:(SubRip) OR format:(WebVTT) OR format:(SubViewer) OR mediatype:(movies))`
  );
  params.set('fl[]', 'identifier');
  params.set('rows', '5');
  params.set('output', 'json');
  try {
    const response = await apiFetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    for (const doc of docs.slice(0, 5)) {
      const identifier = String((doc as { identifier?: string })?.identifier || '').trim();
      if (!identifier) continue;
      const cues = await fetchArchiveCaptions(identifier);
      if (cues.length) return cues;
    }
  } catch {
    /* nothing readable this time */
  }
  return [];
}

export function rememberedLanguages(workId: string): string[] {
  const prefix = `${workId}::`;
  return Object.keys(readMemory())
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
}

/** Every subtitle language that is already saved on this device. */
export function savedSubtitleLanguages(): string[] {
  const languages = new Set<string>();
  for (const key of Object.keys(readMemory())) {
    const lang = key.split('::')[1];
    if (lang && lang !== 'source') languages.add(lang);
  }
  return Array.from(languages);
}

// ------------------------------------------------------------ the style studio
// How the subtitles look and where they sit, kept on the device like the cues.

export interface SubtitleStyle {
  size: 'sm' | 'md' | 'lg';
  colour: string;
  background: 'none' | 'shade' | 'box';
  position: 'top' | 'middle' | 'bottom';
  delaySec: number;
  dual: boolean;
  secondLang: string;
}

const STYLE_KEY = 'petros-art.subtitleStyle.v1';

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  size: 'md',
  colour: '#ffffff',
  background: 'shade',
  position: 'bottom',
  delaySec: 0,
  dual: false,
  secondLang: 'en',
};

export function readSubtitleStyle(): SubtitleStyle {
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    if (!raw) return { ...DEFAULT_SUBTITLE_STYLE };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SUBTITLE_STYLE, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_SUBTITLE_STYLE };
  }
}

export function saveSubtitleStyle(style: SubtitleStyle): void {
  try {
    localStorage.setItem(STYLE_KEY, JSON.stringify(style));
  } catch {
    /* a private page keeps the style for this visit only */
  }
}

// Tap a line and Petros AI says what the idiom or word means.
export async function explainLine(line: string, languageName: string): Promise<string> {
  const said = String(line || '').trim();
  if (!said || typeof AbortController !== 'function') return '';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await apiFetch(`${PETROS_V1}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 240,
        stream: false,
        messages: [
          {
            role: 'system',
            content: `You explain a subtitle line to a learner of ${languageName}. In under 45 words, in English, say what it means and point out any idiom, slang or cultural reference it uses.`,
          },
          { role: 'user', content: said },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return '';
    const body = await response.json();
    return String(body?.choices?.[0]?.message?.content || '').trim();
  } catch {
    return '';
  } finally {
    window.clearTimeout(timer);
  }
}

// The subtitles of an Archive item, with the English (or first) caption file
// chosen when an item carries several.
export async function fetchArchiveCaptions(identifier: string): Promise<Cue[]> {
  const id = String(identifier || '').trim();
  if (!id) return [];
  let files: { name?: string }[] = [];
  try {
    const response = await apiFetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
    if (!response.ok) return [];
    const body = await response.json();
    files = Array.isArray(body?.files) ? body.files : [];
  } catch {
    return [];
  }

  const captions = files
    .map((file) => String(file?.name || ''))
    .filter((name) => /\.(srt|vtt|lrc)$/i.test(name));
  if (!captions.length) return [];
  const preferred =
    captions.find((name) => /(^|[._-])(en|eng|english)([._-]|$)/i.test(name)) || captions[0];

  try {
    const response = await apiFetch(
      `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(preferred)}`
    );
    if (!response.ok) return [];
    const text = await response.text();
    return /\.lrc$/i.test(preferred) ? parseLrc(text) : parseCaptions(text);
  } catch {
    return [];
  }
}

// The song's own synced lyrics from LRCLIB (open, needs no key, answers the
// browser directly). The title has to be this very song — the artist's name may
// sit beside it, as it does on the sources the player already trusts.
async function lyricsByTitle(
  title: string,
  artist: string,
  durationSec: number
): Promise<Cue[]> {
  const said = String(title || '').trim();
  if (!said) return [];
  const parts = said.split(/\s+[—–-]\s+/);
  const track = (parts[0] || said).trim();
  const artistName = [artist, parts.slice(1).join(' ')].filter(Boolean).join(' ').trim();
  if (!track) return [];

  const params = new URLSearchParams();
  if (artistName) {
    params.set('track_name', track);
    params.set('artist_name', artistName.slice(0, 60));
  } else {
    params.set('q', track);
  }

  try {
    const response = await apiFetch(`https://lrclib.net/api/search?${params.toString()}`);
    if (!response.ok) return [];
    const found = await response.json();
    if (!Array.isArray(found)) return [];

    const artistWords = artistName
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 2);

    const matches = (found as Array<Record<string, unknown>>).filter((hit) => {
      // The track's own title has to be this very song, and its artist has to be this one when known.
      const name = String(hit?.trackName || '').trim();
      if (!name || !isExactWork(track, name, 0)) return false;
      if (!artistWords.length) return true;
      const hitArtist = String(hit?.artistName || '').toLowerCase();
      return artistWords.some((word) => hitArtist.includes(word));
    });
    // A hit of about the same length is the recording this player is playing.
    if (durationSec > 0) {
      matches.sort((a, b) => {
        const da = Math.abs(Number(a?.duration || 0) - durationSec);
        const db = Math.abs(Number(b?.duration || 0) - durationSec);
        return da - db;
      });
    }

    for (const hit of matches.slice(0, 4)) {
      const synced = String(hit?.syncedLyrics || '');
      if (synced) {
        const cues = parseLrc(synced);
        if (cues.length) return cues;
      }
    }
    for (const hit of matches.slice(0, 4)) {
      const plain = String(hit?.plainLyrics || '');
      const length = Number(hit?.duration || 0) || durationSec;
      if (plain) {
        const cues = spreadLines(plain, length);
        if (cues.length) return cues;
      }
    }
  } catch {
    /* the lyrics source did not answer this time */
  }
  return [];
}

// A YouTube player's own caption track, so a film played there can still be
// read in another language. The list is asked first, then the best track.
async function fetchYoutubeCaptions(videoId: string): Promise<Cue[]> {
  const id = String(videoId || '').trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return [];
  try {
    const listResponse = await apiFetch(`https://www.youtube.com/api/timedtext?type=list&v=${id}`);
    if (!listResponse.ok) return [];
    const listXml = await listResponse.text();
    const rows = listXml.match(/<track\b[^>]*>/g) || [];
    if (!rows.length) return [];
    const tracks = rows.map((row) => ({
      lang: (/lang_code="([^"]+)"/.exec(row) || [])[1] || 'en',
      kind: (/kind="([^"]+)"/.exec(row) || [])[1] || '',
    }));
    const preferred =
      tracks.find((track) => /^en/i.test(track.lang) && !track.kind) ||
      tracks.find((track) => !track.kind) ||
      tracks[0];

    const params = new URLSearchParams({ v: id, lang: preferred.lang, fmt: 'json3' });
    if (preferred.kind) params.set('kind', preferred.kind);
    const response = await apiFetch(`https://www.youtube.com/api/timedtext?${params.toString()}`);
    if (!response.ok) return [];
    const body = await response.json();
    const events = Array.isArray(body?.events) ? body.events : [];
    const cues: Cue[] = [];
    for (const event of events) {
      const segs = Array.isArray(event?.segs) ? event.segs : [];
      const text = segs
        .map((seg: { utf8?: string }) => String(seg?.utf8 || ''))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      if (!text) continue;
      const start = Number(event?.tStartMs || 0) / 1000;
      const span = Number(event?.dDurationMs || 0) / 1000;
      if (!(span > 0)) continue;
      cues.push({ start, end: start + Math.max(0.8, span), text });
      if (cues.length >= MAX_CUES) break;
    }
    return cues;
  } catch {
    /* the caption track is not readable from here */
  }
  return [];
}

// Where a work's subtitles came from, so the page can say it plainly.
export type CaptionOrigin = 'memory' | 'captions' | 'lyrics' | 'youtube' | 'none';

export interface SubtitleSubject {
  /** The performer, when the work is a song. */
  artist?: string;
  /** How long the work runs, in seconds, when that is known. */
  durationSec?: number;
  /** The YouTube video id when the player is a YouTube embed. */
  youtubeId?: string;
  /** True for audio works: the song's lyrics are asked for before Archive captions. */
  preferLyrics?: boolean;
}

/** The captions or lyrics of a work, kept on the device once found. */
export async function sourceCuesFor(
  workId: string,
  identifier: string,
  title: string,
  subject: SubtitleSubject = {}
): Promise<{ cues: Cue[]; origin: CaptionOrigin }> {
  const cached = loadCues(workId, 'source');
  if (cached) return { cues: cached, origin: 'captions' };

  const keep = (cues: Cue[], origin: CaptionOrigin) => {
    saveCues(workId, 'source', cues);
    return { cues, origin };
  };

  const fromLyrics = async () =>
    title ? lyricsByTitle(title, subject.artist || '', subject.durationSec || 0) : [];
  const fromArchive = async () => {
    if (identifier) {
      const inItem = await fetchArchiveCaptions(identifier);
      if (inItem.length) return inItem;
    }
    return title ? captionsByTitle(title) : [];
  };

  if (subject.preferLyrics) {
    const lyrics = await fromLyrics();
    if (lyrics.length) return keep(lyrics, 'lyrics');
  }

  if (subject.youtubeId) {
    const youtube = await fetchYoutubeCaptions(subject.youtubeId);
    if (youtube.length) return keep(youtube, 'youtube');
  }

  const archive = await fromArchive();
  if (archive.length) return keep(archive, 'captions');

  if (!subject.preferLyrics) {
    const lyrics = await fromLyrics();
    if (lyrics.length) return keep(lyrics, 'lyrics');
  }

  return { cues: [], origin: 'none' };
}

// A subtitle offset is per work: the same film can need a nudge on one source
// and none on another. Kept on the device beside the cues.
function readSync(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function loadSyncOffset(workId: string): number {
  const value = Number(readSync()[workId]);
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}

export function saveSyncOffset(workId: string, sec: number): void {
  try {
    const all = readSync();
    if (!sec) delete all[workId];
    else all[workId] = Math.round(sec * 10) / 10;
    localStorage.setItem(SYNC_KEY, JSON.stringify(all));
  } catch {
    /* a private page keeps the offset for this visit only */
  }
}

function parseTranslations(raw: string): Record<string, string> {
  const source = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  const out: Record<string, string> = {};
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(source.slice(start, end + 1));
      if (parsed && typeof parsed === 'object') {
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value === 'string') out[String(key)] = value;
        }
        return out;
      }
    } catch {
      /* the answer was not clean JSON: the line parser below takes over */
    }
  }
  for (const row of source.split('\n')) {
    const match = /^\s*"?(\d+)"?\s*[:=]\s*["“]?(.*?)["”]?,?\s*$/.exec(row);
    if (match) out[match[1]] = match[2];
  }
  return out;
}

async function translateBatch(
  lines: string[],
  language: { code: string; name: string }
): Promise<string[]> {
  if (!lines.length) return [];
  if (typeof AbortController !== 'function') return lines;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await apiFetch(`${PETROS_V1}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        max_tokens: 1400,
        stream: false,
        messages: [
          {
            role: 'system',
            content: [
              `You translate film and audio subtitles into ${language.name} (${language.code}).`,
              'Keep the meaning, the tone and the speaker; keep every line short enough to read on a phone screen.',
              'Do not add notes, numbers or quotes you were not given.',
              'Reply with ONLY a JSON object whose keys are the line numbers as strings and whose values are the translated lines, covering every line you were given.',
            ].join(' '),
          },
          {
            role: 'user',
            content: lines.map((line, i) => `${i}: ${line}`).join('\n'),
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return lines;
    const body = await response.json();
    const text = String(body?.choices?.[0]?.message?.content ?? '');
    const parsed = parseTranslations(text);
    return lines.map((line, i) => {
      const value = parsed[String(i)];
      return value && value.trim() ? value.trim() : line;
    });
  } catch {
    return lines;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function translateCues(
  cues: Cue[],
  language: { code: string; name: string },
  onProgress?: (done: number, total: number) => void
): Promise<Cue[]> {
  const out = cues.map((cue) => ({ ...cue }));
  const total = out.length;
  onProgress?.(0, total);
  for (let index = 0; index < total; index += BATCH_SIZE) {
    const slice = out.slice(index, index + BATCH_SIZE);
    const translated = await translateBatch(
      slice.map((cue) => cue.text),
      language
    );
    slice.forEach((cue, i) => {
      cue.translated = translated[i] || cue.text;
    });
    onProgress?.(Math.min(index + BATCH_SIZE, total), total);
  }
  return out;
}

/**
 * The cues of a work in a language, from the device memory when they are there
 * already, otherwise from the work's own captions or lyrics, translated by the
 * Petros AI and kept on the device.
 */
export async function subtitlesFor(
  workId: string,
  identifier: string,
  language: { code: string; name: string },
  onProgress?: (done: number, total: number) => void,
  title: string = '',
  subject: SubtitleSubject = {}
): Promise<{ cues: Cue[]; fromMemory: boolean; origin: CaptionOrigin }> {
  const remembered = loadCues(workId, language.code);
  if (remembered) return { cues: remembered, fromMemory: true, origin: 'memory' };

  const found = await sourceCuesFor(workId, identifier, title, subject);
  const source = found.cues;
  if (!source.length) return { cues: [], fromMemory: false, origin: 'none' };

  if (language.code === 'source') return { cues: source, fromMemory: true, origin: found.origin };
  const translated = await translateCues(source, language, onProgress);
  saveCues(workId, language.code, translated);
  return { cues: translated, fromMemory: false, origin: found.origin };
}
