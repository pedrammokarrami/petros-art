// The free sources PETROS -ART suggests works from. They are the sites of the
// FMHY list (https://fmhy.net), kept to the ones that answer free and legally:
// each entry can play or download a work without an account, and builds its own
// search link so a suggestion is one tap away from the work.

export type WorkKind = 'video' | 'audio';

export interface FreeSource {
  id: string;
  name: string;
  /** The Persian name shown in the suggestions and on the work page. */
  label: string;
  kind: WorkKind | 'both';
  access: 'stream' | 'download' | 'stream & download';
  accessLabel: string;
  searchUrl: (query: string) => string;
}

const q = (value: string): string => encodeURIComponent(String(value || '').trim().replace(/\s+/g, ' '));

export const FREE_SOURCES: FreeSource[] = [
  {
    id: 'archive',
    name: 'Internet Archive',
    label: 'آرشیو اینترنت',
    kind: 'both',
    access: 'stream & download',
    accessLabel: 'پخش و دانلود',
    searchUrl: (query) => `https://archive.org/search?query=${q(query)}`,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    label: 'یوتیوب',
    kind: 'both',
    access: 'stream',
    accessLabel: 'پخش',
    searchUrl: (query) => `https://www.youtube.com/results?search_query=${q(query)}`,
  },
  {
    id: 'tubi',
    name: 'Tubi',
    label: 'توبی',
    kind: 'video',
    access: 'stream',
    accessLabel: 'پخش',
    searchUrl: (query) => `https://tubitv.com/search/${q(query)}`,
  },
  {
    id: 'vimeo',
    name: 'Vimeo',
    label: 'ویمیو',
    kind: 'video',
    access: 'stream',
    accessLabel: 'پخش',
    searchUrl: (query) => `https://vimeo.com/search?q=${q(query)}`,
  },
  {
    id: 'dailymotion',
    name: 'Dailymotion',
    label: 'دیلی‌موشن',
    kind: 'video',
    access: 'stream',
    accessLabel: 'پخش',
    searchUrl: (query) => `https://www.dailymotion.com/search/${q(query)}/videos`,
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    label: 'ساندکلاد',
    kind: 'audio',
    access: 'stream',
    accessLabel: 'پخش',
    searchUrl: (query) => `https://soundcloud.com/search?q=${q(query)}`,
  },
  {
    id: 'bandcamp',
    name: 'Bandcamp',
    label: 'بندکمپ',
    kind: 'audio',
    access: 'stream & download',
    accessLabel: 'پخش و دانلود',
    searchUrl: (query) => `https://bandcamp.com/search?q=${q(query)}`,
  },
  {
    id: 'fma',
    name: 'Free Music Archive',
    label: 'آرشیو موسیقی آزاد',
    kind: 'audio',
    access: 'download',
    accessLabel: 'دانلود',
    searchUrl: (query) => `https://freemusicarchive.org/search?quicksearch=${q(query)}`,
  },
  {
    id: 'librivox',
    name: 'LibriVox',
    label: 'لیبری‌واکس',
    kind: 'audio',
    access: 'download',
    accessLabel: 'دانلود',
    searchUrl: (query) => `https://librivox.org/search?q=${q(query)}`,
  },
];

/** Finds a source by id, by its English name or by its Persian label. */
export function findSource(value: string): FreeSource | null {
  const key = String(value || '').trim().toLowerCase();
  if (!key) return null;
  return (
    FREE_SOURCES.find(
      (one) =>
        one.id === key ||
        one.name.toLowerCase() === key ||
        one.label === value.trim() ||
        one.name.toLowerCase().includes(key) ||
        key.includes(one.id)
    ) || null
  );
}

export function sourcesFor(kind: WorkKind): FreeSource[] {
  return FREE_SOURCES.filter((one) => one.kind === 'both' || one.kind === kind);
}
