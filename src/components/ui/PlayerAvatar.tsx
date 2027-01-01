import { useEffect, useState } from 'react';
import { isSafeHttpUrl, isValidHex, FutsalRole, FUTSAL_ROLE_COLORS } from '../../types/futsal';
import { isSafeImageDataUrl } from '../../lib/imageUtils';
import { usePlayerAvatars } from '../../context/CrestContext';
import { StylizedFace } from './StylizedFace';

interface PlayerAvatarProps {
  firstName: string;
  lastName: string;
  shirtNumber: number;
  role: FutsalRole;
  photoUrl?: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  previewDataUrl?: string;
  useStylizedFace?: boolean;
  rounded?: 'lg' | 'full';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
};

export function PlayerAvatar({
  firstName,
  lastName,
  shirtNumber,
  role,
  photoUrl,
  accentColor,
  size = 'md',
  previewDataUrl,
  useStylizedFace = true,
  rounded = 'lg',
  className = '',
}: PlayerAvatarProps) {
  const shapeClass = rounded === 'full' ? 'rounded-full' : 'rounded-lg';
  const [failed, setFailed] = useState(false);
  const playerAvatars = usePlayerAvatars();
  const bg = accentColor && isValidHex(accentColor) ? accentColor : FUTSAL_ROLE_COLORS[role];
  const initials = `${(firstName || '?')[0] ?? ''}${(lastName || '?')[0] ?? ''}`.toUpperCase();

  let resolvedUrl = '';
  if (previewDataUrl && isSafeImageDataUrl(previewDataUrl)) {
    resolvedUrl = previewDataUrl;
  } else if (photoUrl && photoUrl.startsWith('upload:')) {
    const playerId = photoUrl.slice('upload:'.length);
    const dataUrl = playerAvatars[playerId];
    if (dataUrl && isSafeImageDataUrl(dataUrl)) {
      resolvedUrl = dataUrl;
    }
  } else if (photoUrl && isSafeHttpUrl(photoUrl)) {
    resolvedUrl = photoUrl;
  }

  useEffect(() => {
    setFailed(false);
  }, [resolvedUrl]);

  if (resolvedUrl && !failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 ${shapeClass} overflow-hidden bg-white border-2 shadow-xs ${className}`}
        style={{ borderColor: `${bg}CC` }}
      >
        <img
          src={resolvedUrl}
          alt={`${firstName} ${lastName}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  if (useStylizedFace) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 ${shapeClass} overflow-hidden border-2 shadow-xs relative bg-[#19172D] ${className}`}
        style={{ borderColor: `${bg}CC` }}
        aria-label={`${firstName} ${lastName}`}
      >
        <StylizedFace seed={`${firstName}-${lastName}-${shirtNumber}-${role}`} accentColor={bg} />
        {size !== 'xs' && rounded !== 'full' && (
          <span
            className="absolute bottom-0 right-0 px-1 rounded-tl font-mono text-[8px] font-bold text-white leading-tight tabular-nums"
            style={{ backgroundColor: bg }}
          >
            {shirtNumber}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 ${shapeClass} flex flex-col items-center justify-center font-display font-bold text-white border border-[var(--ff-border)]/40 select-none ${className}`}
      style={{
        background: `linear-gradient(135deg, ${bg} 0%, #302B68 100%)`,
      }}
      aria-label={`${firstName} ${lastName}`}
    >
      <span className="leading-none">{initials}</span>
      {size !== 'xs' && (
        <span className="font-mono text-[10px] text-white/80 leading-none mt-0.5 tabular-nums">
          #{shirtNumber}
        </span>
      )}
    </div>
  );
}


