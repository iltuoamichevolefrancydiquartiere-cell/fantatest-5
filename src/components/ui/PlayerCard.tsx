import { useEffect, useId, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import {
  FUTSAL_ROLE_COLORS,
  FUTSAL_ROLE_LABELS,
  FutsalRole,
  isSafeHttpUrl,
  isValidHex,
  Team,
} from '../../types/futsal';
import {
  computePortraitDrawRect,
  isSafeImageDataUrl,
  PortraitCropOptions,
} from '../../lib/imageUtils';
import { usePlayerAvatars } from '../../context/CrestContext';
import { TeamCrest } from './TeamCrest';
import { StylizedFace } from './StylizedFace';

interface PlayerCardProps {
  firstName: string;
  lastName: string;
  role: FutsalRole;
  secondaryRole?: string;
  overall: number;
  shirtNumber: number;
  value?: number;
  photoUrl?: string;
  accentColor?: string;
  team?: Team | null;
  size?: 'sm' | 'md';
  previewDataUrl?: string;
  previewCrop?: PortraitCropOptions;
  previewNaturalSize?: { width: number; height: number } | null;
  showCropGuide?: boolean;
  showOverall?: boolean;
  onPreviewCropChange?: (next: PortraitCropOptions) => void;
  onClick?: () => void;
}

export function PlayerCard({
  firstName,
  lastName,
  role,
  secondaryRole,
  overall,
  shirtNumber,
  value,
  photoUrl,
  accentColor,
  team,
  size = 'sm',
  previewDataUrl,
  previewCrop,
  previewNaturalSize,
  showCropGuide = false,
  showOverall = false,
  onPreviewCropChange,
  onClick,
}: PlayerCardProps) {
  const uid = useId().replace(/:/g, '');
  const [failed, setFailed] = useState(false);
  const [loadedDims, setLoadedDims] = useState<{ width: number; height: number } | null>(null);
  const circleRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
  } | null>(null);
  const playerAvatars = usePlayerAvatars();

  const accent =
    accentColor && isValidHex(accentColor)
      ? accentColor
      : team && isValidHex(team.primaryColor)
      ? team.primaryColor
      : FUTSAL_ROLE_COLORS[role];
  const roleColor = FUTSAL_ROLE_COLORS[role];

  let resolvedUrl = '';
  const isLiveRawPreview = Boolean(previewDataUrl && previewDataUrl.startsWith('data:image/'));
  if (isLiveRawPreview && previewDataUrl) {
    resolvedUrl = previewDataUrl;
  } else if (previewDataUrl && isSafeImageDataUrl(previewDataUrl)) {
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
    setLoadedDims(null);
  }, [resolvedUrl]);

  const showStarCrown = overall >= 85;
  const isMd = size === 'md';
  const canDragCrop = Boolean(isLiveRawPreview && previewCrop && onPreviewCropChange);

  const effectiveDims = previewNaturalSize ?? loadedDims;
  const drawRect =
    isLiveRawPreview && previewCrop && effectiveDims
      ? computePortraitDrawRect(effectiveDims.width, effectiveDims.height, previewCrop)
      : null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDragCrop || !previewCrop) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: previewCrop.offsetX,
      originOffsetY: previewCrop.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current || !canDragCrop || !previewCrop || !onPreviewCropChange || !circleRef.current || !drawRect) {
      return;
    }
    const sizePx = Math.max(1, circleRef.current.getBoundingClientRect().width);
    const dxPx = e.clientX - dragStateRef.current.startX;
    const dyPx = e.clientY - dragStateRef.current.startY;

    let nextX = dragStateRef.current.originOffsetX;
    let nextY = dragStateRef.current.originOffsetY;

    if (drawRect.maxPanX > 0.001) {
      nextX = dragStateRef.current.originOffsetX + (dxPx / sizePx / drawRect.maxPanX) * 50;
    }
    if (drawRect.maxPanY > 0.001) {
      nextY = dragStateRef.current.originOffsetY + (dyPx / sizePx / drawRect.maxPanY) * 50;
    }

    onPreviewCropChange({
      ...previewCrop,
      offsetX: Math.round(Math.max(-50, Math.min(50, nextX))),
      offsetY: Math.round(Math.max(-50, Math.min(50, nextY))),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const shieldPath =
    'M 100 6 Q 124 6 138 14 L 188 26 Q 194 28 194 34 L 194 222 Q 194 234 182 241 L 106 274 Q 100 277 94 274 L 18 241 Q 6 234 6 222 L 6 34 Q 6 28 12 26 L 62 14 Q 76 6 100 6 Z';

  const shirtLabel =
    showOverall && value !== undefined ? `#${shirtNumber} · ${value}cr` : `#${shirtNumber}`;
  const shirtPillW = Math.max(46, Math.round(shirtLabel.length * 6.8 + 18));

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group relative block select-none transition-transform duration-200 ${
        onClick
          ? 'cursor-pointer hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-2xl'
          : ''
      } ${isMd ? 'w-[228px] aspect-[200/280]' : 'w-full max-w-[196px] aspect-[200/280] mx-auto'}`}
    >
      {/* Collectible SVG Shield Base + Sunburst + Top Notch + Bottom Role Arc */}
      <svg
        viewBox="0 0 200 280"
        className="w-full h-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`shield-clip-${uid}`}>
            <path d={shieldPath} />
          </clipPath>
          <radialGradient id={`shield-bg-${uid}`} cx="50%" cy="42%" r="65%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.62" />
            <stop offset="48%" stopColor="#12275A" />
            <stop offset="100%" stopColor="#050C1D" />
          </radialGradient>
          <radialGradient id={`face-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
            <stop offset="60%" stopColor={accent} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#050C1D" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`border-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor={roleColor} />
          </linearGradient>
        </defs>

        <g clipPath={`url(#shield-clip-${uid})`}>
          <rect x="0" y="0" width="200" height="280" fill={`url(#shield-bg-${uid})`} />

          {/* Sunburst comic rays radiating from behind portrait */}
          <g transform="translate(100, 104)" fill="#FFFFFF" fillOpacity="0.06">
            {Array.from({ length: 12 }).map((_, i) => {
              const a = (i * 30 * Math.PI) / 180;
              const a2 = ((i * 30 + 13) * Math.PI) / 180;
              const x1 = Math.cos(a) * 190;
              const y1 = Math.sin(a) * 190;
              const x2 = Math.cos(a2) * 190;
              const y2 = Math.sin(a2) * 190;
              return <polygon key={i} points={`0,0 ${x1},${y1} ${x2},${y2}`} />;
            })}
          </g>

          <circle cx="100" cy="102" r="76" fill={`url(#face-glow-${uid})`} />

          {/* Top arched crest tab */}
          <path d="M 64 0 Q 100 44 136 0 Z" fill="#0A193A" stroke={accent} strokeWidth="2" />
          <text
            x="100"
            y="14.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fillOpacity="0.95"
            fontSize="10.5"
            fontWeight="800"
            letterSpacing="0.08em"
            className="font-display"
          >
            F5
          </text>

          {/* Bottom curved role badge — lowered to keep surname inside the blue shield */}
          <path d="M 10 244 Q 100 232 190 244 L 190 280 L 10 280 Z" fill={roleColor} />
          <path
            d="M 10 244 Q 100 232 190 244"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.38"
            strokeWidth="2"
          />
          <text
            x="100"
            y="251.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="10.2"
            fontWeight="800"
            letterSpacing="0.02em"
            className="font-display"
            style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.45))' }}
          >
            {FUTSAL_ROLE_LABELS[role]}
          </text>

          <line x1="16" y1="36" x2="16" y2="232" stroke={accent} strokeOpacity="0.35" strokeWidth="1.5" />
          <line x1="184" y1="36" x2="184" y2="232" stroke={accent} strokeOpacity="0.35" strokeWidth="1.5" />
        </g>

        <path d={shieldPath} fill="none" stroke={`url(#border-grad-${uid})`} strokeWidth="4.5" />

        {/* Shirt number pill — centered horizontally & vertically under the face medallion */}
        <g style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.45))' }}>
          <rect
            x={100 - shirtPillW / 2}
            y="164"
            width={shirtPillW}
            height="19"
            rx="9.5"
            fill={accent}
            stroke="#FFFFFF"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <text
            x="100"
            y="173.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="800"
            className="font-mono"
          >
            {shirtLabel}
          </text>
        </g>
      </svg>

      {/* Overlay Content inside the Shield */}
      <div className="absolute inset-0 flex flex-col items-center pointer-events-none">

        {/* Top-left Team Crest */}
        <div className="absolute top-[11%] left-[8.5%]">
          {team ? (
            <TeamCrest
              crestKey={team.crestKey}
              primaryColor={team.primaryColor}
              secondaryColor={team.secondaryColor}
              label={team.shortName || team.name}
              size="xs"
            />
          ) : (
            <div
              className="w-7 h-7 rounded-md bg-[#08132A]/90 border flex items-center justify-center font-mono text-[10px] font-bold text-slate-200"
              style={{ borderColor: `${accent}AA` }}
            >
              #{shirtNumber}
            </div>
          )}
        </div>

        {/* Top-right OVR badge (optional, hidden by default for pure market rules) */}
        {showOverall && (
          <div className="absolute top-[11%] right-[8.5%] px-2 py-1 rounded-md bg-white text-[#07122A] shadow-md text-center leading-none">
            <div className="font-mono text-[7px] font-bold uppercase tracking-wider text-slate-500">OVR</div>
            <div className="font-display font-black text-sm tabular-nums leading-tight">{overall}</div>
          </div>
        )}

        {/* Central Portrait / Caricature Bust Frame */}
        <div className="absolute inset-x-0 top-[18%] flex flex-col items-center justify-center">
          {showStarCrown && (
            <Crown
              className="w-5 h-5 text-amber-300 fill-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.75)] absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 -rotate-6 anim-float"
              aria-hidden="true"
            />
          )}

          {/* Face Cutout / Portrait Medallion (interactive drag-to-center in edit modal) */}
          <div
            ref={circleRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-[52%] aspect-square rounded-full overflow-hidden flex items-center justify-center shadow-[0_10px_24px_rgba(0,0,0,0.55)] border-[3px] bg-[#08132B] ${
              canDragCrop ? 'pointer-events-auto cursor-grab active:cursor-grabbing touch-none' : ''
            }`}
            style={{
              borderColor: '#FFFFFF',
              boxShadow: `0 0 0 3px ${accent}, 0 12px 24px rgba(0,0,0,0.6)`,
            }}
            title={canDragCrop ? 'Trascina il volto per centrarlo' : undefined}
          >
            {resolvedUrl && !failed ? (
              isLiveRawPreview && drawRect ? (
                <img
                  src={resolvedUrl}
                  alt={`${firstName} ${lastName}`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth && el.naturalHeight) {
                      setLoadedDims({ width: el.naturalWidth, height: el.naturalHeight });
                    }
                  }}
                  onError={() => setFailed(true)}
                  style={{
                    position: 'absolute',
                    left: `${drawRect.nx * 100}%`,
                    top: `${drawRect.ny * 100}%`,
                    width: `${drawRect.nw * 100}%`,
                    height: `${drawRect.nh * 100}%`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                  }}
                />
              ) : (
                <img
                  src={resolvedUrl}
                  alt={`${firstName} ${lastName}`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth && el.naturalHeight) {
                      setLoadedDims({ width: el.naturalWidth, height: el.naturalHeight });
                    }
                  }}
                  onError={() => setFailed(true)}
                  className={`w-full h-full object-cover ${photoUrl?.startsWith('upload:') ? 'object-center' : 'object-top'}`}
                />
              )
            ) : (
              <StylizedFace
                seed={`${firstName}-${lastName}-${shirtNumber}-${role}`}
                accentColor={accent}
                jerseyColor={team?.primaryColor || accent}
                className="w-full h-full"
              />
            )}

            {/* Subtle centering crosshair target while framing */}
            {showCropGuide && isLiveRawPreview && resolvedUrl && !failed && (
              <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                <div className="absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-white/30" />
                <div className="absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-white/30" />
                <div className="absolute left-1/2 top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70" />
              </div>
            )}
          </div>

        </div>

        {/* Surname only — centered comfortably inside the blue shield between #shirt pill and bottom role arc */}
        <div className="absolute top-[68%] bottom-[16.5%] inset-x-0 flex items-center justify-center px-[10%] text-center">
          <div
            className={`w-full font-display font-black text-white uppercase tracking-tight truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
              isMd ? 'text-[16.5px] leading-none' : 'text-[13px] leading-none'
            }`}
          >
            {lastName || firstName || 'Giocatore'}
          </div>
        </div>
      </div>
    </Wrapper>
  );
}
