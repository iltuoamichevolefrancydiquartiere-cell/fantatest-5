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
  md: 'w-22 h-22',
  lg: 'w-32 h-32',
  xl: 'w-52 h-52',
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
  const fullClipId = `jr-full-${uid}`;
  const bodyClipId = `jr-body-${uid}`;
  const leftSleeveClipId = `jr-ls-${uid}`;
  const rightSleeveClipId = `jr-rs-${uid}`;
  const crestClipId = `jr-cr-${uid}`;
  const bodyCylGradId = `jr-cyl-${uid}`;
  const verticalShadeId = `jr-vs-${uid}`;
  const sleeveLShadeId = `jr-sl-${uid}`;
  const sleeveRShadeId = `jr-sr-${uid}`;
  const patternGradId = `jr-pg-${uid}`;
  const checkPatternId = `jr-chk-${uid}`;
  const neckDepthId = `jr-nd-${uid}`;
  const dropShadowId = `jr-ds-${uid}`;
  const chestGlowId = `jr-cg-${uid}`;

  const primary = safeHex(kit.primaryColor, '#0EA5E9');
  const secondary = safeHex(kit.secondaryColor, '#FFFFFF');
  const accent = safeHex(kit.accentColor, '#0B3B8C');
  const numberColor = safeHex(kit.numberColor, '#FFFFFF');
  const displayNum = Number.isFinite(kit.shirtNumber)
    ? Math.max(1, Math.min(99, Math.round(kit.shirtNumber)))
    : 10;

  const isVeryLight = getLuminance(primary) > 0.85;
  const isLightBody = getLuminance(primary) > 0.62;
  const outlineColor = isVeryLight ? 'rgba(100, 116, 139, 0.55)' : 'rgba(6, 20, 52, 0.36)';
  const chestTextColor = isLightBody ? '#0B2A5B' : '#FFFFFF';
  const chestTextStroke = isLightBody ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.32)';
  const numberStroke = getLuminance(numberColor) > 0.75 ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)';

  // Realistic 3D athletic slim-fit silhouette (viewBox 0 0 140 140)
  // Tapered shoulders -> curved angled sleeves -> athletic fitted waist -> flared hem
  const fullShirtPath =
    'M51 11 C59 14.8, 81 14.8, 89 11 L108 18 C117 22, 122 33, 126.5 49 L129.5 60.5 Q120.5 65.5 110.5 66.5 L103.5 49.5 C101.5 55.5, 100.5 62, 100.2 68.5 C99.2 86, 100.6 105, 104 123 Q70 128.5 36 123 C39.4 105, 40.8 86, 39.8 68.5 C39.5 62, 38.5 55.5, 36.5 49.5 L29.5 66.5 Q19.5 65.5 10.5 60.5 L13.5 49 C18 33, 23 22, 32 18 Z';

  const torsoPath =
    'M51 11 C59 14.8, 81 14.8, 89 11 L108 18 L103.5 49.5 C101.5 55.5, 100.5 62, 100.2 68.5 C99.2 86, 100.6 105, 104 123 Q70 128.5 36 123 C39.4 105, 40.8 86, 39.8 68.5 C39.5 62, 38.5 55.5, 36.5 49.5 L32 18 Z';

  const leftSleevePath =
    'M32 18 C23 22, 18 33, 13.5 49 L10.5 60.5 Q19.5 65.5 29.5 66.5 L36.5 49.5 Z';
  const rightSleevePath =
    'M108 18 C117 22, 122 33, 126.5 49 L129.5 60.5 Q120.5 65.5 110.5 66.5 L103.5 49.5 Z';

  // Thick realistic ribbed cuffs
  const leftCuffPath = 'M11.8 55 Q20.6 60 30.8 61.2 L29.5 66.5 Q19.5 65.5 10.5 60.5 Z';
  const rightCuffPath = 'M128.2 55 Q119.4 60 109.2 61.2 L110.5 66.5 Q120.5 65.5 129.5 60.5 Z';

  // Collar trim & inner neck depth
  const collarTrimColor = kit.collar === 'vneck' || kit.collar === 'polo' ? secondary : accent;
  const cuffTrimColor = kit.pattern === 'dragon' || kit.pattern === 'gradient' ? secondary : accent;

  const shortLabel = clubLabel
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .slice(0, 10);

  // Sharp modern lightning/shard graphic inspired by pro geometric jerseys
  const renderDynamicShardGraphic = () => (
    <g>
      {/* Golden/accent diagonal base splashes rising up lower waist */}
      <polygon points="34,128 38,94 64,104 54,114 98,108 106,128" fill={accent} />
      <polygon points="36,124 44,103 60,111 46,118 82,113 102,124" fill={primary} opacity="0.28" />
      <polygon points="82,82 103,64 102,77 88,89 96,78" fill={accent} />
      <polygon points="90,89 102,80 102,86 92,94" fill={accent} opacity="0.85" />
      {/* Bold white/secondary jagged lightning shards cutting across midriff */}
      <polygon points="35,84 74,97 64,104 82,91 74,104 103,86 105,109 86,102 62,114 70,101 36,92" fill={secondary} />
      {/* Micro-stripes accent on left ribcage */}
      <g fill={secondary} opacity="0.92">
        <polygon points="38,71 50,76 50,78 38,73" />
        <polygon points="38,75 51,80 51,82 38,77" />
        <polygon points="38,79 52,84 52,86 38,81" />
        <polygon points="38,83 48,87 48,88.5 38,84.5" />
      </g>
      {/* Sharp contrasting outline shards */}
      <polyline
        points="42,102 58,98 52,112 79,103 96,109"
        fill="none"
        stroke={primary}
        strokeWidth="1.8"
        opacity="0.72"
      />
      <polygon points="48,113 62,107 58,115" fill={secondary} opacity="0.92" />
      <polygon points="75,92 84,88 79,99" fill="#CBD5E1" opacity="0.5" />
    </g>
  );

  const renderPattern = () => {
    switch (kit.pattern) {
      case 'stripes':
        return (
          <g>
            {[36, 52, 68, 84, 100].map((x) => (
              <rect key={x} x={x} y="8" width="8.5" height="122" fill={secondary} />
            ))}
          </g>
        );
      case 'stripes_wide':
        return (
          <g>
            <rect x="30" y="8" width="18" height="122" fill={secondary} />
            <rect x="61" y="8" width="18" height="122" fill={secondary} />
            <rect x="92" y="8" width="18" height="122" fill={secondary} />
          </g>
        );
      case 'hoops':
        return (
          <g>
            {[30, 56, 82, 108].map((y) => (
              <rect key={y} x="0" y={y} width="140" height="13" fill={secondary} />
            ))}
          </g>
        );
      case 'halves':
        return <rect x="70" y="8" width="70" height="122" fill={secondary} />;
      case 'sash':
        return (
          <g>
            <polygon points="22,8 48,8 118,132 90,132" fill={secondary} />
            <polygon points="17,8 22,8 90,132 85,132" fill={accent} opacity="0.9" />
          </g>
        );
      case 'chevron':
        return (
          <g>
            <polygon points="26,42 70,74 114,42 114,60 70,92 26,60" fill={secondary} />
            <polygon points="26,60 70,92 114,60 114,66 70,98 26,66" fill={accent} />
          </g>
        );
      case 'cross':
        return (
          <g>
            <rect x="61" y="8" width="18" height="122" fill={secondary} />
            <rect x="20" y="48" width="100" height="18" fill={secondary} />
            <rect x="67.5" y="8" width="5" height="122" fill={accent} opacity="0.95" />
            <rect x="20" y="54.5" width="100" height="5" fill={accent} opacity="0.95" />
          </g>
        );
      case 'band_horizontal':
        return (
          <g>
            <rect x="20" y="48" width="100" height="24" fill={secondary} />
            <rect x="20" y="45" width="100" height="3.2" fill={accent} />
            <rect x="20" y="72" width="100" height="3.2" fill={accent} />
          </g>
        );
      case 'vertical_center':
        return (
          <g>
            <rect x="52" y="8" width="36" height="122" fill={secondary} />
            <rect x="50" y="8" width="2.2" height="122" fill={accent} opacity="0.88" />
            <rect x="87.8" y="8" width="2.2" height="122" fill={accent} opacity="0.88" />
          </g>
        );
      case 'pinstripes':
        return (
          <g opacity="0.85">
            {[42, 50, 58, 66, 74, 82, 90, 98].map((x) => (
              <rect key={x} x={x} y="8" width="1.8" height="122" fill={secondary} />
            ))}
          </g>
        );
      case 'gradient':
        return (
          <g>
            <rect x="0" y="8" width="140" height="122" fill={`url(#${patternGradId})`} />
            <g opacity="0.45">{renderDynamicShardGraphic()}</g>
          </g>
        );
      case 'checkers':
        return <rect x="25" y="8" width="90" height="122" fill={`url(#${checkPatternId})`} />;
      case 'dragon':
        return renderDynamicShardGraphic();
      case 'solid':
      default:
        return null;
    }
  };

  const renderCollar = () => {
    if (kit.collar === 'vneck') {
      return (
        <g>
          {/* Deep realistic inside back-neck opening */}
          <path
            d="M52 11.5 C60 15, 80 15, 88 11.5 L83 18.5 L70 29 L57 18.5 Z"
            fill={`url(#${neckDepthId})`}
          />
          {/* Subtle inner tag shadow */}
          <path d="M58 14 Q70 17.5 82 14" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
          {/* Crisp 3D ribbed V-neck outer collar band */}
          <path
            d="M49 11 C57 14.5, 83 14.5, 91 11 L89.5 14.2 L70 34.5 L50.5 14.2 Z"
            fill="none"
            stroke={collarTrimColor}
            strokeWidth="4.6"
            strokeLinejoin="round"
          />
          <path
            d="M49 11 C57 14.5, 83 14.5, 91 11 L89.5 14.2 L70 34.5 L50.5 14.2 Z"
            fill="none"
            stroke={outlineColor}
            strokeWidth="0.7"
            strokeLinejoin="round"
            opacity="0.6"
          />
          {/* Back collar ridge */}
          <path
            d="M50.5 11.3 C58 15.2, 82 15.2, 89.5 11.3"
            fill="none"
            stroke={collarTrimColor}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (kit.collar === 'polo') {
      return (
        <g>
          <path d="M52 11.5 Q70 17 88 11.5 L84 20 L56 20 Z" fill={`url(#${neckDepthId})`} />
          {view === 'front' && (
            <g>
              <rect x="66.5" y="21" width="7" height="17" rx="1.2" fill={collarTrimColor} stroke={outlineColor} strokeWidth="0.6" />
              <circle cx="70" cy="27" r="1.2" fill={primary} />
              <circle cx="70" cy="33" r="1.2" fill={primary} />
            </g>
          )}
          <path
            d="M48 11 L69.5 23 L56 30 L42 17 Z"
            fill={collarTrimColor}
            stroke={outlineColor}
            strokeWidth="0.8"
          />
          <path
            d="M92 11 L70.5 23 L84 30 L98 17 Z"
            fill={collarTrimColor}
            stroke={outlineColor}
            strokeWidth="0.8"
          />
        </g>
      );
    }

    // Round ribbed crew neck with 3D inside depth
    return (
      <g>
        <path d="M51 11.5 Q70 22 89 11.5 Q70 15 51 11.5 Z" fill={`url(#${neckDepthId})`} />
        <path
          d="M49 11.5 Q70 29 91 11.5"
          fill="none"
          stroke={collarTrimColor}
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M51 11.8 Q70 26.5 89 11.8"
          fill="none"
          stroke={outlineColor}
          strokeWidth="0.7"
          opacity="0.55"
        />
      </g>
    );
  };

  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${className}`}>
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible"
        aria-label={`Maglia da gioco ${clubLabel}`}
      >
        <defs>
          <clipPath id={fullClipId}>
            <path d={fullShirtPath} />
          </clipPath>
          <clipPath id={bodyClipId}>
            <path d={torsoPath} />
          </clipPath>
          <clipPath id={leftSleeveClipId}>
            <path d={leftSleevePath} />
          </clipPath>
          <clipPath id={rightSleeveClipId}>
            <path d={rightSleevePath} />
          </clipPath>
          <clipPath id={crestClipId}>
            <rect x="81" y="34.5" width="14.5" height="17.5" rx="2.5" />
          </clipPath>

          {/* 3D cylindrical torso lighting */}
          <linearGradient id={bodyCylGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.28" />
            <stop offset="14%" stopColor="#000000" stopOpacity="0.06" />
            <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.2" />
            <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <stop offset="84%" stopColor="#000000" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.3" />
          </linearGradient>

          {/* Top-to-bottom natural jersey highlight & hem shade */}
          <linearGradient id={verticalShadeId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.04" />
            <stop offset="76%" stopColor="#000000" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.26" />
          </linearGradient>

          {/* Left/Right sleeve cylindrical lighting */}
          <linearGradient id={sleeveLShadeId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#000000" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id={sleeveRShadeId} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
            <stop offset="55%" stopColor="#000000" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.32" />
          </linearGradient>

          {/* Neck inner depth */}
          <linearGradient id={neckDepthId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.52" />
            <stop offset="100%" stopColor={primary} stopOpacity="0.88" />
          </linearGradient>

          <radialGradient id={chestGlowId} cx="50%" cy="28%" r="46%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={patternGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primary} stopOpacity="0" />
            <stop offset="48%" stopColor={secondary} stopOpacity="0.45" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.95" />
          </linearGradient>

          <pattern id={checkPatternId} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill={primary} />
            <rect x="10" width="10" height="10" fill={secondary} />
            <rect y="10" width="10" height="10" fill={secondary} />
            <rect x="10" y="10" width="10" height="10" fill={primary} />
          </pattern>

          <filter id={dropShadowId} x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="5" stdDeviation="3.5" floodColor="#041230" floodOpacity="0.36" />
          </filter>
        </defs>

        <g filter={size === 'xs' ? undefined : `url(#${dropShadowId})`}>
          {/* Base jersey fill */}
          <path d={fullShirtPath} fill={primary} />

          {/* Dynamic sleeve accents for halves / hoops / dragon / gradient */}
          {kit.pattern === 'halves' && (
            <path d={rightSleevePath} fill={secondary} clipPath={`url(#${fullClipId})`} />
          )}
          {kit.pattern === 'hoops' && (
            <g clipPath={`url(#${fullClipId})`}>
              <rect x="0" y="30" width="140" height="13" fill={secondary} />
              <rect x="0" y="56" width="140" height="13" fill={secondary} />
            </g>
          )}
          {(kit.pattern === 'dragon' || kit.pattern === 'gradient') && (
            <g clipPath={`url(#${fullClipId})`}>
              <polygon points="10,55 18,37 22,49 27,47 22,62" fill={secondary} opacity="0.45" />
              <polygon points="130,55 122,37 118,49 113,47 118,62" fill={secondary} opacity="0.45" />
            </g>
          )}

          {/* Pattern clipped to athletic torso */}
          <g clipPath={`url(#${bodyClipId})`}>{renderPattern()}</g>

          {/* Realistic 3D cylindrical torso shading + chest highlight */}
          <g clipPath={`url(#${bodyClipId})`}>
            <rect x="0" y="0" width="140" height="140" fill={`url(#${bodyCylGradId})`} />
            <rect x="0" y="0" width="140" height="140" fill={`url(#${chestGlowId})`} />
            <rect x="0" y="0" width="140" height="140" fill={`url(#${verticalShadeId})`} />
            {/* Realistic fabric crease folds around armpits & lower waist */}
            <path d="M39 49 Q47 59 42 74" fill="none" stroke="rgba(0,0,0,0.16)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M101 49 Q93 59 98 74" fill="none" stroke="rgba(0,0,0,0.16)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M40 94 Q50 98 56 96" fill="none" stroke="rgba(0,0,0,0.14)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M100 94 Q90 98 84 96" fill="none" stroke="rgba(0,0,0,0.14)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M42 108 Q52 111 60 109" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M98 108 Q88 111 80 109" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* Individual 3D shading on sleeves */}
          <path d={leftSleevePath} fill={`url(#${sleeveLShadeId})`} clipPath={`url(#${leftSleeveClipId})`} />
          <path d={rightSleevePath} fill={`url(#${sleeveRShadeId})`} clipPath={`url(#${rightSleeveClipId})`} />

          {/* Ribbed sleeve cuffs */}
          <path d={leftCuffPath} fill={cuffTrimColor} clipPath={`url(#${fullClipId})`} />
          <path d={rightCuffPath} fill={cuffTrimColor} clipPath={`url(#${fullClipId})`} />
          <path d="M11.8 55 Q20.6 60 30.8 61.2" fill="none" stroke={outlineColor} strokeWidth="0.6" opacity="0.5" />
          <path d="M128.2 55 Q119.4 60 109.2 61.2" fill="none" stroke={outlineColor} strokeWidth="0.6" opacity="0.5" />

          {/* Bottom stitched hem shadow */}
          <path
            d="M36 121.2 Q70 126.7 104 121.2 L104 123 Q70 128.5 36 123 Z"
            fill="rgba(0,0,0,0.22)"
          />

          {/* Natural shoulder / armpit seam curves */}
          <path d="M32 18 Q36 33 36.5 49.5" fill="none" stroke={outlineColor} strokeWidth="0.85" opacity="0.5" />
          <path d="M108 18 Q104 33 103.5 49.5" fill="none" stroke={outlineColor} strokeWidth="0.85" opacity="0.5" />

          {/* === FRONT DETAILS === */}
          {view === 'front' && (
            <g>
              {/* Left chest: Team crest only (if uploaded) */}
              {crestDataUrl && (
                <image
                  href={crestDataUrl}
                  x="81"
                  y="34.5"
                  width="14.5"
                  height="17.5"
                  clipPath={`url(#${crestClipId})`}
                  preserveAspectRatio="xMidYMid slice"
                />
              )}

              {/* Centered bold chest club wordmark */}
              {size !== 'xs' && (
                shortLabel ? (
                  <g>
                    <text
                      x="70"
                      y="69"
                      textAnchor="middle"
                      fill={chestTextColor}
                      fontSize={shortLabel.length > 7 ? '9.2' : '11.4'}
                      fontWeight="900"
                      letterSpacing="0.04em"
                      fontStyle="italic"
                      fontFamily="var(--font-display), system-ui, sans-serif"
                      style={{ paintOrder: 'stroke', stroke: chestTextStroke, strokeWidth: '1.2px' }}
                    >
                      {shortLabel}
                    </text>
                  </g>
                ) : (
                  <text
                    x="70"
                    y="75"
                    textAnchor="middle"
                    fill={numberColor}
                    fontSize="24"
                    fontWeight="900"
                    fontFamily="var(--font-display), system-ui, sans-serif"
                    style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '2px' }}
                  >
                    {displayNum}
                  </text>
                )
              )}
            </g>
          )}

          {/* === BACK DETAILS === */}
          {view === 'back' && (
            <g>
              {shortLabel && size !== 'xs' && (
                <text
                  x="70"
                  y="45"
                  textAnchor="middle"
                  fill={numberColor}
                  fontSize={shortLabel.length > 7 ? '9' : '11'}
                  fontWeight="900"
                  letterSpacing="0.06em"
                  fontFamily="var(--font-display), system-ui, sans-serif"
                  style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '1.8px' }}
                >
                  {shortLabel}
                </text>
              )}
              <text
                x="70"
                y="93"
                textAnchor="middle"
                fill={numberColor}
                fontSize="41"
                fontWeight="900"
                fontFamily="var(--font-display), system-ui, sans-serif"
                style={{ paintOrder: 'stroke', stroke: numberStroke, strokeWidth: '2.8px' }}
              >
                {displayNum}
              </text>
            </g>
          )}

          {/* Crisp outer contour */}
          <path
            d={fullShirtPath}
            fill="none"
            stroke={outlineColor}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* 3D collar on top */}
          {renderCollar()}
        </g>
      </svg>
    </div>
  );
}
