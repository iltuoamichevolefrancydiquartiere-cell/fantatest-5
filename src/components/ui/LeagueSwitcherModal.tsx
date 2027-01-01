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

const CLOSE_ANIMATION_MS = 200;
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
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 bg-[#19172D]/74 backdrop-blur-[3px] ${
          closing ? 'anim-switcher-backdrop-out' : 'anim-switcher-backdrop-in'
        }`}
      />

      <div
        className={`relative z-10 w-full sm:max-w-lg rounded-t-[24px] sm:rounded-2xl bg-[var(--ff-surface)] border border-[var(--ff-border)] shadow-md overflow-hidden flex flex-col max-h-[86vh] sm:max-h-[82vh] ${
          closing ? 'anim-switcher-panel-out' : 'anim-switcher-panel-in'
        }`}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#302B68]" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-white/30" />
        </div>

        {/* Header */}
        <div className="relative px-5 pt-4 pb-4 sm:px-6 sm:pt-5 sm:pb-4 bg-[#302B68] border-b border-[#393451] text-[#F5F4FC] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#6554D9] flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-[#D9F45B]" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-lg leading-tight text-[#F5F4FC]">
                  Le tue leghe
                </h2>
                <p className="text-[11px] text-[#AAA5B8] mt-0.5">
                  {leagues.length === 1
                    ? '1 lega disponibile · passa rapidamente senza ricaricare'
                    : `${leagues.length} leghe disponibili · tocca per passare subito`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi elenco leghe"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-[#F5F4FC] flex items-center justify-center transition-colors duration-180 cursor-pointer shrink-0 active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {leagues.length >= 5 && (
          <div className="px-5 pt-3.5 pb-1 shrink-0 bg-[var(--ff-surface)]">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ff-text-muted)] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome o codice invito..."
                className="w-full bg-[var(--ff-input-bg)] border border-[var(--ff-border)] rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
          </div>
        )}

        {/* League List */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2.5 bg-[var(--ff-bg)]">
          {sortedLeagues.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-2xl bg-[var(--ff-surface)] border border-[var(--ff-border)]">
              <p className="text-sm font-semibold text-[var(--ff-text)]">Nessuna lega trovata</p>
              <p className="text-xs text-[var(--ff-text-muted)] mt-1">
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
                  style={{ animationDelay: `${Math.min(idx, 6) * 30}ms` }}
                  className={`group w-full text-left p-3.5 rounded-2xl border transition-all duration-180 cursor-pointer flex items-center gap-3.5 active:scale-[0.985] anim-switcher-item ${
                    isSelected
                      ? 'bg-[#6554D9]/18 border-[#6554D9] ring-1 ring-[#D9F45B]/60'
                      : 'bg-[var(--ff-surface)] border-[var(--ff-border)] hover:border-[#9388F0]'
                  } ${isJustPicked ? 'anim-switcher-picked' : ''}`}
                >
                  <div
                    className="relative shrink-0 rounded-xl p-0.5 transition-transform duration-180 group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${league.primaryColor || '#6554D9'}, ${league.secondaryColor || '#D9F45B'})`,
                    }}
                  >
                    <div className="rounded-[10px] overflow-hidden bg-[#19172D]">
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
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#D9F45B] border-2 border-[var(--ff-surface)] text-[#19172D] flex items-center justify-center"
                      >
                        <Crown className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display font-bold text-[15px] text-[var(--ff-text)] truncate">
                        {league.name}
                      </span>
                      {isSelected && (
                        <span className="shrink-0 text-[10px] font-bold text-[#19172D] bg-[#D9F45B] px-2 py-0.5 rounded-full">
                          Attiva
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-medium text-[var(--ff-text-muted)]">
                      <span className="inline-flex items-center gap-1 text-[#6554D9] dark:text-[#9388F0] font-semibold">
                        {custom ? <Sparkles className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                        {custom ? 'Personalizzata' : 'Standard'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3" />
                        {membersCount}/{league.maxParticipants}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Coins className="w-3 h-3 text-[#E9B85B]" />
                        {league.initialCredits} cr
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[10px]">
                        {league.inviteCode}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-180 ${
                      isSelected
                        ? 'bg-[#D9F45B] text-[#19172D]'
                        : 'border border-[var(--ff-border)] text-transparent group-hover:border-[#6554D9]'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 stroke-[2.6] ${isJustPicked ? 'anim-badge-pop' : ''}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3.5 sm:px-5 bg-[var(--ff-surface)] border-t border-[var(--ff-border)] flex items-center justify-between gap-2.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {onManageLeagues ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onManageLeagues();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-[var(--ff-surface-2)] hover:opacity-90 border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-text)] transition-colors duration-180 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#6554D9] dark:text-[#9388F0]" />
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
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#D9F45B] hover:bg-[#E3FA75] text-[#19172D] text-xs font-display font-bold transition-colors duration-180 cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            Nuova lega
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
