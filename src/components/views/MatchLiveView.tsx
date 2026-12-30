import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  Flame,
  HeartPulse,
  ListOrdered,
  Newspaper,
  Shield,
  Sparkles,
  Target,
  AlertTriangle,
  X,
  Footprints,
  Trophy,
} from 'lucide-react';
import {
  alignStartersToFormation,
  calculateCustomPerformancePoints,
  FutsalFormation,
  FUTSAL_ROLE_COLORS,
  FutsalRole,
  getMatchHalfPitchCoords,
  League,
  LeagueNotificationType,
  Match,
  MatchEvent,
  MatchPerformance,
  Player,
  resolveCustomSettings,
  resolveTeamAutoSubstitutions,
  resolveTeamKit,
  Team,
} from '../../types/futsal';
import {
  loadMatchDetails,
  pushLeagueNotification,
  toggleMatchDerby,
} from '../../lib/futsalService';
import { useUploadedCrests } from '../../context/CrestContext';
import { TeamCrest } from '../ui/TeamCrest';
import { TeamJersey } from '../ui/TeamJersey';
import { PlayerAvatar } from '../ui/PlayerAvatar';

interface MatchLiveViewProps {
  user: FirebaseUser;
  league: League;
  match: Match;
  teams: Team[];
  players?: Player[];
  isAdmin: boolean;
  onBack: () => void;
}

type MatchViewTab = 'pitch' | 'votes' | 'events';

const EVENT_META: Record<MatchEvent['type'], { label: string; color: string }> = {
  goal: { label: 'Gol', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  save: { label: 'Parata', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  yellow: { label: 'Ammonizione', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  red: { label: 'Espulsione', color: 'bg-red-100 text-red-800 border-red-200' },
  sub: { label: 'Cambio', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  own_goal: { label: 'Autogol', color: 'bg-rose-100 text-rose-800 border-rose-200' },
  penalty_saved: { label: 'Rigore parato', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  injury: { label: 'Infortunio', color: 'bg-red-100 text-red-900 border-red-300' },
  assist: { label: 'Assist', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  penalty: { label: 'Rigore', color: 'bg-violet-100 text-violet-800 border-violet-200' },
  free_kick: { label: 'Tiro libero', color: 'bg-blue-100 text-blue-800 border-blue-200' },
};

const ROLE_BADGE_LETTER: Record<FutsalRole, string> = {
  [FutsalRole.POR]: 'P',
  [FutsalRole.ULT]: 'U',
  [FutsalRole.LAT]: 'L',
  [FutsalRole.PIV]: 'PV',
  [FutsalRole.UNI]: 'UN',
};

function shortPlayerName(fullOrFirst: string, last?: string): string {
  if (last) {
    const cleanLast = last.trim();
    const initial = fullOrFirst.trim()[0];
    return cleanLast.length > 10 && initial ? `${cleanLast.slice(0, 9)}.` : cleanLast || fullOrFirst;
  }
  const parts = fullOrFirst.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].length > 12 ? `${parts[0].slice(0, 10)}.` : parts[0];
  const l = parts[parts.length - 1];
  const fInit = parts[0][0] || '';
  return l.length > 10 ? `${l.slice(0, 9)}.` : `${l} ${fInit}.`.trim();
}

function formatScoreNum(n: number | null): string {
  if (n === null || Number.isNaN(n)) return '-';
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/** Crisp miniature soccer ball SVG with optional green check or red cross badge */
function MiniBallBadge({ variant }: { variant: 'goal' | 'conceded' }) {
  return (
    <span className="relative inline-flex items-center justify-center w-[18px] h-[18px] anim-badge-pop">
      <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
        <circle cx="12" cy="12" r="10.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.6" />
        <polygon points="12,6.8 15.8,9.6 14.3,14.1 9.7,14.1 8.2,9.6" fill="#0F172A" />
        <line x1="12" y1="6.8" x2="12" y2="2" stroke="#0F172A" strokeWidth="1.3" />
        <line x1="15.8" y1="9.6" x2="21.5" y2="8.5" stroke="#0F172A" strokeWidth="1.3" />
        <line x1="14.3" y1="14.1" x2="18.2" y2="19.5" stroke="#0F172A" strokeWidth="1.3" />
        <line x1="9.7" y1="14.1" x2="5.8" y2="19.5" stroke="#0F172A" strokeWidth="1.3" />
        <line x1="8.2" y1="9.6" x2="2.5" y2="8.5" stroke="#0F172A" strokeWidth="1.3" />
      </svg>
      <span
        className={`absolute -bottom-0.5 -right-0.5 w-[9px] h-[9px] rounded-full border border-white flex items-center justify-center text-[6px] font-black text-white leading-none ${
          variant === 'goal' ? 'bg-emerald-500' : 'bg-red-500'
        }`}
      >
        {variant === 'goal' ? '✓' : '×'}
      </span>
    </span>
  );
}

interface PitchPlayerSlot {
  key: string;
  playerId: string;
  name: string;
  shortName: string;
  firstName: string;
  lastName: string;
  shirtNumber: number;
  role: FutsalRole;
  photoUrl?: string;
  accentColor?: string;
  x: number;
  y: number;
  perf: MatchPerformance | null;
  baseVote: number | null;
  totalVote: number | null;
  bonusTotal: number;
  derbyBonus: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
  isMvp: boolean;
  isInjured: boolean;
  isHome: boolean;
  autoSubNote?: string;
  isAutoSubOut?: boolean;
  isAutoSubIn?: boolean;
}

export function MatchLiveView({
  user,
  league,
  match,
  teams,
  players = [],
  isAdmin,
  onBack,
}: MatchLiveViewProps) {
  const uploadedCrests = useUploadedCrests();
  const [activeTab, setActiveTab] = useState<MatchViewTab>('pitch');
  const [performances, setPerformances] = useState<MatchPerformance[]>([]);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [inspected, setInspected] = useState<PitchPlayerSlot | null>(null);
  const [confettiRound, setConfettiRound] = useState(1);
  const [showConfetti, setShowConfetti] = useState(true);

  // Quick live push alert form (creator only)
  const [notifType, setNotifType] = useState<LeagueNotificationType>('goal');
  const [notifPlayer, setNotifPlayer] = useState('');
  const [notifMinute, setNotifMinute] = useState(12);
  const [notifTeamId, setNotifTeamId] = useState(match.homeTeamId);

  const customSettings = resolveCustomSettings(league);
  const homeTeam = teams.find((t) => t.id === match.homeTeamId);
  const awayTeam = teams.find((t) => t.id === match.awayTeamId);

  const userWon = useMemo(() => {
    if (match.status !== 'played') return false;
    const isUserHome = Boolean(
      homeTeam && (homeTeam.ownerId === user.uid || (homeTeam.coCoachUids ?? []).includes(user.uid)),
    );
    const isUserAway = Boolean(
      awayTeam && (awayTeam.ownerId === user.uid || (awayTeam.coCoachUids ?? []).includes(user.uid)),
    );
    return (isUserHome && match.homeGoals > match.awayGoals) || (isUserAway && match.awayGoals > match.homeGoals);
  }, [match.status, match.homeGoals, match.awayGoals, homeTeam, awayTeam, user.uid]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, idx) => {
        const colors = ['#FACC15', '#38BDF8', '#34D399', '#F472B6', '#A78BFA', '#FFFFFF', '#FB923C'];
        const seed = (idx * 73 + 17) % 100;
        const drift = ((idx * 37) % 90) - 45;
        return {
          id: idx,
          left: `${seed}%`,
          color: colors[idx % colors.length],
          width: idx % 3 === 0 ? 10 : 7,
          height: idx % 2 === 0 ? 14 : 8,
          delay: `${((idx * 13) % 18) * 0.08}s`,
          dur: `${2.8 + ((idx * 19) % 18) * 0.12}s`,
          drift: `${drift}px`,
        };
      }),
    [],
  );

  useEffect(() => {
    if (!userWon) return;
    setShowConfetti(true);
    const timer = window.setTimeout(() => setShowConfetti(false), 5800);
    return () => window.clearTimeout(timer);
  }, [userWon, confettiRound, match.id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadMatchDetails(league.id, match.id)
      .then((res) => {
        if (!active) return;
        setPerformances(res.performances);
        setEvents(res.events);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [league.id, match.id]);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    players.forEach((p) => map.set(p.id, p));
    return map;
  }, [players]);

  const perfMap = useMemo(() => {
    const map = new Map<string, MatchPerformance>();
    performances.forEach((p) => map.set(p.playerId, p));
    return map;
  }, [performances]);

  const homePerfs = useMemo(
    () =>
      performances
        .filter((p) => p.teamId === match.homeTeamId)
        .sort((a, b) => b.fantasyPoints - a.fantasyPoints),
    [performances, match.homeTeamId],
  );
  const awayPerfs = useMemo(
    () =>
      performances
        .filter((p) => p.teamId === match.awayTeamId)
        .sort((a, b) => b.fantasyPoints - a.fantasyPoints),
    [performances, match.awayTeamId],
  );

  // Build pitch coordinates for a team (5 vs 5 mapped symmetrically to upper/lower half of vertical split pitch)
  const buildTeamPitchData = (team: Team | undefined, teamPerfs: MatchPerformance[], isHome: boolean) => {
    const effectiveFormation: FutsalFormation = team?.formation ?? '1-2-1';

    // Collect up to 5 unique starter IDs preserving slot order when possible
    const candidateIds: string[] = [];
    const seen = new Set<string>();
    if (team?.starterIds) {
      team.starterIds.forEach((id) => {
        if (id && !seen.has(id) && candidateIds.length < 5) {
          seen.add(id);
          candidateIds.push(id);
        }
      });
    }
    teamPerfs.filter((p) => p.started).forEach((p) => {
      if (!seen.has(p.playerId) && candidateIds.length < 5) {
        seen.add(p.playerId);
        candidateIds.push(p.playerId);
      }
    });
    if (candidateIds.length < 5) {
      teamPerfs.forEach((p) => {
        if (!seen.has(p.playerId) && candidateIds.length < 5) {
          seen.add(p.playerId);
          candidateIds.push(p.playerId);
        }
      });
    }
    if (candidateIds.length < 5 && team) {
      players
        .filter((p) => p.teamId === team.id)
        .forEach((p) => {
          if (!seen.has(p.id) && candidateIds.length < 5) {
            seen.add(p.id);
            candidateIds.push(p.id);
          }
        });
    }

    // Build lookup including role from match performance when player doc isn't loaded
    const roleCandidates: Array<Pick<Player, 'id' | 'role' | 'secondaryRole'>> = candidateIds.map((id) => {
      const pObj = playerMap.get(id);
      const perf = perfMap.get(id);
      return {
        id,
        role: perf?.role ?? pObj?.role ?? FutsalRole.UNI,
        secondaryRole: pObj?.secondaryRole ?? '',
      };
    });

    // Deterministically place goalkeepers in goal (slot 0), laterali on the wings, ultimo in defense, pivot up front
    const rawAlignedInput =
      effectiveFormation === 'custom' && team?.starterIds?.length
        ? team.starterIds.slice(0, 5)
        : candidateIds;
    const starterSlots = alignStartersToFormation(
      effectiveFormation,
      rawAlignedInput,
      roleCandidates,
    );
    const starterIds = starterSlots.filter(Boolean);

    const starters: PitchPlayerSlot[] = starterSlots
      .map((pid, idx): PitchPlayerSlot | null => {
        if (!pid) return null;
        const playerObj = playerMap.get(pid);
        const perf = perfMap.get(pid) ?? null;
        const role = perf?.role ?? playerObj?.role ?? (idx === 0 ? FutsalRole.POR : FutsalRole.LAT);
        const firstName = playerObj?.firstName ?? (perf?.playerName.split(' ')[0] || 'Gioc.');
        const lastName = playerObj?.lastName ?? (perf?.playerName.split(' ').slice(1).join(' ') || '');
        const fullName = playerObj ? `${playerObj.firstName} ${playerObj.lastName}` : (perf?.playerName || 'Giocatore');

        const { x, y } = getMatchHalfPitchCoords(
          effectiveFormation,
          idx,
          team?.slotX,
          team?.slotY,
          isHome,
        );

      const breakdown = perf
        ? calculateCustomPerformancePoints(perf, league.scoringRules, customSettings, {
            isHomeTeam: isHome,
            isDerby: Boolean(match.isDerby),
          })
        : null;

      return {
        key: `${isHome ? 'h' : 'a'}-${pid}-${idx}`,
        playerId: pid,
        name: fullName,
        shortName: shortPlayerName(firstName, lastName || undefined),
        firstName,
        lastName,
        shirtNumber: playerObj?.shirtNumber ?? idx + 1,
        role,
        photoUrl: playerObj?.photoUrl,
        accentColor: playerObj?.avatarAccent ?? team?.primaryColor,
        x,
        y,
        perf,
        baseVote: breakdown ? breakdown.baseVote : null,
        totalVote: breakdown ? perf!.fantasyPoints : null,
        bonusTotal: breakdown ? breakdown.bonusTotal : 0,
        derbyBonus: breakdown ? breakdown.derbyBonus : 0,
        isCaptain: Boolean(perf?.isCaptain || team?.captainId === pid),
        isViceCaptain: Boolean(perf?.isViceCaptain || team?.viceCaptainId === pid),
        isMvp: Boolean(perf?.isMvp || match.mvpPlayerId === pid),
        isInjured: Boolean(playerObj?.injury && playerObj.injury.status !== 'recupero'),
        isHome,
      };
      })
      .filter((item): item is PitchPlayerSlot => item !== null);

    // Bench list
    const starterSet = new Set(starterIds);
    const benchIds: string[] = [];
    if (team?.benchIds) {
      team.benchIds.forEach((id) => {
        if (id && !starterSet.has(id) && !benchIds.includes(id)) benchIds.push(id);
      });
    }
    teamPerfs.forEach((p) => {
      if (!starterSet.has(p.playerId) && !benchIds.includes(p.playerId)) benchIds.push(p.playerId);
    });
    if (team) {
      players
        .filter((p) => p.teamId === team.id && !starterSet.has(p.id) && !benchIds.includes(p.id))
        .forEach((p) => benchIds.push(p.id));
    }

    const bench: PitchPlayerSlot[] = benchIds.slice(0, Math.max(league.benchSize, 6)).map((pid, idx) => {
      const playerObj = playerMap.get(pid);
      const perf = perfMap.get(pid) ?? null;
      const role = perf?.role ?? playerObj?.role ?? FutsalRole.UNI;
      const firstName = playerObj?.firstName ?? (perf?.playerName.split(' ')[0] || 'Ris.');
      const lastName = playerObj?.lastName ?? (perf?.playerName.split(' ').slice(1).join(' ') || '');
      const fullName = playerObj ? `${playerObj.firstName} ${playerObj.lastName}` : (perf?.playerName || 'Riserva');
      const breakdown = perf
        ? calculateCustomPerformancePoints(perf, league.scoringRules, customSettings, {
            isHomeTeam: isHome,
            isDerby: Boolean(match.isDerby),
          })
        : null;

      return {
        key: `${isHome ? 'hb' : 'ab'}-${pid}-${idx}`,
        playerId: pid,
        name: fullName,
        shortName: shortPlayerName(firstName, lastName || undefined),
        firstName,
        lastName,
        shirtNumber: playerObj?.shirtNumber ?? 12 + idx,
        role,
        photoUrl: playerObj?.photoUrl,
        accentColor: playerObj?.avatarAccent ?? team?.primaryColor,
        x: 50,
        y: 50,
        perf,
        baseVote: breakdown ? breakdown.baseVote : null,
        totalVote: breakdown ? perf!.fantasyPoints : null,
        bonusTotal: breakdown ? breakdown.bonusTotal : 0,
        derbyBonus: breakdown ? breakdown.derbyBonus : 0,
        isCaptain: false,
        isViceCaptain: false,
        isMvp: Boolean(perf?.isMvp),
        isInjured: Boolean(playerObj?.injury && playerObj.injury.status !== 'recupero'),
        isHome,
      };
    });

    return { starters, bench };
  };

  const homeData = useMemo(
    () => buildTeamPitchData(homeTeam, homePerfs, true),
    [homeTeam, homePerfs, playerMap, perfMap, match.isDerby, match.mvpPlayerId, league.scoringRules, customSettings, league.benchSize, players],
  );
  const awayData = useMemo(
    () => buildTeamPitchData(awayTeam, awayPerfs, false),
    [awayTeam, awayPerfs, playerMap, perfMap, match.isDerby, match.mvpPlayerId, league.scoringRules, customSettings, league.benchSize, players],
  );

  const homeAutoSub = useMemo(
    () =>
      resolveTeamAutoSubstitutions({
        starterIds: homeTeam?.starterIds ?? [],
        benchIds: homeTeam?.benchIds ?? [],
        performances: homePerfs,
        players: players.filter((p) => p.teamId === match.homeTeamId),
      }),
    [homeTeam, homePerfs, players, match.homeTeamId],
  );

  const awayAutoSub = useMemo(
    () =>
      resolveTeamAutoSubstitutions({
        starterIds: awayTeam?.starterIds ?? [],
        benchIds: awayTeam?.benchIds ?? [],
        performances: awayPerfs,
        players: players.filter((p) => p.teamId === match.awayTeamId),
      }),
    [awayTeam, awayPerfs, players, match.awayTeamId],
  );

  const computedHomePts = useMemo(() => {
    if (homeAutoSub.countedCount > 0) return homeAutoSub.totalPoints;
    if (match.homeFantasyPoints > 0) return match.homeFantasyPoints;
    return Number(homePerfs.reduce((sum, p) => sum + p.fantasyPoints, 0).toFixed(1));
  }, [homeAutoSub, match.homeFantasyPoints, homePerfs]);

  const computedAwayPts = useMemo(() => {
    if (awayAutoSub.countedCount > 0) return awayAutoSub.totalPoints;
    if (match.awayFantasyPoints > 0) return match.awayFantasyPoints;
    return Number(awayPerfs.reduce((sum, p) => sum + p.fantasyPoints, 0).toFixed(1));
  }, [awayAutoSub, match.awayFantasyPoints, awayPerfs]);

  const computedHomeAvg = useMemo(() => homeAutoSub.averagePoints, [homeAutoSub]);
  const computedAwayAvg = useMemo(() => awayAutoSub.averagePoints, [awayAutoSub]);

  const handleToggleDerby = async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      await toggleMatchDerby(league.id, match.id, !match.isDerby, user.uid);
      setFeedback(!match.isDerby ? 'Partita segnata come Derby (+0.5 casa).' : 'Stato Derby rimosso.');
      window.setTimeout(() => setFeedback(''), 3000);
    } finally {
      setBusy(false);
    }
  };

  const handleSendPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const labelMap: Record<LeagueNotificationType, string> = {
      goal: 'GOL',
      assist: 'ASSIST',
      goal_conceded: 'GOL SUBITO',
      red: 'ESPULSIONE',
      yellow: 'AMMONIZIONE',
      injury: 'INFORTUNIO',
    };
    const teamName = notifTeamId === match.homeTeamId ? match.homeTeamName : match.awayTeamName;
    const pName = notifPlayer.trim() || 'Giocatore';
    setBusy(true);
    try {
      await pushLeagueNotification(league.id, user.uid, {
        matchId: match.id,
        type: notifType,
        title: `${labelMap[notifType]} · ${match.homeTeamName} vs ${match.awayTeamName}`,
        body: `${pName} (${teamName}) al ${notifMinute}'`,
        teamId: notifTeamId,
        playerName: pName,
        minute: notifMinute,
      });
      setNotifPlayer('');
      setFeedback('Notifica push inviata a tutta la lega!');
      window.setTimeout(() => setFeedback(''), 3000);
    } finally {
      setBusy(false);
    }
  };

  const renderPitchNode = (slot: PitchPlayerSlot, idx: number) => {
    const hasVote = slot.perf !== null;
    const goals = slot.perf?.goals ?? 0;
    const assists = slot.perf?.assists ?? 0;
    const conceded = slot.role === FutsalRole.POR ? (slot.perf?.goalsConceded ?? 0) : 0;
    const yellows = slot.perf?.yellowCards ?? 0;
    const reds = (slot.perf?.redCards ?? 0) + (slot.perf?.doubleYellowRed ? 1 : 0);

    return (
      <button
        key={slot.key}
        type="button"
        onClick={() => setInspected(slot)}
        style={{
          left: `${slot.x}%`,
          top: `${slot.y}%`,
          transform: 'translate(-50%, -50%)',
        }}
        className="group absolute m-0 p-0 bg-transparent border-0 text-center cursor-pointer focus:outline-none z-10"
      >
        <div
          style={{ animationDelay: `${120 + idx * 75}ms` }}
          className={`flex flex-col items-center justify-center anim-player-pop transition-transform duration-200 group-hover:scale-105 ${
            !hasVote && match.status === 'played' ? 'opacity-55 grayscale-[0.35]' : ''
          }`}
        >
        {/* Portrait + Floating Event Badges */}
        <div className="relative mx-auto">
          <div
            className={`rounded-full p-[2px] shadow-[0_6px_14px_rgba(0,0,0,0.38)] transition-shadow group-hover:shadow-[0_8px_18px_rgba(255,255,255,0.28)] ${
              slot.isMvp
                ? 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500'
                : 'bg-white/85'
            }`}
          >
            <PlayerAvatar
              firstName={slot.firstName}
              lastName={slot.lastName}
              shirtNumber={slot.shirtNumber}
              role={slot.role}
              photoUrl={slot.photoUrl}
              accentColor={slot.accentColor}
              size="md"
              rounded="full"
              className="!w-[46px] !h-[46px] sm:!w-[54px] sm:!h-[54px] !border-0"
            />
          </div>

          {/* Stacked Event Badges on top-right edge (match events only) */}
          <div className="absolute -top-1.5 -right-3.5 flex flex-col items-center gap-[1px] z-20 pointer-events-none">
            {yellows > 0 && (
              <span
                className="w-[10px] h-[13px] rounded-[2px] bg-[#FACC15] border border-[#A16207]/60 rotate-[14deg] shadow-sm anim-badge-pop"
                title="Ammonizione"
              />
            )}
            {reds > 0 && (
              <span
                className="w-[10px] h-[13px] rounded-[2px] bg-[#EF4444] border border-[#7F1D1D]/70 rotate-[14deg] shadow-sm anim-badge-pop"
                title="Espulsione"
              />
            )}
            {Array.from({ length: Math.min(goals, 3) }).map((_, gIdx) => (
              <MiniBallBadge key={`g-${gIdx}`} variant="goal" />
            ))}
            {goals > 3 && (
              <span className="px-1 rounded bg-emerald-600 text-white text-[8px] font-black leading-tight">
                ×{goals}
              </span>
            )}
            {Array.from({ length: Math.min(conceded, 3) }).map((_, cIdx) => (
              <MiniBallBadge key={`c-${cIdx}`} variant="conceded" />
            ))}
            {conceded > 3 && (
              <span className="px-1 rounded bg-red-600 text-white text-[8px] font-black leading-tight">
                ×{conceded}
              </span>
            )}
            {assists > 0 && (
              <span
                className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full bg-sky-100 border border-sky-400 text-[#0B3B8C] shadow-sm anim-badge-pop"
                title={`${assists} Assist`}
              >
                <Footprints className="w-2.5 h-2.5" />
              </span>
            )}
            {slot.isInjured && (
              <span
                className="inline-flex items-center justify-center w-[17px] h-[17px] rounded-full bg-red-500 border border-white text-white shadow-sm anim-heartbeat"
                title="Infortunato"
              >
                <HeartPulse className="w-2.5 h-2.5" />
              </span>
            )}
          </div>
        </div>

        {/* Dual Split Score Pill (White Base Vote | Light-Blue FantaVote) */}
        <div className="-mt-2 flex items-center rounded-full overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.35)] border border-white/80 text-[10px] sm:text-[11px] font-mono font-extrabold tabular-nums leading-none">
          <span className="min-w-[26px] sm:min-w-[30px] px-1.5 py-[3px] bg-white text-[#0B2A5B] text-center">
            {formatScoreNum(slot.baseVote)}
          </span>
          <span className="min-w-[28px] sm:min-w-[32px] px-1.5 py-[3px] bg-[#CBEAFF] text-[#0B3B8C] text-center border-l border-sky-200/80">
            {formatScoreNum(slot.totalVote)}
          </span>
        </div>

        {/* Player Name */}
        <span className="mt-1 px-1.5 py-[1px] rounded text-[10px] sm:text-[11px] font-display font-bold text-white whitespace-nowrap max-w-[92px] truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          {slot.shortName}
        </span>
        {match.status === 'played' && (() => {
          const autoMap = slot.isHome ? homeAutoSub : awayAutoSub;
          const replacedBy = autoMap.replacedByMap[slot.playerId];
          if (replacedBy) {
            return (
              <span className="mt-0.5 px-1.5 py-[1px] rounded-full bg-amber-500/90 text-[#082452] text-[8px] font-extrabold leading-none shadow-sm whitespace-nowrap">
                ↓ {shortPlayerName(replacedBy.inPlayerName)}
              </span>
            );
          }
          if (autoMap.absentStarterIds.includes(slot.playerId)) {
            return (
              <span className="mt-0.5 px-1.5 py-[1px] rounded-full bg-slate-800/85 text-slate-200 text-[8px] font-bold leading-none shadow-sm whitespace-nowrap">
                Non entr.
              </span>
            );
          }
          return null;
        })()}
        </div>
      </button>
    );
  };

  const benchRowsCount = Math.max(homeData.bench.length, awayData.bench.length);

  return (
    <div className="relative max-w-[540px] mx-auto rounded-[28px] overflow-hidden shadow-[0_24px_60px_rgba(8,36,82,0.32)] bg-[#0A1830] border border-sky-300/30 anim-slide-up">
      {/* === CONFETTI CELEBRATION OVERLAY WHEN USER WINS === */}
      {userWon && showConfetti && (
        <div
          key={`confetti-${confettiRound}`}
          className="fixed inset-0 z-[90] pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          {confettiPieces.map((piece) => (
            <span
              key={piece.id}
              className="absolute top-0 rounded-[2px] anim-confetti"
              style={
                {
                  left: piece.left,
                  width: `${piece.width}px`,
                  height: `${piece.height}px`,
                  backgroundColor: piece.color,
                  '--cf-delay': piece.delay,
                  '--cf-dur': piece.dur,
                  '--cf-drift': piece.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* === HEADER HERO SCOREBOARD (Animated Blue -> Royal Indigo Aurora) === */}
      <div className="relative jersey-aura-bg text-white pt-4 pb-0 overflow-hidden">
        {/* Soft moving radial glow orbs behind jerseys & score */}
        <div
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full bg-sky-300/28 blur-3xl anim-float"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-10 -left-10 w-[180px] h-[180px] rounded-full bg-cyan-300/35 blur-3xl anim-orb-a"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-8 -right-10 w-[190px] h-[190px] rounded-full bg-indigo-400/40 blur-3xl anim-orb-b"
          aria-hidden="true"
        />

        {/* Top navigation row */}
        <div className="relative z-10 px-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Torna al calendario"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0 icon-hover-bounce"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Centered League Pill */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm min-w-0 max-w-[270px]">
            <TeamCrest
              crestKey={league.logoKey}
              primaryColor={league.primaryColor}
              secondaryColor={league.secondaryColor}
              label={league.name}
              size="xs"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-display font-bold text-white truncate flex items-center gap-1">
                <span className="truncate">{league.name}</span>
                <ChevronDown className="w-3 h-3 text-sky-200 shrink-0" />
              </div>
              <div className="text-[10px] text-sky-100/90 truncate">
                G{match.matchday} · {match.leg === 'andata' ? 'Andata' : 'Ritorno'}
              </div>
            </div>
          </div>

          {/* Right action button: Derby toggle for creator */}
          {isAdmin && customSettings.enableDerby ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleDerby}
              title={match.isDerby ? 'Derby attivo (+0.5 casa)' : 'Segna come Derby (+0.5 casa)'}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                match.isDerby
                  ? 'bg-amber-400 text-[#082452] shadow-md'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <Flame className={`w-4 h-4 ${match.isDerby ? 'anim-wiggle' : ''}`} />
            </button>
          ) : (
            <div className="w-9 h-9 shrink-0" />
          )}
        </div>

        {/* === HAI VINTO CELEBRATION BANNER === */}
        {userWon && (
          <div className="relative z-10 flex justify-center pt-3 px-4">
            <button
              type="button"
              onClick={() => setConfettiRound((r) => r + 1)}
              title="Clicca per lanciare di nuovo i confetti!"
              className="anim-win-banner inline-flex items-center gap-2 px-6 py-2 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-300 text-[#082452] font-display font-black text-lg sm:text-xl tracking-wide shadow-[0_8px_24px_rgba(250,204,21,0.5)] border-2 border-white/80 cursor-pointer hover:scale-105 transition-transform"
            >
              <Trophy className="w-5 h-5 text-[#082452] anim-wiggle" />
              <span>HAI VINTO</span>
              <Sparkles className="w-4 h-4 text-[#082452]" />
            </button>
          </div>
        )}

        {/* Team Names + Big Score Row */}
        <div className="relative z-10 px-5 pt-4 pb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="min-w-0 text-left">
            <h2 className="font-display font-extrabold text-[15px] sm:text-lg leading-tight truncate drop-shadow-sm">
              {match.homeTeamName}
            </h2>
            <div className="text-[11px] font-mono text-sky-200/95 mt-0.5">
              {homeTeam?.formation === 'custom' ? 'Custom' : (homeTeam?.formation || '1-2-1')}
            </div>
          </div>

          <div className="text-center px-2 anim-score-pop">
            <div className="font-display font-black text-[34px] sm:text-[42px] leading-none tracking-tight tabular-nums drop-shadow-[0_3px_10px_rgba(0,0,0,0.3)]">
              {match.homeGoals} <span className="text-sky-200/80 font-bold">-</span> {match.awayGoals}
            </div>
            <div className="text-[12px] font-mono font-semibold text-sky-100/95 mt-1 tabular-nums">
              {formatScoreNum(computedHomePts)} - {formatScoreNum(computedAwayPts)}
            </div>
            {(homeAutoSub.countedCount > 0 || awayAutoSub.countedCount > 0) && (
              <div className="text-[10px] font-mono text-sky-200/85 mt-0.5 tabular-nums">
                Media {formatScoreNum(computedHomeAvg)} - {formatScoreNum(computedAwayAvg)}
              </div>
            )}
          </div>

          <div className="min-w-0 text-right">
            <h2 className="font-display font-extrabold text-[15px] sm:text-lg leading-tight truncate drop-shadow-sm">
              {match.awayTeamName}
            </h2>
            <div className="text-[11px] font-mono text-sky-200/95 mt-0.5">
              {awayTeam?.formation === 'custom' ? 'Custom' : (awayTeam?.formation || '1-2-1')}
            </div>
          </div>
        </div>

        {/* Dual Floating Jerseys + Faded Crests Showcase (No extra badges!) */}
        <div className="relative z-10 px-6 pt-2 pb-4 flex items-end justify-between min-h-[118px]">
          {/* Home Jersey + Background Crest */}
          <div className="relative flex items-end justify-center w-[116px] h-[102px]">
            <div className="absolute left-0 bottom-2 opacity-30 scale-[1.45] pointer-events-none">
              <TeamCrest
                crestKey={homeTeam?.crestKey || 'shield'}
                primaryColor={homeTeam?.primaryColor || '#0EA5E9'}
                secondaryColor={homeTeam?.secondaryColor || '#FFFFFF'}
                label={homeTeam?.shortName || match.homeTeamName}
                size="md"
              />
            </div>
            <div className="relative z-10 anim-jersey-left drop-shadow-[0_12px_18px_rgba(0,0,0,0.42)]">
              <TeamJersey
                kit={resolveTeamKit(homeTeam)}
                size="md"
                view="front"
                clubLabel={homeTeam?.shortName || match.homeTeamName}
                crestDataUrl={homeTeam?.crestKey.startsWith('upload:') ? uploadedCrests[homeTeam.id] : undefined}
              />
            </div>
          </div>

          {/* Away Jersey + Background Crest */}
          <div className="relative flex items-end justify-center w-[116px] h-[102px]">
            <div className="absolute right-0 bottom-2 opacity-30 scale-[1.45] pointer-events-none">
              <TeamCrest
                crestKey={awayTeam?.crestKey || 'shield'}
                primaryColor={awayTeam?.primaryColor || '#1256C9'}
                secondaryColor={awayTeam?.secondaryColor || '#FFFFFF'}
                label={awayTeam?.shortName || match.awayTeamName}
                size="md"
              />
            </div>
            <div className="relative z-10 anim-jersey-right drop-shadow-[0_12px_18px_rgba(0,0,0,0.42)]">
              <TeamJersey
                kit={resolveTeamKit(awayTeam)}
                size="md"
                view="front"
                clubLabel={awayTeam?.shortName || match.awayTeamName}
                crestDataUrl={awayTeam?.crestKey.startsWith('upload:') ? uploadedCrests[awayTeam.id] : undefined}
              />
            </div>
          </div>
        </div>

        {/* Soft curved transition into deep night blue backdrop */}
        <svg
          viewBox="0 0 540 28"
          preserveAspectRatio="none"
          className="relative z-20 block w-full h-7 -mb-px text-[#0A1830]"
          aria-hidden="true"
        >
          <path d="M 0 0 Q 270 30 540 0 L 540 28 L 0 28 Z" fill="currentColor" />
        </svg>
      </div>

      {feedback && (
        <div className="mx-3 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-100 text-center anim-pop-in">
          {feedback}
        </div>
      )}

      {/* === MAIN CONTENT AREA === */}
      {activeTab === 'pitch' && (
        <div className="px-3 pt-1 pb-5 space-y-5">
          {/* Vertical Split Green Futsal Pitch */}
          <div className="relative w-full max-w-[488px] mx-auto aspect-[10/16] rounded-[24px] overflow-hidden bg-gradient-to-b from-[#1F9B52] via-[#27AE60] to-[#1D8D4D] border-[3px] border-[#5BE08C]/60 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            {/* Alternating grass bands for classic stadium pitch texture */}
            <div
              className="absolute inset-0 pointer-events-none opacity-15"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.22) 10%, transparent 10%, transparent 20%)',
              }}
              aria-hidden="true"
            />

            {/* Soft one-time diagonal gleam animation */}
            <div
              className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent anim-pitch-gleam"
              aria-hidden="true"
            />

            {/* Crisp Futsal Pitch SVG Lines (Top Box + Center Line/Circle + Bottom Box) */}
            <svg
              viewBox="0 0 360 576"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <g fill="none" stroke="rgba(167, 243, 195, 0.52)" strokeWidth="2.5">
                {/* Outer border */}
                <rect x="10" y="10" width="340" height="556" rx="14" />
                {/* Halfway line */}
                <line x1="10" y1="288" x2="350" y2="288" />
                {/* Center circle & kickoff spot */}
                <circle cx="180" cy="288" r="46" />
                <circle cx="180" cy="288" r="3.5" fill="rgba(167, 243, 195, 0.7)" />
                {/* Top penalty box (Home) */}
                <path d="M 96 10 L 96 66 Q 96 96 180 96 Q 264 96 264 66 L 264 10" />
                <circle cx="180" cy="64" r="2.5" fill="rgba(167, 243, 195, 0.7)" />
                {/* Bottom penalty box (Away) */}
                <path d="M 96 566 L 96 510 Q 96 480 180 480 Q 264 480 264 510 L 264 566" />
                <circle cx="180" cy="512" r="2.5" fill="rgba(167, 243, 195, 0.7)" />
              </g>
            </svg>

            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="px-4 py-2 rounded-full bg-[#082452]/80 text-white text-xs font-semibold animate-pulse">
                  Caricamento formazioni...
                </div>
              </div>
            ) : homeData.starters.length === 0 && awayData.starters.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                <div className="px-5 py-4 rounded-2xl bg-[#082452]/80 border border-white/20 text-xs text-sky-100 max-w-xs">
                  Formazioni non ancora schierate per questa gara. Appena i mister salvano i 5 titolari li vedrai qui sul campo!
                </div>
              </div>
            ) : (
              <>
                {/* Home 5 Starters (Top Half) */}
                {homeData.starters.map((slot, idx) => renderPitchNode(slot, idx))}
                {/* Away 5 Starters (Bottom Half) */}
                {awayData.starters.map((slot, idx) => renderPitchNode(slot, idx + 5))}
              </>
            )}
          </div>

          {/* === PANCHINE SECTION (Exact replica dark pill header + 2 columns) === */}
          <section className="space-y-3 pt-1">
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-5 py-1.5 rounded-full bg-[#16294A] border border-sky-300/25 text-xs font-display font-bold text-white shadow-sm">
                Panchine
              </span>
            </div>

            {benchRowsCount === 0 ? (
              <div className="py-4 text-center text-xs text-sky-200/70">
                Nessuna riserva registrata in panchina.
              </div>
            ) : (
              <div className="divide-y divide-white/10 rounded-2xl bg-[#102242]/90 border border-white/10 overflow-hidden">
                {Array.from({ length: benchRowsCount }).map((_, idx) => {
                  const hb = homeData.bench[idx];
                  const ab = awayData.bench[idx];
                  return (
                    <div
                      key={`bench-${idx}`}
                      className="grid grid-cols-[1fr_1fr] items-center divide-x divide-white/10 min-h-[54px]"
                    >
                      {/* Home bench player */}
                      {hb ? (
                        <button
                          type="button"
                          onClick={() => setInspected(hb)}
                          className={`px-2.5 py-2 flex items-center gap-2 hover:bg-white/5 transition-colors cursor-pointer min-w-0 text-left ${
                            !hb.perf && match.status === 'played' ? 'opacity-55' : ''
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-black text-white shrink-0"
                            style={{ backgroundColor: FUTSAL_ROLE_COLORS[hb.role] }}
                          >
                            {ROLE_BADGE_LETTER[hb.role]}
                          </span>
                          <PlayerAvatar
                            firstName={hb.firstName}
                            lastName={hb.lastName}
                            shirtNumber={hb.shirtNumber}
                            role={hb.role}
                            photoUrl={hb.photoUrl}
                            accentColor={hb.accentColor}
                            size="xs"
                          />
                          <span className="text-[11px] font-semibold text-white truncate flex-1">
                            {hb.shortName}
                            {match.status === 'played' && homeAutoSub.replacedForMap[hb.playerId] && (
                              <span className="block text-[9px] font-medium text-emerald-300 truncate">
                                ↑ per {shortPlayerName(homeAutoSub.replacedForMap[hb.playerId].outPlayerName)}
                              </span>
                            )}
                          </span>
                          <div className="flex items-center rounded-md overflow-hidden text-[9px] font-mono font-bold tabular-nums shrink-0 border border-white/20">
                            <span className="px-1.5 py-0.5 bg-white text-[#0B2A5B]">
                              {formatScoreNum(hb.baseVote)}
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#CBEAFF] text-[#0B3B8C]">
                              {formatScoreNum(hb.totalVote)}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="px-2.5 py-2 text-[10px] text-white/25">—</div>
                      )}

                      {/* Away bench player */}
                      {ab ? (
                        <button
                          type="button"
                          onClick={() => setInspected(ab)}
                          className={`px-2.5 py-2 flex items-center gap-2 hover:bg-white/5 transition-colors cursor-pointer min-w-0 text-right ${
                            !ab.perf && match.status === 'played' ? 'opacity-55' : ''
                          }`}
                        >
                          <div className="flex items-center rounded-md overflow-hidden text-[9px] font-mono font-bold tabular-nums shrink-0 border border-white/20">
                            <span className="px-1.5 py-0.5 bg-white text-[#0B2A5B]">
                              {formatScoreNum(ab.baseVote)}
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#CBEAFF] text-[#0B3B8C]">
                              {formatScoreNum(ab.totalVote)}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-white truncate flex-1">
                            {ab.shortName}
                            {match.status === 'played' && awayAutoSub.replacedForMap[ab.playerId] && (
                              <span className="block text-[9px] font-medium text-emerald-300 truncate">
                                ↑ per {shortPlayerName(awayAutoSub.replacedForMap[ab.playerId].outPlayerName)}
                              </span>
                            )}
                          </span>
                          <PlayerAvatar
                            firstName={ab.firstName}
                            lastName={ab.lastName}
                            shirtNumber={ab.shirtNumber}
                            role={ab.role}
                            photoUrl={ab.photoUrl}
                            accentColor={ab.accentColor}
                            size="xs"
                          />
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-black text-white shrink-0"
                            style={{ backgroundColor: FUTSAL_ROLE_COLORS[ab.role] }}
                          >
                            {ROLE_BADGE_LETTER[ab.role]}
                          </span>
                        </button>
                      ) : (
                        <div className="px-2.5 py-2 text-[10px] text-white/25 text-right">—</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* === TAB 2: PAGELLE DETTAGLIATE === */}
      {activeTab === 'votes' && (
        <div className="p-3 space-y-4 anim-slide-up">
          {[
            { title: match.homeTeamName, rows: homePerfs, isHome: true },
            { title: match.awayTeamName, rows: awayPerfs, isHome: false },
          ].map((side) => (
            <section
              key={side.title}
              className="rounded-2xl bg-white border border-sky-200 p-4 shadow-sm space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Shield className="w-4 h-4 text-[#1256C9] shrink-0" />
                  <h3 className="font-display font-bold text-[#0B2F6B] text-sm truncate">
                    {side.title}
                  </h3>
                </div>
                {side.isHome && match.isDerby && customSettings.enableDerby && (
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                    +0.5 Derby
                  </span>
                )}
              </div>

              {side.rows.length === 0 ? (
                <div className="py-5 text-center text-xs text-[#5574A6]">
                  Pagelle non ancora inserite per questa squadra.
                </div>
              ) : (
                <div className="divide-y divide-sky-100">
                  {side.rows.map((p) => {
                    const breakdown = calculateCustomPerformancePoints(
                      p,
                      league.scoringRules,
                      customSettings,
                      { isHomeTeam: side.isHome, isDerby: Boolean(match.isDerby) },
                    );
                    return (
                      <div key={p.playerId} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold text-white"
                              style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                            >
                              {p.role}
                            </span>
                            <span className="text-xs font-bold text-[#0B2F6B] truncate">
                              {p.playerName}
                            </span>
                            {p.isCaptain && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                C
                              </span>
                            )}
                            {p.isViceCaptain && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
                                V
                              </span>
                            )}
                            {p.isMvp && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-bold">
                                MVP
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5574A6] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                            <span>Base: <strong>{breakdown.baseVote}</strong></span>
                            <span>
                              Bonus/Malus:{' '}
                              <strong className={breakdown.bonusTotal >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                                {breakdown.bonusTotal >= 0 ? `+${breakdown.bonusTotal}` : breakdown.bonusTotal}
                              </strong>
                            </span>
                            {p.goals > 0 && <span>{p.goals}G</span>}
                            {p.assists > 0 && <span>{p.assists}A</span>}
                            {p.saves > 0 && <span>{p.saves}P</span>}
                            {p.yellowCards > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700">
                                <AlertTriangle className="w-3 h-3" /> {p.yellowCards}
                              </span>
                            )}
                            {p.redCards > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-red-700">
                                <HeartPulse className="w-3 h-3" /> Esp
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center rounded-full overflow-hidden border border-sky-200 text-xs font-mono font-extrabold tabular-nums shrink-0">
                          <span className="px-2 py-1 bg-[#F4F9FF] text-[#0B2A5B]">
                            {formatScoreNum(breakdown.baseVote)}
                          </span>
                          <span className="px-2.5 py-1 bg-[#CBEAFF] text-[#0B3B8C]">
                            {formatScoreNum(p.fantasyPoints)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* === TAB 3: CRONACA + PUSH ALERT === */}
      {activeTab === 'events' && (
        <div className="p-3 space-y-4 anim-slide-up">
          {isAdmin && (
            <form
              onSubmit={handleSendPush}
              className="rounded-2xl bg-white border border-sky-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#0B2F6B]">
                <Bell className="w-4 h-4 text-[#0EA5E9] anim-wiggle" />
                Invia notifica push live (solo creatore)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={notifType}
                  onChange={(e) => setNotifType(e.target.value as LeagueNotificationType)}
                  className="bg-[#F4F9FF] border border-sky-200 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#0B2F6B]"
                >
                  <option value="goal">Gol</option>
                  <option value="assist">Assist</option>
                  <option value="goal_conceded">Gol subito</option>
                  <option value="yellow">Ammonizione</option>
                  <option value="red">Espulsione</option>
                  <option value="injury">Infortunio</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={notifMinute}
                  onChange={(e) => setNotifMinute(Number(e.target.value))}
                  placeholder="Minuto"
                  className="bg-[#F4F9FF] border border-sky-200 rounded-lg px-2.5 py-2 text-xs font-mono text-[#0B2F6B]"
                />
                <input
                  type="text"
                  required
                  value={notifPlayer}
                  onChange={(e) => setNotifPlayer(e.target.value)}
                  placeholder="Nome giocatore..."
                  className="col-span-2 bg-[#F4F9FF] border border-sky-200 rounded-lg px-3 py-2 text-xs text-[#0B2F6B]"
                />
                <select
                  value={notifTeamId}
                  onChange={(e) => setNotifTeamId(e.target.value)}
                  className="bg-[#F4F9FF] border border-sky-200 rounded-lg px-2.5 py-2 text-xs text-[#0B2F6B]"
                >
                  <option value={match.homeTeamId}>{match.homeTeamName}</option>
                  <option value={match.awayTeamId}>{match.awayTeamName}</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-bold cursor-pointer"
                >
                  Invia Push
                </button>
              </div>
            </form>
          )}

          <section className="rounded-2xl bg-white border border-sky-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#0EA5E9]" />
              <h3 className="font-display font-bold text-[#0B2F6B] text-sm">Cronaca & eventi</h3>
            </div>
            {loading ? (
              <div className="py-6 text-center text-xs text-[#5574A6]">Caricamento tabellino...</div>
            ) : events.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#5574A6]">
                Nessun evento cronologico registrato per questa partita.
              </div>
            ) : (
              <div className="space-y-2">
                {events.map((evt) => {
                  const meta = EVENT_META[evt.type];
                  const isHome = evt.teamId === match.homeTeamId;
                  return (
                    <div
                      key={evt.id}
                      className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-xs ${meta.color}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold tabular-nums shrink-0">{evt.minute}&apos;</span>
                        <span className="font-bold">{meta.label}</span>
                        <span className="truncate font-semibold">{evt.playerName}</span>
                        {evt.secondaryPlayerName && (
                          <span className="opacity-80 truncate">({evt.secondaryPlayerName})</span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold shrink-0 truncate max-w-[90px]">
                        {isHome ? match.homeTeamName : match.awayTeamName}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* === BOTTOM DOCK NAVIGATION (Inspired by Screenshot 2) === */}
      <nav
        aria-label="Viste partita"
        className="sticky bottom-0 z-30 bg-[#08162E] border-t border-white/10 px-4 py-2.5 grid grid-cols-3 gap-2"
      >
        {([
          { id: 'pitch' as const, label: 'Campo', icon: Shield },
          { id: 'votes' as const, label: 'Pagelle', icon: ListOrdered },
          { id: 'events' as const, label: 'Cronaca', icon: Newspaper },
        ]).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                active
                  ? 'bg-sky-500/20 text-[#38BDF8] scale-[1.03]'
                  : 'text-sky-100/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-bold tracking-wide">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* === COMPACT INSPECT PLAYER SHEET (Tap any player on pitch/bench!) === */}
      {inspected && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[95] bg-[#081833]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInspected(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-sky-200 p-5 shadow-2xl space-y-4 anim-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  firstName={inspected.firstName}
                  lastName={inspected.lastName}
                  shirtNumber={inspected.shirtNumber}
                  role={inspected.role}
                  photoUrl={inspected.photoUrl}
                  accentColor={inspected.accentColor}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-[#0B2F6B] truncate">
                    {inspected.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span
                      className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold text-white"
                      style={{ backgroundColor: FUTSAL_ROLE_COLORS[inspected.role] }}
                    >
                      {inspected.role}
                    </span>
                    <span className="text-xs text-[#5574A6]">
                      {inspected.isHome ? match.homeTeamName : match.awayTeamName}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Chiudi"
                className="w-8 h-8 rounded-full bg-sky-50 hover:bg-sky-100 flex items-center justify-center text-[#0B3B8C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!inspected.perf ? (
              <div className="py-4 rounded-xl bg-[#F4F9FF] border border-sky-200 text-center text-xs text-[#5574A6]">
                Nessun voto ancora inserito per questo calciatore in questa gara.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-[#F4F9FF] border border-sky-200">
                    <div className="text-[10px] text-[#5574A6]">Voto base</div>
                    <div className="font-mono font-extrabold text-lg text-[#0B2A5B] tabular-nums">
                      {formatScoreNum(inspected.baseVote)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F4F9FF] border border-sky-200">
                    <div className="text-[10px] text-[#5574A6]">Bonus/Malus</div>
                    <div
                      className={`font-mono font-extrabold text-lg tabular-nums ${
                        inspected.bonusTotal >= 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {inspected.bonusTotal >= 0 ? `+${formatScoreNum(inspected.bonusTotal)}` : formatScoreNum(inspected.bonusTotal)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#CBEAFF] border border-sky-300">
                    <div className="text-[10px] text-[#0B3B8C] font-semibold">FantaVoto</div>
                    <div className="font-mono font-black text-lg text-[#0B3B8C] tabular-nums">
                      {formatScoreNum(inspected.totalVote)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  {inspected.perf.goals > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                      ⚽ {inspected.perf.goals} Gol
                    </span>
                  )}
                  {inspected.perf.assists > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800">
                      👟 {inspected.perf.assists} Assist
                    </span>
                  )}
                  {inspected.perf.saves > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800">
                      🧤 {inspected.perf.saves} Parate
                    </span>
                  )}
                  {inspected.perf.goalsConceded > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                      {inspected.perf.goalsConceded} Gol subiti
                    </span>
                  )}
                  {inspected.perf.yellowCards > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                      🟨 {inspected.perf.yellowCards} Giallo
                    </span>
                  )}
                  {(inspected.perf.redCards > 0 || inspected.perf.doubleYellowRed) && (
                    <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-800">
                      🟥 Espulsione
                    </span>
                  )}
                  {inspected.isMvp && (
                    <span className="px-2.5 py-1 rounded-full bg-yellow-100 text-amber-900">
                      ★ MVP
                    </span>
                  )}
                  {inspected.derbyBonus > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                      🔥 +{inspected.derbyBonus} Derby
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
