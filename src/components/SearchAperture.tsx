import React, { useMemo, useState } from 'react';
import {
  Folder,
  Heart,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { LOCAL_FOLDERS } from '../data/sampleMedia';
import { MediaItem } from '../types/media';
import {
  SearchFilterScope,
  formatTimecode,
  searchMediaGrouped,
} from '../utils/mediaEngine';
import { MediaArtwork } from './MediaArtwork';

interface SearchApertureProps {
  isOpen: boolean;
  query: string;
  mediaItems: MediaItem[];
  onQueryChange: (q: string) => void;
  onOpen: () => void;
  onClose: () => void;
  onPlayItem: (item: MediaItem, enterImmersive?: boolean) => void;
  onToggleFavorite: (id: string) => void;
  onOpenDownloadsWithQuery: () => void;
}

const SCOPES: { id: SearchFilterScope; label: string }[] = [
  { id: 'all', label: 'All Media' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'music', label: 'Music' },
  { id: 'podcast', label: 'Podcasts' },
  { id: 'downloaded', label: 'Local Files' },
  { id: 'folders', label: 'Volumes' },
];

export const SearchAperture: React.FC<SearchApertureProps> = ({
  isOpen,
  query,
  mediaItems,
  onQueryChange,
  onOpen,
  onClose,
  onPlayItem,
  onToggleFavorite,
  onOpenDownloadsWithQuery,
}) => {
  const [scope, setScope] = useState<SearchFilterScope>('all');

  const grouped = useMemo(
    () => searchMediaGrouped(mediaItems, query, scope),
    [mediaItems, query, scope]
  );

  const matchedFolders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LOCAL_FOLDERS.filter(
      (f) =>
        !q ||
        f.label.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <>
      {/* TOP FLOATING OPTICAL SEARCH APERTURE (No Navbar, No Tabs) */}
      <div className="w-full max-w-[480px]">
        <div
          className={`optical-lens-aperture rounded-full px-4 py-2 flex items-center gap-3 transition-all duration-300 ${
            isOpen ? 'ring-1 ring-[#E09155]/60 scale-[1.02]' : ''
          }`}
        >
          <Search className="w-4 h-4 text-[#E09155] shrink-0" />
          <input
            type="text"
            value={query}
            onFocus={onOpen}
            onChange={(e) => {
              if (!isOpen) onOpen();
              onQueryChange(e.target.value);
            }}
            placeholder="Search room, filenames (KMG_S01E09), FLAC, or volumes..."
            aria-label="Optical spatial search"
            className="w-full bg-transparent text-xs sm:text-sm text-[#F4F1EA] placeholder:text-[#9A968E]/80 focus:outline-none"
          />
          {isOpen ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Return to screening room"
              className="px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-medium text-[#F4F1EA] flex items-center gap-1 shrink-0"
            >
              <X className="w-3 h-3" />
              <span>Esc</span>
            </button>
          ) : (
            <span className="hidden sm:inline font-mono-num text-[11px] text-[#9A968E] px-2 py-0.5 rounded-full border border-white/10">
              /
            </span>
          )}
        </div>
      </div>

      {/* IN-PLACE SPATIAL SEARCH OVERLAY (Layer 3 Foreground) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Focused spatial search"
          className="fixed inset-x-0 top-20 bottom-0 z-40 overflow-y-auto px-5 md:px-10 pb-32 animate-spatial-emerge"
        >
          <div className="max-w-[1040px] mx-auto optical-glass-foreground rounded-[28px] p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {SCOPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScope(s.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      scope === s.id
                        ? 'bg-[#E09155] text-[#090A0D]'
                        : 'bg-white/[0.06] text-[#9A968E] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs text-[#E09155]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Filename Matching Active</span>
              </div>
            </div>

            {/* Instant Prompt Chips */}
            <div className="flex flex-wrap items-center gap-3 text-xs border-b border-white/[0.07] pb-4">
              <span className="text-[#9A968E]">Quick jump:</span>
              {['Meridian', 'KMG_S01E09', 'FLAC', 'Nordic', 'Acoustics'].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onQueryChange(term)}
                    className="text-[#F4F1EA]/85 hover:text-[#E09155] underline underline-offset-4 decoration-white/20"
                  >
                    {term}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onOpenDownloadsWithQuery}
                className="ml-auto text-[#E09155] hover:underline"
              >
                Need to download a URL instead?
              </button>
            </div>

            {/* Folders when relevant */}
            {(scope === 'folders' || scope === 'all') &&
              matchedFolders.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-[#9A968E]">
                    Mounted Volumes ({matchedFolders.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {matchedFolders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onQueryChange(f.label.split('·')[0].trim())}
                        className="text-left rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] p-3.5 flex items-start gap-2.5 transition-colors"
                      >
                        <Folder className="w-4 h-4 text-[#E09155] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F4F1EA] truncate">
                            {f.label}
                          </p>
                          <p className="font-mono-num text-[10px] text-[#9A968E] truncate">
                            {f.path}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* Grouped Spatial Media Objects */}
            {scope !== 'folders' && (
              <div className="space-y-6">
                {grouped.length === 0 ? (
                  <p className="text-sm text-[#9A968E] py-6 text-center">
                    No media objects match &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  grouped.map((group) => (
                    <div key={group.category} className="space-y-2.5">
                      <div className="flex items-baseline justify-between border-b border-white/[0.06] pb-1.5">
                        <h3 className="font-display text-sm font-semibold text-[#F4F1EA]">
                          {group.label}
                        </h3>
                        <span className="font-mono-num text-[11px] text-[#9A968E]">
                          {group.items.length}
                        </span>
                      </div>

                      <div className="divide-y divide-white/[0.05]">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <MediaArtwork
                                src={item.artwork}
                                title={item.title}
                                category={item.category}
                                accentHue={item.accentHue}
                                className="w-14 h-14 rounded-xl shrink-0"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <p className="font-display text-sm font-semibold text-[#F4F1EA] truncate">
                                  {item.title}
                                </p>
                                <p className="text-xs text-[#9A968E] truncate">
                                  {item.subtitle} ·{' '}
                                  <span className="font-mono-num">
                                    {item.fileName}
                                  </span>
                                </p>
                                {item.aiRecognizedSource && (
                                  <p className="text-[11px] text-[#E09155] truncate">
                                    {item.aiRecognizedSource}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono-num text-xs text-[#9A968E] mr-1">
                                {formatTimecode(item.durationSec)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onToggleFavorite(item.id)}
                                aria-label={`Favorite ${item.title}`}
                                className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border border-white/10 ${
                                  item.isFavorite
                                    ? 'text-[#E09155] bg-[#E09155]/15'
                                    : 'text-[#9A968E] hover:text-[#F4F1EA]'
                                }`}
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${
                                    item.isFavorite ? 'fill-current' : ''
                                  }`}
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
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
