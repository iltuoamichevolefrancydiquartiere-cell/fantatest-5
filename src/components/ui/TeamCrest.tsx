import { useEffect, useState } from 'react';
import { isSafeHttpUrl, isValidHex } from '../../types/futsal';
import { isSafeImageDataUrl } from '../../lib/imageUtils';
import { useUploadedCrests } from '../../context/CrestContext';

interface TeamCrestProps {
  crestKey: string;
  primaryColor: string;
  secondaryColor: string;
  label: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  previewDataUrl?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
};

export function TeamCrest({
  crestKey,
  primaryColor,
  secondaryColor,
  label,
  size = 'md',
  previewDataUrl,
}: TeamCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const uploadedCrests = useUploadedCrests();

  const p = isValidHex(primaryColor) ? primaryColor : '#6554D9';
  const s = isValidHex(secondaryColor) ? secondaryColor : '#FFFFFF';
  const initials = (label || 'FC').slice(0, 2).toUpperCase();

  let resolvedImageUrl = '';
  if (previewDataUrl && isSafeImageDataUrl(previewDataUrl)) {
    resolvedImageUrl = previewDataUrl;
  } else if (crestKey && crestKey.startsWith('upload:')) {
    const teamId = crestKey.slice('upload:'.length);
    const dataUrl = uploadedCrests[teamId];
    if (dataUrl && isSafeImageDataUrl(dataUrl)) {
      resolvedImageUrl = dataUrl;
    }
  } else if (crestKey && isSafeHttpUrl(crestKey)) {
    resolvedImageUrl = crestKey;
  }

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImageUrl]);

  if (resolvedImageUrl && !imgFailed) {
    return (
      <div
        className={`${SIZE_MAP[size]} shrink-0 rounded-lg overflow-hidden bg-[var(--ff-surface)] border border-[var(--ff-border)] shadow-xs`}
      >
        <img
          src={resolvedImageUrl}
          alt={label}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`${SIZE_MAP[size]} shrink-0 flex items-center justify-center`} aria-label={label}>
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {crestKey === 'diamond' && (
          <>
            <polygon points="32,4 58,32 32,60 6,32" fill={p} stroke={s} strokeWidth="3.5" />
            <polygon points="32,14 48,32 32,50 16,32" fill="none" stroke={s} strokeWidth="1.8" strokeOpacity="0.6" />
          </>
        )}
        {crestKey === 'hex' && (
          <>
            <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill={p} stroke={s} strokeWidth="3.5" />
            <line x1="8" y1="32" x2="56" y2="32" stroke={s} strokeWidth="2" strokeOpacity="0.45" />
          </>
        )}
        {crestKey === 'banner' && (
          <>
            <path d="M12,6 H52 V44 L32,58 L12,44 Z" fill={p} stroke={s} strokeWidth="3.5" />
            <rect x="28" y="8" width="8" height="46" fill={s} fillOpacity="0.22" />
          </>
        )}
        {crestKey === 'circle' && (
          <>
            <circle cx="32" cy="32" r="26" fill={p} stroke={s} strokeWidth="3.5" />
            <circle cx="32" cy="32" r="19" fill="none" stroke={s} strokeWidth="1.5" strokeOpacity="0.55" />
          </>
        )}
        {crestKey === 'crown' && (
          <>
            <path d="M10,16 L22,28 L32,10 L42,28 L54,16 L50,48 L32,58 L14,48 Z" fill={p} stroke={s} strokeWidth="3.2" strokeLinejoin="round" />
          </>
        )}
        {crestKey === 'bolt' && (
          <>
            <path d="M14,8 H50 L54,30 L32,58 L10,30 Z" fill={p} stroke={s} strokeWidth="3.5" strokeLinejoin="round" />
            <polygon points="35,12 21,34 31,34 27,50 43,27 33,27" fill={s} fillOpacity="0.3" />
          </>
        )}
        {crestKey === 'pentagon' && (
          <>
            <polygon points="32,5 58,24 48,56 16,56 6,24" fill={p} stroke={s} strokeWidth="3.5" strokeLinejoin="round" />
            <polygon points="32,17 45,27 40,43 24,43 19,27" fill="none" stroke={s} strokeWidth="1.6" strokeOpacity="0.5" />
          </>
        )}
        {(crestKey === 'shield' ||
          !['diamond', 'hex', 'banner', 'circle', 'crown', 'bolt', 'pentagon'].includes(crestKey)) && (
          <>
            <path d="M32,4 L54,13 V31 C54,44 43,53 32,59 C21,53 10,44 10,31 V13 Z" fill={p} stroke={s} strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M12,30 H52" stroke={s} strokeWidth="1.8" strokeOpacity="0.45" />
          </>
        )}
        <text
          x="32"
          y="37"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Manrope, sans-serif"
          fontWeight="800"
          fontSize="16"
          style={{ paintOrder: 'stroke', stroke: '#19172D', strokeWidth: '2.5px' }}
        >
          {initials}
        </text>
      </svg>
    </div>
  );
}
