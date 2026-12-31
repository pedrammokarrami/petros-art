// Subtitles for the player, in every language.
//
// A work's captions come from the Internet Archive item the player already
// found (.srt or .vtt files are listed in the item's metadata). Each cue is
// translated by the Petros AI API (https://aipetros.xyz/v1, model petros-auto)
// into the language the reader picks, and everything — the source cues and the
// translation — is kept on the device, so the same work in the same language
// opens with subtitles at once and works without a network.

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const MEMORY_KEY = 'petros-art.subtitles.v1';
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
    const response = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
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
    const response = await fetch(`${PETROS_V1}/chat/completions`, {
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
    const response = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
    if (!response.ok) return [];
    const body = await response.json();
    files = Array.isArray(body?.files) ? body.files : [];
  } catch {
    return [];
  }

  const captions = files
    .map((file) => String(file?.name || ''))
    .filter((name) => /\.(srt|vtt)$/i.test(name));
  if (!captions.length) return [];
  const preferred =
    captions.find((name) => /(^|[._-])(en|eng|english)([._-]|$)/i.test(name)) || captions[0];

  try {
    const response = await fetch(
      `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(preferred)}`
    );
    if (!response.ok) return [];
    return parseCaptions(await response.text());
  } catch {
    return [];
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
    const response = await fetch(`${PETROS_V1}/chat/completions`, {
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
 * already, otherwise from the Archive captions translated by the Petros AI.
 */
export async function subtitlesFor(
  workId: string,
  identifier: string,
  language: { code: string; name: string },
  onProgress?: (done: number, total: number) => void,
  title: string = ''
): Promise<{ cues: Cue[]; fromMemory: boolean }> {
  const remembered = loadCues(workId, language.code);
  if (remembered) return { cues: remembered, fromMemory: true };

  let source = loadCues(workId, 'source');
  if (!source) {
    source = await fetchArchiveCaptions(identifier);
    if (!source.length && title) source = await captionsByTitle(title);
    if (source.length) saveCues(workId, 'source', source);
  }
  if (!source.length) return { cues: [], fromMemory: false };

  if (language.code === 'source') return { cues: source, fromMemory: true };
  const translated = await translateCues(source, language, onProgress);
  saveCues(workId, language.code, translated);
  return { cues: translated, fromMemory: false };
}
