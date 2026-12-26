import { useId } from 'react';
import { TeamKit, isValidHex } from '../../types/futsal';

interface TeamJerseyProps {
  kit: TeamKit;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  view?: 'front' | 'back';
  clubLabel?: string;
  crestDataUrl?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamJerseyProps['size']>, string> = {
  xs: 'w-9 h-9',
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
  xl: 'w-48 h-48',
};

function safeHex(val: string, fallback: string): string {
  return isValidHex(val) ? val : fallback;
}

function getLuminance(hex: string): number {
  const clean = safeHex(hex, '#000000').slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function TeamJersey({
  kit,
  size = 'md',
  view = 'front',
  clubLabel = '',
  crestDataUrl,
  className = '',
}: TeamJerseyProps) {
  const uid = useId().replace(/:/g, '');
  const bodyClipId = `jersey-body-${uid}`;
  const fullClipId = `jersey-full-${uid}`;
  const sheenId = `jersey-sheen-${uid}`;
  const shadeId = `jersey-shade-${uid}`;
  const gradId = `jersey-grad-${uid}`;
  const checkPatternId = `jersey-check-${uid}`;
  const dragonPatternId = `jersey-dragon-${uid}`;
  const shadowFilterId = `jersey-shadow-${uid}`;

  const primary = safeHex(kit.primaryColor, '#0EA5E9');
  const secondary = safeHex(kit.secondaryColor, '#FFFFFF');
  const accent = safeHex(kit.accentColor, '#0B3B8C');
  const numberColor = safeHex(kit.numberColor, '#FFFFFF');
  const displayNum = Number.isFinite(kit.shirtNumber)
    ? Math.max(1, Math.min(99, Math.round(kit.shirtNumber)))
    : 10;

  const isVeryLight = getLuminance(primary) > 0.85;
  const outlineColor = isVeryLight ? '#94A3B8' : 'rgba(8, 36, 82, 0.35)';
  const numberStroke = getLuminance(numberColor) > 0.75 ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)';

  // Athletic jersey paths (viewBox 0 0 120 120)
  const torsoPath =
    'M38 14 Q60 22 82 14 L96 20 L89 48 L88 106 Q60 111 32 106 L31 48 L24 20 Z';
  const leftSleevePath = 'M24 20 L7 42 L20 53 L32 39 L31 48 Z';
  const rightSleevePath = 'M96 20 L113 42 L100 53 L88 39 L89 48 Z';
  const fullShirtPath =
    'M38 14 Q60 22 82 14 L96 20 L113 42 L100 53 L88 39 L88 106 Q60 111 32 106 L32 39 L20 53 L7 42 L24 20 Z';

  // Sleeve cuffs
  const leftCuffPath = 'M7.5 41.5 L20.5 52.5 L24 48.5 L11 37.5 Z';
  const rightCuffPath = 'M112.5 41.5 L99.5 52.5 L96 48.5 L109 37.5 Z';

  const shortLabel = clubLabel
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .slice(0, 10);

  const renderPattern = () => {
    switch (kit.pattern) {
      case 'stripes':
        return (
          <g>
            <rect x="33" y="10" width="9" height="104" fill={secondary} />
            <rect x="51" y="10" width="9" height="104" fill={secondary} />
            <rect x="69" y="10" width="9" height="104" fill={secondary} />
            <rect x="87" y="10" width="9" height="104" fill={secondary} />
          </g>
        );
      case 'stripes_wide':
        return (
          <g>
            <rect x="26" y="10" width="16" height="104" fill={secondary} />
            <rect x="52" y="10" width="16" height="104" fill={secondary} />
            <rect x="78" y="10" width="16" height="104" fill={secondary} />
          </g>
        );
      case 'hoops':
        return (
          <g>
            <rect x="0" y="28" width="120" height="11" fill={secondary} />
            <rect x="0" y="50" width="120" height="11" fill={secondary} />
            <rect x="0" y="72" width="120" height="11" fill={secondary} />
            <rect x="0" y="94" width="120" height="11" fill={secondary} />
          </g>
        );
      case 'halves':
        return <rect x="60" y="10" width="60" height="104" fill={secondary} />;
      case 'sash':
        return (
          <g>
            <polygon points="18,10 42,10 104,114 80,114" fill={secondary} />
            <polygon points="14,10 18,10 80,114 76,114" fill={accent} opacity="0.85" />
          </g>
        );
      case 'chevron':
        return (
          <g>
            <polygon points="22,36 60,64 98,36 98,52 60,80 22,52" fill={secondary} />
            <polygon points="22,52 60,80 98,52 98,57 60,85 22,57" fill={accent} />
          </g>
        );
      case 'cross':
        return (
          <g>
            <rect x="52" y="10" width="16" height="104" fill={secondary} />
            <rect x="20" y="42" width="80" height="16" fill={secondary} />
            <rect x="58" y="10" width="4" height="104" fill={accent} opacity="0.9" />
            <rect x="20" y="48" width="80" height="4" fill={accent} opacity="0.9" />
          </g>
        );
      case 'band_horizontal':
        return (
          <g>
            <rect x="20" y="42" width="80" height="22" fill={secondary} />
            <rect x="20" y="40" width="80" height="2.8" fill={accent} />
            <rect x="20" y="64" width="80" height="2.8" fill={accent} />
          </g>
        );
      case 'vertical_center':
        return (
          <g>
            <rect x="44" y="10" width="32" height="104" fill={secondary} />
            <rect x="42.5" y="10" width="1.8" height="104" fill={accent} opacity="0.8" />
            <rect x="75.7" y="10" width="1.8" height="104" fill={accent} opacity="0.8" />
          </g>
        );
      case 'pinstripes':
        return (
          <g opacity="0.85">
            {[36, 44, 52, 60, 68, 76, 84].map((x) => (
              <rect key={x} x={x} y="10" width="1.6" height="104" fill={secondary} />
            ))}
          </g>
        );
      case 'gradient':
        return <rect x="0" y="10" width="120" height="104" fill={`url(#${gradId})`} />;
      case 'checkers':
        return <rect x="20" y="10" width="80" height="104" fill={`url(#${checkPatternId})`} />;
      case 'dragon':
        return <rect x="20" y="10" width="80" height="104" fill={`url(#${dragonPatternId})`} />;
      case 'solid':
      default:
        return null;
    }
  };

  const renderCollar = () => {
    if (kit.collar === 'vneck') {
      return (
        <g>
          <path
            d="M42 15.5 L60 34 L78 15.5 L82 14 Q60 21 38 14 Z"
            fill={accent}
            stroke={outlineColor}
            strokeWidth="0.8"
          />
          <path d="M46 15.5 L60 29.5 L74 15.5 Q60 21 46 15.5 Z" fill={view === 'back' ? primary : '#082452'} opacity={view === 'back' ? '0.2' : '0.25'} />
        </g>
      );
    }
    if (kit.collar === 'polo') {
      return (
        <g>
          {/* Placket */}
          {view === 'front' && (
            <g>
              <rect x="57" y="21" width="6" height="15" rx="1" fill={accent} />
              <circle cx="60" cy="26" r="1" fill={primary} />
              <circle cx="60" cy="31.5" r="1" fill={primary} />
            </g>
          )}
          {/* Folded collar flaps */}
          <path
            d="M36 14 L59 23 L48 29 L33 19 Z"
            fill={accent}
            stroke={outlineColor}
            strokeWidth="0.8"
          />
          <path
            d="M84 14 L61 23 L72 29 L87 19 Z"
            fill={accent}
            stroke={outlineColor}
            strokeWidth="0.8"
          />
          <path d="M39 14 Q60 22 81 14 Q60 19 39 14 Z" fill={secondary} opacity="0.22" />
        </g>
      );
    }
    // Round neck
    return (
      <g>
        <path
          d="M39 14.2 Q60 27 81 14.2 L82 14 Q60 21 38 14 Z"
          fill={accent}
          stroke={outlineColor}
          strokeWidth="0.7"
        />
        <path
          d="M42.5 14.5 Q60 23.5 77.5 14.5"
          fill="none"
          stroke={outlineColor}
          strokeWidth="0.8"
          opacity="0.6"
        />
      </g>
    );
  };

  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${className}`}>
      <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible" aria-label={`Maglia da gioco ${clubLabel}`}>
        <defs>
          <clipPath id={bodyClipId}>
            <path d={torsoPath} />
          </clipPath>
          <clipPath id={fullClipId}>
            <path d={fullShirtPath} />
          </clipPath>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primary} stopOpacity="0" />
            <stop offset="45%" stopColor={secondary} stopOpacity="0.45" />
            <stop offset="100%" stopColor={secondary} stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.16" />
            <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="80%" stopColor="#000000" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="70%" stopColor="#000000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
          </linearGradient>
          <pattern id={checkPatternId} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill={primary} />
            <rect x="10" width="10" height="10" fill={secondary} />
            <rect y="10" width="10" height="10" fill={secondary} />
            <rect x="10" y="10" width="10" height="10" fill={primary} />
          </pattern>
          <pattern id={dragonPatternId} width="24" height="20" patternUnits="userSpaceOnUse">
            <polygon points="12,0 24,10 12,20 0,10" fill={secondary} opacity="0.52" />
            <polygon points="12,4 20,10 12,16 4,10" fill={primary} opacity="0.55" />
          </pattern>
          <filter id={shadowFilterId} x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#082452" floodOpacity="0.22" />
          </filter>
        </defs>

        <g filter={size === 'xs' ? undefined : `url(#${shadowFilterId})`}>
          {/* Base jersey fill */}
          <path d={fullShirtPath} fill={primary} />

          {/* Secondary sleeve color accent on stripes_wide / halves */}
          {kit.pattern === 'halves' && (
            <path d={rightSleevePath} fill={secondary} clipPath={`url(#${fullClipId})`} />
          )}
          {kit.pattern === 'hoops' && (
            <g clipPath={`url(#${fullClipId})`}>
              <rect x="0" y="28" width="120" height="11" fill={secondary} />
              <rect x="0" y="50" width="120" height="11" fill={secondary} />
            </g>
          )}

          {/* Pattern clipped to torso (clean classic look) */}
          <g clipPath={`url(#${bodyClipId})`}>
            {renderPattern()}
          </g>

          {/* Subtle side seam shadows & fabric sheen */}
          <g clipPath={`url(#${fullClipId})`}>
            <rect x="0" y="0" width="120" height="120" fill={`url(#${sheenId})`} />
            <rect x="0" y="0" width="120" height="120" fill={`url(#${shadeId})`} />
          </g>

          {/* Bottom hem trim */}
          <path
            d="M32 103.5 Q60 108.5 88 103.5 L88 106 Q60 111 32 106 Z"
            fill={accent}
            opacity="0.9"
          />

          {/* Sleeve cuffs */}
          <path d={leftCuffPath} fill={accent} clipPath={`url(#${fullClipId})`} />
          <path d={rightCuffPath} fill={accent} clipPath={`url(#${fullClipId})`} />

          {/* Sleeve shoulder seams */}
          <path d="M24 20 L32 39" fill="none" stroke={outlineColor} strokeWidth="0.9" opacity="0.55" />
          <path d="M96 20 L88 39" fill="none" stroke={outlineColor} strokeWidth="0.9" opacity="0.55" />

          {/* Front details: crest & small number */}
          {view === 'front' && (
            <g>
              {/* Left chest crest badge */}
              {crestDataUrl ? (
                <image
                  href={crestDataUrl}
                  x="67"
                  y="36"
                  width="13"
                  height="13"
                  preserveAspectRatio="xMidYMid slice"
                />
              ) : (
                <g transform="translate(68, 36)">
                  <path
                    d="M6 0 L12 2.2 V6.8 C12 10.2 9.4 12.6 6 13.8 C2.6 12.6 0 10.2 0 6.8 V2.2 Z"
                    fill={accent}
                    stroke="#FFFFFF"
                    strokeWidth="0.9"
                  />
                  <path
                    d="M6 2.2 L9.5 3.6 V6.6 C9.5 8.8 7.8 10.5 6 11.4 C4.2 10.5 2.5 8.8 2.5 6.6 V3.6 Z"
                    fill={primary}
                  />
                </g>
              )}

              {/* Front jersey number on larger previews */}
              {size !== 'xs' && (
                <text
                  x="60"
                  y="79"
                  textAnchor="middle"
                  fill={numberColor}
                  fontSize="24"
                  fontWeight="800"
                  fontFamily="var(--font-display), system-ui, sans-serif"
                  style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '2px' }}
                >
                  {displayNum}
                </text>
              )}
            </g>
          )}

          {/* Back details: club/player label & large number */}
          {view === 'back' && (
            <g>
              {shortLabel && size !== 'xs' && (
                <text
                  x="60"
                  y="41"
                  textAnchor="middle"
                  fill={numberColor}
                  fontSize={shortLabel.length > 7 ? '8' : '9.5'}
                  fontWeight="800"
                  letterSpacing="0.06em"
                  fontFamily="var(--font-display), system-ui, sans-serif"
                  style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '1.8px' }}
                >
                  {shortLabel}
                </text>
              )}
              <text
                x="60"
                y="84"
                textAnchor="middle"
                fill={numberColor}
                fontSize="36"
                fontWeight="900"
                fontFamily="var(--font-display), system-ui, sans-serif"
                style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '2.5px' }}
              >
                {displayNum}
              </text>
            </g>
          )}

          {/* Outer contour */}
          <path
            d={fullShirtPath}
            fill="none"
            stroke={outlineColor}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Collar on top */}
          {renderCollar()}
        </g>
      </svg>
    </div>
  );
}
