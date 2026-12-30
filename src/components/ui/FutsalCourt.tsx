import { useRef } from 'react';
import {
  FORMATION_TEMPLATES,
  FutsalFormation,
  FUTSAL_ROLE_COLORS,
  isSafeHttpUrl,
  Player,
} from '../../types/futsal';
import { isSafeImageDataUrl } from '../../lib/imageUtils';
import { usePlayerAvatars } from '../../context/CrestContext';
import { StylizedFace } from './StylizedFace';

interface FutsalCourtProps {
  formation: FutsalFormation;
  slotX: number[];
  slotY: number[];
  starterIds: string[];
  players: Player[];
  captainId: string;
  viceCaptainId?: string;
  primaryColor: string;
  selectedSlot: number | null;
  interactive?: boolean;
  onSelectSlot?: (slotIndex: number) => void;
  onMoveSlot?: (slotIndex: number, x: number, y: number) => void;
}

export function FutsalCourt({
  formation,
  slotX,
  slotY,
  starterIds,
  players,
  captainId,
  viceCaptainId = '',
  primaryColor,
  selectedSlot,
  interactive = false,
  onSelectSlot,
  onMoveSlot,
}: FutsalCourtProps) {
  const courtRef = useRef<HTMLDivElement>(null);
  const playerAvatars = usePlayerAvatars();
  const templateLabels =
    formation === 'custom'
      ? ['SLOT 1', 'SLOT 2', 'SLOT 3', 'SLOT 4', 'SLOT 5']
      : FORMATION_TEMPLATES[formation].slotLabels;

  const handleCourtClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || selectedSlot === null || !onMoveSlot || !courtRef.current) return;
    if ((e.target as HTMLElement).closest('button[data-slot-node="true"]')) return;
    const rect = courtRef.current.getBoundingClientRect();
    const x = Math.round(Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(10, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100)));
    onMoveSlot(selectedSlot, x, y);
  };

  return (
    <div
      ref={courtRef}
      onClick={handleCourtClick}
      className={`relative w-full aspect-[3/4] max-w-[440px] mx-auto rounded-xl overflow-hidden border-2 border-[#1256C9] bg-[#0F3D8A] shadow-sm select-none ${
        interactive && selectedSlot !== null ? 'cursor-crosshair' : ''
      }`}
    >
      {/* Authentic Calcio a 5 (Futsal) pitch SVG markings */}
      <svg
        viewBox="0 0 300 400"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
      >
        {/* Vibrant royal-blue & azzurro arena floor */}
        <defs>
          <linearGradient id="futsalFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F46A6" />
            <stop offset="50%" stopColor="#1761CC" />
            <stop offset="100%" stopColor="#0B3B8C" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="300" height="400" fill="url(#futsalFloor)" />
        <rect x="14" y="14" width="272" height="372" fill="none" stroke="rgba(255,255,255,0.88)" strokeWidth="2.5" />

        {/* Halfway line & center circle */}
        <line x1="14" y1="200" x2="286" y2="200" stroke="rgba(255,255,255,0.8)" strokeWidth="2" />
        <circle cx="150" cy="200" r="34" fill="rgba(56,189,248,0.14)" stroke="rgba(255,255,255,0.8)" strokeWidth="2" />
        <circle cx="150" cy="200" r="3.5" fill="rgba(255,255,255,0.95)" />

        {/* Top Goal & 6m D-arc Penalty Area */}
        <rect x="122" y="6" width="56" height="8" fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth="2" />
        <path
          d="M 74 14 A 56 56 0 0 0 130 70 L 170 70 A 56 56 0 0 0 226 14"
          fill="rgba(56,189,248,0.28)"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
        />
        {/* 6m & 10m Futsal Penalty Spots (Top) */}
        <circle cx="150" cy="70" r="3" fill="rgba(255,255,255,0.95)" />
        <circle cx="150" cy="112" r="2.5" fill="#7DD3FC" />

        {/* Bottom Goal & 6m D-arc Penalty Area */}
        <rect x="122" y="386" width="56" height="8" fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth="2" />
        <path
          d="M 74 386 A 56 56 0 0 1 130 330 L 170 330 A 56 56 0 0 1 226 386"
          fill="rgba(56,189,248,0.28)"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
        />
        {/* 6m & 10m Futsal Penalty Spots (Bottom) */}
        <circle cx="150" cy="330" r="3" fill="rgba(255,255,255,0.95)" />
        <circle cx="150" cy="288" r="2.5" fill="#7DD3FC" />

        {/* Corner arcs */}
        <path d="M 14 24 A 10 10 0 0 0 24 14" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.5" />
        <path d="M 276 14 A 10 10 0 0 0 286 24" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.5" />
        <path d="M 14 376 A 10 10 0 0 1 24 386" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.5" />
        <path d="M 276 386 A 10 10 0 0 1 286 376" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.5" />
      </svg>

      {/* Subtle formation label top-left */}
      <div className="absolute top-3.5 left-4 text-[11px] font-mono font-semibold text-white/75 tracking-wide pointer-events-none">
        5v5 · {formation === 'custom' ? 'Personalizzato' : formation}
      </div>

      {/* 5 Tactical Player Nodes */}
      {[0, 1, 2, 3, 4].map((idx) => {
        const pid = starterIds[idx] ?? '';
        const player = players.find((p) => p.id === pid);
        const x = slotX[idx] ?? 50;
        const y = slotY[idx] ?? 50;
        const isSelected = selectedSlot === idx;
        const isCaptain = Boolean(player && captainId === player.id);
        const isViceCaptain = Boolean(player && !isCaptain && viceCaptainId === player.id);
        const roleColor = player ? FUTSAL_ROLE_COLORS[player.role] : '#475569';

        let faceUrl = '';
        if (player?.photoUrl) {
          if (player.photoUrl.startsWith('upload:')) {
            const dataUrl = playerAvatars[player.photoUrl.slice('upload:'.length)];
            if (dataUrl && isSafeImageDataUrl(dataUrl)) faceUrl = dataUrl;
          } else if (isSafeHttpUrl(player.photoUrl)) {
            faceUrl = player.photoUrl;
          }
        }

        return (
          <button
            key={idx}
            type="button"
            data-slot-node="true"
            onClick={() => onSelectSlot?.(idx)}
            className="absolute m-0 p-0 bg-transparent border-0 text-center group focus-visible:outline-none cursor-pointer"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="flex flex-col items-center justify-center gap-1 transition-transform duration-200 group-hover:scale-105">
              <div className="relative mx-auto">
                <div
                  className={`w-12 h-12 rounded-full overflow-hidden flex flex-col items-center justify-center border-2 transition-all ${
                    isSelected
                      ? 'border-white ring-4 ring-sky-300/70 scale-105'
                      : player
                      ? 'border-white/95 shadow-md'
                      : 'border-dashed border-white/55 bg-[#08152B]/80'
                  }`}
                  style={
                    player
                      ? {
                          background: `radial-gradient(circle at 30% 30%, ${primaryColor || roleColor}, #081226)`,
                        }
                      : undefined
                  }
                >
                  {player && faceUrl ? (
                    <img
                      src={faceUrl}
                      alt={`${player.firstName} ${player.lastName}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : player ? (
                    <StylizedFace
                      seed={`${player.firstName}-${player.lastName}-${player.shirtNumber}-${player.role}`}
                      accentColor={roleColor}
                      jerseyColor={primaryColor || roleColor}
                      className="w-full h-full"
                    />
                  ) : (
                    <span className="font-mono text-[9px] text-slate-100 font-bold leading-none text-center px-1">
                      {formation === 'custom' ? (idx === 0 ? 'POR' : '+') : (templateLabels[idx] || '').split(' ')[0]}
                    </span>
                  )}
                </div>
                {player && (
                  <span
                    className="absolute -bottom-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-mono font-bold text-white flex items-center justify-center border border-[#050A14] tabular-nums shadow-xs"
                    style={{ backgroundColor: roleColor }}
                  >
                    {player.shirtNumber}
                  </span>
                )}
                {isCaptain && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-[#050A14] font-display font-extrabold text-[10px] flex items-center justify-center border border-[#050A14] shadow-xs">
                    C
                  </span>
                )}
                {isViceCaptain && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-sky-300 text-[#050A14] font-display font-extrabold text-[10px] flex items-center justify-center border border-[#050A14] shadow-xs">
                    V
                  </span>
                )}
              </div>
              <span className="block text-center max-w-[96px] truncate px-2 py-0.5 rounded bg-[#050A14]/88 text-[11px] font-semibold text-white border border-white/15 shadow-xs">
                {player ? player.lastName : templateLabels[idx]}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
