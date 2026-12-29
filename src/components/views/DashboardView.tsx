import { useEffect, useMemo, useState } from 'react';
import stadiumHeroImg from '../../assets/images/futsal_stadium_hero_1798549324948.jpg';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  ChevronRight,
  ClipboardList,
  Crown,
  HeartPulse,
  Meh,
  Plus,
  Save,
  Settings,
  Share2,
  Shield,
  Shirt,
  ShoppingCart,
  SlidersHorizontal,
  Smile,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  alignStartersToFormation,
  AppView,
  canPlayerFillSlot,
  computeStandings,
  FORMATION_TEMPLATES,
  FutsalFormation,
  FUTSAL_ROLE_COLORS,
  GENERATED_IMAGES,
  getFormationSlotAllowedRoles,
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

  // Strictly bind Dashboard to the current user's own team (or invited co-coach team in CUSTOM)
  const activeTeam = useMemo(() => {
    const owned = teams.find((t) => t.ownerId === user.uid);
    if (owned) return owned;
    if (league && isCustomLeague(league)) {
      const emailLower = (user.email || '').trim().toLowerCase();
      return (
        teams.find(
          (t) =>
            (t.coCoachUids ?? []).includes(user.uid) ||
            (Boolean(emailLower) &&
              (t.coCoachEmails ?? []).map((e) => e.toLowerCase()).includes(emailLower)),
        ) ?? null
      );
    }
    return null;
  }, [teams, league, user.uid, user.email]);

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
    const teamRoster = players.filter((p) => p.teamId === activeTeam.id);
    const starters = alignStartersToFormation(
      baseFormation,
      activeTeam.starterIds || [],
      teamRoster,
    );
    setDraftFormation(baseFormation);
    setDraftStarterIds(starters);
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

  const nextShowcaseMatch = useMemo(() => {
    if (!nextMatchday || nextMatchday.fixtures.length === 0) return null;
    if (activeTeam) {
      const mine = nextMatchday.fixtures.find(
        (m) => m.homeTeamId === activeTeam.id || m.awayTeamId === activeTeam.id,
      );
      if (mine) return mine;
    }
    return nextMatchday.fixtures[0];
  }, [nextMatchday, activeTeam]);

  // Oldest -> newest for the 5-pill desktop form ribbon (matches reference PC layout)
  const desktopFormMatches = useMemo(
    () => [...lastFiveShelf.items].reverse(),
    [lastFiveShelf.items],
  );

  const getCoachName = (team: Team): string => {
    const member = members.find((m) => m.uid === team.ownerId);
    return member?.displayName || team.shortName;
  };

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
      [
        { id: 0, left: '24%', top: '26%', size: 4, delay: '0.0s', dur: '4.4s', dx: '6px' },
        { id: 1, left: '80%', top: '30%', size: 5, delay: '0.7s', dur: '5.0s', dx: '-6px' },
        { id: 2, left: '6%', top: '63%', size: 6, delay: '1.2s', dur: '4.8s', dx: '5px' },
        { id: 3, left: '31%', top: '74%', size: 3.5, delay: '1.8s', dur: '4.2s', dx: '-4px' },
        { id: 4, left: '64%', top: '66%', size: 4, delay: '0.4s', dur: '4.6s', dx: '5px' },
        { id: 5, left: '75%', top: '62%', size: 5, delay: '1.5s', dur: '5.2s', dx: '-5px' },
        { id: 6, left: '15%', top: '44%', size: 3, delay: '2.1s', dur: '4.5s', dx: '4px' },
        { id: 7, left: '87%', top: '49%', size: 3.5, delay: '0.9s', dur: '4.9s', dx: '-4px' },
      ],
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
    setDraftStarterIds((prev) => alignStartersToFormation(f, prev, squadPlayers));
    setLineupMsg(null);
  };

  const handleAssignPlayerToSlot = (slotIdx: number, playerId: string) => {
    if (!canEditLineup) return;
    if (playerId && draftFormation !== 'custom') {
      const playerObj = squadPlayers.find((p) => p.id === playerId);
      if (playerObj && !canPlayerFillSlot(playerObj, draftFormation, slotIdx)) {
        const allowed = getFormationSlotAllowedRoles(draftFormation, slotIdx) ?? [];
        setLineupMsg({
          type: 'err',
          text: `In ${draftFormation}, lo slot ${FORMATION_TEMPLATES[draftFormation].slotLabels[slotIdx]} richiede ${allowed.join(' / ')} (${playerObj.lastName} è ${playerObj.role}).`,
        });
        return;
      }
    }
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingLineup ? 'Salvo...' : 'Salva formazione'}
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
                              {p.role} · #{p.shirtNumber}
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
        {/* Curved Blue Hero Spotlight — indoor futsal stadium backdrop with layered curved bowl */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#0367DA] via-[#0B53C3] to-[#082452] pt-2 pb-16 px-4 text-white">
          {/* Indoor futsal stadium arena photo + vibrant royal-blue atmospheric tint */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src={stadiumHeroImg}
              alt=""
              className="w-full h-full object-cover object-center scale-[1.03] opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0367DA]/55 via-[#0B53C3]/35 to-[#082452]/75" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(56,189,248,0.22),transparent_62%)]" />
            {heroParticles.map((pt) => (
              <span
                key={pt.id}
                className="absolute rounded-full bg-white/70 anim-particle"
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

              <div className="mt-2 flex items-center justify-center">
                <img
                  src="/assets/fantafutsal-logo-white.png"
                  alt="FANTAFUTSAL®™"
                  className="h-7 sm:h-8 w-auto object-contain select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                  draggable={false}
                />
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

          {/* Double-layered curved amphitheater bowl bottom */}
          <svg
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-[112px] sm:h-[132px]"
          >
            {/* Outer mid-navy sweeping ribbon */}
            <path
              d="M0 16 Q200 118 400 16 L400 120 L0 120 Z"
              fill="#173B85"
              fillOpacity="0.92"
            />
            {/* Inner deep-navy foreground curve blending seamlessly into stats band */}
            <path
              d="M0 54 Q200 124 400 54 L400 120 L0 120 Z"
              fill="#082452"
            />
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

          {/* Quick button to view/customize Bonus & Malus */}
          <button
            type="button"
            onClick={() => onNavigate('scoring')}
            className="w-full flex items-center justify-between gap-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#082452] px-4 py-2.5 shadow-md active:scale-[0.99] transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="font-display font-extrabold text-xs tracking-tight truncate">
                {isAdmin ? 'Bonus e Malus personalizzati' : 'Bonus e Malus'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>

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
          DESKTOP PC LAYOUT (hidden lg:block) — Matches 3 PC screenshots
          (No black ad box, no sponsors, real data only)
         =================================================================== */}
      <div className="hidden lg:block">
        {/* Hero bottom row sitting seamlessly inside AppShell's diagonal-striped blue banner */}
        <section className="relative z-10 h-[112px] px-7 flex items-center justify-between gap-6 text-white">
          <div className="flex items-center gap-4 min-w-0">
            {activeTeam ? (
              <>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="drop-shadow-[0_10px_18px_rgba(4,20,46,0.38)] anim-float">
                    <TeamJersey
                      kit={resolveTeamKit(activeTeam)}
                      size="md"
                      view="front"
                      clubLabel={activeTeam.shortName}
                      crestDataUrl={activeTeam.crestKey.startsWith('upload:') ? uploadedCrests[activeTeam.id] : undefined}
                    />
                  </div>
                  <div className="rounded-full bg-white p-1 shadow-[0_8px_20px_rgba(4,20,46,0.28)]">
                    <TeamCrest
                      crestKey={activeTeam.crestKey}
                      primaryColor={activeTeam.primaryColor}
                      secondaryColor={activeTeam.secondaryColor}
                      label={activeTeam.name}
                      size="lg"
                    />
                  </div>
                </div>
                <div className="min-w-0 pl-1">
                  <h2 className="font-display font-extrabold text-[26px] tracking-tight text-white leading-tight truncate drop-shadow-[0_2px_10px_rgba(4,20,46,0.28)]">
                    {activeTeam.name}
                  </h2>
                  <p className="text-xs font-medium text-sky-100/90 mt-0.5 truncate">
                    {getCoachName(activeTeam)} · Crediti: <strong className="text-white tabular-nums">{activeTeam.credits}</strong> · Modulo{' '}
                    <strong className="text-white">{draftFormation === 'custom' ? 'Pers.' : draftFormation}</strong>
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                  <Shirt className="w-8 h-8 text-sky-100" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-extrabold text-2xl text-white leading-tight">
                    Crea la tua squadra
                  </h2>
                  <p className="text-xs text-sky-100/90 mt-0.5">
                    Personalizza logo, colori RGB e maglietta per partecipare a {league.name}.
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTeam ? (
              <button
                type="button"
                onClick={() => setMobileLineupOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/90 hover:bg-white text-[#0B3B8C] text-xs font-extrabold shadow-[0_8px_22px_rgba(4,20,46,0.2)] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                <ClipboardList className="w-4 h-4 text-emerald-600" />
                <span>Inserisci formazione</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-sky-50 text-[#0B3B8C] text-xs font-extrabold shadow-[0_8px_22px_rgba(4,20,46,0.2)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Crea squadra</span>
              </button>
            )}
          </div>
        </section>

        {/* Breadcrumb bar directly below blue hero banner */}
        <div className="flex items-center justify-between gap-4 px-2 pt-4 pb-4">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-display font-extrabold text-[#1256C9]">Leghe FF</span>
            <span aria-hidden="true" className="text-sky-400">›</span>
            <span className="px-3 py-1 rounded-full bg-[#38BDF8]/30 text-[#0B3B8C] font-bold">
              Dashboard
            </span>
          </div>
          {injuredList.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('infirmary')}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <HeartPulse className="w-3.5 h-3.5 text-red-500" />
              <span>
                {injuredList.length} in infermeria
              </span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Main 12-Column PC Dashboard Grid */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (8 cols): Stats & Form Card + Prossima giornata + Quick Actions + Ultima giornata */}
          <div className="lg:col-span-8 space-y-6">
            {/* 1. Blue Gradient Stats & Last 5 Form Card */}
            <section className="relative overflow-hidden rounded-[22px] desktop-stats-card p-6 text-white shadow-[0_12px_28px_rgba(11,59,140,0.22)]">
              <div aria-hidden="true" className="pointer-events-none absolute -top-12 -right-8 w-56 h-56 rounded-full bg-sky-300/18 blur-3xl anim-orb-a" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-blue-400/18 blur-3xl anim-orb-b" />
              <div aria-hidden="true" className="pointer-events-none absolute right-24 top-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-white/10" />

              <div className="relative z-10 grid md:grid-cols-12 gap-6 items-center">
                {/* Left side: Form mood icon + 5 colored match pills + Calendario pill */}
                <div className="md:col-span-6 flex flex-col items-center text-center">
                  {(() => {
                    const lastMatch = lastFiveShelf.items[0];
                    let mood: 'win' | 'loss' | 'draw' | 'neutral' = 'neutral';
                    if (lastMatch && activeTeam && (lastMatch.homeTeamId === activeTeam.id || lastMatch.awayTeamId === activeTeam.id)) {
                      const isHome = lastMatch.homeTeamId === activeTeam.id;
                      const gf = isHome ? lastMatch.homeGoals : lastMatch.awayGoals;
                      const ga = isHome ? lastMatch.awayGoals : lastMatch.homeGoals;
                      mood = gf > ga ? 'win' : gf < ga ? 'loss' : 'draw';
                    }
                    return (
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center shadow-[0_8px_20px_rgba(4,20,46,0.3)] mb-3.5 border-2 border-white/35 ${
                          mood === 'win'
                            ? 'bg-gradient-to-br from-amber-300 to-orange-400 text-[#082452]'
                            : mood === 'loss'
                            ? 'bg-gradient-to-br from-sky-200 to-blue-300 text-[#0B3B8C]'
                            : mood === 'draw'
                            ? 'bg-gradient-to-br from-cyan-200 to-sky-400 text-[#082452]'
                            : 'bg-white/20 text-white'
                        }`}
                      >
                        {mood === 'win' ? (
                          <Smile className="w-7 h-7" />
                        ) : mood === 'loss' ? (
                          <Meh className="w-7 h-7" />
                        ) : mood === 'draw' ? (
                          <TrendingUp className="w-6 h-6" />
                        ) : (
                          <Trophy className="w-6 h-6" />
                        )}
                      </div>
                    );
                  })()}

                  <div className="flex items-end justify-center gap-2 min-h-[68px]">
                    {[0, 1, 2, 3, 4].map((slotIdx) => {
                      const match = desktopFormMatches[slotIdx];
                      if (!match) {
                        return (
                          <div key={`df-empty-${slotIdx}`} className="flex flex-col items-center gap-1">
                            <div className="w-11 h-11 rounded-xl bg-white/12 border border-dashed border-white/25 flex items-center justify-center text-[11px] font-mono text-sky-200/70">
                              —
                            </div>
                            <span className="text-[10px] font-mono text-sky-200/60">&nbsp;</span>
                          </div>
                        );
                      }

                      let outcome: 'V' | 'P' | 'S' | null = null;
                      let fpVal = match.homeFantasyPoints;
                      if (activeTeam && (match.homeTeamId === activeTeam.id || match.awayTeamId === activeTeam.id)) {
                        const isHome = match.homeTeamId === activeTeam.id;
                        const gf = isHome ? match.homeGoals : match.awayGoals;
                        const ga = isHome ? match.awayGoals : match.homeGoals;
                        fpVal = isHome ? match.homeFantasyPoints : match.awayFantasyPoints;
                        outcome = gf > ga ? 'V' : gf < ga ? 'S' : 'P';
                      }

                      const pillClass =
                        outcome === 'V'
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-white'
                          : outcome === 'S'
                          ? 'bg-red-500 hover:bg-red-400 text-white'
                          : outcome === 'P'
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#082452]'
                          : 'bg-white/20 hover:bg-white/30 text-white';

                      return (
                        <button
                          key={match.id}
                          type="button"
                          onClick={() => onNavigate('championship')}
                          className="flex flex-col items-center gap-1 cursor-pointer group"
                          title={`Giornata ${match.matchday}: ${match.homeTeamName} ${match.homeGoals}-${match.awayGoals} ${match.awayTeamName}`}
                        >
                          <div
                            className={`min-w-[44px] px-1.5 py-1.5 rounded-xl transition-transform group-hover:-translate-y-0.5 shadow-sm flex flex-col items-center leading-tight tabular-nums ${pillClass}`}
                          >
                            <span className="font-display font-extrabold text-xs">
                              {fpVal > 0 ? fpVal : `${match.homeGoals}-${match.awayGoals}`}
                            </span>
                            <span className="text-[10px] font-mono opacity-90">
                              {match.homeGoals}-{match.awayGoals}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-sky-100/85">
                            {match.matchday}ª
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate('championship')}
                    className="mt-3.5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Calendario</span>
                  </button>
                </div>

                {/* Right side: 2x2 large KPI grid */}
                <div className="md:col-span-6 grid grid-cols-2 gap-y-5 gap-x-4 text-center md:border-l md:border-white/15 md:pl-6">
                  <div>
                    <div className="font-display font-extrabold text-3xl text-white tabular-nums leading-none">
                      {activeTeamStanding ? `${activeTeamStanding.rank}°` : '—'}
                    </div>
                    <div className="text-[11px] text-sky-100/85 mt-1 font-medium">Classifica</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-3xl text-white tabular-nums leading-none">
                      {activeTeamStanding?.row.points ?? 0}
                    </div>
                    <div className="text-[11px] text-sky-100/85 mt-1 font-medium">Punti</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-3xl text-white tabular-nums leading-none">
                      {activeTeamStanding?.row.played ?? 0}
                    </div>
                    <div className="text-[11px] text-sky-100/85 mt-1 font-medium">Partite</div>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-3xl text-white tabular-nums leading-none">
                      {Math.round(activeTeamStanding?.row.fantasyPoints ?? 0)}
                    </div>
                    <div className="text-[11px] text-sky-100/85 mt-1 font-medium">FantaPunti Totali</div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Prossima giornata */}
            <section className="space-y-3">
              <h3 className="font-display font-bold text-[#0B2F6B] text-[17px] px-1">
                Prossima giornata
              </h3>
              <div className="rounded-[20px] bg-white/85 backdrop-blur-sm border border-sky-200/80 p-4 shadow-[0_6px_20px_rgba(11,59,140,0.06)]">
                {nextShowcaseMatch && nextMatchday ? (() => {
                  const hTeam = getTeam(nextShowcaseMatch.homeTeamId);
                  const aTeam = getTeam(nextShowcaseMatch.awayTeamId);
                  const isHomeMine = Boolean(activeTeam && nextShowcaseMatch.homeTeamId === activeTeam.id);
                  const isAwayMine = Boolean(activeTeam && nextShowcaseMatch.awayTeamId === activeTeam.id);
                  return (
                    <>
                      <div className="flex items-center justify-between px-4 py-2 rounded-full bg-[#DCE9F9]/75 text-xs mb-5">
                        <span className="font-display font-bold text-[#1256C9]">
                          {nextMatchday.matchday}ª giornata
                        </span>
                        <span className="font-medium text-[#4A6797] truncate max-w-[60%]">
                          {league.name}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-2 py-2">
                        {/* Home */}
                        <div className="flex flex-col items-center gap-2.5 min-w-0">
                          <div className="flex items-center gap-3">
                            <div className="rounded-full bg-white p-1 border border-sky-100 shadow-xs">
                              <TeamCrest
                                crestKey={hTeam?.crestKey || 'shield'}
                                primaryColor={hTeam?.primaryColor || '#0EA5E9'}
                                secondaryColor={hTeam?.secondaryColor || '#FFFFFF'}
                                label={nextShowcaseMatch.homeTeamName}
                                size="md"
                              />
                            </div>
                            {hTeam && (
                              <TeamJersey
                                kit={resolveTeamKit(hTeam)}
                                size="md"
                                view="front"
                                clubLabel={hTeam.shortName}
                                crestDataUrl={hTeam.crestKey.startsWith('upload:') ? uploadedCrests[hTeam.id] : undefined}
                              />
                            )}
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold truncate max-w-full ${
                              isHomeMine
                                ? 'bg-[#38BDF8]/25 text-[#0B3B8C]'
                                : 'text-[#0B2F6B]'
                            }`}
                          >
                            {nextShowcaseMatch.homeTeamName}
                          </span>
                        </div>

                        {/* Center pill */}
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <span className="px-4 py-1.5 rounded-xl bg-[#DCE9F9] text-[#0B3B8C] font-display font-extrabold text-sm tracking-wide">
                            VS
                          </span>
                          <span className="text-[10px] font-mono text-[#5574A6]">
                            {league.halfDurationMinutes} min
                          </span>
                        </div>

                        {/* Away */}
                        <div className="flex flex-col items-center gap-2.5 min-w-0">
                          <div className="flex items-center gap-3">
                            {aTeam && (
                              <TeamJersey
                                kit={resolveTeamKit(aTeam)}
                                size="md"
                                view="front"
                                clubLabel={aTeam.shortName}
                                crestDataUrl={aTeam.crestKey.startsWith('upload:') ? uploadedCrests[aTeam.id] : undefined}
                              />
                            )}
                            <div className="rounded-full bg-white p-1 border border-sky-100 shadow-xs">
                              <TeamCrest
                                crestKey={aTeam?.crestKey || 'shield'}
                                primaryColor={aTeam?.primaryColor || '#0B3B8C'}
                                secondaryColor={aTeam?.secondaryColor || '#FFFFFF'}
                                label={nextShowcaseMatch.awayTeamName}
                                size="md"
                              />
                            </div>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold truncate max-w-full ${
                              isAwayMine
                                ? 'bg-[#38BDF8]/25 text-[#0B3B8C]'
                                : 'text-[#0B2F6B]'
                            }`}
                          >
                            {nextShowcaseMatch.awayTeamName}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                })() : (
                  <div className="py-8 px-4 text-center">
                    <p className="text-sm text-[#5574A6] mb-3">
                      Nessuna partita in programma. Genera il calendario nella sezione Calendario.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('championship')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-bold cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Vai al calendario
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Action Pill Row below Prossima giornata */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: 'Rosa', icon: Users, view: 'teams' as AppView, tone: 'text-[#1256C9]' },
                    { label: 'Mercato', icon: ShoppingCart, view: 'market' as AppView, tone: 'text-amber-600' },
                    { label: 'Statistiche', icon: BarChart3, view: 'stats' as AppView, tone: 'text-sky-600' },
                    { label: 'Infermeria', icon: HeartPulse, view: 'infirmary' as AppView, tone: 'text-red-500' },
                  ].map((act) => {
                    const Icon = act.icon;
                    return (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() => onNavigate(act.view)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white border border-sky-200/80 text-xs font-semibold text-[#0B2F6B] shadow-2xs transition-all hover:-translate-y-0.5 cursor-pointer"
                      >
                        <Icon className={`w-3.5 h-3.5 ${act.tone}`} />
                        <span>{act.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onNavigate('scoring')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-300 hover:bg-amber-400 border border-amber-400 text-xs font-extrabold text-[#082452] shadow-2xs transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Bonus e Malus</span>
                  </button>
                </div>

                {activeTeam && (
                  <button
                    type="button"
                    onClick={() => setMobileLineupOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Inserisci formazione</span>
                  </button>
                )}
              </div>
            </section>

            {/* 3. Ultima giornata */}
            <section className="space-y-3">
              <h3 className="font-display font-bold text-[#0B2F6B] text-[17px] px-1">
                Ultima giornata
              </h3>
              <div className="relative overflow-hidden rounded-[20px] bg-white/85 backdrop-blur-sm border border-sky-200/80 p-4 shadow-[0_6px_20px_rgba(11,59,140,0.06)]">
                {latestShowcaseMatch ? (() => {
                  const hTeam = getTeam(latestShowcaseMatch.homeTeamId);
                  const aTeam = getTeam(latestShowcaseMatch.awayTeamId);
                  const isHomeMine = Boolean(activeTeam && latestShowcaseMatch.homeTeamId === activeTeam.id);
                  const isAwayMine = Boolean(activeTeam && latestShowcaseMatch.awayTeamId === activeTeam.id);
                  return (
                    <>
                      {/* Subtle confetti overlay when user won latest match */}
                      {userWonLatestMatch && showWinOverlay && (
                        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                          {cardConfetti.map((c) => (
                            <span
                              key={`d-${c.id}`}
                              className="absolute -top-2 rounded-xs anim-card-confetti"
                              style={
                                {
                                  left: c.left,
                                  width: `${c.size + 1}px`,
                                  height: `${c.size + 4}px`,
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

                      <div className="relative z-10 flex items-center justify-between px-4 py-2 rounded-full bg-[#DCE9F9]/75 text-xs mb-5">
                        <span className="font-display font-bold text-[#1256C9]">
                          {latestShowcaseMatch.matchday}ª giornata
                        </span>
                        <span className="font-medium text-[#4A6797] truncate max-w-[60%]">
                          {league.name}
                        </span>
                      </div>

                      <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-2 py-2">
                        {/* Home */}
                        <div className="flex flex-col items-center gap-2.5 min-w-0">
                          <div className="flex items-center gap-3">
                            <div className="rounded-full bg-white p-1 border border-sky-100 shadow-xs">
                              <TeamCrest
                                crestKey={hTeam?.crestKey || 'shield'}
                                primaryColor={hTeam?.primaryColor || '#0EA5E9'}
                                secondaryColor={hTeam?.secondaryColor || '#FFFFFF'}
                                label={latestShowcaseMatch.homeTeamName}
                                size="md"
                              />
                            </div>
                            {hTeam && (
                              <TeamJersey
                                kit={resolveTeamKit(hTeam)}
                                size="md"
                                view="front"
                                clubLabel={hTeam.shortName}
                                crestDataUrl={hTeam.crestKey.startsWith('upload:') ? uploadedCrests[hTeam.id] : undefined}
                              />
                            )}
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold truncate max-w-full ${
                              isHomeMine
                                ? 'bg-[#38BDF8]/25 text-[#0B3B8C]'
                                : 'text-[#0B2F6B]'
                            }`}
                          >
                            {latestShowcaseMatch.homeTeamName}
                          </span>
                        </div>

                        {/* Score / HAI VINTO flip */}
                        <div className="flex flex-col items-center justify-center min-w-[110px] min-h-[60px] shrink-0">
                          {userWonLatestMatch && showWinOverlay ? (
                            <div
                              key="d-win"
                              className="anim-fade-swap px-3.5 py-1.5 rounded-full bg-amber-300/35 border border-amber-400"
                            >
                              <span className="font-display font-extrabold text-base text-[#0B3B8C] whitespace-nowrap">
                                HAI VINTO
                              </span>
                            </div>
                          ) : (
                            <div key="d-score" className="anim-fade-swap flex flex-col items-center">
                              <div className="font-display font-extrabold text-3xl text-[#082452] tabular-nums tracking-tight leading-none">
                                {latestShowcaseMatch.homeGoals}–{latestShowcaseMatch.awayGoals}
                              </div>
                              <div className="mt-1.5 text-xs font-mono text-[#5574A6] tabular-nums">
                                {latestShowcaseMatch.homeFantasyPoints} – {latestShowcaseMatch.awayFantasyPoints}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Away */}
                        <div className="flex flex-col items-center gap-2.5 min-w-0">
                          <div className="flex items-center gap-3">
                            {aTeam && (
                              <TeamJersey
                                kit={resolveTeamKit(aTeam)}
                                size="md"
                                view="front"
                                clubLabel={aTeam.shortName}
                                crestDataUrl={aTeam.crestKey.startsWith('upload:') ? uploadedCrests[aTeam.id] : undefined}
                              />
                            )}
                            <div className="rounded-full bg-white p-1 border border-sky-100 shadow-xs">
                              <TeamCrest
                                crestKey={aTeam?.crestKey || 'shield'}
                                primaryColor={aTeam?.primaryColor || '#0B3B8C'}
                                secondaryColor={aTeam?.secondaryColor || '#FFFFFF'}
                                label={latestShowcaseMatch.awayTeamName}
                                size="md"
                              />
                            </div>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold truncate max-w-full ${
                              isAwayMine
                                ? 'bg-[#38BDF8]/25 text-[#0B3B8C]'
                                : 'text-[#0B2F6B]'
                            }`}
                          >
                            {latestShowcaseMatch.awayTeamName}
                          </span>
                        </div>
                      </div>

                      <div className="relative z-10 flex justify-center mt-4 pb-1">
                        <button
                          type="button"
                          onClick={() => onNavigate('championship')}
                          className="px-6 py-2 rounded-full bg-[#38BDF8] hover:bg-[#0EA5E9] text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                        >
                          Vedi dettaglio
                        </button>
                      </div>
                    </>
                  );
                })() : (
                  <div className="py-8 text-center text-sm text-[#5574A6]">
                    Nessuna partita disputata al momento.
                  </div>
                )}
              </div>
            </section>

            {/* 4. Top Marcatori & Portieri Futsal (compact real leaderboards) */}
            {(topScorers.length > 0 || topKeepers.length > 0) && (
              <div className="grid md:grid-cols-2 gap-5">
                <section className="rounded-[20px] bg-white/85 backdrop-blur-sm border border-sky-200/80 p-5 shadow-[0_6px_20px_rgba(11,59,140,0.06)]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-[#0B2F6B] text-base">Top Marcatori</h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('stats')}
                      className="text-xs font-semibold text-[#1256C9] hover:underline cursor-pointer"
                    >
                      Statistiche
                    </button>
                  </div>
                  {topScorers.length === 0 ? (
                    <p className="text-xs text-[#5574A6] py-4 text-center">Nessun gol registrato.</p>
                  ) : (
                    <div className="divide-y divide-sky-100">
                      {topScorers.map((p) => (
                        <div key={p.id} className="py-2 flex items-center justify-between gap-2">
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
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#DCE9F9] font-mono font-bold text-xs text-[#0B3B8C] tabular-nums shrink-0">
                            {p.stats.goals}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-[20px] bg-white/85 backdrop-blur-sm border border-sky-200/80 p-5 shadow-[0_6px_20px_rgba(11,59,140,0.06)]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-[#0B2F6B] text-base">Portieri Futsal</h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('stats')}
                      className="text-xs font-semibold text-[#1256C9] hover:underline cursor-pointer"
                    >
                      Statistiche
                    </button>
                  </div>
                  {topKeepers.length === 0 ? (
                    <p className="text-xs text-[#5574A6] py-4 text-center">Nessun portiere in rosa.</p>
                  ) : (
                    <div className="divide-y divide-sky-100">
                      {topKeepers.map((p) => (
                        <div key={p.id} className="py-2 flex items-center justify-between gap-2">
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
                          <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 font-mono font-bold text-xs text-[#0B3B8C] tabular-nums shrink-0">
                            {p.stats.saves} par.
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (4 cols): Tall Sticky Classifica Card */}
          <aside
            id="classifica-desktop"
            className="lg:col-span-4 lg:sticky lg:top-6 rounded-[22px] bg-white/85 backdrop-blur-sm border border-sky-200/80 p-5 shadow-[0_8px_24px_rgba(11,59,140,0.08)]"
          >
            <h3 className="font-display font-bold text-[#0B2F6B] text-xl mb-4">
              Classifica
            </h3>

            {standings.length === 0 ? (
              <div className="py-10 px-4 text-center text-sm text-[#5574A6]">
                Nessuna squadra iscritta. Vai nella sezione{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('teams')}
                  className="text-[#1256C9] font-semibold hover:underline cursor-pointer"
                >
                  Rose
                </button>{' '}
                per iniziare.
              </div>
            ) : (
              <>
                <div className="divide-y divide-sky-100/90">
                  {standings.map((row, idx) => {
                    const isMine = activeTeam?.id === row.team.id;
                    return (
                      <div
                        key={row.team.id}
                        className={`py-3 flex items-center gap-3 transition-colors ${
                          isMine ? 'bg-sky-50/75 -mx-2 px-2 rounded-xl' : ''
                        }`}
                      >
                        <span className="w-6 font-display font-extrabold text-xs text-[#1256C9] tabular-nums shrink-0">
                          {idx + 1}°
                        </span>
                        <div className="rounded-full bg-white p-0.5 border border-sky-100 shadow-2xs shrink-0">
                          <TeamCrest
                            crestKey={row.team.crestKey}
                            primaryColor={row.team.primaryColor}
                            secondaryColor={row.team.secondaryColor}
                            label={row.team.name}
                            size="xs"
                          />
                        </div>
                        <div className="min-w-0 flex-1 leading-tight">
                          <div
                            className={`text-[13px] font-bold truncate ${
                              isMine ? 'text-[#1256C9]' : 'text-[#0B2F6B]'
                            }`}
                          >
                            {row.team.name}
                          </div>
                          <div className="text-[11px] text-[#5574A6] truncate mt-0.5">
                            {getCoachName(row.team)}
                          </div>
                        </div>
                        <span
                          className={`min-w-[40px] px-2.5 py-1.5 rounded-lg text-center font-display font-extrabold text-xs tabular-nums shrink-0 ${
                            isMine
                              ? 'bg-[#1256C9] text-white shadow-xs'
                              : 'bg-[#C7DBF2]/85 text-[#0B2F6B]'
                          }`}
                        >
                          {row.points}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 mt-2 border-t border-sky-100 text-center">
                  <button
                    type="button"
                    onClick={() => onNavigate('championship')}
                    className="text-xs font-bold text-[#1256C9] hover:text-[#0B3B8C] hover:underline cursor-pointer"
                  >
                    Vai alla classifica completa
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>

      {/* Padded container for MOBILE & TABLET sections below hero (lg:hidden) */}
      <div className="lg:hidden px-4 space-y-6">
        {/* 2a. MOBILE & TABLET: RIQUADRO PICCOLO ORIZZONTALE ULTIME 5 PARTITE */}
        <section className="rounded-xl bg-white border border-sky-200 px-3 py-2.5 shadow-xs">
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

        {/* Mobile & Tablet: Riquadro piccolo cliccabile che apre la schermata formazione */}
        <button
          type="button"
          onClick={() => setMobileLineupOpen(true)}
          className="w-full rounded-xl bg-white border border-sky-200 hover:border-[#0EA5E9] p-3.5 shadow-xs flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all cursor-pointer"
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

        {/* Mobile Classifica */}
        <section className="rounded-xl bg-white border border-sky-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-[#0B2F6B] text-base">Classifica</h3>
              <p className="text-xs text-[#5574A6]">
                Aggiornata automaticamente dai risultati
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0EA5E9] hover:text-[#0B3B8C] whitespace-nowrap cursor-pointer"
            >
              Apri <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {standings.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5574A6]">
              Nessuna squadra iscritta.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F4F9FF] text-[11px] font-mono text-[#5574A6] border-b border-sky-100">
                    <th className="py-2.5 pl-4 pr-2 text-left font-semibold">#</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Squadra</th>
                    <th className="py-2.5 px-2 text-right font-semibold">PG</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-semibold text-[#0B3B8C]">PT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {standings.map((row, idx) => {
                    const isMine = activeTeam?.id === row.team.id;
                    return (
                      <tr key={row.team.id} className={isMine ? 'bg-sky-50 font-semibold' : ''}>
                        <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-[#5574A6] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2 min-w-[140px]">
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
                        <td className="py-2.5 px-2 text-right font-mono text-xs text-[#2D4A7C] tabular-nums">
                          {row.played}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono font-extrabold text-sm text-[#0B3B8C] tabular-nums">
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

        {/* Mobile Scorsa giornata & Prossima giornata */}
        <section className="rounded-xl bg-white border border-sky-200 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="font-display font-bold text-[#0B2F6B] text-sm">
              {previousMatchday
                ? `Scorsa giornata · G${previousMatchday.matchday}`
                : 'Scorsa giornata'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="text-xs font-semibold text-[#0EA5E9] cursor-pointer"
            >
              Dettagli
            </button>
          </div>
          {!previousMatchday ? (
            <p className="text-xs text-[#5574A6] py-4 text-center">Nessuna giornata completata.</p>
          ) : (
            <div className="divide-y divide-sky-100">
              {previousMatchday.fixtures.map((m) => {
                const home = getTeam(m.homeTeamId);
                const away = getTeam(m.awayTeamId);
                const mvp = m.mvpPlayerId ? getPlayer(m.mvpPlayerId) : null;
                return (
                  <div key={m.id} className="py-2.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B2F6B] truncate flex-1">{home?.name ?? 'Casa'}</span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#0B3B8C] text-white font-mono text-xs font-bold tabular-nums">
                        {m.homeGoals} – {m.awayGoals}
                      </span>
                      <span className="text-xs font-semibold text-[#0B2F6B] truncate flex-1 text-right">{away?.name ?? 'Ospite'}</span>
                    </div>
                    {mvp && (
                      <div className="text-[10px] font-mono text-[#0EA5E9] text-center">
                        MVP: {mvp.firstName} {mvp.lastName}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-white border border-sky-200 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="font-display font-bold text-[#0B2F6B] text-sm">
              {nextMatchday
                ? `Prossima giornata · G${nextMatchday.matchday}`
                : 'Prossima giornata'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('championship')}
              className="text-xs font-semibold text-[#0EA5E9] cursor-pointer"
            >
              Apri
            </button>
          </div>
          {!nextMatchday ? (
            <p className="text-xs text-[#5574A6] py-4 text-center">Nessuna partita in programma.</p>
          ) : (
            <div className="divide-y divide-sky-100">
              {nextMatchday.fixtures.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0B2F6B] truncate flex-1">{m.homeTeamName}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 font-mono text-[10px] font-bold text-[#0EA5E9]">
                    VS
                  </span>
                  <span className="text-xs font-semibold text-[#0B2F6B] truncate flex-1 text-right">{m.awayTeamName}</span>
                </div>
              ))}
            </div>
          )}
        </section>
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
