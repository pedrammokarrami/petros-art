import test from 'node:test';
import assert from 'node:assert/strict';
import { MEDIA_ITEMS, INITIAL_DOWNLOADS } from '../data/sampleMedia';
import {
  advanceActiveDownloads,
  createDownloadFromUrl,
  formatTimecode,
  generateAiMoodPlaylist,
  inferCategoryFromFilename,
  reducePlayerSession,
  searchMediaGrouped,
  shiftSubtitleTimestamp,
  transitionDownloadStatus,
} from './mediaEngine';

test('formatTimecode renders MM:SS and HH:MM:SS accurately', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(128), '02:08');
  assert.equal(formatTimecode(4180), '1:09:40');
});

test('searchMediaGrouped groups matching items by media category and supports raw filename AI recognition', () => {
  const animeByFilename = searchMediaGrouped(MEDIA_ITEMS, 'KMG_S01E09');
  assert.equal(animeByFilename.length, 1);
  assert.equal(animeByFilename[0].category, 'anime');
  assert.equal(animeByFilename[0].items[0].title, 'Glass Station Nine · Ep. 09');

  const losslessMusic = searchMediaGrouped(MEDIA_ITEMS, 'flac', 'music');
  assert.equal(losslessMusic.length, 1);
  assert.equal(losslessMusic[0].items.length, 2);
});

test('createDownloadFromUrl validates URLs and infers media category + destination folder', () => {
  const emptyErr = createDownloadFromUrl('');
  assert.equal(emptyErr.ok, false);

  const invalidErr = createDownloadFromUrl('not-a-url');
  assert.equal(invalidErr.ok, false);

  const valid = createDownloadFromUrl('https://cdn.example.com/media/Nights_in_Kyoto_S01E03.mkv');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.item.category, 'tv');
    assert.equal(valid.item.status, 'active');
    assert.equal(valid.item.destinationFolder, '/Volumes/Cinema/TV Shows');
  }

  assert.equal(inferCategoryFromFilename('master_session.flac').category, 'music');
});

test('download state transitions handle pause, resume, retry, and completion progress', () => {
  const active = INITIAL_DOWNLOADS[0];
  const paused = transitionDownloadStatus(active, 'pause');
  assert.equal(paused.status, 'paused');
  assert.equal(paused.speedMbps, 0);

  const resumed = transitionDownloadStatus(paused, 'resume');
  assert.equal(resumed.status, 'active');
  assert.ok(resumed.speedMbps > 0);

  const failed = INITIAL_DOWNLOADS[3];
  const retried = transitionDownloadStatus(failed, 'retry');
  assert.equal(retried.status, 'active');
  assert.equal(retried.errorReason, undefined);

  const progressed = advanceActiveDownloads([active]);
  assert.ok(progressed[0].downloadedMb > active.downloadedMb);
});

test('player session state machine supports playing, paused, completed, and empty states', () => {
  const item = MEDIA_ITEMS[0];
  const initial = reducePlayerSession(
    { activeItemId: null, status: 'empty', positionSec: 0, queueIds: [] },
    { type: 'PLAY_ITEM', item, queueIds: ['mov-meridian-dust'] }
  );
  assert.equal(initial.status, 'playing');
  assert.equal(initial.positionSec, item.progressSec);

  const paused = reducePlayerSession(initial, { type: 'TOGGLE_PLAY_PAUSE' });
  assert.equal(paused.status, 'paused');

  const completed = reducePlayerSession(paused, {
    type: 'MARK_COMPLETED',
    durationSec: item.durationSec,
  });
  assert.equal(completed.status, 'completed');
  assert.equal(completed.positionSec, item.durationSec);

  const restarted = reducePlayerSession(completed, { type: 'TOGGLE_PLAY_PAUSE' });
  assert.equal(restarted.status, 'playing');
  assert.equal(restarted.positionSec, 0);

  const cleared = reducePlayerSession(restarted, { type: 'CLEAR_HISTORY' });
  assert.equal(cleared.status, 'empty');
  assert.equal(cleared.activeItemId, null);
});

test('subtitle shift and AI mood playlist generation work deterministically', () => {
  assert.equal(shiftSubtitleTimestamp(10.5, -250), 10.25);
  assert.equal(shiftSubtitleTimestamp(0.1, -500), 0);

  const playlist = generateAiMoodPlaylist('rain', MEDIA_ITEMS);
  assert.equal(playlist.kind, 'ai');
  assert.ok(playlist.itemIds.includes('ani-glass-station-09'));
});
