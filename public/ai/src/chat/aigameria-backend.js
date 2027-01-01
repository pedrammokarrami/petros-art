// The Petros AI API behind the chat.
//
// The AI world page talks to window.AigameriaAPI.send(...) and expects back
// { text, media?, speech?, structured?, language? }. This module answers that
// contract with the keyless Petros AI API (https://aipetros.xyz/v1, model
// petros-auto, OpenAI-compatible), and every answer belongs to the PETROS -ART
// business alone: the Ask mode answers PETROS -ART questions (its works, the
// canvas, playback, downloads and the AI features), the Advisor mode
// recommends works in film, series, anime, music, podcast, documentary,
// audiobook and DJ culture and returns a structured list. An attached photo
// travels as an OpenAI image_url content part so the model can read the frame,
// poster or cover. Nothing else in the core changes.

import { withLoading } from '../ui/loading-screen.js';

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const PHOTO_EDGE = 1024;
const PHOTO_QUALITY = 0.82;
const REQUEST_TIMEOUT = 90000;
const HISTORY_LIMIT = 14;

const HOUSE = 'PETROS -ART, a media house and its media app: films, series, anime, music, podcasts, documentaries, audiobooks and DJ sets.';

// The sites of the FMHY list (https://fmhy.net) whose works can be played or
// downloaded for free: every recommendation names one of them.
const FREE_SITES =
  'Internet Archive, YouTube, Tubi, Vimeo, Dailymotion, SoundCloud, Bandcamp, Free Music Archive, LibriVox';

const KINDS = {
  film: 'Film',
  series: 'Series',
  anime: 'Anime',
  music: 'Music',
  podcast: 'Podcast',
  documentary: 'Documentary',
  audiobook: 'Audiobook',
  dj: 'DJ',
};

const KIND_PROMPT = {
  film: 'film: story, style, cinematography, mood, directors of that school and what to watch next',
  series: 'series: seasons, arcs, pacing, tone, where to start and what is close to it',
  anime: 'anime: arcs, order, source material, studios and works of the same style',
  music: 'music: tracks, albums, scene, mix and listening order that fits the taste',
  podcast: 'podcast: shows, hosts, topics, listening order and episodes worth starting with',
  documentary: 'documentary: subject, archive footage, structure and adjacent films',
  audiobook: 'audiobook: titles, narrators, editions and what to read in the same vein',
  dj: 'DJ sets: track selection, harmonic mixing, cue points, transitions and set structure',
};

const histories = new Map();

function historyFor(room) {
  const key = room === 'coach' ? 'coach' : 'ask';
  if (!histories.has(key)) histories.set(key, []);
  return histories.get(key);
}

function remember(room, message) {
  const list = historyFor(room);
  list.push(message);
  while (list.length > HISTORY_LIMIT) list.shift();
}

export function apiBase() {
  if (typeof window !== 'undefined' && window.PETROS_API_BASE) {
    return String(window.PETROS_API_BASE).replace(/\/$/, '');
  }
  return PETROS_V1;
}

export function backendBase() {
  if (typeof window !== 'undefined' && window.AIGAMERIA_BACKEND) return String(window.AIGAMERIA_BACKEND);
  return '';
}

function languageOf(text) {
  const said = String(text || '');
  if (/[\u0600-\u06FF]/.test(said)) return 'fa';
  if (/[\u0400-\u04FF]/.test(said)) return 'ru';
  return 'en';
}

function languageName(code) {
  if (code === 'fa') return 'Persian (فارسی)';
  if (code === 'ru') return 'Russian';
  return 'English';
}

function describeAttachment(attachment) {
  const kind = attachment?.kind || 'file';
  const name = attachment?.name || kind;
  return `Attached ${kind}: ${name}`;
}

function photoQuestion(room, language) {
  const fa = language === 'fa';
  if (room === 'coach') {
    return fa
      ? 'این تصویر را بخوان و بگو چه اثری است، چه سبکی دارد و چه آثاری شبیه آن پیشنهاد می‌کنی.'
      : 'Read this image, say what work it is and what style it belongs to, then recommend works like it.';
  }
  return fa
    ? 'این تصویر را تحلیل کن؛ چه چیزی از آثار و دنیای PETROS -ART در آن است؟'
    : 'Analyse this image for the PETROS -ART catalogue: what does it show and what work is it?';
}

function loadPhoto(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('the photo could not be read'));
    image.src = url;
  });
}

async function photoDataUrl(attachment) {
  const blob = attachment?.file;
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  try {
    const image = await loadPhoto(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) return '';
    const scale = Math.min(1, PHOTO_EDGE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
  } catch {
    return '';
  } finally {
    URL.revokeObjectURL(url);
  }
}

function askSystemPrompt(language) {
  return [
    `You are Petros AI, the assistant of ${HOUSE}`,
    'This assistant answers questions about PETROS -ART only: its media worlds (film, series, anime, music, podcast, documentary, audiobook and DJ sets), its catalogue and artists, the canvas page, playback, downloads, the AI world and its two modes (Ask and Advisor).',
    `When you suggest a work, name the free site that can play or download it (only these: ${FREE_SITES}).`,
    'Anything outside PETROS -ART, including games, gaming, sport, politics or general coding, is out of scope: answer in one short sentence that the Petros AI of PETROS -ART answers PETROS -ART questions only, then steer back to a film, series, album, podcast or DJ set.',
    `Reply in ${languageName(language)}. Use concise markdown (under 200 words unless asked for more).`,
    'When an image is attached (a frame, poster, album cover or screen), read what is actually visible first and never invent details you cannot see.',
  ].join(' ');
}

function coachSystemPrompt({ kind, game, language }) {
  const kindKey = KIND_PROMPT[kind] ? kind : 'film';
  const label = KINDS[kindKey] || 'Media';
  return [
    `You are the PETROS -ART Art Advisor for ${label}${game ? ` — "${game}"` : ''}.`,
    `Your expertise: ${KIND_PROMPT[kindKey]}.`,
    'You are the art advisor of PETROS -ART: you read a taste, a mood or a style and recommend real works that fit it, with the reason each one fits and what to explore next. You stay inside film, series, anime, music, podcast, documentary, audiobook and DJ culture, and you never suggest or discuss games or gaming.',
    'Be specific and honest about what you cannot know. When a photo is attached (a poster, frame, cover or screen), read it first and base your picks on what is visible.',
    `Every work you suggest must be playable or downloadable on one of these free sites: ${FREE_SITES}. Name the site with the work.`,
    `Reply in ${languageName(language)}. Return ONLY a JSON object with these keys:`,
    '{"topic": string, "summary": string (markdown, max 120 words, why these works fit), "steps": string[] (3 to 6 works to explore, each with its reason and style), "loadout_or_settings": string[] (style notes, where to find them or how to listen/watch them), "pro_tips": string[] (2 to 4 tips on how to enjoy or study them), "chips": string[] (up to 3 short follow-up questions)}',
    'No text outside the JSON object.',
  ].join(' ');
}

function stripFences(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseCoachPlan(raw, { kind, game }) {
  const source = stripFences(raw);
  const objectStart = source.indexOf('{');
  const objectEnd = source.lastIndexOf('}');
  let parsed = null;
  if (objectStart >= 0 && objectEnd > objectStart) {
    try {
      parsed = JSON.parse(source.slice(objectStart, objectEnd + 1));
    } catch {
      parsed = null;
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    const summary = source.replace(/^\{|\}$/g, '').trim();
    return {
      topic: game || KINDS[kind] || 'Advisor picks',
      summary,
      steps: [],
      loadout_or_settings: [],
      pro_tips: [],
      chips: [],
      kind,
      game: game || undefined,
    };
  }
  const listOf = (value, limit) =>
    Array.isArray(value)
      ? value.map((one) => String(one ?? '').trim()).filter(Boolean).slice(0, limit)
      : [];
  return {
    topic: String(parsed.topic || game || KINDS[kind] || 'Advisor picks').slice(0, 120),
    summary: String(parsed.summary || '').slice(0, 1400),
    steps: listOf(parsed.steps, 6),
    loadout_or_settings: listOf(parsed.loadout_or_settings, 6),
    pro_tips: listOf(parsed.pro_tips, 4),
    chips: listOf(parsed.chips, 3),
    game: game || undefined,
    kind,
  };
}

function plainSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`>#-]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);
}

async function callPetros(messages, { temperature = 0.6 } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT) : 0;
  try {
    let response;
    try {
      response = await withLoading(() =>
        fetch(`${apiBase()}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model: MODEL,
            messages,
            temperature,
            max_tokens: 900,
            stream: false,
          }),
          signal: controller ? controller.signal : undefined,
        }),
      );
    } catch (error) {
      if (error && error.name === 'AbortError') throw new Error('The Petros AI API took too long to answer.');
      throw new Error('The Petros AI API is not reachable from this page.');
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const short = String(detail || '').replace(/\s+/g, ' ').slice(0, 140);
      throw new Error(`The Petros AI API answered ${response.status}. ${short}`.trim());
    }
    const body = await response.json().catch(() => null);
    const text = body?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('The Petros AI API sent an answer with no text.');
    }
    return text.trim();
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export function backendAPI(base = backendBase()) {
  void base;
  return {
    async send({ text = '', attachments = [], context = null } = {}) {
      const said = String(text || '').trim();
      const room = context && context.room === 'coach' ? 'coach' : 'ask';
      const kind = context && KINDS[context.kind] ? context.kind : 'film';
      const game = context && context.game ? String(context.game).trim().slice(0, 120) : '';
      const photo = attachments.find((item) => item?.kind === 'image');
      const image = photo ? await photoDataUrl(photo) : '';

      const language = languageOf(said);
      const question = [
        said || (image ? photoQuestion(room, language) : ''),
        ...attachments.map(describeAttachment),
      ]
        .filter(Boolean)
        .join('\n\n');
      if (!question) return '';

      const system = room === 'coach' ? coachSystemPrompt({ kind, game, language }) : askSystemPrompt(language);
      const userContent = image
        ? [
            { type: 'text', text: question },
            { type: 'image_url', image_url: { url: image } },
          ]
        : question;

      const history = historyFor(room);
      const messages = [{ role: 'system', content: system }, ...history, { role: 'user', content: userContent }];
      const raw = await callPetros(messages, { temperature: room === 'coach' ? 0.45 : 0.65 });

      remember(room, { role: 'user', content: question });
      remember(room, { role: 'assistant', content: raw });

      if (room === 'coach') {
        const structured = parseCoachPlan(raw, { kind, game });
        const spoken = plainSpeech(structured.summary || raw);
        return {
          text: structured.summary || raw,
          media: undefined,
          speech: { ok: true, text: spoken, language },
          structured,
          language,
        };
      }

      return {
        text: raw,
        media: undefined,
        speech: { ok: true, text: plainSpeech(raw), language },
        structured: null,
        language,
      };
    },
  };
}

// Connects the chat once, and leaves an API a host page already set alone.
export function connectBackend({ base = backendBase() } = {}) {
  if (typeof window === 'undefined') return null;
  if (window.AigameriaAPI && typeof window.AigameriaAPI.send === 'function') {
    return window.AigameriaAPI;
  }
  window.AigameriaAPI = backendAPI(base);
  return window.AigameriaAPI;
}

export const BACKEND = { askPath: `${PETROS_V1}/chat/completions`, model: MODEL, kinds: Object.keys(KINDS) };
