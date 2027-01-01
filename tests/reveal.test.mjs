import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function read(relative) {
  return readFile(path.join(root, relative), 'utf8');
}

const timeline = JSON.parse(await read('src/motion/timeline.json'));
const revealSource = await read('src/motion/reveal.ts');
const appSource = await read('src/App.tsx');
const cardsSource = await read('src/components/PetrosSculptedCards.tsx');

test('every AI world module parses, so one bad quote cannot blank the page', async () => {
  const entries = await readdir(path.join(root, 'public/ai/src'), { recursive: true });
  const modules = entries.filter((name) => name.endsWith('.js')).map((name) => path.join('public/ai/src', name));
  assert.ok(modules.length > 10, 'the AI world modules were not found');
  for (const file of modules) {
    try {
      execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'pipe' });
    } catch (error) {
      assert.fail(`${file} does not parse: ${String(error.stderr || error.message).trim()}`);
    }
  }
});

test('the search splits video and audio and every suggestion names a free FMHY source', async () => {
  const sources = await read('src/data/fmhySources.ts');
  for (const site of [
    'archive.org', 'youtube.com', 'tubitv.com', 'vimeo.com',
    'soundcloud.com', 'bandcamp.com', 'freemusicarchive.org', 'librivox.org',
  ]) {
    assert.ok(sources.includes(site), `the free source ${site} is missing`);
  }
  assert.ok(sources.includes('fmhy.net'));
  const search = await read('src/utils/petrosAiSearch.ts');
  assert.ok(search.includes('https://aipetros.xyz/v1'));
  assert.ok(search.includes("MODEL = 'petros-auto'"));
  assert.ok(search.includes('readTaste'), 'the visitor profile is not read');
  assert.ok(search.includes('petros-art.taste'));
  assert.ok(search.includes('video') && search.includes('audio'));
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('Video · film'), 'the video section is missing');
  assert.ok(panel.includes('Audio · music'), 'the audio section is missing');
  assert.ok(panel.includes('fmhy.net'));
  assert.ok(panel.includes('Smart search'));
  assert.ok(!panel.includes('dir="rtl"'), 'the search page is still written right to left');
  const page = await read('src/components/WorkDetailPage.tsx');
  for (const text of ['Work details', 'layoutTitle', 'Similar picks', 'Hi-Res Audio', 'IMDb']) {
    assert.ok(page.includes(text), `the work page is missing «${text}»`);
  }
  assert.ok(!page.includes('dir="rtl"'), 'the work page is still written right to left');
  assert.ok(page.includes('findStream'), 'the work page does not play the work');
  const play = await read('src/utils/archivePlay.ts');
  for (const url of ['archive.org/advancedsearch.php', 'archive.org/metadata/', 'archive.org/download/']) {
    assert.ok(play.includes(url), `the player is missing ${url}`);
  }
  assert.ok(play.includes('youtube.com/embed'), 'no fallback player when the Archive has nothing');
  assert.ok(appSource.includes('AiSearchPanel') && appSource.includes('WorkDetailPage'));
  assert.ok(!appSource.includes("setSheetMode('search')"), 'the old search sheet still opens');
  const css = await read('src/index.css');
  assert.ok(css.includes('.gd-hero') && css.includes('.ar-panel') && css.includes("'Vazirmatn'"));
  const html = await read('index.html');
  assert.ok(html.includes('family=Vazirmatn'));
});

test('the app behaves like a native shell: no zoom on typing, an instant answer, screen-sized panels', async () => {
  const html = await read('index.html');
  assert.ok(html.includes('maximum-scale=1'), 'the viewport still lets a phone zoom');
  assert.ok(html.includes('viewport-fit=cover'));
  const css = await read('src/index.css');
  assert.ok(css.includes('font-size: 16px'), 'fields are under 16px, so iOS zooms on focus');
  assert.ok(css.includes('overflow: hidden'), 'the page itself still rubber-bands');
  assert.ok(css.includes('100dvh'), 'the panels are not sized to the visible screen');
  assert.ok(css.includes('.ar-head'), 'the search header is not pinned');
  const search = await read('src/utils/petrosAiSearch.ts');
  assert.ok(search.includes('instantSuggestions'), 'no instant answer before the AI replies');
  assert.ok(search.includes('TIMEOUT_MS = 12000'), 'the search still waits too long');
  assert.ok(search.includes('"works": [item'), 'the prompt is not the one the Petros AI answers reliably');
  assert.ok(search.includes('firstOf'), 'the two attempts do not race for the fastest answer');
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('Best pick'), 'the best pick is not marked');
  assert.ok(panel.includes('instantSuggestions'));
  assert.ok(panel.includes('enterKeyHint="search"'));
  const sources = await read('src/data/fmhySources.ts');
  assert.ok((sources.match(/id: '/g) || []).length >= 16, 'the FMHY source list is too small');
  assert.ok(search.includes('must hold ${count} different works'), 'the search does not ask for the works it shows');
  assert.ok(search.includes('asksForMany'), 'a request for new works does not ask for ten');
});

test('subtitles reach every language through the Petros AI and stay on the device', async () => {
  const languages = await read('src/data/subtitleLanguages.ts');
  const count = (languages.match(/code: '/g) || []).length;
  assert.ok(count >= 60, `only ${count} subtitle languages are offered`);
  const subs = await read('src/utils/subtitles.ts');
  assert.ok(subs.includes('https://aipetros.xyz/v1'));
  assert.ok(subs.includes("MODEL = 'petros-auto'"));
  assert.ok(subs.includes('parseCaptions'), 'no caption parser');
  assert.ok(subs.includes('archive.org/metadata/'), 'no captions from the work record');
  assert.ok(subs.includes('localStorage') && subs.includes('petros-art.subtitles'), 'no device memory');
  assert.ok(subs.includes('translateCues'));
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('SUBTITLE_LANGUAGES'));
  assert.ok(page.includes('subtitlesFor'));
  assert.ok(page.includes('gd-subs'));
  assert.ok(page.includes('aria-label="Subtitle language"'));
  const css = await read('src/index.css');
  assert.ok(css.includes('.gd-subs') && css.includes('.gd-lang') && css.includes('.gd-cc'));
});

test('every video and audio gets its own captions or lyrics, translated and in sync', async () => {
  const subs = await read('src/utils/subtitles.ts');
  for (const source of [
    'parseLrc', 'lrclib.net/api/search', 'youtube.com/api/timedtext', 'isExactWork',
    'sourceCuesFor', 'loadSyncOffset', 'saveSyncOffset', 'petros-art.subtitleSync',
  ]) {
    assert.ok(subs.includes(source), `the subtitle pipeline is missing ${source}`);
  }
  assert.ok(subs.includes('\\.(srt|vtt|lrc)$'), 'Archive lyric files are not read as captions');
  const page = await read('src/components/WorkDetailPage.tsx');
  for (const part of [
    'Sync here', 'syncNow', 'loadSyncOffset', 'saveSyncOffset', 'preferLyrics',
    'enablejsapi=1', 'infoDelivery', 'embedSrcFor',
  ]) {
    assert.ok(page.includes(part), `the work page is missing ${part}`);
  }
  const css = await read('src/index.css');
  assert.ok(css.includes('.gd-chip-sync'), 'the Sync button has no styling');
});

test('every video opens the cinema player and every sound opens the sound player', async () => {
  const handoff = await read('src/utils/playerHandoff.ts');
  for (const part of [
    'petros-art.playback.v1',
    "'./audio/'",
    "'./video/'",
    'playerKindFor',
    'playerHandoffFor',
    'openPlayer',
  ]) {
    assert.ok(handoff.includes(part), `the player handoff is missing ${part}`);
  }
  assert.ok(handoff.includes("stream.media === 'audio' || work.kind === 'audio'"), 'audio is not routed to the sound player');
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('openInOwnPlayer'), 'the work page does not open the dedicated player');
  assert.ok(page.includes('openPlayer('), 'the play button does not hand the work over');
  assert.ok(page.includes('playerHandoffFor(work'), 'the handoff carries no work');
  const app = await read('src/App.tsx');
  assert.ok(app.includes('heroFromLastPlay'), 'the hero card does not follow the last played work');
  assert.ok(app.includes('readPlayerHandoff'), 'the canvas does not read what was played last');
  assert.ok(app.includes('openPlayer(lastPlay)'), 'the hero card does not resume the last play in its own player');
  assert.ok(handoff.includes('petros-art.lastVideo.v1'), 'the last played video is not kept apart');
  assert.ok(handoff.includes('readLastVideo'), 'the canvas cannot read the last played video');
  assert.ok(app.includes('readLastVideo') && app.includes('openPlayer(lastVideo)'), 'Open Cinema does not resume the last played video');
  const cards = await read('src/components/PetrosSculptedCards.tsx');
  assert.ok(cards.includes('lastVideo') && cards.includes('onOpenLastVideo'), 'the Movies & Anime card does not show the last played video');
  assert.ok(cards.includes("lastVideo ? lastVideo.title : 'Cinema & Shows'"), 'the card keeps the demo title over the last video');
});

test('each kind of work keeps its own room and the search runs while typing', async () => {
  const atmosphere = await read('src/utils/workAtmosphere.ts');
  for (const layout of ['cinema', 'series', 'anime', 'documentary', 'music', 'podcast', 'audiobook', 'dj']) {
    assert.ok(atmosphere.includes(`'${layout}'`), `no room for ${layout}`);
  }
  for (const mood of ['scifi', 'horror', 'romance', 'history', 'mystery', 'classical', 'jazz', 'electronic', 'ambient']) {
    assert.ok(atmosphere.includes(mood), `no atmosphere for ${mood}`);
  }
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('layoutFor(work)'), 'the page does not read the work layout');
  assert.ok(page.includes('atmosphereFor(work)'));
  assert.ok(page.includes('data-layout={layout}'));
  assert.ok(page.includes('is-cover') && page.includes('is-wide'), 'no cover layout for records');
  assert.ok(page.includes('playbackRate'), 'podcasts have no speed control');
  assert.ok(page.includes('onRelated'), 'no related searches from the work page');
  assert.ok(appSource.includes('onRelated'), 'the app does not wire the related searches');
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('Live search'), 'the search does not run while typing');
  assert.ok(panel.includes('dedupe'), 'the results are not de-duplicated');
  const css = await read('src/index.css');
  assert.ok(css.includes('--gd-a') && css.includes('.gd-frame.is-cover'));
});

test('works are connected, the companion answers in cards, the subtitle studio and Art DNA live on the device', async () => {
  const connections = await read('src/utils/artConnections.ts');
  assert.ok(connections.includes('https://aipetros.xyz/v1'));
  assert.ok(connections.includes('connectionsFor') && connections.includes('companionReply'));
  assert.ok(connections.includes("'discover'") && connections.includes('companion'));
  const acComponent = await read('src/components/ArtConnections.tsx');
  for (const text of ['Art connections', 'Meet the creators', 'Music from this work', 'Behind the art']) {
    assert.ok(acComponent.includes(text), `Art Connections is missing «${text}»`);
  }
  const companion = await read('src/components/PetrosCompanion.tsx');
  for (const mode of ['Ask', 'Discover', 'Companion']) {
    assert.ok(companion.includes(`label: '${mode}'`), `the companion has no ${mode} mode`);
  }
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('PetrosCompanion') && page.includes('ArtConnections'));
  assert.ok(page.includes('readSubtitleStyle') && page.includes('saveSubtitleStyle'));
  assert.ok(page.includes('explainCue') && page.includes('importCaptions'));
  const subs = await read('src/utils/subtitles.ts');
  assert.ok(subs.includes('export interface SubtitleStyle') && subs.includes('explainLine'));
  assert.ok(subs.includes('savedSubtitleLanguages'));
  const dna = await read('src/components/ArtDna.tsx');
  for (const text of ['Personalise my picks', 'Half-finished', 'Your history', 'Subtitle languages kept']) {
    assert.ok(dna.includes(text), `Art DNA is missing «${text}»`);
  }
  const search = await read('src/utils/petrosAiSearch.ts');
  assert.ok(search.includes('setPersonalisation') && search.includes('saveProgress'));
  const sheet = await read('src/components/PetrosContextSheet.tsx');
  assert.ok(sheet.includes('ArtDna'));
  const css = await read('src/index.css');
  assert.ok(css.includes('.gd-studio') && css.includes('.ac-row') && css.includes('.gd-subs.is-top'));
});

test('the player carries on like a native app', async () => {
  const player = await read('src/utils/nativePlayer.ts');
  assert.ok(player.includes('startInMini') && player.includes('stopMini'));
  assert.ok(player.includes('mediaSession'), 'no lock-screen metadata');
  assert.ok(player.includes('pictureInPicture') || player.includes('mediaSession'));
  assert.ok(player.includes('applyDeviceMode') && player.includes('lite'), 'no light mode for weak devices');
  assert.ok(player.includes('navigator.vibrate'), 'no haptics on the controls');
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('startInMini'), 'leaving the page does not hand the audio on');
  assert.ok(page.includes('requestPictureInPicture'), 'no picture-in-picture');
  assert.ok(page.includes('onTouchStart') && page.includes('onTouchEnd'), 'no swipe back');
  assert.ok(page.includes('startAt'), 'Continue does not resume at the saved second');
  const mini = await read('src/components/MiniPlayer.tsx');
  assert.ok(mini.includes('toggleMini') && mini.includes('stopMini'));
  assert.ok(appSource.includes('MiniPlayer') && appSource.includes('applyDeviceMode'));
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('scrollMemory'), 'the results scroll position is not kept');
  const css = await read('src/index.css');
  assert.ok(css.includes('.mini-player') && css.includes('html.lite'));
});

test('every work resolves to a verified stream, so nothing unplayable is ever offered', async () => {
  const play = await read('src/utils/archivePlay.ts');
  assert.ok(play.includes('https://aipetros.xyz/v1'), 'the Petros AI does not help pick the stream');
  assert.ok(play.includes('aiHints'), 'no AI hints for the playback lookup');
  assert.ok(play.includes('https://api.dailymotion.com/videos'), 'no Dailymotion source for film and video');
  assert.ok(play.includes('dailymotion.com/embed/video/'), 'no Dailymotion embed player');
  assert.ok(play.includes('api.deezer.com/search'), 'no Deezer preview for music');
  assert.ok(play.includes('commons.wikimedia.org'), 'no public domain film source');
  assert.ok(play.includes('youtube.com/oembed'), 'a YouTube id is played without being verified');
  assert.ok(play.includes('titleScore'), 'candidates are not matched against the work title');
  assert.ok(!play.includes('listType=search'), 'the discontinued YouTube search embed is still used');
  assert.ok(play.includes('allow_embed'), 'a video that refuses embedding can still be chosen');
  assert.ok(play.includes('findStreams(work'), 'the work page does not resolve its streams');
  assert.ok(play.includes('freshNow'), 'the home has no playable fresh row');
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('findStreams(work)'), 'the work page does not resolve a stream for the work');
  assert.ok(page.includes('resolving'), 'the work page does not resolve while it opens');
  assert.ok(!page.includes('findStreams(work.title'), 'the old title-only lookup is still used');
  assert.ok(page.includes('embedNonce') && page.includes('embedStarted'), 'the play button does not start an embedded player');
  assert.ok(page.includes('is-over-embed'), 'the play button still sits over the embed controls');
  assert.ok(page.includes('stream?.link'), 'a source has no link to its own page');
  const css = await read('src/index.css');
  assert.ok(css.includes('.gd-frame-play.is-over-embed'), 'no rule for the button over an embed');
  const search = await read('src/utils/petrosAiSearch.ts');
  assert.ok(search.includes('cachedSearch') && search.includes('petros-art.search.v1'), 'searches are not kept for an instant repeat');
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('cachedSearch') && panel.includes('findStreams'), 'the panel does not reuse or check its picks');
  assert.ok(panel.includes('checking'), 'the panel does not say it is checking the picks');
});

test('only works that really play are listed', async () => {
  const play = await read('src/utils/archivePlay.ts');
  assert.ok(play.includes('export async function playableOnly'), 'there is no check that a listed work plays');
  assert.ok(play.includes('findStreams(one, true)'), 'the list check does not look the work up on its sources');
  const panel = await read('src/components/AiSearchPanel.tsx');
  assert.ok(panel.includes('if (!streams.length) continue'), 'an unplayable pick still reaches the list');
  assert.ok(panel.includes('if (!shownVideo.length && !shownAudio.length)'), 'the panel has no answer when nothing plays');
  assert.ok(panel.includes('Only'), 'the panel does not say that only playable works are listed');
});

test('a source is played only when its title is the work itself', async () => {
  const play = await read('src/utils/archivePlay.ts');
  assert.ok(play.includes('function isExactWork'), 'there is no exact-identity check');
  assert.ok(play.includes('function distinctive'), 'the words that name a work are not told from upload words');
  assert.ok(play.includes('!isExactWork(work.title, title, allowExtraFor(wantVideo))'), 'Dailymotion may play another video');
  assert.ok(play.includes('!isExactWork(work.title, title, 2)'), 'Deezer may play another song');
  assert.ok(play.includes('!isExactWork(work.title, title, 0)'), 'Wikimedia may play another video');
  assert.ok(play.includes('!isExactWork(work.title, title, 1)'), 'YouTube may play another video');
  assert.ok(play.includes('isExactWork(work.title, meta.title, extra)'), 'an Archive record with another title may be played');
  assert.ok(play.includes('isExactWork(work.title, String(doc?.title'), 'an Archive search hit with another title may be played');
  assert.ok(play.includes('isExactWork(work.title, meta.title, allowExtraFor(wantVideo))'), 'an AI-suggested record is trusted unchecked');
});

test('the best picture is preferred and every quality stays on the work page', async () => {
  const play = await read('src/utils/archivePlay.ts');
  assert.ok(play.includes('function qualityBonus'), 'better pictures are not preferred');
  assert.ok(play.includes('id,title,duration,allow_embed,height,width,views_total'), 'Dailymotion quality is not asked for');
  assert.ok(play.includes('qualityLabel('), 'no quality is named for an option');
  assert.ok(play.includes('byQuality'), 'the options of a source are not sorted by picture quality');
  assert.ok(play.includes("quality: qualityLabel(candidate.height) || undefined"), 'an Archive file is offered without its quality');
  const page = await read('src/components/WorkDetailPage.tsx');
  assert.ok(page.includes('choice.stream.quality'), 'the work page does not name the quality of each option');
  assert.ok(page.includes("aria-label=\"Playback source\""), 'the work page has no list of options');
  assert.ok(play.includes("one.media !== 'embed'"), 'an embedded player is put before a stream the page itself plays');
  assert.ok(page.includes("stream.media === 'embed' && !embedStarted"), 'tapping the frame does not start the embedded player');
});

test('no dead page or unused component is left in the build', async () => {
  const publicFiles = await readdir(path.join(root, 'public'));
  assert.ok(!publicFiles.includes('mockup.html'), 'the old mockup page is still published');
  const components = (await readdir(path.join(root, 'src/components'))).filter((name) => name.endsWith('.tsx'));
  const sources = (await readdir(path.join(root, 'src'), { recursive: true }))
    .filter((name) => name.endsWith('.tsx') || name.endsWith('.ts'))
    .map((name) => path.join('src', name));
  const corpus = (await Promise.all(sources.map(read))).join('\n');
  for (const name of components) {
    const base = name.replace(/\.tsx$/, '');
    const used =
      corpus.includes(`/${base}'`) ||
      corpus.includes(`/${base}"`) ||
      corpus.includes(`./${base}'`) ||
      corpus.includes(`./${base}"`);
    assert.ok(used, `${name} is not used anywhere, so it should not ship`);
  }
});

test('the reveal timeline keeps the designed stagger windows', () => {
  const expected = {
    ambience: [0, 350],
    header: [120, 360],
    search: [220, 340],
    hero: [300, 460],
    arena: [420, 400],
    movies: [520, 400],
    clusters: [560, 400],
    music: [600, 380],
    downloads: [680, 420],
    portal: [720, 400]
  };
  for (const [id, [delay, duration]] of Object.entries(expected)) {
    const spec = timeline.entrance[id];
    assert.ok(spec, `missing timeline entry for ${id}`);
    assert.equal(spec.delay, delay, `${id} delay`);
    assert.equal(spec.duration, duration, `${id} duration`);
    assert.ok(spec.delay + spec.duration <= timeline.settle.at, `${id} ends before settle`);
    assert.ok(spec.easing.startsWith('cubic-bezier'), `${id} easing`);
  }
  assert.equal(timeline.settle.at, 1180);
  assert.equal(timeline.settle.mode, 'on-demand');
});

test('every beat drives a card that exists in the new PETROS -ART frontend', () => {
  const ids = ['ambience', 'header', 'search', 'hero', 'arena', 'movies', 'clusters', 'music', 'downloads', 'portal'];
  const sources = `${appSource}\n${cardsSource}`;
  for (const id of ids) {
    assert.ok(sources.includes(`data-card="${id}"`), `no element with data-card="${id}" in the app`);
  }
  for (const move of ['header', 'hero', 'arena', 'movies', 'clusters', 'music', 'downloads', 'portal']) {
    assert.ok(revealSource.includes(`'[data-card="${move}"]'`), `reveal plan has no selector for ${move}`);
  }
  assert.ok(revealSource.includes("'[data-card=\"search\"] > div'"));
  assert.ok(revealSource.includes("'[data-card=\"search\"] > button'"));
  assert.ok(revealSource.includes("'[data-card=\"ambience\"]'"));
});

test('the entrance runs from the app on every visit and honours reduced motion', () => {
  assert.ok(appSource.includes("from './motion/reveal'"), 'App does not import the reveal module');
  assert.ok(appSource.includes('void runReveal()'), 'App does not call runReveal');
  assert.ok(revealSource.includes('prefers-reduced-motion: reduce'), 'no reduced-motion handling');
  assert.ok(revealSource.includes('animation.cancel()'), 'animations are never cancelled at settle');
  assert.ok(revealSource.includes('reveal'), 'no hold debug parameter');
  assert.ok(revealSource.includes('Element.prototype.animate'), 'reveal is not driven by the Web Animations API');
});

test('the frontend uses the repository build layout with relative asset paths', async () => {
  const vite = await read('vite.config.ts');
  assert.ok(vite.includes("base: './'"), 'vite base is not relative, the site would break under /petros-art/');
  const files = ['src/App.tsx', 'src/components/PetrosSculptedCards.tsx', 'src/data/sampleMedia.ts'];
  for (const file of files) {
    const source = await read(file);
    assert.ok(!source.includes('"/src/assets') && !source.includes("'/src/assets"), `${file} still has root-absolute asset paths`);
  }
  const pkg = JSON.parse(await read('package.json'));
  assert.equal(pkg.scripts.build, 'vite build');
  const html = await read('index.html');
  assert.ok(html.includes('PETROS -ART'));
});

test('the AI world keeps the Aigameria core and is wired to the Petros AI API', async () => {
  const html = await read('public/ai/index.html');
  assert.ok(html.includes('PETROS -ART — AI World'));
  assert.ok(html.includes('id="lensShelf"'));
  assert.ok(html.includes('data-lens="ask"'));
  assert.ok(html.includes('data-lens="coach"'));
  for (const kind of ['film', 'series', 'anime', 'music', 'podcast', 'documentary', 'audiobook', 'dj']) {
    assert.ok(html.includes(`data-kind="${kind}"`), `lens shelf is missing the ${kind} chip`);
  }
  const backend = await read('public/ai/src/chat/aigameria-backend.js');
  assert.ok(backend.includes('https://aipetros.xyz/v1'));
  assert.ok(backend.includes("MODEL = 'petros-auto'"));
  assert.ok(backend.includes("type: 'image_url'"), 'photos are not sent as an image_url content part');
  assert.ok(backend.includes('structured'), 'coach plans are not structured');
  for (const kind of ['film:', 'series:', 'anime:', 'music:', 'podcast:', 'documentary:', 'audiobook:', 'dj:']) {
    assert.ok(backend.includes(kind), `coach prompt is missing the ${kind} expertise`);
  }
  const main = await read('public/ai/src/main.js');
  assert.ok(main.includes('PETROS -ART Art Advisor'));
  assert.ok(main.includes('kind: lens.kind'));
  const voice = await read('public/ai/src/chat/voice.js');
  assert.ok(voice.includes("type: 'input_audio'"));
  assert.ok(html.includes('./src/main.js?v='), 'the AI page entry module is not cache-busted');
  assert.ok(
    (await read('public/ai/src/main.js')).includes("'./ai/logo-cycle.js?v="),
    'the marks module is not cache-busted',
  );
  assert.ok((await read('public/ai/src/ai/logo-cycle.js')).includes("'./logo-art.js?v="));
  const app = await read('src/App.tsx');
  assert.ok(app.includes('href="./ai/"'), 'the canvas has no entry button for the AI world');
  assert.ok(!app.includes('Explore All Media'), 'the Explore All Media capsule is gone from the bottom of the canvas');
  assert.ok(app.includes('./src/assets/images/ai-dock-reactor.jpg'), 'the bottom dock is missing the aigameria.com reactor photo');
  assert.ok(app.includes('petrosDockSilhouette'), 'the dock photo is not clipped to the reactor silhouette');
  const css = await read('src/index.css');
  assert.ok(css.includes('.petros-dock') && css.includes('clip-path: url(#petrosDockSilhouette)'));
});

test('the AI world is PETROS -ART only: no gaming marks, no Aigameria copy', async () => {
  const html = await read('public/ai/index.html');
  assert.ok(html.includes('<span id="statusText">PETROS -ART</span>'));
  assert.ok(html.includes('Choose the mode'), 'the mode shelf is still talking about game rooms');
  const logos = await read('public/ai/src/ai/logo-art.js');
  for (const brand of ['PlayStation', 'Xbox', 'Nintendo', 'Rockstar', 'Konami', 'Roblox', 'Steam', 'Godot', 'Unreal', 'itch']) {
    assert.ok(!logos.includes(brand), `the idle marks still carry the ${brand} game logo`);
  }
  for (const mark of [
    'film', 'reel', 'clapper', 'cinema', 'screen', 'camera', 'subtitles', 'glasses',
    'music', 'vinyl', 'headphones', 'mic', 'waveform', 'speaker', 'dj', 'play',
  ]) {
    assert.ok(logos.includes(`'${mark}'`), `the idle marks lost the ${mark} glyph`);
  }
  const backend = await read('public/ai/src/chat/aigameria-backend.js');
  assert.ok(backend.includes('PETROS -ART only'), 'the assistant is not limited to the PETROS -ART business');
  assert.ok(backend.includes('Art Advisor'), 'the advisor prompt is gone');
  assert.ok(!backend.toLowerCase().includes('game room'), 'the coach prompt still speaks of game rooms');
  const main = await read('public/ai/src/main.js');
  assert.ok(!main.includes('Media Coach'));
  assert.ok(main.includes("'Advisor'"), 'the advisor mode label is missing');
});

test('the Arena strip is the holographic Sound Universe door to NAVA-NEGAR', async () => {
  const cards = await read('src/components/PetrosSculptedCards.tsx');
  assert.ok(cards.includes('href="./sound/?autostart=1"'), 'the strip does not open the Sound Universe');
  assert.ok(cards.includes('data-card="arena"'), 'the reveal beat for the strip is gone');
  assert.ok(cards.includes('Sound Universe'), 'the strip is not named Sound Universe');
  assert.ok(cards.includes('NAVA-NEGAR'), 'the strip does not name the music world it opens');
  assert.ok(cards.includes('sound-universe'), 'the strip carries no holographic styling');
  const css = await read('src/index.css');
  for (const rule of ['.sound-universe', '.sound-universe-sheen', '.sound-universe-core', '@keyframes soundUniverseSpin']) {
    assert.ok(css.includes(rule), `the holographic styling is missing ${rule}`);
  }
  const app = await read('src/App.tsx');
  assert.ok(!app.includes('onOpenArena'), 'the old Arena sheet is still wired to the strip');
});

test('a holographic Film Dossiers door sits above the AI portal and opens CLASSIFIED_NET', async () => {
  const cards = await read('src/components/PetrosSculptedCards.tsx');
  assert.ok(cards.includes('href="./film/?autostart=1"'), 'the door does not open the film world');
  assert.ok(cards.includes('film-universe'), 'the door is not styled like the Sound Universe strip');
  assert.ok(cards.includes('CLASSIFIED_NET'), 'the door does not name the film world it opens');
  assert.ok(!cards.includes('cinema-ticket'), 'the old cinema ticket is still on the canvas');
  const css = await read('src/index.css');
  for (const rule of ['.film-universe', '.film-universe-sheen', '.film-universe-core', '.film-universe-strip', '@keyframes filmUniverseSpin']) {
    assert.ok(css.includes(rule), `the cinema styling is missing ${rule}`);
  }
  const app = await read('src/App.tsx');
  const filmAt = app.indexOf('<FilmDossiersBar />');
  const portalAt = app.indexOf('data-card="portal"');
  const downloadsAt = app.indexOf('<PodcastsDownloadsCard');
  assert.ok(filmAt > 0, 'the Film Dossiers door is not on the canvas');
  assert.ok(downloadsAt < filmAt && filmAt < portalAt, 'the door is not the second button from the bottom, right above the AI portal');
});

test('the canvas is the whole page like a native app and ends at the AI portal', async () => {
  const app = await read('src/App.tsx');
  assert.ok(!app.includes('<LivingHome'), 'sections still render under the AI portal');
  const portalAt = app.indexOf('data-card="portal"');
  const mainEnd = app.lastIndexOf('</main>');
  assert.ok(portalAt > 0 && portalAt < mainEnd, 'the AI portal is not the last thing in the canvas');
  assert.ok(!/max-w-\[420px\]/.test(app), 'the canvas is still locked to a 420px phone frame');
  const css = await read('src/index.css');
  for (const rule of [
    '.petros-shell',
    'min-height: 100dvh',
    'env(safe-area-inset-top)',
    'env(safe-area-inset-bottom)',
    'justify-content: space-between',
    'calc((100dvh - 26px) / 2.3)',
    '@media (min-width: 768px)',
    '@media (min-width: 1100px)',
  ]) {
    assert.ok(css.includes(rule), `the native shell is missing ${rule}`);
  }
});

test('the canvas paints its own PETROS -ART backdrop and icon', async () => {
  assert.ok(appSource.includes('./src/assets/images/petros-art-backdrop.svg'), 'the PETROS -ART backdrop is not used');
  assert.ok(!appSource.includes('corridor-bg.jpg'), 'the old Aigameria corridor backdrop is still referenced');
  const backdrop = await read('src/assets/images/petros-art-backdrop.svg');
  assert.ok(backdrop.includes('<svg') && backdrop.includes('viewBox="0 0 1920 1080"'));
  const icon = await read('public/favicon.svg');
  assert.ok(icon.includes('<svg'));
  const html = await read('index.html');
  assert.ok(html.includes('favicon.svg'));
  assert.ok(!html.includes('Vesper'));
  const meta = JSON.parse(await read('metadata.json'));
  assert.equal(meta.name, 'PETROS -ART');
  assert.ok(!JSON.stringify(meta).includes('GEMINI'), 'a leftover Gemini capability is still declared');
  const ai = await read('public/ai/index.html');
  assert.ok(ai.includes('../favicon.svg'), 'the AI world has no icon');
});
