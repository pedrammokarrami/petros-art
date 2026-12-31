// Real playback for a suggested work.
//
// The player looks the work up on the Internet Archive, whose search, metadata
// and file endpoints are open, free and playable straight from the page: the
// item is chosen by mediatype, its playable file is picked from the metadata
// and its download URL goes into an <audio> or <video> element. When the
// Archive has nothing to play, a YouTube search embed takes over, and when
// neither answers the page falls back to the work's free source.

import { WorkItem, toWorkItem } from './petrosAiSearch';

export type StreamKind = 'archive' | 'youtube';

export interface PlayableStream {
  kind: StreamKind;
  /** Which element plays it: a video, an audio, or an embed. */
  media: 'video' | 'audio' | 'embed';
  /** The file URL for an Archive stream, or the embed URL for YouTube. */
  url: string;
  label: string;
  /** The Internet Archive item the stream belongs to, when there is one. */
  identifier?: string;
}

const SEARCH_TIMEOUT_MS = 12000;

function withTimeout(timeoutMs: number): { signal?: AbortSignal; done: () => void } {
  if (typeof AbortController !== 'function') return { signal: undefined, done: () => {} };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, done: () => window.clearTimeout(timer) };
}

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  mediatype?: string;
  item_size?: number;
}

interface ArchiveFile {
  name?: string;
  format?: string;
  size?: string;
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
  const query = `${title}`.replace(/"/g, ' ');
  const params = new URLSearchParams();
  params.set('q', `title:("${query}") AND mediatype:(${wantVideo ? 'movies' : 'audio,etree,audio'})`);
  params.set('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'mediatype');
  params.append('fl[]', 'item_size');
  params.set('rows', '8');
  params.set('page', '1');
  params.set('output', 'json');
  const { signal, done } = withTimeout(SEARCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    return (docs as ArchiveDoc[])
      .filter((doc) => Number(doc?.item_size || 0) < 6_000_000_000)
      .sort((a, b) => Number(a?.item_size || 0) - Number(b?.item_size || 0))
      .slice(0, 3);
  } catch {
    return [];
  } finally {
    done();
  }
}

async function archiveFiles(identifier: string): Promise<ArchiveFile[]> {
  const { signal, done } = withTimeout(SEARCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    return Array.isArray(body?.files) ? (body.files as ArchiveFile[]) : [];
  } catch {
    return [];
  } finally {
    done();
  }
}

function candidates(files: ArchiveFile[], identifier: string, wantVideo: boolean): string[] {
  const ranked = files
    .map((file) => {
      const name = String(file?.name || '');
      if (!name || /\.(torrent|xml|zip|json|sfv|md5|srt|vtt)$/i.test(name)) return null;
      const score = formatScore(String(file?.format || ''), wantVideo);
      if (!score) return null;
      return { name, score, size: Number(file?.size) || 0 };
    })
    .filter((one): one is { name: string; score: number; size: number } => Boolean(one))
    // Among files of the same kind the smaller one starts playing sooner.
    .sort((a, b) => b.score - a.score || a.size - b.size)
    .slice(0, 3);
  return ranked.map(
    (one) => `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(one.name)}`
  );
}

/** The best Internet Archive item for a work, so subtitles can be found on it. */
export async function findArchiveItem(
  title: string,
  wantVideo: boolean
): Promise<{ identifier: string; title: string } | null> {
  const said = String(title || '').trim();
  if (!said) return null;
  const docs = await archiveSearch(said, wantVideo);
  for (const doc of docs) {
    const identifier = String(doc?.identifier || '').trim();
    if (!identifier) continue;
    return { identifier, title: String(doc?.title || identifier) };
  }
  return null;
}

/** The Archive's newest live concert recordings, for the home's Live Now row. */
export async function liveNow(limit = 4): Promise<WorkItem[]> {
  const params = new URLSearchParams();
  params.set('q', 'mediatype:(etree)');
  params.set('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'date');
  params.set('sort[]', 'addeddate desc');
  params.set('rows', '12');
  params.set('output', 'json');
  const { signal, done } = withTimeout(SEARCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
      signal,
    });
    if (!response.ok) return [];
    const body = await response.json();
    const docs = body?.response?.docs;
    if (!Array.isArray(docs)) return [];
    const works: WorkItem[] = [];
    for (const doc of docs as { identifier?: string; title?: string; date?: string }[]) {
      const title = String(doc?.title || '').trim();
      const identifier = String(doc?.identifier || '').trim();
      if (!title || !identifier) continue;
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

/**
 * The streams to try for a work, in order. The first two come from the Internet
 * Archive; the last is a YouTube search embed, which plays when the Archive has
 * nothing the browser can start.
 */
export async function findStreams(title: string, wantVideo: boolean): Promise<PlayableStream[]> {
  const said = String(title || '').trim();
  if (!said) return [];
  const queue: PlayableStream[] = [];
  const docs = await archiveSearch(said, wantVideo);
  for (const doc of docs.slice(0, 2)) {
    const identifier = String(doc?.identifier || '').trim();
    if (!identifier) continue;
    const files = await archiveFiles(identifier);
    if (!files.length) continue;
    const label = `Internet Archive · ${String(doc?.title || identifier)}`;
    // The Archive's own embed player first: it seeks and starts on every
    // browser, without the file ever crossing origins.
    queue.push({
      kind: 'archive',
      media: 'embed',
      url: `https://archive.org/embed/${encodeURIComponent(identifier)}`,
      label,
      identifier,
    });
    for (const url of candidates(files, identifier, wantVideo)) {
      const isVideo = /\.(mp4|webm|ogv|m4v|mov)$/i.test(url);
      queue.push({
        kind: 'archive',
        media: isVideo ? 'video' : 'audio',
        url,
        label,
        identifier,
      });
    }
  }
  const embed = `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(said)}`;
  queue.push({ kind: 'youtube', media: 'embed', url: embed, label: `YouTube search · ${said}` });
  return queue;
}
