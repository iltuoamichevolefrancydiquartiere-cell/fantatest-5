import { useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Calendar, Plus, Trash2, Award, ClipboardEdit, Radio, Flame } from 'lucide-react';
import {
  calculateCustomPerformancePoints,
  calculatePerformancePoints,
  computeStandings,
  FUTSAL_ROLE_COLORS,
  FutsalRole,
  isCustomLeague,
  League,
  makeId,
  Match,
  MatchEvent,
  MatchPerformance,
  Player,
  resolveCustomSettings,
  resolveTeamAutoSubstitutions,
  Team,
} from '../../types/futsal';
import {
  generateLeagueSchedule,
  loadMatchDetails,
  saveMatchResult,
  toggleMatchDerby,
} from '../../lib/futsalService';
import { TeamCrest } from '../ui/TeamCrest';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { Modal } from '../ui/Modal';

interface ChampionshipViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  isAdmin: boolean;
  onOpenMatchDetail?: (match: Match) => void;
}

type ChampTab = 'calendar' | 'standings' | 'scorers' | 'assists' | 'goalkeepers' | 'mvp';

export function ChampionshipView({
  user,
  league,
  teams,
  players,
  matches,
  isAdmin,
  onOpenMatchDetail,
}: ChampionshipViewProps) {
  const [tab, setTab] = useState<ChampTab>('calendar');
  const [matchdayFilter, setMatchdayFilter] = useState<number | 'ALL'>('ALL');
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Match Sheet Editor Modal
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);
  const [halfDuration, setHalfDuration] = useState(60);
  const [matchNotes, setMatchNotes] = useState('');
  const [mvpId, setMvpId] = useState('');
  const [perfs, setPerfs] = useState<Array<Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'>>>([]);
  const [events, setEvents] = useState<Array<Omit<MatchEvent, 'createdAt'>>>([]);
  const [prevPerfs, setPrevPerfs] = useState<MatchPerformance[]>([]);
  const [prevEvents, setPrevEvents] = useState<MatchEvent[]>([]);

  // Quick Event Add (including substitutions!)
  const [newEvtType, setNewEvtType] = useState<MatchEvent['type']>('sub');
  const [newEvtMinute, setNewEvtMinute] = useState<number>(15);
  const [newEvtPlayerId, setNewEvtPlayerId] = useState<string>('');
  const [newEvtSecondaryId, setNewEvtSecondaryId] = useState<string>('');

  const standings = useMemo(() => computeStandings(teams, matches), [teams, matches]);

  const matchdays = useMemo(
    () => Array.from(new Set(matches.map((m) => m.matchday))).sort((a, b) => a - b),
    [matches],
  );

  const visibleMatches = useMemo(
    () =>
      matches
        .filter((m) => matchdayFilter === 'ALL' || m.matchday === matchdayFilter)
        .sort((a, b) => a.matchday - b.matchday || a.homeTeamName.localeCompare(b.homeTeamName)),
    [matches, matchdayFilter],
  );

  const scorerRanking = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.goals > 0 || p.stats.matches > 0)
        .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists),
    [players],
  );

  const assistRanking = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.assists > 0 || p.stats.matches > 0)
        .sort((a, b) => b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals),
    [players],
  );

  const gkRanking = useMemo(
    () =>
      [...players]
        .filter((p) => p.role === FutsalRole.POR)
        .sort((a, b) => b.stats.saves - a.stats.saves || b.stats.cleanSheets - a.stats.cleanSheets),
    [players],
  );

  const mvpRanking = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.mvps > 0 || p.stats.fantasyPoints > 0)
        .sort((a, b) => b.stats.mvps - a.stats.mvps || b.stats.fantasyPoints - a.stats.fantasyPoints),
    [players],
  );

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per gestire calendario, risultati e classifiche.
      </div>
    );
  }

  const customMode = isCustomLeague(league);
  const customSettings = resolveCustomSettings(league);

  const handleToggleDerby = async (m: Match) => {
    try {
      await toggleMatchDerby(league.id, m.id, !m.isDerby, user.uid);
      setFeedback(!m.isDerby ? `Derby attivato: ${m.homeTeamName} riceve +0.5 casa.` : 'Derby disattivato.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nell’aggiornamento del derby.');
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const count = await generateLeagueSchedule(league, teams, matches, user.uid, false);
      setFeedback(`Calendario generato automaticamente (${count} partite di ${league.doubleRoundRobin ? 'andata e ritorno' : 'sola andata'}).`);
      setMatchdayFilter('ALL');
      setTimeout(() => setFeedback(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la generazione del calendario.');
    } finally {
      setGenerating(false);
    }
  };

  const openMatchSheet = async (match: Match) => {
    setEditingMatch(match);
    setLoadingSheet(true);
    setError('');
    setHomeGoals(match.homeGoals);
    setAwayGoals(match.awayGoals);
    setHalfDuration(match.halfDurationMinutes || league.halfDurationMinutes);
    setMatchNotes(match.notes || '');
    setMvpId(match.mvpPlayerId || '');

    try {
      const details = await loadMatchDetails(league.id, match.id);
      setPrevPerfs(details.performances);
      setPrevEvents(details.events);
      setEvents(details.events.map(({ createdAt: _c, ...rest }) => rest));

      const homeTeam = teams.find((t) => t.id === match.homeTeamId);
      const awayTeam = teams.find((t) => t.id === match.awayTeamId);
      const matchPlayers = players.filter(
        (p) => p.teamId === match.homeTeamId || p.teamId === match.awayTeamId,
      );

      const perfMap = new Map(details.performances.map((d) => [d.playerId, d]));
      const rows = matchPlayers.map((p) => {
        const existing = perfMap.get(p.id);
        if (existing) {
          const { fantasyPoints: _fp, updatedAt: _u, ...rest } = existing;
          return rest;
        }
        const team = p.teamId === match.homeTeamId ? homeTeam : awayTeam;
        const isStarter = Boolean(team?.starterIds.includes(p.id));
        const isCap = team?.captainId === p.id;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          teamId: p.teamId,
          role: p.role,
          started: isStarter,
          subbedIn: false,
          subbedOut: false,
          minutesPlayed: isStarter ? (match.halfDurationMinutes || league.halfDurationMinutes) : 0,
          goals: 0,
          assists: 0,
          saves: 0,
          penaltiesSaved: 0,
          cleanSheet: false,
          goalsConceded: 0,
          yellowCards: 0,
          doubleYellowRed: false,
          redCards: 0,
          ownGoals: 0,
          isMvp: false,
          isCaptain: isCap,
        };
      });

      setPerfs(rows);
      setNewEvtPlayerId(matchPlayers[0]?.id ?? '');
      setNewEvtSecondaryId(matchPlayers[1]?.id ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento del referto.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const updatePerf = (
    playerId: string,
    patch: Partial<Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'>>,
  ) => {
    setPerfs((prev) => prev.map((r) => (r.playerId === playerId ? { ...r, ...patch } : r)));
  };

  const handleAddEvent = () => {
    const primary = perfs.find((p) => p.playerId === newEvtPlayerId);
    if (!primary) return;
    const secondary = perfs.find((p) => p.playerId === newEvtSecondaryId);
    const ev: Omit<MatchEvent, 'createdAt'> = {
      id: makeId('ev'),
      minute: Math.max(1, Math.min(100, Number(newEvtMinute) || 1)),
      half: 1,
      type: newEvtType,
      teamId: primary.teamId,
      playerId: primary.playerId,
      playerName: primary.playerName,
      secondaryPlayerId: newEvtType === 'sub' || newEvtType === 'goal' ? (secondary?.playerId ?? '') : '',
      secondaryPlayerName: newEvtType === 'sub' || newEvtType === 'goal' ? (secondary?.playerName ?? '') : '',
    };
    setEvents((prev) => [...prev, ev].sort((a, b) => a.minute - b.minute));

    if (newEvtType === 'sub' && secondary && secondary.playerId !== primary.playerId) {
      updatePerf(primary.playerId, { subbedOut: true });
      updatePerf(secondary.playerId, { subbedIn: true });
    }
  };

  const handleSaveSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMatch) return;
    setSavingSheet(true);
    setError('');
    try {
      const mvpPlayer = perfs.find((p) => p.playerId === mvpId);
      const finalPerfs = perfs.map((p) => ({
        ...p,
        isMvp: p.playerId === mvpId,
        cleanSheet:
          p.role === FutsalRole.POR &&
          ((p.teamId === editingMatch.homeTeamId && awayGoals === 0) ||
            (p.teamId === editingMatch.awayTeamId && homeGoals === 0) ||
            p.cleanSheet),
      }));

      await saveMatchResult({
        league,
        match: editingMatch,
        adminUid: user.uid,
        halfDurationMinutes: halfDuration,
        homeGoals,
        awayGoals,
        mvpPlayerId: mvpPlayer?.playerId ?? '',
        mvpPlayerName: mvpPlayer?.playerName ?? '',
        notes: matchNotes,
        performances: finalPerfs,
        events,
        previousPerformances: prevPerfs,
        previousEvents: prevEvents,
        allPlayers: players,
        homeTeam: teams.find((t) => t.id === editingMatch.homeTeamId),
        awayTeam: teams.find((t) => t.id === editingMatch.awayTeamId),
      });

      setEditingMatch(null);
      setFeedback('Risultato, statistiche e classifica aggiornati!');
      setTimeout(() => setFeedback(''), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio del risultato.');
    } finally {
      setSavingSheet(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Campionato e statistiche</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            Calendario automatico andata/ritorno, risultati manuali, sostituzioni e classifiche Futsal.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            disabled={generating || teams.length < 2}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            {generating ? 'Generazione...' : 'Genera calendario'}
          </button>
        )}
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-white border border-[var(--ff-border)] rounded-lg overflow-x-auto shadow-xs">
        {([
          ['calendar', 'Calendario'],
          ['standings', 'Classifica'],
          ['scorers', 'Marcatori'],
          ['assists', 'Assist'],
          ['goalkeepers', 'Portieri'],
          ['mvp', 'MVP'],
        ] as Array<[ChampTab, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === id ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'calendar' && (
        <div className="space-y-4">
          {matchdays.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setMatchdayFilter('ALL')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  matchdayFilter === 'ALL'
                    ? 'bg-[#6554D9] text-white'
                    : 'bg-white border border-[var(--ff-border)] text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)]'
                }`}
              >
                Tutte
              </button>
              {matchdays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setMatchdayFilter(d)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer ${
                    matchdayFilter === d
                      ? 'bg-[#6554D9] text-white'
                      : 'bg-white border border-[var(--ff-border)] text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)]'
                  }`}
                >
                  G{d}
                </button>
              ))}
            </div>
          )}

          {visibleMatches.length === 0 ? (
            <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center shadow-xs">
              <p className="text-sm text-[var(--ff-text-muted)] mb-4">
                {teams.length < 2
                  ? 'Crea almeno 2 squadre per poter generare automaticamente il calendario.'
                  : 'Nessuna partita ancora in calendario. Clicca "Genera calendario" per creare le giornate di andata e ritorno.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden divide-y divide-[var(--ff-border)] shadow-xs">
              {visibleMatches.map((m) => (
                <div
                  key={m.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--ff-surface-2)] transition-colors"
                >
                  <div className="text-xs text-[var(--ff-text-muted)] font-mono shrink-0 sm:w-32">
                    G{m.matchday} · {m.leg === 'andata' ? 'Andata' : 'Ritorno'}
                  </div>

                  <div className="flex items-center justify-center gap-4 flex-1 min-w-0">
                    <span className="font-semibold text-sm text-[var(--ff-text)] truncate flex-1 text-right">
                      {m.homeTeamName}
                    </span>
                    <span
                      className={`font-mono font-bold text-sm px-3 py-1 rounded tabular-nums shrink-0 min-w-[70px] text-center ${
                        m.status === 'played'
                          ? 'bg-[#302B68] text-white'
                          : 'bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)]'
                      }`}
                    >
                      {m.status === 'played' ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                    </span>
                    <span className="font-semibold text-sm text-[var(--ff-text)] truncate flex-1 text-left">
                      {m.awayTeamName}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0 flex-wrap">
                    {customMode && m.isDerby && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-800">
                        <Flame className="w-3 h-3" />
                        DERBY
                      </span>
                    )}
                    {m.mvpPlayerName && (
                      <span className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ff-link)] truncate max-w-[110px]">
                        <Award className="w-3 h-3 shrink-0" />
                        {m.mvpPlayerName.split(' ').pop()}
                      </span>
                    )}
                    {customMode && customSettings.enableDerby && isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleToggleDerby(m)}
                        title={m.isDerby ? 'Rimuovi Derby' : 'Imposta come Derby (+0.5 casa)'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          m.isDerby
                            ? 'bg-amber-400 border-amber-500 text-[var(--ff-text)]'
                            : 'bg-white border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:border-amber-400 hover:text-amber-700'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onOpenMatchDetail && (
                      <button
                        type="button"
                        onClick={() => onOpenMatchDetail(m)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#302B68] hover:bg-[#6554D9] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        Live
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openMatchSheet(m)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[#6554D9] border border-[var(--ff-border)] hover:border-[#6554D9] text-[var(--ff-link)] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <ClipboardEdit className="w-3.5 h-3.5" />
                        {m.status === 'played' ? 'Modifica' : 'Referto'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'standings' && (
        <div className="bg-[#252344] border border-[#6554D9]/18 rounded-2xl overflow-hidden">
          {/* Mobile Vertical Standings List (md:hidden) — Zero horizontal scroll */}
          <div className="md:hidden divide-y divide-sky-400/10">
            {standings.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--ff-text-muted)]">
                Nessuna squadra in classifica.
              </div>
            ) : (
              standings.map((row, idx) => {
                const rankBadge =
                  idx === 0
                    ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                    : idx === 1
                    ? 'bg-sky-400/16 text-[#9388F0] border-[#6554D9]/35'
                    : idx === 2
                    ? 'bg-orange-400/16 text-orange-300 border-orange-400/35'
                    : 'bg-white/[0.05] text-[var(--ff-text-muted)] border-white/10';
                return (
                  <div
                    key={row.team.id}
                    className="px-3.5 py-3 flex items-center gap-3"
                  >
                    <span
                      className={`w-7 h-7 rounded-xl border font-mono text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${rankBadge}`}
                    >
                      {idx + 1}
                    </span>
                    <div className="shrink-0 rounded-full bg-white p-0.5 ring-1 ring-white/15">
                      <TeamCrest
                        crestKey={row.team.crestKey}
                        primaryColor={row.team.primaryColor}
                        secondaryColor={row.team.secondaryColor}
                        label={row.team.shortName}
                        size="xs"
                      />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="font-display font-bold text-[13px] text-white truncate">
                        {row.team.name}
                      </div>
                      <div className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono text-[var(--ff-text-muted)] tabular-nums">
                        <span>{row.played} PG</span>
                        <span>
                          <span className="text-emerald-400">{row.wins}V</span>{' '}
                          <span>{row.draws}N</span>{' '}
                          <span className="text-red-400">{row.losses}P</span>
                        </span>
                        <span>DR {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</span>
                        <span className="text-[#9388F0]">FP {row.fantasyPoints}</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="min-w-[44px] px-2 py-1.5 rounded-xl bg-[#081327] border border-[#6554D9]/22 font-mono font-extrabold text-[15px] text-[var(--ff-link)] tabular-nums leading-none text-center">
                        {row.points}
                      </div>
                      <div className="text-[10px] text-[#7B95B8] uppercase tracking-wider mt-0.5 text-center">
                        pt
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Full Table (hidden md:block) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[var(--ff-surface-2)] text-[11px] font-semibold text-[var(--ff-text-muted)] border-b border-[var(--ff-border)]">
                  <th className="py-3 pl-5 pr-2 text-left">#</th>
                  <th className="py-3 px-2 text-left">Squadra</th>
                  <th className="py-3 px-2 text-right">PG</th>
                  <th className="py-3 px-2 text-right">V</th>
                  <th className="py-3 px-2 text-right">N</th>
                  <th className="py-3 px-2 text-right">P</th>
                  <th className="py-3 px-2 text-right">GF</th>
                  <th className="py-3 px-2 text-right">GS</th>
                  <th className="py-3 px-2 text-right">DR</th>
                  <th className="py-3 px-2 text-right">FP</th>
                  <th className="py-3 pl-2 pr-5 text-right text-[var(--ff-link)]">PT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-border)]">
                {standings.map((row, idx) => (
                  <tr key={row.team.id} className="hover:bg-[var(--ff-surface-2)]">
                    <td className="py-3 pl-5 pr-2 font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5">
                        <TeamCrest
                          crestKey={row.team.crestKey}
                          primaryColor={row.team.primaryColor}
                          secondaryColor={row.team.secondaryColor}
                          label={row.team.shortName}
                          size="xs"
                        />
                        <span className="font-semibold text-[var(--ff-text)]">{row.team.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{row.played}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-emerald-700 tabular-nums">{row.wins}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{row.draws}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-red-600 tabular-nums">{row.losses}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{row.goalsFor}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{row.goalsAgainst}</td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">
                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-link)] tabular-nums">
                      {row.fantasyPoints}
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right font-mono font-extrabold text-[var(--ff-link)] tabular-nums">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(tab === 'scorers' || tab === 'assists' || tab === 'goalkeepers' || tab === 'mvp') && (
        <div className="bg-[#252344] border border-[#6554D9]/18 rounded-2xl overflow-hidden">
          {/* Mobile Vertical Player Ranking Cards (md:hidden) */}
          <div className="md:hidden divide-y divide-sky-400/10">
            {(tab === 'scorers'
              ? scorerRanking
              : tab === 'assists'
              ? assistRanking
              : tab === 'goalkeepers'
              ? gkRanking
              : mvpRanking
            ).map((p, idx) => {
              const primaryVal =
                tab === 'scorers'
                  ? p.stats.goals
                  : tab === 'assists'
                  ? p.stats.assists
                  : tab === 'goalkeepers'
                  ? p.stats.saves
                  : p.stats.mvps;
              const primaryLabel =
                tab === 'scorers'
                  ? 'Gol'
                  : tab === 'assists'
                  ? 'Ass.'
                  : tab === 'goalkeepers'
                  ? 'Par.'
                  : 'MVP';
              const metaText =
                tab === 'scorers'
                  ? `${p.stats.matches} PG · ${p.stats.assists} assist`
                  : tab === 'assists'
                  ? `${p.stats.matches} PG · ${p.stats.goals} gol`
                  : tab === 'goalkeepers'
                  ? `${p.stats.cleanSheets} CS · ${p.stats.goalsConceded} GS · ${p.stats.penaltiesSaved} RP`
                  : `${p.stats.matches} PG · ${p.stats.fantasyPoints} FP`;
              return (
                <div key={p.id} className="px-3.5 py-3 flex items-center gap-3">
                  <span className="w-6 text-center font-mono text-xs font-bold text-[var(--ff-text-muted)] tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <PlayerAvatar
                    firstName={p.firstName}
                    lastName={p.lastName}
                    shirtNumber={p.shirtNumber}
                    role={p.role}
                    photoUrl={p.photoUrl}
                    accentColor={p.avatarAccent}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[13px] font-bold text-white truncate">
                      {p.firstName} {p.lastName}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono text-[var(--ff-text-muted)]">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white leading-none"
                        style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                      >
                        {p.role}
                      </span>
                      <span className="truncate">{metaText}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-center min-w-[44px] px-2 py-1 rounded-xl bg-[#081327] border border-[#6554D9]/20">
                    <div className="font-mono font-extrabold text-sm text-[var(--ff-link)] tabular-nums leading-none">
                      {primaryVal}
                    </div>
                    <div className="text-[10px] text-[#7B95B8] uppercase mt-0.5 leading-none">
                      {primaryLabel}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Full Table (hidden md:block) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[var(--ff-surface-2)] text-[11px] font-semibold text-[var(--ff-text-muted)] border-b border-[var(--ff-border)]">
                  <th className="py-3 pl-5 pr-2 text-left">#</th>
                  <th className="py-3 px-2 text-left">Calciatore</th>
                  <th className="py-3 px-2 text-left">Ruolo</th>
                  <th className="py-3 px-2 text-right">PG</th>
                  {tab === 'scorers' && (
                    <>
                      <th className="py-3 px-2 text-right">Assist</th>
                      <th className="py-3 pl-2 pr-5 text-right">Gol</th>
                    </>
                  )}
                  {tab === 'assists' && (
                    <>
                      <th className="py-3 px-2 text-right">Gol</th>
                      <th className="py-3 pl-2 pr-5 text-right">Assist</th>
                    </>
                  )}
                  {tab === 'goalkeepers' && (
                    <>
                      <th className="py-3 px-2 text-right">Clean Sheet</th>
                      <th className="py-3 px-2 text-right">Gol Sub.</th>
                      <th className="py-3 px-2 text-right">Rig. Par.</th>
                      <th className="py-3 pl-2 pr-5 text-right">Parate</th>
                    </>
                  )}
                  {tab === 'mvp' && (
                    <>
                      <th className="py-3 px-2 text-right">FantaPunti</th>
                      <th className="py-3 pl-2 pr-5 text-right">MVP</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-border)]">
                {(tab === 'scorers'
                  ? scorerRanking
                  : tab === 'assists'
                  ? assistRanking
                  : tab === 'goalkeepers'
                  ? gkRanking
                  : mvpRanking
                ).map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[var(--ff-surface-2)]">
                    <td className="py-3 pl-5 pr-2 font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar
                          firstName={p.firstName}
                          lastName={p.lastName}
                          shirtNumber={p.shirtNumber}
                          role={p.role}
                          photoUrl={p.photoUrl}
                          accentColor={p.avatarAccent}
                          size="xs"
                        />
                        <span className="font-semibold text-[var(--ff-text)]">
                          {p.firstName} {p.lastName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono text-xs font-semibold" style={{ color: FUTSAL_ROLE_COLORS[p.role] }}>
                      {p.role}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">
                      {p.stats.matches}
                    </td>
                    {tab === 'scorers' && (
                      <>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{p.stats.assists}</td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums">{p.stats.goals}</td>
                      </>
                    )}
                    {tab === 'assists' && (
                      <>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">{p.stats.goals}</td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums">{p.stats.assists}</td>
                      </>
                    )}
                    {tab === 'goalkeepers' && (
                      <>
                        <td className="py-3 px-2 text-right font-mono text-xs text-emerald-700 tabular-nums">{p.stats.cleanSheets}</td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-red-600 tabular-nums">{p.stats.goalsConceded}</td>
                        <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-link)] tabular-nums">{p.stats.penaltiesSaved}</td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono font-bold text-amber-700 tabular-nums">{p.stats.saves}</td>
                      </>
                    )}
                    {tab === 'mvp' && (
                      <>
                        <td className="py-3 px-2 text-right font-mono text-xs text-emerald-700 tabular-nums">{p.stats.fantasyPoints}</td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums">{p.stats.mvps}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Match Sheet Modal */}
      <Modal
        open={Boolean(editingMatch)}
        onClose={() => setEditingMatch(null)}
        title={editingMatch ? `${editingMatch.homeTeamName} vs ${editingMatch.awayTeamName}` : ''}
        subtitle={editingMatch ? `Giornata ${editingMatch.matchday} · Referto Futsal` : ''}
        size="xl"
      >
        {loadingSheet ? (
          <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">Caricamento referto...</div>
        ) : editingMatch ? (
          <form onSubmit={handleSaveSheet} className="space-y-6">
            <div className="grid sm:grid-cols-4 gap-4 p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1">Gol {editingMatch.homeTeamName}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={homeGoals}
                  onChange={(e) => setHomeGoals(Number(e.target.value))}
                  className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3 py-2 font-mono font-bold text-lg text-[var(--ff-link)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1">Gol {editingMatch.awayTeamName}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={awayGoals}
                  onChange={(e) => setAwayGoals(Number(e.target.value))}
                  className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3 py-2 font-mono font-bold text-lg text-[var(--ff-link)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1">Durata partita (min)</label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={halfDuration}
                  onChange={(e) => setHalfDuration(Number(e.target.value))}
                  className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3 py-2 font-mono text-[var(--ff-text)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1">MVP della partita</label>
                <select
                  value={mvpId}
                  onChange={(e) => setMvpId(e.target.value)}
                  className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)]"
                >
                  <option value="">Nessuno</option>
                  {perfs.map((p) => (
                    <option key={p.playerId} value={p.playerId}>{p.playerName} ({p.role})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">
                  Statistiche individuali (calcolo automatico FantaPunti)
                </h4>
                <span className="text-[11px] text-[var(--ff-text-muted)]">
                  Se un titolare ha 0 minuti e nessun evento, subentra automaticamente il primo in panchina dello stesso ruolo.
                </span>
              </div>
              {perfs.length > 0 && (() => {
                const homeTeamObj = teams.find((t) => t.id === editingMatch.homeTeamId);
                const awayTeamObj = teams.find((t) => t.id === editingMatch.awayTeamId);
                const previewWithPts = perfs.map((p) => {
                  const teamZero =
                    (p.teamId === editingMatch.homeTeamId && awayGoals === 0) ||
                    (p.teamId === editingMatch.awayTeamId && homeGoals === 0);
                  const pts = customMode
                    ? calculateCustomPerformancePoints(
                        { ...p, isMvp: p.playerId === mvpId, cleanSheet: p.role === FutsalRole.POR ? (teamZero || p.cleanSheet) : p.cleanSheet },
                        league.scoringRules,
                        customSettings,
                        { isHomeTeam: p.teamId === editingMatch.homeTeamId, isDerby: Boolean(editingMatch.isDerby) },
                      ).total
                    : calculatePerformancePoints({ ...p, isMvp: p.playerId === mvpId }, league.scoringRules, teamZero);
                  return { ...p, fantasyPoints: pts };
                });
                const hRes = resolveTeamAutoSubstitutions({
                  starterIds: homeTeamObj?.starterIds ?? [],
                  benchIds: homeTeamObj?.benchIds ?? [],
                  performances: previewWithPts.filter((p) => p.teamId === editingMatch.homeTeamId),
                  players: players.filter((p) => p.teamId === editingMatch.homeTeamId),
                });
                const aRes = resolveTeamAutoSubstitutions({
                  starterIds: awayTeamObj?.starterIds ?? [],
                  benchIds: awayTeamObj?.benchIds ?? [],
                  performances: previewWithPts.filter((p) => p.teamId === editingMatch.awayTeamId),
                  players: players.filter((p) => p.teamId === editingMatch.awayTeamId),
                });
                return (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {[
                      { name: editingMatch.homeTeamName, res: hRes },
                      { name: editingMatch.awayTeamName, res: aRes },
                    ].map((side) => (
                      <div key={side.name} className="p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[var(--ff-text)] truncate">{side.name}</span>
                          <span className="font-mono font-bold text-[var(--ff-link)] tabular-nums shrink-0">
                            Tot {side.res.totalPoints} · Media {side.res.averagePoints}
                          </span>
                        </div>
                        {side.res.substitutions.length > 0 ? (
                          <div className="space-y-0.5">
                            {side.res.substitutions.map((s) => (
                              <div key={`${s.outPlayerId}-${s.inPlayerId}`} className="text-[11px] text-emerald-700 font-medium">
                                Cambio auto ({s.inRole}): <strong>{s.inPlayerName}</strong> entra al posto di {s.outPlayerName}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-[var(--ff-text-muted)]">
                            Attivi nel calcolo: {side.res.countedCount} giocatori
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}
              {perfs.length === 0 ? (
                <p className="text-xs text-[var(--ff-text-muted)]">
                  Nessun calciatore assegnato a queste due squadre: puoi comunque salvare il risultato finale.
                </p>
              ) : (
                <div className="overflow-x-auto border border-[var(--ff-border)] rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[var(--ff-surface-2)] text-[var(--ff-text-muted)] border-b border-[var(--ff-border)]">
                      <tr>
                        <th className="py-2.5 px-3 text-left">Giocatore</th>
                        <th className="py-2.5 px-1.5 text-center">Tit.</th>
                        <th className="py-2.5 px-1.5 text-center">Entr.</th>
                        <th className="py-2.5 px-1.5 text-center">Gol</th>
                        <th className="py-2.5 px-1.5 text-center">Ass.</th>
                        <th className="py-2.5 px-1.5 text-center">Par.</th>
                        <th className="py-2.5 px-1.5 text-center">GS</th>
                        <th className="py-2.5 px-1.5 text-center">G</th>
                        <th className="py-2.5 px-1.5 text-center">R</th>
                        <th className="py-2.5 px-1.5 text-center">Aut.</th>
                        <th className="py-2.5 px-3 text-right">FP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ff-border)] bg-white">
                      {perfs.map((p) => {
                        const teamZero =
                          (p.teamId === editingMatch.homeTeamId && awayGoals === 0) ||
                          (p.teamId === editingMatch.awayTeamId && homeGoals === 0);
                        const previewPts = customMode
                          ? calculateCustomPerformancePoints(
                              { ...p, isMvp: p.playerId === mvpId, cleanSheet: p.role === FutsalRole.POR ? (teamZero || p.cleanSheet) : p.cleanSheet },
                              league.scoringRules,
                              customSettings,
                              {
                                isHomeTeam: p.teamId === editingMatch.homeTeamId,
                                isDerby: Boolean(editingMatch.isDerby),
                              },
                            ).total
                          : calculatePerformancePoints(
                              { ...p, isMvp: p.playerId === mvpId },
                              league.scoringRules,
                              teamZero,
                            );
                        return (
                          <tr key={p.playerId}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[var(--ff-text)] whitespace-nowrap">{p.playerName}</div>
                              <div className="text-[10px] text-[var(--ff-text-muted)]">{p.role} {p.isCaptain ? '· CAP' : ''}</div>
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="checkbox" checked={p.started} onChange={(e) => updatePerf(p.playerId, { started: e.target.checked })} className="accent-[#D9F45B]" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="checkbox" checked={p.subbedIn} onChange={(e) => updatePerf(p.playerId, { subbedIn: e.target.checked })} className="accent-[#D9F45B]" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={30} value={p.goals} onChange={(e) => updatePerf(p.playerId, { goals: Number(e.target.value) })} className="w-11 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-[var(--ff-text)]" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={30} value={p.assists} onChange={(e) => updatePerf(p.playerId, { assists: Number(e.target.value) })} className="w-11 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-[var(--ff-text)]" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={80} value={p.saves} onChange={(e) => updatePerf(p.playerId, { saves: Number(e.target.value) })} className="w-11 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-amber-700" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={30} value={p.goalsConceded} onChange={(e) => updatePerf(p.playerId, { goalsConceded: Number(e.target.value) })} className="w-11 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-[var(--ff-text-muted)]" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={2} value={p.yellowCards} onChange={(e) => updatePerf(p.playerId, { yellowCards: Number(e.target.value) })} className="w-10 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-amber-700" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={1} value={p.redCards} onChange={(e) => updatePerf(p.playerId, { redCards: Number(e.target.value) })} className="w-10 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-red-600" />
                            </td>
                            <td className="py-2 px-1.5 text-center">
                              <input type="number" min={0} max={10} value={p.ownGoals} onChange={(e) => updatePerf(p.playerId, { ownGoals: Number(e.target.value) })} className="w-10 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-1 py-0.5 text-center font-mono text-red-600" />
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums">
                              {previewPts}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {perfs.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-[var(--ff-border)]">
                <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">Eventi e sostituzioni</h4>
                <div className="grid sm:grid-cols-5 gap-2 items-end">
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--ff-text-muted)] mb-1">Evento</label>
                    <select value={newEvtType} onChange={(e) => setNewEvtType(e.target.value as MatchEvent['type'])} className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1.5 text-xs text-[var(--ff-text)]">
                      <option value="sub">Sostituzione</option>
                      <option value="goal">Gol</option>
                      <option value="save">Parata decisiva</option>
                      <option value="penalty_saved">Rigore parato</option>
                      <option value="yellow">Ammonizione</option>
                      <option value="red">Espulsione</option>
                      <option value="own_goal">Autogol</option>
                      {customMode && <option value="injury">Infortunio</option>}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--ff-text-muted)] mb-1">Minuto (1–{Math.min(100, Math.max(60, halfDuration))})</label>
                    <input type="number" min={1} max={100} value={newEvtMinute} onChange={(e) => setNewEvtMinute(Number(e.target.value))} className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1.5 text-xs font-mono text-[var(--ff-text)]" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--ff-text-muted)] mb-1">{newEvtType === 'sub' ? 'Esce' : 'Giocatore'}</label>
                    <select value={newEvtPlayerId} onChange={(e) => setNewEvtPlayerId(e.target.value)} className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1.5 text-xs text-[var(--ff-text)]">
                      {perfs.map((p) => (
                        <option key={p.playerId} value={p.playerId}>{p.playerName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    {(newEvtType === 'sub' || newEvtType === 'goal') && (
                      <>
                        <label className="block text-[10px] font-semibold text-[var(--ff-text-muted)] mb-1">{newEvtType === 'sub' ? 'Entra' : 'Assist (opz.)'}</label>
                        <select value={newEvtSecondaryId} onChange={(e) => setNewEvtSecondaryId(e.target.value)} className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1.5 text-xs text-[var(--ff-text)]">
                          <option value="">Nessuno</option>
                          {perfs.map((p) => (
                            <option key={p.playerId} value={p.playerId}>{p.playerName}</option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddEvent}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-[#6554D9] hover:bg-[#302B68] text-xs font-semibold text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Aggiungi
                  </button>
                </div>

                {events.length > 0 && (
                  <div className="divide-y divide-[var(--ff-border)] bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg">
                    {events.map((ev) => (
                      <div key={ev.id} className="px-3 py-2 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[var(--ff-text-muted)]">{ev.minute}&apos;</span>
                          <span className="font-semibold text-[var(--ff-link)]">
                            {ev.type === 'sub' ? 'Cambio' : ev.type === 'goal' ? 'Gol' : ev.type === 'save' ? 'Parata' : ev.type === 'penalty_saved' ? 'Rigore parato' : ev.type === 'yellow' ? 'Giallo' : ev.type === 'red' ? 'Rosso' : 'Autogol'}
                          </span>
                          <span className="text-[var(--ff-text)] font-medium">
                            {ev.playerName}
                            {ev.secondaryPlayerName ? ` → ${ev.secondaryPlayerName}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEvents((prev) => prev.filter((item) => item.id !== ev.id))}
                          className="text-[#7A99C8] hover:text-red-600 cursor-pointer"
                          aria-label="Rimuovi evento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1">Note partita</label>
              <input
                type="text"
                maxLength={300}
                value={matchNotes}
                onChange={(e) => setMatchNotes(e.target.value)}
                placeholder="Arbitraggio, palazzetto, episodi salienti..."
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingSheet}
                className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {savingSheet ? 'Salvataggio...' : 'Salva referto e aggiorna classifica'}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
