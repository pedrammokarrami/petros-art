import React, { useState } from 'react';
import { Film, Headphones, Music2, Tv } from 'lucide-react';
import { MediaCategory } from '../types/media';

interface MediaArtworkProps {
  src?: string;
  title: string;
  category: MediaCategory;
  accentHue?: string;
  className?: string;
  imgClassName?: string;
}

export const MediaArtwork: React.FC<MediaArtworkProps> = ({
  src,
  title,
  category,
  accentHue = '#E2955A',
  className = '',
  imgClassName = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  const hasPositionClass =
    /\b(absolute|fixed|sticky)\b/.test(className);
  const basePos = hasPositionClass ? '' : 'relative';

  if (src && !failed) {
    return (
      <div className={`${basePos} overflow-hidden bg-[#14161B] ${className}`}>
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  const renderIcon = () => {
    switch (category) {
      case 'music':
        return <Music2 className="w-6 h-6 text-[#F3F1EC]/75" />;
      case 'podcast':
        return <Headphones className="w-6 h-6 text-[#F3F1EC]/75" />;
      case 'tv':
      case 'anime':
        return <Tv className="w-6 h-6 text-[#F3F1EC]/75" />;
      default:
        return <Film className="w-6 h-6 text-[#F3F1EC]/75" />;
    }
  };

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between p-4 bg-[#171920] ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 80% 20%, ${accentHue}26 0%, transparent 58%), linear-gradient(145deg, #1D2028 0%, #111318 100%)`,
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono-num text-[#98958D] tracking-wide">
          {category.toUpperCase()}
        </span>
        {renderIcon()}
      </div>
      <div className="space-y-1">
        <div className="w-8 h-[1px] bg-white/20" />
        <p className="font-display text-sm font-semibold text-[#F3F1EC] line-clamp-2 leading-snug">
          {title}
        </p>
      </div>
    </div>
  );
};
