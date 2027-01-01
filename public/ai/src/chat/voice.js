// The voice service: a recording goes out, the words that were said come back.
//
// The PETROS -ART voice endpoint is not part of the Petros AI API, so the
// recording is sent to the Petros chat completions endpoint as an OpenAI
// `input_audio` content part and the transcript comes back as text. If the
// provider behind petros-auto cannot read audio the answer is simply empty or
// an error, which the page reports honestly.

const PETROS_V1 = 'https://aipetros.xyz/v1';

import { withLoading } from '../ui/loading-screen.js';

function apiBase() {
  if (typeof window !== 'undefined' && window.PETROS_API_BASE) {
    return String(window.PETROS_API_BASE).replace(/\/$/, '');
  }
  return PETROS_V1;
}

function formatOf(type) {
  const text = String(type || '').toLowerCase();
  if (text.includes('mp4') || text.includes('m4a') || text.includes('aac')) return 'mp4';
  if (text.includes('ogg')) return 'ogg';
  if (text.includes('wav')) return 'wav';
  if (text.includes('mpeg') || text.includes('mp3')) return 'mp3';
  return 'webm';
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('the recording could not be read'));
    reader.readAsDataURL(blob);
  });
}

// A recording that is never answered says so instead of holding the message
// box at "Writing what was said…": the hearing has a deadline, and past it the
// page has to be told that nothing is coming.
const HEAR_TIMEOUT_MS = 30000;

export async function transcribeVoice(
  blob,
  type,
  { language = 'auto', signal, timeout = HEAR_TIMEOUT_MS } = {},
) {
  if (!blob) return { text: '', language: '' };
  const data = await toBase64(blob);
  const prompt = [
    'Transcribe exactly what is said in this recording.',
    language && language !== 'auto' ? `The language is likely ${language}.` : 'Detect the language from the speech.',
    'Answer with JSON only, no other words: {"text":"<the transcript>","language":"<ISO 639-1 code of the language that was spoken>"}.',
  ].join(' ');

  // One deadline covers the whole exchange — the recording going out and the
  // answer being read — and the caller's own signal still stops it when asked.
  const stop = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    stop.abort();
  }, Math.max(1000, Number(timeout) || HEAR_TIMEOUT_MS));
  const relay = () => stop.abort();
  if (signal) {
    if (signal.aborted) stop.abort();
    else signal.addEventListener('abort', relay, { once: true });
  }

  try {
    let response;
    try {
      response = await withLoading(() =>
        fetch(`${apiBase()}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model: 'petros-auto',
            temperature: 0.1,
            max_tokens: 400,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  { type: 'input_audio', input_audio: { data, format: formatOf(type) } },
                ],
              },
            ],
          }),
          signal: stop.signal,
        }),
      );
    } catch (error) {
      if (timedOut) throw new Error('The voice service did not answer in time.');
      if (error && error.name === 'AbortError') throw error;
      throw new Error('The voice service is not reachable from this page.');
    }

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error?.message || body.detail || `the voice service answered ${response.status}`);
    }
    let body;
    try {
      body = await response.json();
    } catch {
      if (timedOut) throw new Error('The voice service did not answer in time.');
      body = null;
    }
    const answer = body?.choices?.[0]?.message?.content;
    if (typeof answer !== 'string') return { text: '', language: '' };
    const said = answer.trim();
    // The answer is asked for as JSON so the language comes with the words; a
    // model that answers in words alone still gives the transcript, and its
    // language stays unknown rather than being guessed.
    try {
      const start = said.indexOf('{');
      const end = said.lastIndexOf('}');
      if (start >= 0 && end > start) {
        const parsed = JSON.parse(said.slice(start, end + 1));
        return {
          text: String(parsed.text || '').trim(),
          language: String(parsed.language || '').trim().toLowerCase(),
        };
      }
    } catch {
      /* it was words, not JSON */
    }
    return { text: said, language: '' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.('abort', relay);
  }
}

