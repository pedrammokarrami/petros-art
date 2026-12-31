// Every kind of work has its own room and its own mood.
//
// `layoutFor` decides which experience a work opens in (a film is not a song,
// nor a podcast a series), and `atmosphereFor` reads the genre to give that
// room its light: sci-fi turns ice blue, horror deep crimson, classical ivory
// and gold, and so on. The controls stay where the reader expects them; only
// the light, the order of the facts and the tools that belong to that kind of
// art change.

import { WorkItem } from './petrosAiSearch';

export type WorkLayout =
  | 'cinema'
  | 'series'
  | 'anime'
  | 'documentary'
  | 'music'
  | 'podcast'
  | 'audiobook'
  | 'dj'
  | 'video';

export interface Atmosphere {
  id: string;
  /** Two accent colours as "r g b" triples, used in the page's lighting. */
  from: string;
  to: string;
  label: string;
}

export function layoutFor(work: WorkItem): WorkLayout {
  const type = String(work.typeLabel || '').toLowerCase();
  const genre = String(work.genre || '').toLowerCase();
  if (type.includes('series')) return 'series';
  if (type.includes('anime')) return 'anime';
  if (type.includes('documentary')) return 'documentary';
  if (type.includes('podcast')) return 'podcast';
  if (type.includes('audiobook')) return 'audiobook';
  if (type.includes('dj')) return 'dj';
  if (type.includes('video search') || type.includes('video work')) return 'video';
  if (type.includes('film') || type.includes('movie') || type.includes('cinema')) return 'cinema';
  if (type.includes('album') || type.includes('track') || type.includes('music') || type.includes('soundtrack')) {
    return 'music';
  }
  if (work.kind === 'audio') return genre.includes('dj') ? 'dj' : 'music';
  return 'cinema';
}

const ATMOSPHERES: Record<string, Atmosphere> = {
  scifi: { id: 'scifi', from: '96 176 214', to: '188 226 246', label: 'Ice blue & silver' },
  horror: { id: 'horror', from: '150 34 48', to: '214 82 92', label: 'Black & crimson' },
  romance: { id: 'romance', from: '226 146 148', to: '245 208 156', label: 'Rose gold & champagne' },
  history: { id: 'history', from: '176 122 62', to: '236 200 128', label: 'Bronze & gold' },
  mystery: { id: 'mystery', from: '58 110 92', to: '146 176 160', label: 'Deep green & graphite' },
  classical: { id: 'classical', from: '240 232 214', to: '214 176 104', label: 'Ivory & gold' },
  jazz: { id: 'jazz', from: '196 128 62', to: '122 78 46', label: 'Amber & coffee' },
  electronic: { id: 'electronic', from: '92 208 214', to: '148 108 224', label: 'Turquoise & violet' },
  ambient: { id: 'ambient', from: '120 164 196', to: '176 198 214', label: 'Misty blue' },
  educational: { id: 'educational', from: '88 168 122', to: '188 214 160', label: 'Jade green' },
  warm: { id: 'warm', from: '235 174 103', to: '245 208 156', label: 'Champagne & amber' },
};

const KEYS: { at: string[]; atmosphere: Atmosphere }[] = [
  { at: ['sci-fi', 'science fiction', 'space', 'cosmic', 'cyberpunk', 'future', 'futuristic'], atmosphere: ATMOSPHERES.scifi },
  { at: ['horror', 'thriller', 'slasher', 'zombie', 'haunted'], atmosphere: ATMOSPHERES.horror },
  { at: ['romance', 'romantic', 'rom-com', 'love'], atmosphere: ATMOSPHERES.romance },
  { at: ['history', 'historical', 'war', 'period', 'biography', 'western'], atmosphere: ATMOSPHERES.history },
  { at: ['mystery', 'crime', 'noir', 'detective', 'suspense'], atmosphere: ATMOSPHERES.mystery },
  { at: ['classical', 'orchestral', 'symphony', 'opera', 'score', 'soundtrack'], atmosphere: ATMOSPHERES.classical },
  { at: ['jazz', 'blues', 'swing', 'bebop'], atmosphere: ATMOSPHERES.jazz },
  { at: ['electronic', 'techno', 'house', 'synth', 'edm', 'electro', 'dj'], atmosphere: ATMOSPHERES.electronic },
  { at: ['ambient', 'drone', 'atmospheric', 'chill'], atmosphere: ATMOSPHERES.ambient },
  { at: ['documentary', 'educational', 'lecture', 'science', 'nature'], atmosphere: ATMOSPHERES.educational },
];

export function atmosphereFor(work: WorkItem): Atmosphere {
  const haystack = `${work.genre} ${work.subtitle} ${work.synopsis} ${work.typeLabel}`.toLowerCase();
  for (const entry of KEYS) {
    if (entry.at.some((word) => haystack.includes(word))) return entry.atmosphere;
  }
  return ATMOSPHERES.warm;
}

/** The facts a kind of work shows first. */
export function factOrderFor(layout: WorkLayout): string[] {
  switch (layout) {
    case 'music':
    case 'dj':
      return ['Type', 'Release year', 'Genre', 'Duration', 'Free source', 'Rating'];
    case 'podcast':
    case 'audiobook':
      return ['Type', 'Duration', 'Release year', 'Genre', 'Free source', 'Rating'];
    case 'series':
    case 'anime':
      return ['Type', 'Release year', 'Genre', 'Rating', 'Duration', 'Free source'];
    default:
      return ['Type', 'Release year', 'Genre', 'Rating', 'Duration', 'Free source'];
  }
}

/** What a kind of work is called in the player's own words. */
export function layoutTitle(layout: WorkLayout): string {
  switch (layout) {
    case 'cinema':
      return 'Cinema record';
    case 'series':
      return 'Series record';
    case 'anime':
      return 'Anime record';
    case 'documentary':
      return 'Documentary record';
    case 'music':
      return 'Music record';
    case 'podcast':
      return 'Podcast record';
    case 'audiobook':
      return 'Audiobook record';
    case 'dj':
      return 'DJ set record';
    default:
      return 'Video record';
  }
}
