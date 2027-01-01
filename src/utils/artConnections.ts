// Art Connections and the Petros AI companion of the player.
//
// Both ask the Petros AI API (https://aipetros.xyz/v1, model petros-auto) about
// the work that is open, and both turn what comes back into works of the app,
// not paragraphs: a person becomes a chip that searches, a connected work
// becomes a card that opens its own page.

import { WorkKind } from '../data/fmhySources';
import { WorkItem, toWorkItem } from './petrosAiSearch';
import { apiFetch } from './loadingScreen';

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const CONNECTIONS_KEY = 'petros-art.connections.v1';
const REQUEST_TIMEOUT_MS = 30000;

export interface ConnectionPerson {
  name: string;
  role: string;
}

export interface Connections {
  people: ConnectionPerson[];
  music: WorkItem[];
  about: WorkItem[];
  inspired: WorkItem[];
}

export type CompanionMode = 'ask' | 'discover' | 'companion';

export interface CompanionReply {
  text: string;
  works: WorkItem[];
}

function workLine(work: WorkItem): string {
  return `"${work.title}" (${work.typeLabel}${work.year ? `, ${work.year}` : ''}${
    work.genre ? `, ${work.genre}` : ''
  }). ${work.synopsis || work.reason || ''}`;
}

async function askPetros(system: string, user: string, maxTokens = 700): Promise<string> {
  if (typeof AbortController !== 'function') return '';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await apiFetch(`${PETROS_V1}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.5,
        max_tokens: maxTokens,
        stream: false,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return '';
    const body = await response.json();
    return String(body?.choices?.[0]?.message?.content ?? '').trim();
  } catch {
    return '';
  } finally {
    window.clearTimeout(timer);
  }
}

function jsonOf(text: string): Record<string, unknown> | null {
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

function worksOf(value: unknown, kind: WorkKind, limit: number): WorkItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry, index) =>
      entry && typeof entry === 'object'
        ? toWorkItem(entry as Record<string, unknown>, kind, index)
        : null
    )
    .filter((one): one is WorkItem => Boolean(one))
    .slice(0, limit);
}

// The connections of one work, kept on the device so a page opens at once.
export async function connectionsFor(work: WorkItem): Promise<Connections> {
  const empty: Connections = { people: [], music: [], about: [], inspired: [] };
  try {
    const cached = localStorage.getItem(`${CONNECTIONS_KEY}.${work.id}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.people)) return parsed as Connections;
    }
  } catch {
    /* nothing remembered yet */
  }

  const system = [
    'You are the librarian of PETROS -ART, a cultural media encyclopedia.',
    'For the work given, name its real creators and the real works around it.',
    'Reply with ONLY a JSON object:',
    '{"people":[{"name":string,"role":string}], "music":[item], "about":[item], "inspired":[item]}',
    'people: up to 4 real creators of this work (director, composer, author, host, studio).',
    'music: up to 3 soundtracks, albums or scores from or used in this work.',
    'about: up to 3 documentaries, interviews or concerts about this work.',
    'inspired: up to 3 works that clearly inspired or share the world of this work.',
    'item = {"title":string,"type":"film|series|anime|documentary|music|album|track|podcast|audiobook|dj","year":number,"genre":string,"source":"youtube|archive|tubi|soundcloud|bandcamp|librivox|vimeo|dailymotion|fma|","reason":string}',
    'Write the reason in English, one short sentence; keep titles in their original name. Omit a list when you are not sure. No links, no text outside the JSON.',
  ].join(' ');

  const raw = await askPetros(system, `The work: ${workLine(work)}`, 900);
  const parsed = jsonOf(raw);
  const connections: Connections = {
    people: Array.isArray(parsed?.people)
      ? (parsed?.people as Record<string, unknown>[])
          .map((one) => ({
            name: String(one?.name ?? '').trim(),
            role: String(one?.role ?? '').trim(),
          }))
          .filter((one) => one.name)
          .slice(0, 4)
      : [],
    music: worksOf(parsed?.music, 'audio', 3),
    about: worksOf(parsed?.about, work.kind, 3),
    inspired: worksOf(parsed?.inspired, work.kind, 3),
  };
  if (connections.people.length || connections.music.length || connections.about.length) {
    try {
      localStorage.setItem(`${CONNECTIONS_KEY}.${work.id}`, JSON.stringify(connections));
    } catch {
      /* the device store is full: the page still uses what came back */
    }
  }
  void empty;
  return connections;
}

/**
 * Picks for the living home: no work is open, the prompt describes the
 * moment (the hour, the visitor's taste) and works come back as cards.
 */
export async function homePicks(prompt: string, count = 6): Promise<CompanionReply> {
  const said = String(prompt || '').trim();
  if (!said) return { text: '', works: [] };
  const want = Math.max(1, Math.min(12, Math.round(count)));
  const system = [
    'You pick works for a reader of PETROS -ART, a cultural media encyclopedia.',
    `Reply with ONLY a JSON object: {"text": string, "works": [item]} — the works list must hold ${want} different works, never fewer, the best first.`,
    'item = {"title":string,"type":"film|series|anime|documentary|music|album|track|podcast|audiobook|dj","year":number,"genre":string,"source":"youtube|archive|tubi|soundcloud|bandcamp|librivox|vimeo|dailymotion|fma","reason":string}',
    'The text is one short English sentence; every reason is one short English sentence saying why it fits this moment. No links, nothing outside the JSON.',
  ].join(' ');
  const raw = await askPetros(system, said, want >= 8 ? 1400 : 800);
  const parsed = jsonOf(raw);
  return {
    text: String(parsed?.text ?? '').trim(),
    works: worksOf(parsed?.works, 'video', 6),
  };
}

/**
 * One short synopsis of a work, written by the Petros AI when the search
 * answer did not carry one, and kept on the device with the work.
 */
export async function synopsisFor(work: WorkItem): Promise<string> {
  const key = `petros-art.synopsis.v1.${work.id}`;
  try {
    const kept = localStorage.getItem(key);
    if (kept) return kept;
  } catch {
    /* nothing remembered yet */
  }
  const system = [
    'You are the librarian of PETROS -ART, a cultural media encyclopedia.',
    'Tell the reader what this work is about in two short English sentences, plain and factual, with no spoilers and no lists.',
    'Answer with the description only: never mention websites, streaming, searching or your own abilities.',
  ].join(' ');
  const subject = `${work.title} (${work.typeLabel}${work.year ? `, ${work.year}` : ''}${
    work.genre ? `, ${work.genre}` : ''
  })`;
  const raw = await askPetros(system, subject, 170);
  const text = String(raw || '').trim().slice(0, 400);
  if (text) {
    try {
      localStorage.setItem(key, text);
    } catch {
      /* the device store is full: the page still shows it */
    }
  }
  return text;
}

/**
 * One answer of the companion. `ask` and `companion` answer in words;
 * `discover` names works that come back as cards to open.
 */
export async function companionReply(
  work: WorkItem,
  mode: CompanionMode,
  question: string,
  positionSec: number
): Promise<CompanionReply> {
  const said = String(question || '').trim();
  if (!said) return { text: '', works: [] };
  const minutes = Math.max(0, Math.floor(positionSec / 60));

  if (mode === 'discover') {
    const system = [
      'You pick works for a reader of PETROS -ART, a cultural media encyclopedia.',
      'Reply with ONLY a JSON object: {"text": string, "works": [item]} — at most 4 works, the best first.',
      'item = {"title":string,"type":"film|series|anime|documentary|music|album|track|podcast|audiobook|dj","year":number,"genre":string,"source":"youtube|archive|tubi|soundcloud|bandcamp|librivox|vimeo|dailymotion|fma","reason":string}',
      'The text is one short English sentence on why these fit; every reason is one short English sentence. No links, nothing outside the JSON.',
    ].join(' ');
    const raw = await askPetros(
      system,
      `The reader is on the page of ${workLine(work)} and asks: "${said}".`,
      700
    );
    const parsed = jsonOf(raw);
    return {
      text: String(parsed?.text ?? '').trim(),
      works: worksOf(parsed?.works, 'video', 4),
    };
  }

  const companion = mode === 'companion';
  const system = [
    'You are the companion of PETROS -ART, a cultural media encyclopedia.',
    companion
      ? `The reader is watching or listening to ${workLine(work)} at about minute ${minutes}. Answer about that moment, and never spoil what happens after it.`
      : `The reader asks about ${workLine(work)}.`,
    'Answer in English, under 110 words, plainly and without lists or markdown headers.',
  ].join(' ');
  const raw = await askPetros(system, said, 420);
  return { text: raw, works: [] };
}
