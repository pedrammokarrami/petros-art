// Every video and every sound is played by its own player.
//
// Pressing Play on a work hands the stream, the name, the artwork and the
// subtitles that were prepared to the player app that belongs to that kind of
// media — Aipetros---video-player for a film or a video at ./video/, and
// Aipetros--sound-player for a song, a podcast or a DJ set at ./audio/ — and
// opens it. The record travels in this origin's localStorage under one key, the
// same key both players read (and the same values can go in the URL).

import { PlayableStream } from './archivePlay';
import { WorkItem } from './petrosAiSearch';
import { Cue } from './subtitles';

export const HANDOFF_KEY = 'petros-art.playback.v1';
export const LAST_VIDEO_KEY = 'petros-art.lastVideo.v1';

export type PlayerKind = 'video' | 'audio';

export interface PlayerHandoff {
  kind: PlayerKind;
  src: string;
  embed: boolean;
  workId: string;
  title: string;
  subtitle: string;
  poster?: string;
  startAt?: number;
  durationSec?: number;
  cues?: { start: number; end: number; text: string; translated?: string }[];
  at: number;
}

/** The player app that owns this stream: sound for audio, cinema for video. */
export function playerKindFor(work: WorkItem, stream: PlayableStream): PlayerKind {
  return stream.media === 'audio' || work.kind === 'audio' ? 'audio' : 'video';
}

export function playerPathFor(kind: PlayerKind): string {
  return kind === 'audio' ? './audio/' : './video/';
}

function cleanCues(cues: Cue[]): PlayerHandoff['cues'] {
  return (cues || [])
    .filter((cue) => cue && cue.end > cue.start && cue.text)
    .slice(0, 800)
    .map((cue) => ({ start: cue.start, end: cue.end, text: cue.text, translated: cue.translated }));
}

/** Everything a player needs to open on the very work that was pressed. */
export function playerHandoffFor(
  work: WorkItem,
  stream: PlayableStream,
  extra: { cues?: Cue[]; startAt?: number; durationSec?: number; poster?: string } = {}
): PlayerHandoff {
  const kind = playerKindFor(work, stream);
  return {
    kind,
    src: stream.url,
    embed: stream.media === 'embed',
    workId: work.id,
    title: work.title,
    subtitle: work.subtitle || work.typeLabel || '',
    poster: extra.poster,
    startAt: extra.startAt && extra.startAt > 1 ? Math.round(extra.startAt) : undefined,
    durationSec: extra.durationSec && extra.durationSec > 1 ? Math.round(extra.durationSec) : undefined,
    cues: cleanCues(extra.cues || []),
    at: Date.now(),
  };
}

export function savePlayerHandoff(handoff: PlayerHandoff): void {
  try {
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
    // The last video is kept apart, so the Open Cinema card still shows the last
    // film that was played after a song has been played since.
    if (handoff.kind === 'video') localStorage.setItem(LAST_VIDEO_KEY, JSON.stringify(handoff));
  } catch {
    /* a private page reaches the player through its URL alone */
  }
}

function parseHandoff(raw: string | null): PlayerHandoff | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PlayerHandoff;
    if (!parsed || typeof parsed !== 'object') return null;
    const src = String(parsed.src || '');
    if (!/^https?:\/\//.test(src)) return null;
    const kind: PlayerKind = parsed.kind === 'video' ? 'video' : 'audio';
    return {
      ...parsed,
      kind,
      src,
      embed: Boolean(parsed.embed),
      workId: String(parsed.workId || ''),
      title: String(parsed.title || ''),
      subtitle: String(parsed.subtitle || ''),
      cues: Array.isArray(parsed.cues) ? parsed.cues : [],
      at: Number(parsed.at) || 0,
    };
  } catch {
    return null;
  }
}

/** The last thing that was played in a player, if anything ever was. */
export function readPlayerHandoff(): PlayerHandoff | null {
  try {
    return parseHandoff(localStorage.getItem(HANDOFF_KEY));
  } catch {
    return null;
  }
}

/** The last video that was played: this very record when it is a video, else the video kept apart. */
export function readLastVideo(): PlayerHandoff | null {
  try {
    const latest = parseHandoff(localStorage.getItem(HANDOFF_KEY));
    if (latest && latest.kind === 'video') return latest;
    const kept = parseHandoff(localStorage.getItem(LAST_VIDEO_KEY));
    return kept && kept.kind === 'video' ? kept : null;
  } catch {
    return null;
  }
}

/** The address of a player with the handoff repeated in its query, as a fallback. */
export function playerUrlFor(handoff: PlayerHandoff): string {
  const params = new URLSearchParams();
  params.set('src', handoff.src);
  if (handoff.embed) params.set('embed', '1');
  params.set('kind', handoff.kind);
  if (handoff.title) params.set('title', handoff.title);
  if (handoff.subtitle) params.set('subtitle', handoff.subtitle);
  if (handoff.poster) params.set('poster', handoff.poster);
  if (handoff.workId) params.set('work', handoff.workId);
  if (handoff.startAt) params.set('t', String(handoff.startAt));
  if (handoff.durationSec) params.set('d', String(handoff.durationSec));
  return `${playerPathFor(handoff.kind)}?${params.toString()}`;
}

/** Hand the work to its own player and open it. */
export function openPlayer(handoff: PlayerHandoff): void {
  savePlayerHandoff(handoff);
  window.location.href = playerUrlFor(handoff);
}
