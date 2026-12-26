import { useEffect, useState } from 'react';
import { isSafeHttpUrl, isValidHex, FutsalRole, FUTSAL_ROLE_COLORS } from '../../types/futsal';
import { isSafeImageDataUrl } from '../../lib/imageUtils';
import { usePlayerAvatars } from '../../context/CrestContext';

interface PlayerAvatarProps {
  firstName: string;
  lastName: string;
  shirtNumber: number;
  role: FutsalRole;
  photoUrl?: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  previewDataUrl?: string;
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
}: PlayerAvatarProps) {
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
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-lg overflow-hidden bg-white border-2 shadow-xs`}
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

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-lg flex flex-col items-center justify-center font-display font-bold text-white border border-sky-200/40 select-none`}
      style={{
        background: `linear-gradient(135deg, ${bg} 0%, #0B3B8C 100%)`,
      }}
      aria-label={`${firstName} ${lastName}`}
    >
      <span className="leading-none">{initials}</span>
      {size !== 'xs' && (
        <span className="font-mono text-[9px] text-white/80 leading-none mt-0.5 tabular-nums">
          #{shirtNumber}
        </span>
      )}
    </div>
  );
}

