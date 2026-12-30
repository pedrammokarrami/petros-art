import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Folder,
  FolderTree,
  Heart,
  Languages,
  ListPlus,
  Pause,
  Play,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { LOCAL_FOLDERS } from '../data/sampleMedia';
import {
  DownloadItem,
  MediaCategory,
  MediaItem,
  Playlist,
  RoomFocus,
} from '../types/media';
import {
  formatTimecode,
  getCategoryLabel,
  inferCategoryFromFilename,
  shiftSubtitleTimestamp,
} from '../utils/mediaEngine';
import { MediaArtwork } from './MediaArtwork';

interface SpatialOverlayLayersProps {
  focus: RoomFocus;
  collectionScope: MediaCategory | 'all' | 'playlists' | 'folders';
  mediaItems: MediaItem[];
  downloads: DownloadItem[];
  playlists: Playlist[];
  onClose: () => void;
  onChangeCollectionScope: (
    scope: MediaCategory | 'all' | 'playlists' | 'folders'
  ) => void;
  onPlayItem: (item: MediaItem, enterImmersive?: boolean) => void;
  onToggleFavorite: (id: string) => void;
  onStartDownload: (
    url: string,
    destinationFolder: string
  ) => { ok: boolean; error?: string };
  onTransitionDownload: (id: string, action: 'pause' | 'resume' | 'retry') => void;
  onSimulateDownloadTick: () => void;
  onPlayCompletedDownload: (dl: DownloadItem) => void;
  onCreateManualPlaylist: (title: string, description: string, ids: string[]) => void;
  onCreateAiPlaylist: (mood: string) => void;
  onDeletePlaylist: (id: string) => void;
}

export const SpatialOverlayLayers: React.FC<SpatialOverlayLayersProps> = ({
  focus,
  collectionScope,
  mediaItems,
  downloads,
  playlists,
  onClose,
  onChangeCollectionScope,
  onPlayItem,
  onToggleFavorite,
  onStartDownload,
  onTransitionDownload,
  onSimulateDownloadTick,
  onPlayCompletedDownload,
  onCreateManualPlaylist,
  onCreateAiPlaylist,
  onDeletePlaylist,
}) => {
  // Transfer Conduit State
  const [urlInput, setUrlInput] = useState('');
  const [folderInput, setFolderInput] = useState('');
  const [dlError, setDlError] = useState<string | null>(null);

  // Collection & Playlist State
  const [selectedFolder, setSelectedFolder] = useState(LOCAL_FOLDERS[0].path);
  const [plTitle, setPlTitle] = useState('');
  const [plSelectedIds, setPlSelectedIds] = useState<string[]>([
    mediaItems[0].id,
    mediaItems[4].id,
  ]);
  const [moodPrompt, setMoodPrompt] = useState('');

  // Contextual AI Lens State
  const [aiMediaId, setAiMediaId] = useState(mediaItems[0].id);
  const [targetLang, setTargetLang] = useState<'Spanish' | 'French' | 'Japanese'>('Spanish');
  const [syncOffsetMs, setSyncOffsetMs] = useState(-150);
  const [subExported, setSubExported] = useState(false);
  const [animeVerified, setAnimeVerified] = useState(false);
  const [foldersOrganized, setFoldersOrganized] = useState(false);

  const filteredMedia = useMemo(() => {
    if (collectionScope === 'all') return mediaItems;
    if (collectionScope === 'folders') {
      return mediaItems.filter((m) => m.folderPath.startsWith(selectedFolder));
    }
    if (collectionScope === 'playlists') return [];
    return mediaItems.filter((m) => m.category === collectionScope);
  }, [mediaItems, collectionScope, selectedFolder]);

  if (focus !== 'collections' && focus !== 'transfers' && focus !== 'ai-lens') {
    return null;
  }

  // =========================================================================
  // IN-CONTEXT LAYER: LIVE TRANSFER CONDUIT (Downloads)
  // =========================================================================
  if (focus === 'transfers') {
    const preview = urlInput.trim()
      ? inferCategoryFromFilename(urlInput.split('/').pop() || 'stream.mkv')
      : null;

    return (
      <div
        role="dialog"
        aria-label="Live transfer conduit"
        className="fixed inset-x-0 top-20 bottom-0 z-40 overflow-y-auto px-5 md:px-10 pb-32 animate-spatial-emerge"
      >
        <div className="max-w-[980px] mx-auto optical-glass-foreground rounded-[28px] p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div className="space-y-0.5">
              <p className="text-xs text-[#E09155] font-medium">
                Live Transfer Environment
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">
                Active Queues &amp; Direct Stream Capture
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSimulateDownloadTick}
                className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-[#F4F1EA]"
              >
                Advance Active
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Return to screening room"
                className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                <span>Return to Room</span>
              </button>
            </div>
          </div>

          {/* Direct URL Drop Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onStartDownload(urlInput, folderInput);
              if (!res.ok) {
                setDlError(res.error ?? 'Enter a valid URL.');
                return;
              }
              setDlError(null);
              setUrlInput('');
              setFolderInput('');
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (dlError) setDlError(null);
                }}
                aria-label="Direct media stream URL"
                placeholder="Paste stream URL (e.g. https://cdn.vesper-media.example/Solar_Drift_4K.mkv)"
                className="md:col-span-7 h-11 px-4 rounded-full bg-[#090A0D]/80 border border-white/[0.12] text-xs sm:text-sm text-[#F4F1EA] focus:outline-none focus:border-[#E09155]"
              />
              <input
                type="text"
                value={folderInput}
                onChange={(e) => setFolderInput(e.target.value)}
                aria-label="Destination folder"
                placeholder={preview ? preview.folder : 'Auto-sorted volume'}
                className="md:col-span-3 h-11 px-4 rounded-full bg-[#090A0D]/80 border border-white/[0.12] font-mono-num text-xs text-[#F4F1EA] focus:outline-none focus:border-[#E09155]"
              />
              <button
                type="submit"
                className="md:col-span-2 h-11 px-4 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Capture</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#9A968E]">
              <span>Sample URLs:</span>
              <button
                type="button"
                onClick={() =>
                  setUrlInput(
                    'https://cdn.vesper-media.example/films/Solar_Drift_4K.mkv'
                  )
                }
                className="text-[#E09155] hover:underline"
              >
                4K Cinema MKV
              </button>
              <button
                type="button"
                onClick={() =>
                  setUrlInput(
                    'https://cdn.vesper-media.example/audio/Glass_Harmonic_24bit.flac'
                  )
                }
                className="text-[#E09155] hover:underline"
              >
                Lossless FLAC
              </button>
              {preview && (
                <span className="ml-auto font-mono-num">
                  Auto-route: {preview.category} → {folderInput || preview.folder}
                </span>
              )}
            </div>
            {dlError && (
              <p role="alert" className="text-xs text-[#D96B6B]">
                {dlError}
              </p>
            )}
          </form>

          {/* Transfer List */}
          <div className="space-y-3">
            {downloads.map((dl) => (
              <div
                key={dl.id}
                className={`rounded-2xl p-4 border transition-colors ${
                  dl.status === 'failed'
                    ? 'bg-[#241618]/80 border-[#D96B6B]/35'
                    : dl.status === 'paused'
                      ? 'bg-white/[0.03] border-white/[0.07]'
                      : 'bg-white/[0.05] border-white/[0.12]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span
                        className={
                          dl.status === 'active'
                            ? 'text-[#E09155] font-semibold'
                            : dl.status === 'completed'
                              ? 'text-[#73A98A] font-semibold'
                              : dl.status === 'failed'
                                ? 'text-[#D96B6B] font-semibold'
                                : 'text-[#9A968E] font-semibold'
                        }
                      >
                        {dl.status === 'active'
                          ? 'Downloading'
                          : dl.status === 'completed'
                            ? 'Ready in Volume'
                            : dl.status === 'failed'
                              ? 'Interrupted'
                              : 'Paused'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[#9A968E] truncate">
                        {dl.destinationFolder}
                      </span>
                    </div>
                    <p className="font-display text-base font-semibold text-[#F4F1EA] truncate">
                      {dl.title}
                    </p>
                    {dl.errorReason && (
                      <p className="text-xs text-[#D96B6B] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{dl.errorReason}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono-num text-xs">
                      <p className="text-[#F4F1EA]">
                        {dl.status === 'active'
                          ? `${dl.speedMbps} MB/s`
                          : `${dl.progressPct}%`}
                      </p>
                      <p className="text-[11px] text-[#9A968E]">
                        {dl.downloadedMb} / {dl.totalSizeMb} MB
                      </p>
                    </div>

                    {dl.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => onTransitionDownload(dl.id, 'pause')}
                        className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                    )}
                    {dl.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => onTransitionDownload(dl.id, 'resume')}
                        className="px-3.5 py-2 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Resume</span>
                      </button>
                    )}
                    {dl.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onTransitionDownload(dl.id, 'retry')}
                        className="px-3.5 py-2 rounded-full bg-[#D96B6B]/25 text-[#F4F1EA] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Retry</span>
                      </button>
                    )}
                    {dl.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => onPlayCompletedDownload(dl)}
                        className="px-3.5 py-2 rounded-full bg-[#73A98A]/25 text-[#F4F1EA] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#73A98A]" />
                        <span>Screen</span>
                      </button>
                    )}
                  </div>
                </div>

                {dl.status !== 'completed' && (
                  <div className="mt-3 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full origin-left transition-transform duration-300 ${
                        dl.status === 'failed'
                          ? 'bg-[#D96B6B]'
                          : dl.status === 'paused'
                            ? 'bg-[#9A968E]'
                            : 'bg-[#E09155]'
                      }`}
                      style={{ transform: `scaleX(${dl.progressPct / 100})` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // IN-CONTEXT LAYER: AI MEDIA INTELLIGENCE LENS
  // =========================================================================
  if (focus === 'ai-lens') {
    const selectedMedia =
      mediaItems.find((m) => m.id === aiMediaId) ?? mediaItems[0];
    const cues = selectedMedia.subtitles?.[0]?.cues ?? [
      {
        id: 'ai-c1',
        startSec: 18,
        endSec: 25,
        text: 'Acoustic floor calibrated at 48 kHz studio reference.',
        translatedText: 'Piso acústico calibrado a referencia de estudio de 48 kHz.',
      },
      {
        id: 'ai-c2',
        startSec: 26,
        endSec: 34,
        text: 'Bilingual dialogue track synchronized to room impulse.',
        translatedText: 'Pista de diálogo bilingüe sincronizada al impulso de sala.',
      },
    ];

    return (
      <div
        role="dialog"
        aria-label="Contextual AI media lens"
        className="fixed inset-x-0 top-20 bottom-0 z-40 overflow-y-auto px-5 md:px-10 pb-32 animate-spatial-emerge"
      >
        <div className="max-w-[1040px] mx-auto optical-glass-foreground rounded-[28px] p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div className="space-y-0.5">
              <p className="text-xs text-[#E09155] font-medium flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Integrated Media Intelligence</span>
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">
                Subtitles, Sync, Anime Recognition &amp; Volume Auto-Sort
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Return to Room</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Subtitle Generator & Translator */}
            <div className="lg:col-span-7 space-y-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[#E09155]" />
                  <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                    Whisper Subtitles &amp; Translation
                  </h3>
                </div>
                <select
                  aria-label="Select media for subtitle alignment"
                  value={aiMediaId}
                  onChange={(e) => {
                    setAiMediaId(e.target.value);
                    setSubExported(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#090A0D] border border-white/[0.12] text-xs text-[#F4F1EA]"
                >
                  {mediaItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  {(['Spanish', 'French', 'Japanese'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setTargetLang(lang)}
                      className={`px-3 py-1 rounded-full transition-colors ${
                        targetLang === lang
                          ? 'bg-[#E09155] text-[#090A0D] font-semibold'
                          : 'bg-white/[0.06] text-[#9A968E]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 font-mono-num">
                  <span className="text-[#9A968E]">Sync:</span>
                  <span className="text-[#E09155]">
                    {syncOffsetMs >= 0 ? `+${syncOffsetMs}` : syncOffsetMs} ms
                  </span>
                  <input
                    type="range"
                    min={-500}
                    max={500}
                    step={50}
                    aria-label="Subtitle sync offset"
                    value={syncOffsetMs}
                    onChange={(e) => setSyncOffsetMs(Number(e.target.value))}
                    className="w-24 accent-[#E09155]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {cues.map((cue) => (
                  <div
                    key={cue.id}
                    className="rounded-xl bg-[#090A0D]/75 border border-white/[0.06] p-3 space-y-1"
                  >
                    <p className="font-mono-num text-[11px] text-[#E09155]">
                      {formatTimecode(
                        shiftSubtitleTimestamp(cue.startSec, syncOffsetMs)
                      )}{' '}
                      →{' '}
                      {formatTimecode(
                        shiftSubtitleTimestamp(cue.endSec, syncOffsetMs)
                      )}
                    </p>
                    <p className="text-xs text-[#F4F1EA]">{cue.text}</p>
                    <p className="text-xs text-[#73A98A]">
                      [{targetLang}]{' '}
                      {targetLang === 'Spanish' && cue.translatedText
                        ? cue.translatedText
                        : targetLang === 'French'
                          ? 'Écoutez la voûte — la pression chute trois minutes avant le crépuscule.'
                          : 'アーチの響きを聞いて——日没の三分前に気圧が下がる。'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSubExported(true)}
                  className="px-4 py-2 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>
                    {subExported
                      ? 'Synced & Embedded (.SRT)'
                      : 'Generate & Sync Subtitles'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onPlayItem(selectedMedia, true)}
                  className="px-4 py-2 rounded-full bg-white/[0.08] text-xs font-medium text-[#F4F1EA]"
                >
                  Screen with Subtitles
                </button>
              </div>
            </div>

            {/* Recognition + Folder Organization */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-5 space-y-3">
                <p className="text-xs font-semibold text-[#F4F1EA]">
                  Anime &amp; Cinema Recognition
                </p>
                <p className="font-mono-num text-[11px] text-[#9A968E]">
                  KMG_S01E09_1080p_DualAudio.mkv
                </p>
                <p className="text-xs text-[#F4F1EA]">
                  {animeVerified
                    ? 'Verified: Glass Station Nine · Ep. 09 (AniDB #18492)'
                    : 'Audio fingerprint ready to bind artwork & episode guide.'}
                </p>
                <button
                  type="button"
                  onClick={() => setAnimeVerified(true)}
                  className="w-full py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-[#F4F1EA] flex items-center justify-center gap-1.5"
                >
                  {animeVerified && <Check className="w-3.5 h-3.5 text-[#73A98A]" />}
                  <span>
                    {animeVerified ? 'Metadata Bound' : 'Verify Anime Match'}
                  </span>
                </button>
              </div>

              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-[#E09155]" />
                  <p className="text-xs font-semibold text-[#F4F1EA]">
                    Automatic Folder Organization
                  </p>
                </div>
                <p className="font-mono-num text-[11px] text-[#9A968E]">
                  /Inbox/LensTest_65mm.mov →{' '}
                  <span className="text-[#73A98A]">/Volumes/Cinema/Camera Tests/</span>
                </p>
                <button
                  type="button"
                  onClick={() => setFoldersOrganized(true)}
                  className="w-full py-2 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold"
                >
                  {foldersOrganized
                    ? 'Local Volumes Organized'
                    : 'Auto-Organize Inbox'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // IN-CONTEXT LAYER: SPATIAL COLLECTION & PLAYLIST ARC
  // =========================================================================
  return (
    <div
      role="dialog"
      aria-label="Spatial collection and playlist archive"
      className="fixed inset-x-0 top-20 bottom-0 z-40 overflow-y-auto px-5 md:px-10 pb-32 animate-spatial-emerge"
    >
      <div className="max-w-[1140px] mx-auto optical-glass-foreground rounded-[28px] p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Media' },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'Series' },
                { id: 'anime', label: 'Anime' },
                { id: 'music', label: 'Music' },
                { id: 'podcast', label: 'Podcasts' },
                { id: 'playlists', label: 'Smart Playlists' },
                { id: 'folders', label: 'Local Volumes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeCollectionScope(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  collectionScope === tab.id
                    ? 'bg-[#E09155] text-[#090A0D]'
                    : 'bg-white/[0.06] text-[#9A968E] hover:text-[#F4F1EA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F4F1EA] flex items-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            <span>Return to Room</span>
          </button>
        </div>

        {/* Playlists In-Context Builder & Collections */}
        {collectionScope === 'playlists' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!plTitle.trim() || plSelectedIds.length === 0) return;
                  onCreateManualPlaylist(
                    plTitle.trim(),
                    'Curated inside Vesper spatial collection.',
                    plSelectedIds
                  );
                  setPlTitle('');
                }}
                className="lg:col-span-7 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
                  <ListPlus className="w-4 h-4 text-[#E09155]" />
                  <span>Assemble Custom Sequence</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={plTitle}
                    onChange={(e) => setPlTitle(e.target.value)}
                    placeholder="New playlist title..."
                    aria-label="Custom playlist name"
                    className="flex-1 h-10 px-4 rounded-full bg-[#090A0D]/80 border border-white/[0.1] text-xs text-[#F4F1EA] focus:outline-none focus:border-[#E09155]"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mediaItems.map((m) => {
                    const picked = plSelectedIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setPlSelectedIds((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((x) => x !== m.id)
                              : [...prev, m.id]
                          )
                        }
                        className={`px-3 py-1 rounded-full text-[11px] border ${
                          picked
                            ? 'bg-[#E09155]/20 border-[#E09155]/50 text-[#F4F1EA]'
                            : 'border-white/10 text-[#9A968E]'
                        }`}
                      >
                        {m.title}
                      </button>
                    );
                  })}
                </div>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onCreateAiPlaylist(moodPrompt.trim() || 'Rainy Late Night');
                  setMoodPrompt('');
                }}
                className="lg:col-span-5 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#E09155] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Mood Sequencer</span>
                  </p>
                  <input
                    type="text"
                    value={moodPrompt}
                    onChange={(e) => setMoodPrompt(e.target.value)}
                    placeholder="Mood or pacing (e.g. Analog Focus)..."
                    aria-label="AI playlist mood prompt"
                    className="w-full h-10 px-4 rounded-full bg-[#090A0D]/80 border border-white/[0.1] text-xs text-[#F4F1EA]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.16] text-xs font-semibold text-[#F4F1EA]"
                >
                  Generate AI Mix
                </button>
              </form>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {playlists.map((pl) => {
                const lead =
                  mediaItems.find((m) => m.id === pl.itemIds[0]) ?? mediaItems[0];
                return (
                  <div
                    key={pl.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <MediaArtwork
                        src={lead.artwork}
                        title={pl.title}
                        category={lead.category}
                        className="w-12 h-12 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-[#F4F1EA] truncate">
                          {pl.title}
                        </p>
                        <p className="text-xs text-[#9A968E] truncate">
                          {pl.kind === 'ai' ? 'AI Generated' : pl.kind} ·{' '}
                          {pl.itemIds.length} items · {pl.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPlayItem(lead, true)}
                        className="px-4 py-1.5 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold"
                      >
                        Play
                      </button>
                      {pl.kind !== 'favorites' && (
                        <button
                          type="button"
                          onClick={() => onDeletePlaylist(pl.id)}
                          aria-label={`Delete ${pl.title}`}
                          className="p-2 text-[#9A968E] hover:text-[#D96B6B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : collectionScope === 'folders' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-1.5">
              {LOCAL_FOLDERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFolder(f.path)}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                    selectedFolder === f.path
                      ? 'bg-[#E09155]/15 border border-[#E09155]/45 text-[#F4F1EA]'
                      : 'bg-white/[0.03] border border-white/[0.06] text-[#9A968E]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Folder className="w-4 h-4 text-[#E09155] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F1EA] truncate">
                        {f.label}
                      </p>
                      <p className="font-mono-num text-[10px] truncate">
                        {f.path}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] shrink-0">
                    {f.totalSizeLabel}
                  </span>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-5 divide-y divide-white/[0.06]">
              {filteredMedia.length === 0 ? (
                <p className="text-xs text-[#9A968E] py-6">
                  Select Feature Films, Anime, Lossless, or Inbox to screen active clips in this volume.
                </p>
              ) : (
                filteredMedia.map((m) => (
                  <div
                    key={m.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F1EA] truncate">
                        {m.fileName}
                      </p>
                      <p className="text-[11px] text-[#9A968E]">
                        {m.title} · {m.fileSizeLabel} · {m.codec}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPlayItem(m, true)}
                      className="px-3.5 py-1.5 rounded-full bg-[#E09155] text-[#090A0D] text-xs font-semibold shrink-0"
                    >
                      Play
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Distinct Category Media List */
          <div className="divide-y divide-white/[0.06]">
            {filteredMedia.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <MediaArtwork
                    src={item.artwork}
                    title={item.title}
                    category={item.category}
                    accentHue={item.accentHue}
                    className={`shrink-0 ${
                      item.category === 'music'
                        ? 'w-14 h-14 rounded-full'
                        : 'w-20 h-14 rounded-xl'
                    }`}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] text-[#E09155] font-medium">
                      {getCategoryLabel(item.category)} · {item.codec}
                    </p>
                    <p className="font-display text-base font-semibold text-[#F4F1EA] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#9A968E] truncate">
                      {item.subtitle} · {item.fileSizeLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={`Favorite ${item.title}`}
                    className={`min-h-[38px] min-w-[38px] rounded-full border border-white/10 flex items-center justify-center ${
                      item.isFavorite
                        ? 'text-[#E09155] bg-[#E09155]/15'
                        : 'text-[#9A968E]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlayItem(item, true)}
                    className="min-h-[38px] px-4 rounded-full bg-[#E09155] hover:bg-[#EB9F65] text-[#090A0D] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Screen</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
