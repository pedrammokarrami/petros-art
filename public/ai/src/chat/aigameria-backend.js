// The Petros AI API behind the chat.
//
// Aigameria's page talks to window.AigameriaAPI.send(...) and expects back
// { text, media?, speech?, structured?, language? }. This module answers that
// contract with the keyless Petros AI API (https://aipetros.xyz/v1, model
// petros-auto, OpenAI-compatible): the Ask room asks a media assistant, the
// Coach room asks the Media Coach (film, series, anime, music, podcast,
// documentary, audiobook, DJ) which also returns a structured plan, and an
// attached photo travels as an OpenAI image_url content part so the model can
// read the frame, poster or cover. Nothing else in the core changes.

const PETROS_V1 = 'https://aipetros.xyz/v1';
const MODEL = 'petros-auto';
const PHOTO_EDGE = 1024;
const PHOTO_QUALITY = 0.82;
const REQUEST_TIMEOUT = 90000;
const HISTORY_LIMIT = 14;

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
  film: 'film: story, scenes, cinematography, cuts, sound, watch order and where to find it',
  series: 'series: episodes, seasons, arcs, pacing and where to resume',
  anime: 'anime: arcs, episode order, source material, sub/dub and studio context',
  music: 'music: tracks, albums, arrangement, mix, listening order and referencing',
  podcast: 'podcast: episodes, hosts, topics, listening order and note-taking',
  documentary: 'documentary: subject, archive footage, structure and verification',
  audiobook: 'audiobook: chapters, narration, editions, reading pace and follow-ups',
  dj: 'DJ sets: track selection, harmonic mixing, cue points, transitions, gear and set structure',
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
      ? 'این تصویر را برایم تحلیل کن و بگو چه چیزی می‌بینی و چه راهنمایی‌ای برایم داری.'
      : 'Read this image and tell me what you see, then coach me about it.';
  }
  return fa ? 'این تصویر را تحلیل کن؛ چه چیزی در آن است؟' : 'Analyse this image and tell me what it shows.';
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
    'You are Petros AI, the assistant inside the PETROS -ART smoked-glass media canvas.',
    'You help with films, series, anime, music, podcasts, documentaries, audiobooks and DJ culture: recommendations, analysis, history, technique and plans.',
    `Reply in ${languageName(language)}. Use concise markdown (under 220 words unless asked for more).`,
    'When an image is attached (a frame, poster, album cover or screen), read what is actually visible first and never invent details you cannot see.',
  ].join(' ');
}

function coachSystemPrompt({ kind, game, language }) {
  const kindKey = KIND_PROMPT[kind] ? kind : 'film';
  const label = KINDS[kindKey] || 'Media';
  return [
    `You are the PETROS -ART Media Coach for ${label}${game ? ` — "${game}"` : ''}.`,
    `Your expertise: ${KIND_PROMPT[kindKey]}.`,
    'You coach like a seasoned critic, curator and technician: practical, specific, honest about what you cannot know.',
    'When a photo is attached (a frame, poster, cover, screen or setup), read it first and base your coaching on what is visible.',
    `Reply in ${languageName(language)}. Return ONLY a JSON object with these keys:`,
    '{"topic": string, "summary": string (markdown, max 120 words), "steps": string[] (3 to 6 concrete steps), "loadout_or_settings": string[] (gear, settings or tools that matter), "pro_tips": string[] (2 to 4 tips), "chips": string[] (up to 3 short follow-up questions)}',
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
      topic: game || KINDS[kind] || 'Coach plan',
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
    topic: String(parsed.topic || game || KINDS[kind] || 'Coach plan').slice(0, 120),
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
      response = await fetch(`${apiBase()}/chat/completions`, {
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
      });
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
