const VIDEO_EXT = new Set(['mp4', 'mkv', 'avi', 'webm', 'mov', 'm4v', 'ts', 'wmv']);
const AUDIO_EXT = new Set(['mp3', 'flac', 'm4a', 'wav', 'ogg', 'opus', 'aac', 'alac']);
const QUALITY_TOKENS = new Set([
  '2160p', '1440p', '1080p', '720p', '480p', '4k',
  'hdr', 'hdr10', 'dv', 'remux', 'bluray', 'web-dl', 'webdl', 'webrip',
  'x265', 'x264', 'hevc', 'h264', 'aac', 'dts', 'proper', 'repack', 'amzn', 'nf',
  'web', 'dl', 'blu', 'ray'
]);

export function splitExt(name) {
  const text = String(name ?? '');
  const dot = text.lastIndexOf('.');
  if (dot <= 0) return { base: text, ext: '' };
  return { base: text.slice(0, dot), ext: text.slice(dot + 1).toLowerCase() };
}

function stripQualityTokens(text) {
  const parts = text.split(/[ ._()[\]{}]+/).filter(Boolean);
  const kept = parts.filter((token) => !QUALITY_TOKENS.has(token.toLowerCase()));
  return kept.join(' ');
}

export function parseMediaName(fileName) {
  const text = String(fileName ?? '');
  const { base, ext } = splitExt(text);
  const kind = VIDEO_EXT.has(ext) ? 'video' : AUDIO_EXT.has(ext) ? 'audio' : 'other';
  const spaced = base.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();

  const seasonEpisode = spaced.match(/\bS(\d{1,2})\s?E(\d{1,3})\b/i) || spaced.match(/\b(\d{1,2})x(\d{1,3})\b/i);
  const season = seasonEpisode ? Number(seasonEpisode[1]) : null;
  const episodeMatch = seasonEpisode ? null : spaced.match(/\b(?:episode|ep)\s?(\d{1,3})\b/i);
  const episode = seasonEpisode ? Number(seasonEpisode[2]) : episodeMatch ? Number(episodeMatch[1]) : null;

  let year = null;
  const maxYear = new Date().getFullYear() + 1;
  for (const match of spaced.matchAll(/\b((?:19|20)\d{2})\b/g)) {
    const value = Number(match[1]);
    if (value >= 1900 && value <= maxYear) year = value;
  }

  const qualityMatch = spaced.match(/\b(2160p|1440p|1080p|720p|480p|4K)\b/i);
  const quality = qualityMatch ? qualityMatch[1].toLowerCase() : null;

  let title = spaced
    .replace(/\bS\d{1,2}\s?E\d{1,3}\b/gi, ' ')
    .replace(/\b\d{1,2}x\d{1,3}\b/gi, ' ')
    .replace(/\b(?:episode|ep)\s?\d{1,3}\b/gi, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/^\s*\d{1,3}\s*[-–]\s*/, ' ');
  title = stripQualityTokens(title).replace(/\s+/g, ' ').trim();
  if (!title) title = stripQualityTokens(spaced).replace(/\s+/g, ' ').trim() || base;

  return {
    fileName: text,
    base,
    ext,
    kind,
    title,
    year,
    season,
    episode,
    quality,
    tokens: title.split(' ').filter(Boolean)
  };
}
