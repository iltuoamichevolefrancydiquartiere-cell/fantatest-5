import { useMemo } from 'react';

interface StylizedFaceProps {
  seed: string;
  accentColor?: string;
  jerseyColor?: string;
  className?: string;
}

const SKIN_TONES = ['#F8D5C2', '#ECC0A2', '#DEAA88', '#C68B64', '#9C6644', '#72462E'];
const HAIR_COLORS = ['#18181B', '#2C1D14', '#4A2F1D', '#6D4325', '#B5894A', '#3B3028'];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Volto illustrato deterministico SVG per giocatori senza foto reale.
 * Evita immagini rotte o volti falsi mantenendo identità visiva coerente sulle carte.
 */
export function StylizedFace({
  seed,
  accentColor = '#0EA5E9',
  jerseyColor,
  className = 'w-full h-full',
}: StylizedFaceProps) {
  const traits = useMemo(() => {
    const h = hashString(seed || 'futsal-player');
    const skin = SKIN_TONES[h % SKIN_TONES.length];
    const hair = HAIR_COLORS[(h >> 3) % HAIR_COLORS.length];
    const hairStyle = (h >> 6) % 5; // 0: short, 1: fade, 2: curly, 3: sidepart, 4: buzz
    const hasBeard = ((h >> 9) % 4) === 0;
    const hasStubble = !hasBeard && ((h >> 11) % 3) === 0;
    const smile = ((h >> 13) % 3) !== 0;
    const browTilt = ((h >> 15) % 3) - 1;
    const shirt = jerseyColor || accentColor || '#0EA5E9';
    return { skin, hair, hairStyle, hasBeard, hasStubble, smile, browTilt, shirt };
  }, [seed, accentColor, jerseyColor]);

  const { skin, hair, hairStyle, hasBeard, hasStubble, smile, browTilt, shirt } = traits;

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={`bg-${hashString(seed)}`} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.95" />
          <stop offset="68%" stopColor="#0D2554" />
          <stop offset="100%" stopColor="#071530" />
        </radialGradient>
        <linearGradient id={`skin-${hashString(seed)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skin} />
          <stop offset="100%" stopColor={skin} stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* Backdrop */}
      <rect width="120" height="120" fill={`url(#bg-${hashString(seed)})`} />
      <circle cx="60" cy="48" r="36" fill="#ffffff" fillOpacity="0.08" />

      {/* Shoulders & Jersey */}
      <path
        d="M16 122 C18 96, 36 86, 60 86 C84 86, 102 96, 104 122 Z"
        fill={shirt}
      />
      <path
        d="M44 88 L60 105 L76 88"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <path
        d="M16 122 C18 96, 36 86, 60 86 C84 86, 102 96, 104 122 Z"
        fill="none"
        stroke="#082452"
        strokeOpacity="0.25"
        strokeWidth="2"
      />

      {/* Neck */}
      <rect x="49" y="72" width="22" height="22" rx="8" fill={skin} />
      <ellipse cx="60" cy="79" rx="11" ry="4" fill="#000000" fillOpacity="0.14" />

      {/* Ears */}
      <circle cx="33" cy="54" r="6" fill={skin} />
      <circle cx="87" cy="54" r="6" fill={skin} />

      {/* Head */}
      <ellipse cx="60" cy="52" rx="26" ry="30" fill={`url(#skin-${hashString(seed)})`} />

      {/* Hair Styles */}
      {hairStyle === 0 && (
        <path
          d="M34 48 C34 26, 46 18, 60 18 C74 18, 86 26, 86 48 C82 36, 73 30, 60 30 C47 30, 38 36, 34 48 Z"
          fill={hair}
        />
      )}
      {hairStyle === 1 && (
        <>
          <path d="M35 46 C35 28, 46 19, 60 19 C74 19, 85 28, 85 46 L81 37 C72 28, 48 28, 39 37 Z" fill={hair} />
          <path d="M40 28 C44 19, 76 19, 80 28 C70 25, 50 25, 40 28 Z" fill={hair} />
        </>
      )}
      {hairStyle === 2 && (
        <g fill={hair}>
          <circle cx="42" cy="30" r="9" />
          <circle cx="54" cy="24" r="10" />
          <circle cx="67" cy="24" r="10" />
          <circle cx="78" cy="31" r="9" />
          <circle cx="36" cy="40" r="6.5" />
          <circle cx="84" cy="40" r="6.5" />
        </g>
      )}
      {hairStyle === 3 && (
        <path
          d="M34 47 C33 25, 48 16, 63 18 C79 20, 86 30, 86 47 C80 34, 68 31, 56 32 C45 33, 39 37, 34 47 Z"
          fill={hair}
        />
      )}
      {hairStyle === 4 && (
        <path
          d="M35 44 C36 28, 46 21, 60 21 C74 21, 84 28, 85 44 C78 34, 42 34, 35 44 Z"
          fill={hair}
          opacity="0.82"
        />
      )}

      {/* Eyebrows */}
      <path
        d={`M43 ${45 + browTilt} Q49 ${42 - browTilt} 55 ${45}`}
        stroke={hair}
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={`M65 ${45} Q71 ${42 - browTilt} 77 ${45 + browTilt}`}
        stroke={hair}
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />

      {/* Eyes */}
      <ellipse cx="49" cy="52" rx="3.2" ry="2.8" fill="#18181B" />
      <ellipse cx="71" cy="52" rx="3.2" ry="2.8" fill="#18181B" />
      <circle cx="50" cy="51" r="1" fill="#FFFFFF" />
      <circle cx="72" cy="51" r="1" fill="#FFFFFF" />

      {/* Nose */}
      <path d="M60 51 L57 62 Q60 64 63 62" fill="none" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.8" strokeLinecap="round" />

      {/* Facial Hair */}
      {hasBeard && (
        <path
          d="M38 62 C40 76, 50 82, 60 82 C70 82, 80 76, 82 62 C78 70, 71 73, 60 73 C49 73, 42 70, 38 62 Z"
          fill={hair}
          opacity="0.85"
        />
      )}
      {hasStubble && (
        <ellipse cx="60" cy="72" rx="16" ry="9" fill={hair} opacity="0.16" />
      )}

      {/* Mouth */}
      {smile ? (
        <path
          d="M51 69 Q60 75 69 69"
          fill="none"
          stroke={hasBeard ? '#F8FAFC' : '#7F1D1D'}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity={hasBeard ? 0.72 : 0.78}
        />
      ) : (
        <line
          x1="53"
          y1="70"
          x2="67"
          y2="70"
          stroke={hasBeard ? '#F8FAFC' : '#7F1D1D'}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity={hasBeard ? 0.65 : 0.72}
        />
      )}
    </svg>
  );
}
