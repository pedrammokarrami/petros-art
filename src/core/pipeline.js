import { parseMediaName } from './metadata.js';
import { classifyRecord } from './classifier.js';
import { buildIndex, buildItem } from './indexer.js';

export const PIPELINE_STAGES = ['download', 'extract-metadata', 'classify', 'folder-plan', 'index'];

export function normalizeDownload(download = {}) {
  const file = download.file || (download.source && download.source.file) || '';
  return {
    ...download,
    file,
    downloadedAt: download.downloadedAt || new Date().toISOString(),
    sidecar: download.sidecar && typeof download.sidecar === 'object' ? download.sidecar : {}
  };
}

export function runPipeline(download, clusters = []) {
  const record = normalizeDownload(download);
  const parsed = parseMediaName(record.file);
  const verdict = classifyRecord({ ...record, parsed }, clusters);
  const item = buildItem(record, clusters);
  const steps = [
    { stage: 'download', detail: record.file || '(unnamed file)' },
    { stage: 'extract-metadata', detail: `title "${parsed.title}"${parsed.year ? `, year ${parsed.year}` : ''}` },
    { stage: 'classify', detail: `${verdict.category} (${verdict.confidence})` },
    { stage: 'folder-plan', detail: item.folder },
    { stage: 'index', detail: item.id }
  ];
  return { record, parsed, verdict, item, steps };
}

export function runPipelineAll(downloads = [], clusters = []) {
  const runs = downloads.map((download) => runPipeline(download, clusters));
  const index = buildIndex(runs.map((run) => run.record), clusters);
  return { runs, index };
}
