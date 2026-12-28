import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Coins,
  Crown,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { isCustomLeague, League } from '../../types/futsal';
import { TeamCrest } from './TeamCrest';

interface LeagueSwitcherModalProps {
  open: boolean;
  leagues: League[];
  activeLeagueId: string;
  userId: string;
  onSelect: (leagueId: string) => void;
  onClose: () => void;
  onOpenNewLeague: () => void;
  onManageLeagues?: () => void;
}

const CLOSE_ANIMATION_MS = 220;
const SELECT_FEEDBACK_MS = 180;

export function LeagueSwitcherModal({
  open,
  leagues,
  activeLeagueId,
  userId,
  onSelect,
  onClose,
  onOpenNewLeague,
  onManageLeagues,
}: LeagueSwitcherModalProps) {
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [justSelectedId, setJustSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const closeTimerRef = useRef<number | null>(null);
  const selectTimerRef = useRef<number | null>(null);

  // Manage mount/unmount with smooth exit transition
  useEffect(() => {
    if (open) {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setMounted(true);
      setClosing(false);
      setJustSelectedId(null);
      setSearch('');
      return;
    }

    if (!mounted) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
      closeTimerRef.current = null;
    }, CLOSE_ANIMATION_MS);
  }, [open, mounted]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (selectTimerRef.current) window.clearTimeout(selectTimerRef.current);
    };
  }, []);

  // Lock body scroll & close on Escape while mounted
  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mounted, onClose]);

  const sortedLeagues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leagues
      .filter((l) => {
        if (!q) return true;
        return (
          l.name.toLowerCase().includes(q) ||
          l.inviteCode.toLowerCase().includes(q) ||
          (l.description ?? '').toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => {
        if (a.id === activeLeagueId) return -1;
        if (b.id === activeLeagueId) return 1;
        return a.name.localeCompare(b.name, 'it');
      });
  }, [leagues, activeLeagueId, search]);

  const handlePickLeague = (leagueId: string) => {
    if (justSelectedId) return;
    setJustSelectedId(leagueId);
    onSelect(leagueId);
    if (selectTimerRef.current) window.clearTimeout(selectTimerRef.current);
    selectTimerRef.current = window.setTimeout(() => {
      onClose();
      selectTimerRef.current = null;
    }, SELECT_FEEDBACK_MS);
  };

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[92] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cambia lega"
    >
      {/* Animated Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 bg-[#04142E]/60 backdrop-blur-[3px] ${
          closing ? 'anim-switcher-backdrop-out' : 'anim-switcher-backdrop-in'
        }`}
      />

      {/* Animated Panel (bottom sheet on mobile, centered card on desktop) */}
      <div
        className={`relative z-10 w-full sm:max-w-lg rounded-t-[28px] sm:rounded-3xl bg-white border border-sky-200 shadow-[0_24px_64px_rgba(4,20,46,0.38)] overflow-hidden flex flex-col max-h-[86vh] sm:max-h-[82vh] ${
          closing ? 'anim-switcher-panel-out' : 'anim-switcher-panel-in'
        }`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0B3B8C]" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-white/35" />
        </div>

        {/* Gradient Header */}
        <div className="relative px-5 pt-4 pb-4 sm:px-6 sm:pt-5 sm:pb-4 bg-gradient-to-br from-[#0B3B8C] via-[#1256C9] to-[#0EA5E9] text-white shrink-0 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-sky-300/25 blur-2xl"
          />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-amber-300" />
                </span>
                <div>
                  <h2 className="font-display font-extrabold text-lg leading-tight text-white">
                    Le tue leghe
                  </h2>
                  <p className="text-[11px] text-sky-100/90 mt-0.5">
                    {leagues.length === 1
                      ? '1 lega disponibile · passa rapidamente senza ricaricare'
                      : `${leagues.length} leghe disponibili · tocca per passare subito`}
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi elenco leghe"
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional quick search when user has 5+ leagues */}
        {leagues.length >= 5 && (
          <div className="px-5 pt-3.5 pb-1 shrink-0 bg-white">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5574A6] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome o codice invito..."
                className="w-full bg-[#F4F9FF] border border-sky-200 rounded-xl pl-9 pr-3 py-2 text-xs text-[#0B2A5B] focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>
        )}

        {/* League List */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2.5 bg-[#EDF5FF]">
          {sortedLeagues.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-2xl bg-white border border-sky-200">
              <p className="text-sm font-semibold text-[#0B2F6B]">
                Nessuna lega trovata
              </p>
              <p className="text-xs text-[#5574A6] mt-1">
                Prova con un altro termine oppure crea una nuova lega.
              </p>
            </div>
          ) : (
            sortedLeagues.map((league, idx) => {
              const isSelected = league.id === (justSelectedId ?? activeLeagueId);
              const isJustPicked = justSelectedId === league.id;
              const isOwner = league.ownerId === userId;
              const custom = isCustomLeague(league);
              const membersCount = Array.isArray(league.memberUids)
                ? league.memberUids.length
                : 0;

              return (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => handlePickLeague(league.id)}
                  style={{ animationDelay: `${Math.min(idx, 8) * 38}ms` }}
                  className={`group w-full text-left p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3.5 active:scale-[0.985] anim-switcher-item ${
                    isSelected
                      ? 'bg-sky-50 border-[#0EA5E9] ring-2 ring-[#0EA5E9]/30 shadow-[0_8px_22px_rgba(14,165,233,0.18)]'
                      : 'bg-white border-sky-200 hover:border-[#0EA5E9] hover:shadow-[0_6px_18px_rgba(11,59,140,0.1)] hover:-translate-y-0.5'
                  } ${isJustPicked ? 'anim-switcher-picked' : ''}`}
                >
                  {/* Crest with subtle color ring */}
                  <div
                    className="relative shrink-0 rounded-xl p-0.5 transition-transform duration-200 group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${league.primaryColor || '#1256C9'}, ${league.secondaryColor || '#38BDF8'})`,
                    }}
                  >
                    <div className="rounded-[10px] overflow-hidden bg-white">
                      <TeamCrest
                        crestKey={league.logoKey}
                        primaryColor={league.primaryColor}
                        secondaryColor={league.secondaryColor}
                        label={league.name}
                        size="md"
                      />
                    </div>
                    {isOwner && (
                      <span
                        title="Amministratore"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 border-2 border-white text-[#082452] flex items-center justify-center shadow-xs"
                      >
                        <Crown className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {/* Details */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display font-extrabold text-[15px] text-[#0B2F6B] truncate">
                        {league.name}
                      </span>
                      {isSelected && (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1256C9] text-white text-[10px] font-bold">
                          <Check className="w-2.5 h-2.5" />
                          Attiva
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#5574A6]">
                      <span className="inline-flex items-center gap-1 text-[#0B3B8C] font-semibold">
                        {custom ? (
                          <Sparkles className="w-3 h-3 text-[#0EA5E9]" />
                        ) : (
                          <Shield className="w-3 h-3 text-[#1256C9]" />
                        )}
                        {custom ? 'Personalizzata' : 'Standard'}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3 text-[#0EA5E9]" />
                        {membersCount}/{league.maxParticipants}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Coins className="w-3 h-3 text-amber-500" />
                        {league.initialCredits} cr
                      </span>
                      <span className="font-mono text-[10px] text-[#5574A6] px-1.5 py-0.5 rounded bg-[#EDF5FF] border border-sky-200/80">
                        {league.inviteCode}
                      </span>
                    </div>
                  </div>

                  {/* Selection Indicator */}
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isSelected
                        ? 'bg-[#0EA5E9] text-white scale-100 shadow-xs'
                        : 'border-2 border-sky-200 text-transparent group-hover:border-[#0EA5E9]/70 group-hover:bg-sky-50'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${isJustPicked ? 'anim-badge-pop' : ''}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3.5 sm:px-5 bg-white border-t border-sky-200 flex items-center justify-between gap-2.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {onManageLeagues ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onManageLeagues();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F4F9FF] hover:bg-sky-100 border border-sky-200 text-xs font-semibold text-[#0B3B8C] transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#0EA5E9]" />
              Gestisci leghe
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenNewLeague();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuova lega
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
