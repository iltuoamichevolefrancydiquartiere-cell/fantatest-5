import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Crown,
  HeartPulse,
  Plus,
  Save,
  Settings,
  Share2,
  Shield,
  Shirt,
  ShoppingCart,
  Users,
} from 'lucide-react';
import {
  AppView,
  computeStandings,
  FORMATION_TEMPLATES,
  FutsalFormation,
  FUTSAL_ROLE_COLORS,
  GENERATED_IMAGES,
  isCustomLeague,
  League,
  LeagueMember,
  Match,
  Player,
  resolveTeamKit,
  Team,
} from '../../types/futsal';
import { updateTeam } from '../../lib/futsalService';
import { useUploadedCrests } from '../../context/CrestContext';
import { TeamCrest } from '../ui/TeamCrest';
import { TeamJersey } from '../ui/TeamJersey';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { FutsalCourt } from '../ui/FutsalCourt';
import { Modal } from '../ui/Modal';

interface DashboardViewProps {
  user: FirebaseUser;
  isAdmin: boolean;
  league: League | null;
  members: LeagueMember[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  onNavigate: (view: AppView) => void;
  onOpenNewLeague: () => void;
  onOpenJoinLeague: () => void;
}

const PRESET_FORMATIONS: Exclude<FutsalFormation, 'custom'>[] = [
  '1-2-1',
  '2-2',
  '3-1',
  '1-1-2',
  '2-1-1',
  '4-0',
];

export function DashboardView({
  user,
  isAdmin,
  league,
  members,
  teams,
  players,
  matches,
  onNavigate,
  onOpenNewLeague,
  onOpenJoinLeague,
}: DashboardViewProps) {
  const uploadedCrests = useUploadedCrests();
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [draftFormation, setDraftFormation] = useState<FutsalFormation>('1-2-1');
  const [draftStarterIds, setDraftStarterIds] = useState<string[]>(['', '', '', '', '']);
  const [draftSlotX, setDraftSlotX] = useState<number[]>(FORMATION_TEMPLATES['1-2-1'].slotX);
  const [draftSlotY, setDraftSlotY] = useState<number[]>(FORMATION_TEMPLATES['1-2-1'].slotY);
  const [draftCaptainId, setDraftCaptainId] = useState<string>('');
  const [savingLineup, setSavingLineup] = useState(false);
  const [lineupMsg, setLineupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [mobileLineupOpen, setMobileLineupOpen] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [showWinOverlay, setShowWinOverlay] = useState(false);

  // Pick user's own team first, then fallback to first team in league
  const activeTeam = useMemo(() => {
    if (selectedTeamId) {
      const found = teams.find((t) => t.id === selectedTeamId);
      if (found) return found;
    }
    return teams.find((t) => t.ownerId === user.uid) ?? teams[0] ?? null;
  }, [teams, selectedTeamId, user.uid]);

  const canEditLineup = useMemo(() => {
    if (!activeTeam) return false;
    if (activeTeam.ownerId === user.uid) return true;
    if (league && isCustomLeague(league)) {
      const emailLower = (user.email || '').trim().toLowerCase();
      return (
        (activeTeam.coCoachUids ?? []).includes(user.uid) ||
        (Boolean(emailLower) &&
          (activeTeam.coCoachEmails ?? []).map((e) => e.toLowerCase()).includes(emailLower))
      );
    }
    return false;
  }, [activeTeam, league, user.uid, user.email]);

  // Sync local lineup draft whenever the active team changes from Firestore
  useEffect(() => {
    if (!activeTeam) return;
    const baseFormation: FutsalFormation = activeTeam.formation || '1-2-1';
    const tpl = baseFormation === 'custom' ? FORMATION_TEMPLATES['1-2-1'] : FORMATION_TEMPLATES[baseFormation];
    const starters = [...(activeTeam.starterIds || [])];
    while (starters.length < 5) starters.push('');
    setDraftFormation(baseFormation);
    setDraftStarterIds(starters.slice(0, 5));
    setDraftSlotX(activeTeam.slotX?.length === 5 ? [...activeTeam.slotX] : [...tpl.slotX]);
    setDraftSlotY(activeTeam.slotY?.length === 5 ? [...activeTeam.slotY] : [...tpl.slotY]);
    setDraftCaptainId(activeTeam.captainId || '');
    setSelectedSlot(null);
    setLineupMsg(null);
  }, [
    activeTeam?.id,
    activeTeam?.formation,
    activeTeam?.captainId,
    activeTeam?.starterIds?.join(','),
    activeTeam?.slotX?.join(','),
    activeTeam?.slotY?.join(','),
  ]);

  const standings = useMemo(() => computeStandings(teams, matches), [teams, matches]);

  const activeTeamStanding = useMemo(() => {
    if (!activeTeam) return null;
    const idx = standings.findIndex((s) => s.team.id === activeTeam.id);
    if (idx === -1) return null;
    return { rank: idx + 1, row: standings[idx] };
  }, [standings, activeTeam]);

  const squadPlayers = useMemo(() => {
    if (!activeTeam) return [];
    return players
      .filter((p) => p.teamId === activeTeam.id)
      .sort((a, b) => b.overall - a.overall || a.shirtNumber - b.shirtNumber);
  }, [players, activeTeam]);

  // Last 5 played matches shelf (prioritize selected team's matches)
  const lastFiveShelf = useMemo(() => {
    const allPlayed = matches
      .filter((m) => m.status === 'played')
      .sort((a, b) => b.matchday - a.matchday || (b.playedAt || '').localeCompare(a.playedAt || ''));
    if (!activeTeam) return { isTeamScoped: false, items: allPlayed.slice(0, 5) };
    const teamPlayed = allPlayed.filter(
      (m) => m.homeTeamId === activeTeam.id || m.awayTeamId === activeTeam.id,
    );
    if (teamPlayed.length > 0) {
      return { isTeamScoped: true, items: teamPlayed.slice(0, 5) };
    }
    return { isTeamScoped: false, items: allPlayed.slice(0, 5) };
  }, [matches, activeTeam]);

  // Previous played matchday ("Scorsa giornata")
  const previousMatchday = useMemo(() => {
    const played = matches.filter((m) => m.status === 'played');
    if (played.length === 0) return null;
    const maxDay = Math.max(...played.map((m) => m.matchday));
    return {
      matchday: maxDay,
      fixtures: played.filter((m) => m.matchday === maxDay),
    };
  }, [matches]);

  // Next scheduled matchday ("Prossima giornata")
  const nextMatchday = useMemo(() => {
    const scheduled = matches.filter((m) => m.status === 'scheduled');
    if (scheduled.length === 0) return null;
    const minDay = Math.min(...scheduled.map((m) => m.matchday));
    return {
      matchday: minDay,
      fixtures: scheduled.filter((m) => m.matchday === minDay),
    };
  }, [matches]);

  const topScorers = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.goals > 0)
        .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)
        .slice(0, 5),
    [players],
  );

  const topKeepers = useMemo(
    () =>
      [...players]
        .filter((p) => p.role === 'POR')
        .sort((a, b) => b.stats.saves - a.stats.saves || b.stats.cleanSheets - a.stats.cleanSheets)
        .slice(0, 4),
    [players],
  );

  const getTeam = (id: string) => teams.find((t) => t.id === id);
  const getPlayer = (id: string) => players.find((p) => p.id === id);

  const injuredList = useMemo(
    () =>
      players
        .filter((p) => Boolean(p.injury && p.injury.status !== 'recupero'))
        .sort((a, b) => {
          const aMine = activeTeam && a.teamId === activeTeam.id ? 0 : 1;
          const bMine = activeTeam && b.teamId === activeTeam.id ? 0 : 1;
          return aMine - bMine;
        }),
    [players, activeTeam],
  );

  const latestShowcaseMatch = useMemo(() => {
    if (lastFiveShelf.items.length > 0) return lastFiveShelf.items[0];
    return null;
  }, [lastFiveShelf]);

  const userWonLatestMatch = useMemo(() => {
    if (!latestShowcaseMatch || latestShowcaseMatch.status !== 'played') return false;
    const hTeam = getTeam(latestShowcaseMatch.homeTeamId);
    const aTeam = getTeam(latestShowcaseMatch.awayTeamId);
    const isHome = Boolean(
      hTeam && (hTeam.ownerId === user.uid || (hTeam.coCoachUids ?? []).includes(user.uid)),
    );
    const isAway = Boolean(
      aTeam && (aTeam.ownerId === user.uid || (aTeam.coCoachUids ?? []).includes(user.uid)),
    );
    return (
      (isHome && latestShowcaseMatch.homeGoals > latestShowcaseMatch.awayGoals) ||
      (isAway && latestShowcaseMatch.awayGoals > latestShowcaseMatch.homeGoals)
    );
  }, [latestShowcaseMatch, teams, user.uid]);

  // Real league ticker items (no fake data)
  const tickerItems = useMemo(() => {
    const items: Array<{ label: string; text: string; tone: 'red' | 'emerald' | 'sky'; target: AppView }> = [];
    if (injuredList.length > 0) {
      injuredList.slice(0, 3).forEach((p) => {
        items.push({
          label: p.lastName,
          text: `${p.injury?.type || 'Infortunio'}${p.injury?.expectedReturn ? ` · rientro ${p.injury.expectedReturn}` : ''}`,
          tone: 'red',
          target: 'infirmary',
        });
      });
    } else {
      items.push({
        label: 'Infermeria',
        text: 'Tutti disponibili — nessuno infortunato in rosa',
        tone: 'emerald',
        target: 'infirmary',
      });
    }
    if (topScorers.length > 0) {
      const bomber = topScorers[0];
      items.push({
        label: bomber.lastName,
        text: `Capocannoniere della lega: ${bomber.stats.goals} gol${bomber.stats.assists > 0 ? ` e ${bomber.stats.assists} assist` : ''}`,
        tone: 'sky',
        target: 'stats',
      });
    }
    if (latestShowcaseMatch) {
      items.push({
        label: `${latestShowcaseMatch.matchday}ª giorn.`,
        text: `${latestShowcaseMatch.homeTeamName} ${latestShowcaseMatch.homeGoals} - ${latestShowcaseMatch.awayGoals} ${latestShowcaseMatch.awayTeamName}`,
        tone: 'sky',
        target: 'championship',
      });
    }
    return items;
  }, [injuredList, topScorers, latestShowcaseMatch]);

  useEffect(() => {
    if (tickerItems.length <= 1) {
      setTickerIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, [tickerItems.length]);

  useEffect(() => {
    if (!userWonLatestMatch) {
      setShowWinOverlay(false);
      return;
    }
    setShowWinOverlay(false);
    const id = window.setInterval(() => {
      setShowWinOverlay((prev) => !prev);
    }, 3200);
    return () => window.clearInterval(id);
  }, [userWonLatestMatch, latestShowcaseMatch?.id]);

  const heroParticles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => ({
        id: idx,
        left: `${8 + ((idx * 17) % 84)}%`,
        top: `${22 + ((idx * 23) % 58)}%`,
        size: idx % 3 === 0 ? 5 : 3,
        delay: `${(idx * 0.42).toFixed(2)}s`,
        dur: `${3.4 + (idx % 4) * 0.85}s`,
        dx: `${((idx * 19) % 28) - 14}px`,
      })),
    [],
  );

  const cardConfetti = useMemo(
    () =>
      Array.from({ length: 18 }, (_, idx) => {
        const colors = ['#FACC15', '#38BDF8', '#34D399', '#F472B6', '#FFFFFF', '#FB923C'];
        return {
          id: idx,
          left: `${6 + ((idx * 13) % 88)}%`,
          color: colors[idx % colors.length],
          size: idx % 2 === 0 ? 5 : 4,
          delay: `${((idx * 17) % 18) * 0.14}s`,
          dur: `${2.1 + (idx % 4) * 0.35}s`,
          drift: `${((idx * 29) % 36) - 18}px`,
        };
      }),
    [],
  );

  const handleCopyInvite = async () => {
    if (!league) return;
    try {
      await navigator.clipboard.writeText(league.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleApplyFormation = (f: Exclude<FutsalFormation, 'custom'>) => {
    if (!canEditLineup) return;
    const tpl = FORMATION_TEMPLATES[f];
    setDraftFormation(f);
    setDraftSlotX([...tpl.slotX]);
    setDraftSlotY([...tpl.slotY]);
    setLineupMsg(null);
  };

  const handleAssignPlayerToSlot = (slotIdx: number, playerId: string) => {
    if (!canEditLineup) return;
    setDraftStarterIds((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((id, i) => i !== slotIdx && id === playerId && playerId !== '');
      if (existingIdx !== -1) {
        next[existingIdx] = next[slotIdx];
      }
      next[slotIdx] = playerId;
      return next;
    });
    setLineupMsg(null);
  };

  const handleMoveSlot = (slotIdx: number, x: number, y: number) => {
    if (!canEditLineup) return;
    setDraftFormation('custom');
    setDraftSlotX((prev) => prev.map((v, i) => (i === slotIdx ? x : v)));
    setDraftSlotY((prev) => prev.map((v, i) => (i === slotIdx ? y : v)));
    setLineupMsg(null);
  };

  const handleSaveLineup = async () => {
    if (!league || !activeTeam || !canEditLineup) return;
    setSavingLineup(true);
    setLineupMsg(null);
    try {
      const filledStarters = draftStarterIds.filter((id) => Boolean(id));
      const benchIds = squadPlayers
        .map((p) => p.id)
        .filter((id) => !filledStarters.includes(id))
        .slice(0, league.benchSize);
      const validCaptain =
        draftCaptainId && squadPlayers.some((p) => p.id === draftCaptainId)
          ? draftCaptainId
          : filledStarters[0] || '';
      await updateTeam(league.id, activeTeam.id, {
        formation: draftFormation,
        starterIds: draftStarterIds,
        benchIds,
        captainId: validCaptain,
        slotX: draftSlotX,
        slotY: draftSlotY,
      });
      setLineupMsg({ type: 'ok', text: 'Formazione salvata!' });
    } catch (err) {
      setLineupMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Errore nel salvataggio.',
      });
    } finally {
      setSavingLineup(false);
    }
  };

  const hasUnsavedLineup = useMemo(() => {
    if (!activeTeam) return false;
    const savedStarters = [...(activeTeam.starterIds || [])];
    while (savedStarters.length < 5) savedStarters.push('');
    return (
      draftFormation !== activeTeam.formation ||
      draftCaptainId !== (activeTeam.captainId || '') ||
      draftStarterIds.join(',') !== savedStarters.slice(0, 5).join(',') ||
      draftSlotX.join(',') !== (activeTeam.slotX || []).join(',') ||
      draftSlotY.join(',') !== (activeTeam.slotY || []).join(',')
    );
  }, [activeTeam, draftFormation, draftCaptainId, draftStarterIds, draftSlotX, draftSlotY]);

  if (!league) {
    return (
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-sky-200 bg-gradient-to-br from-[#0B3B8C] via-[#1256C9] to-[#0EA5E9] shadow-sm">
          <img
            src={GENERATED_IMAGES.ballSpotlight}
            alt="Arena Calcio a 5"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-20 mix-blend-luminosity"
          />
          <div className="relative z-10 px-8 py-16 md:px-14 md:py-20 max-w-2xl">
            <div className="text-xs font-mono uppercase tracking-[0.18em] text-sky-200 mb-3">
              Piattaforma Calcio a 5 · Tempo unico
            </div>
            <h2 className="text-3xl md:text-4xl font-display font-extrabold text-white tracking-tight mb-4">
              Benvenuto in LEGHE FANTAFUTSAL™
            </h2>
            <p className="text-sky-100 text-base leading-relaxed mb-8">
              Crea la tua lega privata di Futsal, personalizza stemmi e colori RGB, schiera il tuo quintetto in campo e gestisci calendario, mercato e punteggi in tempo reale.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenNewLeague}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white hover:bg-sky-50 text-[#0B3B8C] text-sm font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Crea nuova lega
              </button>
              <button
                type="button"
                onClick={onOpenJoinLeague}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/15 hover:bg-white/25 border border-white/35 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Unisciti con codice
              </button>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: Shield,
              title: 'Squadre e Stemmi',
              desc: 'Carica loghi PNG/JPG, scegli ogni colore dalla tavola RGB e gestisci panchina e capitano.',
            },
            {
              icon: Users,
              title: 'Formazione 5v5 Live',
              desc: 'Scegli moduli 1-2-1, 2-2, 3-1 o posiziona liberamente i tuoi giocatori direttamente dal campo.',
            },
            {
              icon: Calendar,
              title: 'Campionato Completo',
              desc: 'Calendario andata e ritorno, gare da 60 minuti senza pause, classifica e statistiche portieri.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="p-6 rounded-xl bg-white border border-sky-200 shadow-xs"
              >
                <Icon className="w-6 h-6 text-[#0EA5E9] mb-4" />
                <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-1.5">
                  {feat.title}
                </h3>
                <p className="text-sm text-[#4A6797] leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const starterCount = draftStarterIds.filter(Boolean).length;
  const draftCaptainPlayer = draftCaptainId
    ? squadPlayers.find((p) => p.id === draftCaptainId) ?? null
    : null;

  const lineupEditorContent = (
    <div className="space-y-4">
      {lineupMsg && (
        <div
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${
            lineupMsg.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}
        >
          {lineupMsg.type === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
          <span>{lineupMsg.text}</span>
        </div>
      )}

      {activeTeam ? (
        <>
          {/* Quick formation preset buttons + Save on mobile modal */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_FORMATIONS.map((f) => {
                const active = draftFormation === f;
                return (
                  <button
                    key={f}
                    type="button"
                    disabled={!canEditLineup}
                    onClick={() => handleApplyFormation(f)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                      active
                        ? 'bg-[#0EA5E9] text-white'
                        : 'bg-[#F0F7FF] text-[#0B3B8C] border border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
              {draftFormation === 'custom' && (
                <span className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-[#0B3B8C] text-white">
                  Pers.
                </span>
              )}
            </div>
            {canEditLineup && (
              <button
                type="button"
                onClick={handleSaveLineup}
                disabled={savingLineup || (!hasUnsavedLineup && !lineupMsg)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingLineup ? 'Salvo...' : 'Salva'}
              </button>
            )}
          </div>

          {/* Live 5v5 Futsal Court */}
          <FutsalCourt
            formation={draftFormation}
            slotX={draftSlotX}
            slotY={draftSlotY}
            starterIds={draftStarterIds}
            players={squadPlayers}
            captainId={draftCaptainId}
            primaryColor={activeTeam.primaryColor}
            selectedSlot={selectedSlot}
            interactive={canEditLineup}
            onSelectSlot={(idx) => setSelectedSlot((prev) => (prev === idx ? null : idx))}
            onMoveSlot={handleMoveSlot}
          />

          {/* Slot Player Picker */}
          {canEditLineup && selectedSlot !== null && (
            <div className="p-3.5 rounded-xl bg-[#F4F9FF] border border-sky-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B2F6B]">
                  Seleziona giocatore per Slot {selectedSlot + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="text-[11px] font-semibold text-[#5574A6] hover:text-[#0B2F6B] cursor-pointer"
                >
                  Chiudi
                </button>
              </div>
              {squadPlayers.length === 0 ? (
                <div className="text-xs text-[#5574A6]">
                  Nessun giocatore nella rosa. Vai al{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileLineupOpen(false);
                      onNavigate('market');
                    }}
                    className="text-[#0EA5E9] font-semibold underline cursor-pointer"
                  >
                    Mercato
                  </button>{' '}
                  o{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileLineupOpen(false);
                      onNavigate('players');
                    }}
                    className="text-[#0EA5E9] font-semibold underline cursor-pointer"
                  >
                    Calciatori
                  </button>
                  .
                </div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {squadPlayers.map((p) => {
                    const isSelectedInSlot = draftStarterIds[selectedSlot] === p.id;
                    const isCaptain = draftCaptainId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                          isSelectedInSlot
                            ? 'bg-sky-100 border-[#0EA5E9]'
                            : 'bg-white border-sky-100 hover:border-sky-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleAssignPlayerToSlot(selectedSlot, p.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <PlayerAvatar
                            firstName={p.firstName}
                            lastName={p.lastName}
                            shirtNumber={p.shirtNumber}
                            role={p.role}
                            photoUrl={p.photoUrl}
                            accentColor={FUTSAL_ROLE_COLORS[p.role]}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#0B2F6B] truncate">
                              {p.firstName} {p.lastName}
                            </div>
                            <div className="text-[10px] font-mono text-[#5574A6]">
                              {p.role} · #{p.shirtNumber} · OVR {p.overall}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftCaptainId(p.id)}
                          title="Imposta capitano"
                          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isCaptain
                              ? 'bg-amber-400 text-[#0B2A5B]'
                              : 'bg-sky-50 text-[#7A99C8] hover:text-[#0B2F6B] hover:bg-sky-100'
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-sky-100 text-xs">
            <span className="text-[#5574A6]">
              Titolari schierati:{' '}
              <strong className="text-[#0B2F6B] tabular-nums">{starterCount}/5</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileLineupOpen(false);
                onNavigate('teams');
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] cursor-pointer"
            >
              Gestisci rosa <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        <div className="py-12 px-4 text-center rounded-xl bg-[#F4F9FF] border border-dashed border-sky-200">
          <Shirt className="w-8 h-8 text-[#7A99C8] mx-auto mb-3" />
          <p className="text-sm text-[#4A6797] mb-4">
            Aggiungi la tua prima squadra per configurare i 5 titolari e la panchina.
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileLineupOpen(false);
              onNavigate('teams');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Vai a Squadre
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* ===================================================================
          MOBILE & TABLET LAYOUT (lg:hidden ONLY) — Screenshot-inspired hero
         =================================================================== */}
      <div className="lg:hidden">
        {/* Curved Blue Hero Spotlight */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#1256C9] via-[#0E4AB3] to-[#082452] pt-2 pb-16 px-4 text-white">
          {/* Animated sweeping stadium light beams & floating bokeh particles */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-10 left-[14%] w-24 h-80 bg-gradient-to-b from-white/35 via-sky-200/18 to-transparent blur-sm origin-top anim-beam-left" />
            <div className="absolute -top-10 right-[14%] w-24 h-80 bg-gradient-to-b from-sky-200/35 via-white/16 to-transparent blur-sm origin-top anim-beam-right" />
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-60 h-60 rounded-full bg-sky-300/25 blur-3xl anim-orb-a" />
            <div className="absolute top-20 left-1/3 w-40 h-40 rounded-full bg-indigo-400/20 blur-3xl anim-orb-b" />
            {heroParticles.map((pt) => (
              <span
                key={pt.id}
                className="absolute rounded-full bg-white/80 anim-particle"
                style={
                  {
                    left: pt.left,
                    top: pt.top,
                    width: `${pt.size}px`,
                    height: `${pt.size}px`,
                    '--pt-delay': pt.delay,
                    '--pt-dur': pt.dur,
                    '--pt-dx': pt.dx,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Right-side floating circular quick action buttons */}
          <div className="absolute right-4 top-8 z-20 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleCopyInvite}
              title={copiedCode ? 'Codice copiato!' : 'Copia codice invito'}
              aria-label="Condividi codice invito"
              className="w-10 h-10 rounded-full bg-white text-[#0B3B8C] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('teams')}
              title="Gestisci squadra e maglia"
              aria-label="Impostazioni squadra"
              className="w-10 h-10 rounded-full bg-white text-[#0B3B8C] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('market')}
              title="Vai al mercato"
              aria-label="Mercato"
              className="w-10 h-10 rounded-full bg-amber-300 text-[#0B2A5B] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
            </button>
          </div>

          {activeTeam ? (
            <div className="relative z-10 flex flex-col items-center text-center pt-1">
              <h2 className="font-display font-extrabold text-2xl tracking-tight text-white max-w-[230px] sm:max-w-sm truncate">
                {activeTeam.name}
              </h2>
              {teams.length > 1 && (
                <select
                  aria-label="Cambia squadra visualizzata"
                  value={activeTeam.id}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1.5 bg-white/15 border border-white/25 rounded-full px-3 py-1 text-[11px] font-semibold text-sky-100 focus:outline-none cursor-pointer"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id} className="text-[#0B2A5B] bg-white">
                      {t.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="mt-3 flex flex-col items-center cursor-pointer active:scale-95 transition-transform anim-hero-jersey"
              >
                <TeamJersey
                  kit={resolveTeamKit(activeTeam)}
                  size="xl"
                  view="front"
                  clubLabel={activeTeam.shortName}
                  crestDataUrl={activeTeam.crestKey.startsWith('upload:') ? uploadedCrests[activeTeam.id] : undefined}
                />
              </button>

              <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-sky-200/90">
                <img
                  src={GENERATED_IMAGES.emblem}
                  alt="LEGHE FANTAFUTSAL™"
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded object-cover bg-[#082452] border border-white/25"
                />
                <span>LEGHE</span>
                <span className="font-extrabold text-white">FANTAFUTSAL™</span>
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex flex-col items-center text-center py-6 px-4">
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center mb-3">
                <Shirt className="w-8 h-8 text-sky-200" />
              </div>
              <h2 className="font-display font-extrabold text-2xl text-white mb-1">
                Crea la tua squadra
              </h2>
              <p className="text-xs text-sky-100/90 mb-4 max-w-xs">
                Personalizza stemma, colori RGB e scegli una maglietta storica.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0B3B8C] text-xs font-bold shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Crea squadra
              </button>
            </div>
          )}

          {/* Curved bottom arch */}
          <svg
            viewBox="0 0 400 40"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 w-full h-9 text-[#082452]"
          >
            <path d="M0 10 Q200 46 400 10 L400 40 L0 40 Z" fill="currentColor" />
          </svg>
        </section>

        {/* Deep-blue band containing 4-stat pill + Infermeria ticker + Ultima giornata card */}
        <div className="bg-gradient-to-b from-[#082452] to-[#0B3275] px-4 pb-6 pt-1 space-y-3.5 rounded-b-3xl shadow-md">
          {/* 4-column Stats Pill */}
          {activeTeam && (
            <div className="-mt-9 relative z-20 rounded-2xl bg-[#04142E] border border-white/12 px-2 py-3.5 grid grid-cols-4 divide-x divide-white/12 shadow-lg">
              <div className="text-center px-1">
                <div className="font-display font-extrabold text-lg text-white tabular-nums leading-tight">
                  {activeTeamStanding ? `${activeTeamStanding.rank}ª` : '—'}
                </div>
                <div className="text-[10px] text-sky-200/80 mt-0.5">Posizione</div>
              </div>
              <div className="text-center px-1">
                <div className="font-display font-extrabold text-lg text-white tabular-nums leading-tight">
                  {activeTeamStanding?.row.points ?? 0}
                </div>
                <div className="text-[10px] text-sky-200/80 mt-0.5">Punti</div>
              </div>
              <div className="text-center px-1">
                <div className="font-display font-extrabold text-lg text-white tabular-nums leading-tight">
                  {activeTeamStanding?.row.played ?? 0}
                </div>
                <div className="text-[10px] text-sky-200/80 mt-0.5">Partite</div>
              </div>
              <div className="text-center px-1">
                <div className="font-display font-extrabold text-lg text-sky-300 tabular-nums leading-tight">
                  {Math.round(activeTeamStanding?.row.fantasyPoints ?? 0)}
                </div>
                <div className="text-[10px] text-sky-200/80 mt-0.5">Pt. Totali</div>
              </div>
            </div>
          )}

          {/* Cycling Real-Data Ticker Pill (matches video ticker animation) */}
          {(() => {
            const activeItem = tickerItems[tickerIdx % tickerItems.length];
            const tagColor =
              activeItem.tone === 'red'
                ? 'bg-red-600'
                : activeItem.tone === 'emerald'
                ? 'bg-emerald-600'
                : 'bg-sky-600';
            return (
              <button
                type="button"
                onClick={() => onNavigate(activeItem.target)}
                className="w-full overflow-hidden flex items-center gap-2.5 rounded-full bg-[#04142E] border border-white/12 px-2 py-2 text-left active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div
                  key={`${tickerIdx}-${activeItem.label}`}
                  className={`flex items-center gap-2.5 min-w-0 flex-1 ${tickerItems.length > 1 ? 'anim-ticker-slide' : ''}`}
                >
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${tagColor} text-white text-[10px] font-bold uppercase tracking-wide shrink-0`}
                  >
                    {activeItem.tone !== 'sky' && <HeartPulse className="w-3 h-3" />}
                    {activeItem.label}
                  </span>
                  <span className="text-xs text-white font-medium truncate flex-1">
                    {activeItem.text}
                  </span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-sky-300 shrink-0 mr-1" />
              </button>
            );
          })()}

          {/* Ultima giornata Showcase Card (with video-inspired confetti & HAI VINTO flip) */}
          {latestShowcaseMatch && (() => {
            const hTeam = getTeam(latestShowcaseMatch.homeTeamId);
            const aTeam = getTeam(latestShowcaseMatch.awayTeamId);
            return (
              <div className="pt-1 anim-slide-up">
                <div className="flex items-center justify-between text-white mb-2 px-1">
                  <span className="font-display font-bold text-sm">Ultima giornata</span>
                  <span className="text-[11px] text-sky-200 font-medium">
                    {latestShowcaseMatch.matchday}ª giornata · {league.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('championship')}
                  className="relative overflow-hidden w-full rounded-2xl jersey-aura-bg border border-white/15 px-3 py-4 shadow-lg grid grid-cols-[1fr_auto_1fr] items-center gap-2 cursor-pointer text-white active:scale-[0.99] transition-transform"
                >
                  {/* Falling mini confetti inside card when user won */}
                  {userWonLatestMatch && showWinOverlay && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                      {cardConfetti.map((c) => (
                        <span
                          key={c.id}
                          className="absolute -top-2 rounded-xs anim-card-confetti"
                          style={
                            {
                              left: c.left,
                              width: `${c.size}px`,
                              height: `${c.size + 3}px`,
                              backgroundColor: c.color,
                              '--cc-delay': c.delay,
                              '--cc-dur': c.dur,
                              '--cc-drift': c.drift,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  )}

                  {/* Home */}
                  <div className="relative z-10 flex flex-col items-center min-w-0">
                    <div className="flex items-center -space-x-3 anim-jersey-left">
                      <div className="relative z-10 rounded-full ring-2 ring-white/40 bg-white p-0.5">
                        <TeamCrest
                          crestKey={hTeam?.crestKey || 'shield'}
                          primaryColor={hTeam?.primaryColor || '#0EA5E9'}
                          secondaryColor={hTeam?.secondaryColor || '#FFFFFF'}
                          label={latestShowcaseMatch.homeTeamName}
                          size="sm"
                        />
                      </div>
                      {hTeam && (
                        <TeamJersey
                          kit={resolveTeamKit(hTeam)}
                          size="sm"
                          view="front"
                          clubLabel={hTeam.shortName}
                          crestDataUrl={hTeam.crestKey.startsWith('upload:') ? uploadedCrests[hTeam.id] : undefined}
                        />
                      )}
                    </div>
                    <span className="mt-1.5 text-[11px] font-bold text-white truncate max-w-full">
                      {latestShowcaseMatch.homeTeamName}
                    </span>
                  </div>

                  {/* Center score / animated HAI VINTO swap */}
                  <div className="relative z-10 flex flex-col items-center justify-center shrink-0 min-w-[96px] min-h-[54px]">
                    {userWonLatestMatch && showWinOverlay ? (
                      <div
                        key="win-overlay"
                        className="anim-fade-swap px-3 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/60"
                      >
                        <span className="block font-display font-extrabold text-base tracking-wide text-amber-300 whitespace-nowrap anim-win-glow">
                          HAI VINTO
                        </span>
                      </div>
                    ) : (
                      <div key="score-overlay" className="anim-fade-swap flex flex-col items-center">
                        <div className="px-4 py-1.5 rounded-full bg-[#082452]/55 border border-white/25 font-display font-extrabold text-xl text-white tabular-nums tracking-wider">
                          {latestShowcaseMatch.homeGoals} | {latestShowcaseMatch.awayGoals}
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[11px] font-mono text-sky-100 tabular-nums">
                          <span>{latestShowcaseMatch.homeFantasyPoints}</span>
                          <span>{latestShowcaseMatch.awayFantasyPoints}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Away */}
                  <div className="relative z-10 flex flex-col items-center min-w-0">
                    <div className="flex items-center -space-x-3 anim-jersey-right">
                      <div className="relative z-10 rounded-full ring-2 ring-white/40 bg-white p-0.5">
                        <TeamCrest
                          crestKey={aTeam?.crestKey || 'shield'}
                          primaryColor={aTeam?.primaryColor || '#0B3B8C'}
                          secondaryColor={aTeam?.secondaryColor || '#FFFFFF'}
                          label={latestShowcaseMatch.awayTeamName}
                          size="sm"
                        />
                      </div>
                      {aTeam && (
                        <TeamJersey
                          kit={resolveTeamKit(aTeam)}
                          size="sm"
                          view="front"
                          clubLabel={aTeam.shortName}
                          crestDataUrl={aTeam.crestKey.startsWith('upload:') ? uploadedCrests[aTeam.id] : undefined}
                        />
                      )}
                    </div>
                    <span className="mt-1.5 text-[11px] font-bold text-white truncate max-w-full">
                      {latestShowcaseMatch.awayTeamName}
                    </span>
                  </div>
                </button>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ===================================================================
          DESKTOP HERO (hidden lg:block) — Original clean desktop layout intact
         =================================================================== */}
      <section className="hidden lg:block relative overflow-hidden rounded-2xl border border-[#124FB5]/40 bg-gradient-to-r from-[#082452] via-[#0B3B8C] to-[#0EA5E9] text-white shadow-sm">
        <img
          src={GENERATED_IMAGES.ballSpotlight}
          alt=""
          referrerPolicy="no-referrer"
          aria-hidden="true"
          className="absolute right-0 top-0 h-full w-2/3 object-cover object-center opacity-18 mix-blend-luminosity pointer-events-none"
        />
        <div className="relative z-10 px-6 py-6 md:px-8 md:py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4 md:gap-5 min-w-0">
            {activeTeam ? (
              <>
                <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs shrink-0">
                  <TeamCrest
                    crestKey={activeTeam.crestKey}
                    primaryColor={activeTeam.primaryColor}
                    secondaryColor={activeTeam.secondaryColor}
                    label={activeTeam.name}
                    size="lg"
                  />
                  <div className="hidden sm:flex items-center pr-1">
                    <TeamJersey
                      kit={resolveTeamKit(activeTeam)}
                      size="md"
                      view="front"
                      clubLabel={activeTeam.shortName}
                      crestDataUrl={activeTeam.crestKey.startsWith('upload:') ? uploadedCrests[activeTeam.id] : undefined}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-sky-200 mb-1 truncate">
                    {league.name} · {members.length}/{league.maxParticipants} iscritti
                  </div>
                  <h2 className="text-2xl md:text-3xl font-display font-extrabold text-white tracking-tight truncate">
                    {activeTeam.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sky-100/90 tabular-nums">
                    <span>
                      Modulo: <strong className="text-white">{draftFormation === 'custom' ? 'Pers.' : draftFormation}</strong>
                    </span>
                    <span className="text-sky-300/60">·</span>
                    <span>
                      Rosa: <strong className="text-white">{squadPlayers.length}</strong> giocatori
                    </span>
                    <span className="text-sky-300/60">·</span>
                    <span>
                      Partite: <strong className="text-white">{league.halfDurationMinutes} min</strong> (tempo unico)
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                  <Shirt className="w-8 h-8 text-sky-200" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-sky-200 mb-1">
                    {league.name}
                  </div>
                  <h2 className="text-2xl md:text-3xl font-display font-extrabold text-white tracking-tight">
                    Crea la tua squadra
                  </h2>
                  <p className="text-sm text-sky-100/90 mt-1">
                    Non ci sono ancora squadre in questa lega. Aggiungi il tuo club con logo e colori RGB.
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {activeTeam ? (
              <>
                <div className="flex items-center divide-x divide-white/20 rounded-xl bg-white/10 border border-white/20 backdrop-blur-xs">
                  <div className="px-4 py-2.5 text-center">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-200">Pos.</div>
                    <div className="font-display font-extrabold text-xl text-white tabular-nums leading-tight">
                      {activeTeamStanding ? `${activeTeamStanding.rank}°` : '—'}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 text-center">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-200">Punti</div>
                    <div className="font-display font-extrabold text-xl text-white tabular-nums leading-tight">
                      {activeTeamStanding?.row.points ?? 0}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 text-center">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-200">Crediti</div>
                    <div className="font-display font-extrabold text-xl text-sky-200 tabular-nums leading-tight">
                      {activeTeam.credits}
                    </div>
                  </div>
                </div>
                {teams.length > 1 && (
                  <select
                    aria-label="Cambia squadra visualizzata"
                    value={activeTeam.id}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    className="bg-white/15 border border-white/30 rounded-lg px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-white cursor-pointer"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id} className="text-[#0B2A5B] bg-white">
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-sky-50 text-[#0B3B8C] text-sm font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Crea squadra
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Desktop compact Infermeria alert strip */}
      {injuredList.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('infirmary')}
          className="hidden lg:flex w-full items-center justify-between gap-4 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100/80 px-5 py-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
              <HeartPulse className="w-4 h-4 text-red-600" />
            </span>
            <div className="min-w-0">
              <span className="text-xs font-bold text-red-800 uppercase tracking-wide mr-2">
                Infermeria ({injuredList.length})
              </span>
              <span className="text-sm text-red-700 truncate">
                {injuredList
                  .slice(0, 3)
                  .map((p) => `${p.lastName} (${p.injury?.type} · ${p.injury?.expectedReturn})`)
                  .join(' · ')}
                {injuredList.length > 3 ? ` · +${injuredList.length - 3} altri` : ''}
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
            Apri infermeria <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* Padded container for all shared sections below hero on mobile/tablet */}
      <div className="px-4 lg:px-0 space-y-6">

      {/* 2a. MOBILE & TABLET: RIQUADRO PICCOLO ORIZZONTALE ULTIME 5 PARTITE (lg:hidden) */}
      <section className="lg:hidden rounded-xl bg-white border border-sky-200 px-3 py-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="font-display font-bold text-[#0B2F6B] text-xs">
            Ultime 5 partite
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('championship')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
          >
            Calendario <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const match = lastFiveShelf.items[slotIdx];
            if (!match) {
              return (
                <div
                  key={`m-empty-${slotIdx}`}
                  className="rounded-lg border border-dashed border-sky-200 bg-[#F4F9FF] px-1 py-2 flex flex-col items-center justify-center text-center"
                >
                  <span className="w-4 h-4 rounded-sm bg-sky-100 text-[#7A99C8] text-[10px] font-bold flex items-center justify-center">
                    –
                  </span>
                  <span className="font-mono text-[10px] text-[#7A99C8] mt-1 leading-none">—</span>
                </div>
              );
            }

            const home = getTeam(match.homeTeamId);
            const away = getTeam(match.awayTeamId);
            const isTeamInMatch =
              !!activeTeam && (match.homeTeamId === activeTeam.id || match.awayTeamId === activeTeam.id);
            let outcome: 'V' | 'P' | 'S' | null = null;
            let opponentLabel = `G${match.matchday}`;
            if (activeTeam && isTeamInMatch) {
              const isHome = match.homeTeamId === activeTeam.id;
              const gf = isHome ? match.homeGoals : match.awayGoals;
              const ga = isHome ? match.awayGoals : match.homeGoals;
              outcome = gf > ga ? 'V' : gf < ga ? 'S' : 'P';
              const opp = isHome ? away : home;
              opponentLabel = (opp?.shortName || opp?.name || `G${match.matchday}`).slice(0, 4).toUpperCase();
            }

            const badgeClass =
              outcome === 'V'
                ? 'bg-emerald-600 text-white'
                : outcome === 'S'
                ? 'bg-red-600 text-white'
                : outcome === 'P'
                ? 'bg-sky-500 text-white'
                : 'bg-[#0B3B8C] text-white';

            return (
              <button
                key={`m-${match.id}`}
                type="button"
                onClick={() => onNavigate('championship')}
                className="rounded-lg border border-sky-200 bg-[#F7FBFF] hover:border-[#0EA5E9] px-1 py-1.5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-1">
                  {outcome ? (
                    <>
                      <span
                        className={`w-4 h-4 rounded-sm font-display font-bold text-[10px] flex items-center justify-center leading-none ${badgeClass}`}
                      >
                        {outcome}
                      </span>
                      <span className="font-mono text-[9px] font-semibold text-[#5574A6] leading-none">
                        G{match.matchday}
                      </span>
                    </>
                  ) : (
                    <span className="px-1.5 h-4 rounded-sm bg-[#0B3B8C] text-white font-mono text-[9px] font-bold flex items-center justify-center leading-none">
                      G{match.matchday}
                    </span>
                  )}
                </div>
                <span className="font-mono font-extrabold text-[11px] text-[#0B3B8C] tabular-nums mt-1 leading-none">
                  {match.homeGoals}-{match.awayGoals}
                </span>
                <span className="text-[9px] font-semibold text-[#5574A6] truncate max-w-full mt-0.5 leading-none">
                  {outcome ? opponentLabel : `${(home?.shortName || home?.name || '').slice(0, 3).toUpperCase()}`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2b. DESKTOP: RIPIANO DELLE ULTIME 5 PARTITE */}
      <section className="hidden lg:block rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">
              Ultime 5 partite
            </h3>
            <p className="text-xs text-[#5574A6]">
              {lastFiveShelf.isTeamScoped && activeTeam
                ? `Storico recente di ${activeTeam.name}`
                : 'Ultimi risultati registrati in lega'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('championship')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
          >
            Calendario <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const match = lastFiveShelf.items[slotIdx];
            if (!match) {
              return (
                <div
                  key={`empty-${slotIdx}`}
                  className="rounded-xl border border-dashed border-sky-200 bg-[#F4F9FF] px-3 py-4 flex flex-col items-center justify-center text-center min-h-[104px]"
                >
                  <span className="font-mono text-[11px] text-[#7A99C8]">Partita {slotIdx + 1}</span>
                  <span className="text-xs text-[#5574A6] mt-1">Non disputata</span>
                </div>
              );
            }

            const home = getTeam(match.homeTeamId);
            const away = getTeam(match.awayTeamId);
            let outcome: 'V' | 'P' | 'S' | null = null;
            if (activeTeam && (match.homeTeamId === activeTeam.id || match.awayTeamId === activeTeam.id)) {
              const isHome = match.homeTeamId === activeTeam.id;
              const gf = isHome ? match.homeGoals : match.awayGoals;
              const ga = isHome ? match.awayGoals : match.homeGoals;
              outcome = gf > ga ? 'V' : gf < ga ? 'S' : 'P';
            }

            const outcomeStyle =
              outcome === 'V'
                ? 'bg-emerald-600 text-white'
                : outcome === 'S'
                ? 'bg-red-600 text-white'
                : outcome === 'P'
                ? 'bg-sky-500 text-white'
                : 'bg-[#0B3B8C] text-white';

            return (
              <div
                key={match.id}
                className="rounded-xl border border-sky-200 bg-[#F7FBFF] hover:border-[#0EA5E9] transition-colors px-3 py-3 flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[10px] font-semibold text-[#5574A6] uppercase">
                    G{match.matchday}
                  </span>
                  {outcome && (
                    <span className={`w-5 h-5 rounded-md font-display font-bold text-[11px] flex items-center justify-center ${outcomeStyle}`}>
                      {outcome}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
                    {home && (
                      <TeamCrest
                        crestKey={home.crestKey}
                        primaryColor={home.primaryColor}
                        secondaryColor={home.secondaryColor}
                        label={home.name}
                        size="xs"
                      />
                    )}
                    <span className="text-[10px] font-semibold text-[#0B2F6B] truncate w-full text-center">
                      {home?.name ?? 'Casa'}
                    </span>
                  </div>
                  <div className="font-mono font-extrabold text-sm text-[#0B3B8C] tabular-nums shrink-0 px-1">
                    {match.homeGoals}–{match.awayGoals}
                  </div>
                  <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
                    {away && (
                      <TeamCrest
                        crestKey={away.crestKey}
                        primaryColor={away.primaryColor}
                        secondaryColor={away.secondaryColor}
                        label={away.name}
                        size="xs"
                      />
                    )}
                    <span className="text-[10px] font-semibold text-[#0B2F6B] truncate w-full text-center">
                      {away?.name ?? 'Ospite'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. FORMAZIONE LIVE + CLASSIFICA */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Mobile & Tablet: Riquadro piccolo cliccabile che apre la schermata formazione (lg:hidden) */}
        <button
          type="button"
          onClick={() => setMobileLineupOpen(true)}
          className="lg:hidden w-full rounded-xl bg-white border border-sky-200 hover:border-[#0EA5E9] p-3.5 shadow-xs flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1256C9] to-[#0EA5E9] flex items-center justify-center text-white shrink-0 shadow-xs">
              <Shirt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-[#0B2F6B] text-sm truncate">
                  Inserisci formazione
                </span>
                {hasUnsavedLineup && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase tracking-wide shrink-0">
                    Da salvare
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5574A6] truncate mt-0.5">
                {activeTeam
                  ? `Modulo ${draftFormation === 'custom' ? 'Pers.' : draftFormation} · ${starterCount}/5 titolari${
                      draftCaptainPlayer ? ` · C: ${draftCaptainPlayer.lastName}` : ''
                    }`
                  : 'Crea una squadra per schierare il 5v5'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F0F7FF] border border-sky-200 text-[#0B3B8C] text-xs font-semibold shrink-0">
            Apri <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>

        {/* Left (Desktop only): Inserimento della formazione inline */}
        <section className="hidden lg:block xl:col-span-5 rounded-xl bg-white border border-sky-200 p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">
                Inserimento formazione
              </h3>
              <p className="text-xs text-[#5574A6]">
                {activeTeam
                  ? canEditLineup
                    ? 'Tocca uno slot del campo per schierare o spostare un giocatore.'
                    : `Formazione di ${activeTeam.name} (sola lettura)`
                  : 'Crea una squadra per inserire la formazione 5v5.'}
              </p>
            </div>
            {activeTeam && canEditLineup && (
              <button
                type="button"
                onClick={handleSaveLineup}
                disabled={savingLineup || (!hasUnsavedLineup && !lineupMsg)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingLineup ? 'Salvo...' : 'Salva'}
              </button>
            )}
          </div>

          {lineupEditorContent}
        </section>

        {/* Right: Classifica */}
        <section className="xl:col-span-7 rounded-xl bg-white border border-sky-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">Classifica</h3>
              <p className="text-xs text-[#5574A6]">
                Aggiornata automaticamente dai risultati del campionato
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
            >
              Apri campionato <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {standings.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5574A6]">
              Nessuna squadra iscritta. Vai nella sezione{' '}
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="text-[#0EA5E9] font-semibold hover:underline cursor-pointer"
              >
                Squadre
              </button>{' '}
              per iniziare.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F4F9FF] text-[11px] font-mono text-[#5574A6] border-b border-sky-100">
                    <th className="py-3 pl-5 pr-2 text-left font-semibold">#</th>
                    <th className="py-3 px-2 text-left font-semibold">Squadra</th>
                    <th className="py-3 px-2 text-right font-semibold">PG</th>
                    <th className="py-3 px-2 text-right font-semibold">V</th>
                    <th className="py-3 px-2 text-right font-semibold">P</th>
                    <th className="py-3 px-2 text-right font-semibold">S</th>
                    <th className="py-3 px-2 text-right font-semibold">GF</th>
                    <th className="py-3 px-2 text-right font-semibold">GS</th>
                    <th className="py-3 px-2 text-right font-semibold">DR</th>
                    <th className="py-3 pl-2 pr-5 text-right font-semibold text-[#0B3B8C]">PT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {standings.map((row, idx) => {
                    const isMine = activeTeam?.id === row.team.id;
                    return (
                      <tr
                        key={row.team.id}
                        className={`transition-colors ${
                          isMine
                            ? 'bg-sky-50 font-semibold'
                            : 'hover:bg-[#F7FBFF]'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-2 font-mono text-xs text-[#5574A6] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2.5 min-w-[140px]">
                            <TeamCrest
                              crestKey={row.team.crestKey}
                              primaryColor={row.team.primaryColor}
                              secondaryColor={row.team.secondaryColor}
                              label={row.team.name}
                              size="xs"
                            />
                            <span className="font-semibold text-[#0B2F6B] truncate">
                              {row.team.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[#2D4A7C] tabular-nums">
                          {row.played}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-emerald-700 tabular-nums">
                          {row.wins}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[#5574A6] tabular-nums">
                          {row.draws}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-red-600 tabular-nums">
                          {row.losses}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[#2D4A7C] tabular-nums">
                          {row.goalsFor}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[#5574A6] tabular-nums">
                          {row.goalsAgainst}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[#2D4A7C] tabular-nums">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono font-extrabold text-sm text-[#0B3B8C] tabular-nums">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 4. SCORSA GIORNATA & PROSSIMA GIORNATA */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Scorsa giornata */}
        <section className="rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">
                {previousMatchday
                  ? `Scorsa giornata · Giornata ${previousMatchday.matchday}`
                  : 'Scorsa giornata'}
              </h3>
              <p className="text-xs text-[#5574A6]">Risultati finali dell&apos;ultimo turno giocato</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
            >
              Dettagli
            </button>
          </div>
          {!previousMatchday ? (
            <div className="py-8 px-4 rounded-xl bg-[#F4F9FF] border border-dashed border-sky-200 text-center text-sm text-[#5574A6]">
              Nessuna giornata completata al momento.
            </div>
          ) : (
            <div className="divide-y divide-sky-100">
              {previousMatchday.fixtures.map((m) => {
                const home = getTeam(m.homeTeamId);
                const away = getTeam(m.awayTeamId);
                const mvp = m.mvpPlayerId ? getPlayer(m.mvpPlayerId) : null;
                return (
                  <div key={m.id} className="py-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {home && (
                          <TeamCrest
                            crestKey={home.crestKey}
                            primaryColor={home.primaryColor}
                            secondaryColor={home.secondaryColor}
                            label={home.name}
                            size="xs"
                          />
                        )}
                        <span className="text-sm font-semibold text-[#0B2F6B] truncate">
                          {home?.name ?? 'Casa'}
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-lg bg-[#0B3B8C] text-white font-mono text-sm font-bold tabular-nums shrink-0">
                        {m.homeGoals} – {m.awayGoals}
                      </span>
                      <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                        <span className="text-sm font-semibold text-[#0B2F6B] truncate text-right">
                          {away?.name ?? 'Ospite'}
                        </span>
                        {away && (
                          <TeamCrest
                            crestKey={away.crestKey}
                            primaryColor={away.primaryColor}
                            secondaryColor={away.secondaryColor}
                            label={away.name}
                            size="xs"
                          />
                        )}
                      </div>
                    </div>
                    {mvp && (
                      <div className="text-[11px] font-mono text-[#0EA5E9] text-center">
                        MVP: {mvp.firstName} {mvp.lastName}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Prossima giornata */}
        <section className="rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">
                {nextMatchday
                  ? `Prossima giornata · Giornata ${nextMatchday.matchday}`
                  : 'Prossima giornata'}
              </h3>
              <p className="text-xs text-[#5574A6]">Partite in programma nel prossimo turno</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
            >
              Inserisci risultati
            </button>
          </div>
          {!nextMatchday ? (
            <div className="py-8 px-4 rounded-xl bg-[#F4F9FF] border border-dashed border-sky-200 text-center">
              <p className="text-sm text-[#5574A6] mb-3">
                Nessuna partita in programma. Genera il calendario nella sezione Campionato.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('championship')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-semibold cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                Vai al campionato
              </button>
            </div>
          ) : (
            <div className="divide-y divide-sky-100">
              {nextMatchday.fixtures.map((m) => {
                const home = getTeam(m.homeTeamId);
                const away = getTeam(m.awayTeamId);
                return (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {home && (
                        <TeamCrest
                          crestKey={home.crestKey}
                          primaryColor={home.primaryColor}
                          secondaryColor={home.secondaryColor}
                          label={home.name}
                          size="xs"
                        />
                      )}
                      <span className="text-sm font-semibold text-[#0B2F6B] truncate">
                        {home?.name ?? 'Casa'}
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 font-mono text-xs font-bold text-[#0EA5E9] shrink-0">
                      VS
                    </span>
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                      <span className="text-sm font-semibold text-[#0B2F6B] truncate text-right">
                        {away?.name ?? 'Ospite'}
                      </span>
                      {away && (
                        <TeamCrest
                          crestKey={away.crestKey}
                          primaryColor={away.primaryColor}
                          secondaryColor={away.secondaryColor}
                          label={away.name}
                          size="xs"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 5. STATISTICHE SQUADRE & LEADERBOARD FUTSAL */}
      {(standings.length > 0 || topScorers.length > 0 || topKeepers.length > 0) && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl bg-gradient-to-br from-[#F4F9FF] to-white border border-sky-200 p-6 shadow-xs flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">
                Statistiche squadre e grafici
              </h3>
              <p className="text-xs text-[#5574A6] mt-1">
                Consulta il grafico completo di punti, gol fatti, gol subiti e classifiche individuali nella sezione dedicata.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="inline-flex items-center justify-center gap-2 self-start px-4 py-2.5 rounded-xl bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-bold shadow-xs transition-all cursor-pointer icon-hover-bounce"
            >
              Apri Statistiche
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-3 rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
            <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-3">
              Top Marcatori
            </h3>
            {topScorers.length === 0 ? (
              <p className="text-xs text-[#5574A6] py-6 text-center">Nessun gol registrato.</p>
            ) : (
              <div className="divide-y divide-sky-100">
                {topScorers.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        firstName={p.firstName}
                        lastName={p.lastName}
                        shirtNumber={p.shirtNumber}
                        role={p.role}
                        photoUrl={p.photoUrl}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0B2F6B] truncate">
                          {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[10px] font-mono text-[#5574A6]">
                          {p.role} · {p.stats.assists} ass.
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#0B3B8C] tabular-nums shrink-0">
                      {p.stats.goals}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-3 rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
            <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-3">
              Portieri Futsal
            </h3>
            {topKeepers.length === 0 ? (
              <p className="text-xs text-[#5574A6] py-6 text-center">Nessun portiere in rosa.</p>
            ) : (
              <div className="divide-y divide-sky-100">
                {topKeepers.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        firstName={p.firstName}
                        lastName={p.lastName}
                        shirtNumber={p.shirtNumber}
                        role={p.role}
                        photoUrl={p.photoUrl}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0B2F6B] truncate">
                          {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[10px] font-mono text-[#5574A6]">
                          {p.stats.cleanSheets} clean sheet
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#0EA5E9] tabular-nums shrink-0">
                      {p.stats.saves} par.
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      </div>

      {/* Mobile & Tablet Modal for Formation Editor */}
      <Modal
        open={mobileLineupOpen}
        onClose={() => setMobileLineupOpen(false)}
        title="Inserimento formazione 5v5"
        subtitle={
          activeTeam
            ? canEditLineup
              ? `${activeTeam.name} · Tocca uno slot per schierare o spostare un giocatore`
              : `Formazione di ${activeTeam.name} (sola lettura)`
            : 'Crea una squadra per inserire la formazione 5v5'
        }
        size="lg"
      >
        {lineupEditorContent}
      </Modal>
    </div>
  );
}
