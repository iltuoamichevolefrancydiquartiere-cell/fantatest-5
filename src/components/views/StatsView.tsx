import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Download,
  FlaskConical,
  GitCompare,
  Shield,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  computeStandings,
  FUTSAL_ROLE_COLORS,
  FutsalRole,
  League,
  Match,
  MatchPerformance,
  Player,
  Team,
} from '../../types/futsal';
import {
  computeAdvancedPlayerStats,
  computeClubStats,
  computePowerRankings,
  computeRoleStats,
  computeTeamHomeAway,
  computeTeamSeasonalTrend,
  simulateWhatIf,
} from '../../lib/advancedAnalytics';
import { loadLeagueMatchPerformances } from '../../lib/advancedService';
import { exportStatsCsv } from '../../lib/exportUtils';
import { PlayerAvatar } from '../ui/PlayerAvatar';

interface StatsViewProps {
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  currentUserId?: string;
}

type StatsTab =
  | 'overview'
  | 'players'
  | 'rankings'
  | 'roles_clubs'
  | 'compare'
  | 'trends'
  | 'power'
  | 'whatif';

const CHART_COLORS = [
  '#6554D9',
  '#9388F0',
  '#D9F45B',
  '#55C78A',
  '#E9B85B',
  '#E66B76',
  '#8299ED',
  '#AAA5B8',
];

export function StatsView({ league, teams, players, matches, currentUserId }: StatsViewProps) {
  const [tab, setTab] = useState<StatsTab>('overview');
  const [roleFilter, setRoleFilter] = useState<'ALL' | FutsalRole>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'fantamedia' | 'goals' | 'assists' | 'saves' | 'matches'>('fantamedia');
  const [matchPerfs, setMatchPerfs] = useState<Array<{ matchId: string; matchday: number; perf: MatchPerformance }>>([]);
  const [loadingPerfs, setLoadingPerfs] = useState(false);

  // Confronto
  const [cmpMode, setCmpMode] = useState<'players' | 'teams'>('players');
  const [pAId, setPAId] = useState('');
  const [pBId, setPBId] = useState('');
  const [tAId, setTAId] = useState('');
  const [tBId, setTBId] = useState('');

  // What If Sandbox
  const myTeam = useMemo(
    () => (currentUserId ? teams.find((t) => t.ownerId === currentUserId) ?? teams[0] ?? null : teams[0] ?? null),
    [teams, currentUserId],
  );
  const [simStarters, setSimStarters] = useState<string[]>([]);
  const [simCaptain, setSimCaptain] = useState<string>('');
  const [simOppId, setSimOppId] = useState<string>('');

  useEffect(() => {
    if (!myTeam) return;
    setSimStarters(myTeam.starterIds.slice(0, 5));
    setSimCaptain(myTeam.captainId || myTeam.starterIds[0] || '');
    const opp = teams.find((t) => t.id !== myTeam.id);
    if (opp) setSimOppId(opp.id);
  }, [myTeam?.id, teams.length]);

  useEffect(() => {
    if (!league) {
      setMatchPerfs([]);
      return;
    }
    const playedCount = matches.filter((m) => m.status === 'played').length;
    if (playedCount === 0) {
      setMatchPerfs([]);
      return;
    }
    let active = true;
    setLoadingPerfs(true);
    loadLeagueMatchPerformances(league.id, matches, 30)
      .then((rows) => {
        if (active) setMatchPerfs(rows);
      })
      .finally(() => {
        if (active) setLoadingPerfs(false);
      });
    return () => {
      active = false;
    };
  }, [league?.id, matches]);

  const standings = useMemo(() => computeStandings(teams, matches), [teams, matches]);

  const advPlayers = useMemo(
    () =>
      league
        ? computeAdvancedPlayerStats(
            players,
            teams,
            league.scoringRules,
            matchPerfs,
            league.halfDurationMinutes,
          )
        : [],
    [league, players, teams, matchPerfs],
  );

  const roleStats = useMemo(() => computeRoleStats(advPlayers), [advPlayers]);
  const clubStats = useMemo(() => computeClubStats(advPlayers), [advPlayers]);
  const homeAwayStats = useMemo(() => computeTeamHomeAway(teams, matches), [teams, matches]);
  const seasonalTrend = useMemo(() => computeTeamSeasonalTrend(teams, matches), [teams, matches]);
  const powerRankings = useMemo(() => computePowerRankings(teams, matches), [teams, matches]);

  const chartData = useMemo(
    () =>
      standings.map((r) => ({
        name: r.team.shortName,
        Punti: r.points,
        Gol: r.goalsFor,
        Subiti: r.goalsAgainst,
      })),
    [standings],
  );

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return advPlayers
      .filter((p) => (roleFilter === 'ALL' ? true : p.role === roleFilter))
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.clubName.toLowerCase().includes(q) ||
          p.teamName.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (sortKey === 'fantamedia') return (b.fantamedia ?? -999) - (a.fantamedia ?? -999);
        return b[sortKey] - a[sortKey];
      });
  }, [advPlayers, roleFilter, search, sortKey]);

  const topScorers = useMemo(
    () => [...advPlayers].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists).slice(0, 10),
    [advPlayers],
  );
  const topAssists = useMemo(
    () => [...advPlayers].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists || b.goals - a.goals).slice(0, 10),
    [advPlayers],
  );
  const topGk = useMemo(
    () =>
      [...advPlayers]
        .filter((p) => p.role === FutsalRole.POR && (p.matches > 0 || p.saves > 0))
        .sort((a, b) => b.totalFantasyPoints - a.totalFantasyPoints || b.saves - a.saves)
        .slice(0, 10),
    [advPlayers],
  );
  const topBest = useMemo(
    () =>
      [...advPlayers]
        .filter((p) => p.matches > 0 || p.totalFantasyPoints !== 0)
        .sort((a, b) => b.totalFantasyPoints - a.totalFantasyPoints)
        .slice(0, 10),
    [advPlayers],
  );

  const pA = advPlayers.find((p) => p.playerId === pAId) ?? advPlayers[0] ?? null;
  const pB = advPlayers.find((p) => p.playerId === pBId) ?? advPlayers[1] ?? advPlayers[0] ?? null;
  const tA = standings.find((s) => s.team.id === tAId) ?? standings[0] ?? null;
  const tB = standings.find((s) => s.team.id === tBId) ?? standings[1] ?? standings[0] ?? null;

  const powerHistoryChart = useMemo(() => {
    const mdSet = new Set<number>();
    powerRankings.forEach((r) => r.history.forEach((h) => mdSet.add(h.matchday)));
    const mds = Array.from(mdSet).sort((a, b) => a - b);
    return mds.map((md) => {
      const row: Record<string, string | number> = { giornata: `G${md}` };
      powerRankings.forEach((pr) => {
        const pt = pr.history.find((h) => h.matchday === md);
        if (pt) row[pr.shortName] = pt.score;
      });
      return row;
    });
  }, [powerRankings]);

  const oppAvgFp = useMemo(() => {
    const ha = homeAwayStats.find((x) => x.teamId === simOppId);
    return ha?.avgFp ?? 0;
  }, [homeAwayStats, simOppId]);

  const whatIfResult = useMemo(() => {
    if (!league || !myTeam) return null;
    return simulateWhatIf({
      myTeam,
      allPlayers: players,
      playerStats: advPlayers,
      starterIds: simStarters,
      captainId: simCaptain,
      opponentAvgFp: oppAvgFp,
      league,
    });
  }, [league, myTeam, players, advPlayers, simStarters, simCaptain, oppAvgFp]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
        Seleziona o crea una lega per consultare le statistiche.
      </div>
    );
  }

  const tabs: Array<{ id: StatsTab; label: string }> = [
    { id: 'overview', label: 'Panoramica' },
    { id: 'players', label: 'Giocatori (16)' },
    { id: 'rankings', label: 'Classifiche' },
    { id: 'roles_clubs', label: 'Ruoli & Club' },
    { id: 'compare', label: 'Confronto' },
    { id: 'trends', label: 'Casa/Trasf. & Trend' },
    { id: 'power', label: 'Power Ranking' },
    { id: 'whatif', label: 'What If' },
  ];

  const myRosterPlayers = myTeam ? players.filter((p) => p.teamId === myTeam.id) : [];

  return (
    <div className="space-y-5 anim-slide-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#9388F0] mb-1">
            <BarChart3 className="w-3.5 h-3.5 text-[#D9F45B]" />
            Analisi Reale · {league.name}
          </div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">
            Analisi, Statistiche & Power Ranking
          </h2>
          <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
            Tutti i numeri derivano esclusivamente dai dati reali salvati in lega.
            {loadingPerfs ? ' Caricamento pagelle...' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportStatsCsv(league, advPlayers)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-xs font-bold cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Esporta CSV
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
              tab === t.id
                ? 'bg-[#6554D9] border-[#9388F0]/50 text-[#F5F4FC] shadow-xs'
                : 'bg-[var(--ff-surface)] border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:border-[#6554D9]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: PANORAMICA */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-1">
              Confronto squadre
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)] mb-4">Punti in classifica, gol fatti e subiti</p>
            {chartData.length > 0 ? (
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="var(--ff-border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.55} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} tickLine={false} axisLine={{ stroke: 'var(--ff-border)' }} />
                    <YAxis tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--ff-surface)',
                        border: '1px solid #6554D9',
                        borderRadius: '10px',
                        color: 'var(--ff-text)',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Punti" fill="#6554D9" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Gol" fill="#9388F0" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Subiti" fill="#393451" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-[var(--ff-text-muted)]">
                Nessuna squadra o partita registrata.
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {[
              { title: 'Top Marcatori', icon: Target, rows: topScorers.slice(0, 6), val: (r: typeof topScorers[0]) => `${r.goals} gol` },
              { title: 'Top Assistman', icon: Shield, rows: topAssists.slice(0, 6), val: (r: typeof topAssists[0]) => `${r.assists} ass` },
              { title: 'Top Fantapunti', icon: Award, rows: topBest.slice(0, 6), val: (r: typeof topBest[0]) => `${r.totalFantasyPoints} pt` },
            ].map((block) => {
              const Icon = block.icon;
              return (
                <div key={block.title} className="rounded-xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
                  <div className="flex items-center gap-2 mb-3">
                    <Icon className="w-4 h-4 text-[var(--ff-link)]" />
                    <h4 className="font-display font-bold text-[var(--ff-text)] text-sm">{block.title}</h4>
                  </div>
                  {block.rows.length === 0 ? (
                    <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">Dati insufficienti.</p>
                  ) : (
                    <div className="divide-y divide-[var(--ff-border)]">
                      {block.rows.map((p) => (
                        <div key={p.playerId} className="py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <PlayerAvatar
                              firstName={p.firstName}
                              lastName={p.lastName}
                              shirtNumber={p.shirtNumber}
                              role={p.role}
                              photoUrl={p.photoUrl}
                              accentColor={p.avatarAccent}
                              size="xs"
                            />
                            <span className="text-xs font-semibold text-[var(--ff-text)] truncate">{p.lastName}</span>
                          </div>
                          <span className="font-mono text-xs font-bold text-[var(--ff-link)] tabular-nums">{block.val(p)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: GIOCATORI COMPLETI (16 metriche) */}
      {tab === 'players' && (
        <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Cerca giocatore, club o squadra..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[180px] rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | FutsalRole)}
              className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs"
            >
              <option value="ALL">Tutti i ruoli</option>
              {Object.values(FutsalRole).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
              className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs"
            >
              <option value="fantamedia">Ordina: Fantamedia</option>
              <option value="goals">Ordina: Gol</option>
              <option value="assists">Ordina: Assist</option>
              <option value="saves">Ordina: Parate</option>
              <option value="matches">Ordina: Presenze</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)] text-[var(--ff-text-muted)]">
                  <th className="py-2 pr-3">Giocatore</th>
                  <th className="py-2 px-2">Ruolo</th>
                  <th className="py-2 px-2 text-right">Pres</th>
                  <th className="py-2 px-2 text-right">Min</th>
                  <th className="py-2 px-2 text-right">Gol</th>
                  <th className="py-2 px-2 text-right">Ass</th>
                  <th className="py-2 px-2 text-right">MV</th>
                  <th className="py-2 px-2 text-right">FM</th>
                  <th className="py-2 px-2 text-right">Amm</th>
                  <th className="py-2 px-2 text-right">Esp</th>
                  <th className="py-2 px-2 text-right">Aut</th>
                  <th className="py-2 px-2 text-right">Par</th>
                  <th className="py-2 px-2 text-right">RigP</th>
                  <th className="py-2 px-2 text-right">GS</th>
                  <th className="py-2 px-2 text-right">B/M</th>
                  <th className="py-2 px-2 text-right">Tit%</th>
                  <th className="py-2 pl-2 text-right">Forma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-border)]">
                {filteredPlayers.slice(0, 80).map((p) => (
                  <tr key={p.playerId} className="hover:bg-[var(--ff-surface-2)]/50">
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-[var(--ff-text)]">{p.name}</div>
                      <div className="text-[10px] text-[var(--ff-text-muted)]">{p.teamName} · {p.clubName}</div>
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                        style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                      >
                        {p.role}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.matches}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.minutes}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums">{p.goals}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.assists}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.avgVote ?? '—'}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-emerald-700 tabular-nums">{p.fantamedia ?? '—'}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.yellowCards}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.redCards}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.ownGoals}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.saves}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.penaltiesSaved}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.goalsConceded}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      <span className="text-emerald-700">+{p.bonusTotal}</span>/
                      <span className="text-red-600">{p.malusTotal}</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{p.starterPct}%</td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums">{p.recentFormAvg ?? '—'}</td>
                  </tr>
                ))}
                {filteredPlayers.length === 0 && (
                  <tr>
                    <td colSpan={17} className="py-8 text-center text-[var(--ff-text-muted)]">
                      Nessun giocatore trovato con questi filtri.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CLASSIFICHE SPECIALI */}
      {tab === 'rankings' && (
        <div className="grid md:grid-cols-2 gap-4">
          {[
            { title: 'Classifica Marcatori', rows: topScorers, metric: (r: typeof topScorers[0]) => `${r.goals} gol · ${r.assists} ass` },
            { title: 'Classifica Assistman', rows: topAssists, metric: (r: typeof topAssists[0]) => `${r.assists} ass · ${r.goals} gol` },
            { title: 'Classifica Portieri', rows: topGk, metric: (r: typeof topGk[0]) => `${r.saves} par · ${r.cleanSheets} CS · ${r.goalsConceded} GS` },
            { title: 'Migliori Giocatori', rows: topBest, metric: (r: typeof topBest[0]) => `${r.totalFantasyPoints} FP (FM ${r.fantamedia ?? '—'})` },
          ].map((list) => (
            <div key={list.title} className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
              <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-3">{list.title}</h3>
              {list.rows.length === 0 ? (
                <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">Nessun dato reale ancora disponibile.</p>
              ) : (
                <div className="divide-y divide-[var(--ff-border)]">
                  {list.rows.map((p, idx) => (
                    <div key={p.playerId} className="py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-mono font-bold text-[var(--ff-text-muted)]">{idx + 1}</span>
                        <span className="text-xs font-semibold text-[var(--ff-text)] truncate">{p.name}</span>
                        <span className="text-[10px] text-[var(--ff-text-muted)] truncate">{p.teamName}</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-[var(--ff-link)] whitespace-nowrap">{list.metric(p)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB: RUOLI E CLUB */}
      {tab === 'roles_clubs' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--ff-link)]" />
              Statistiche per ruolo
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[var(--ff-border)] text-[var(--ff-text-muted)]">
                    <th className="py-2">Ruolo</th>
                    <th className="py-2 text-right">Gioc.</th>
                    <th className="py-2 text-right">Gol</th>
                    <th className="py-2 text-right">Ass</th>
                    <th className="py-2 text-right">Parate</th>
                    <th className="py-2 text-right">FM media</th>
                    <th className="py-2 text-right">FP tot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ff-border)]">
                  {roleStats.map((r) => (
                    <tr key={r.role}>
                      <td className="py-2 font-bold">{r.role}</td>
                      <td className="py-2 text-right font-mono">{r.count}</td>
                      <td className="py-2 text-right font-mono">{r.goals}</td>
                      <td className="py-2 text-right font-mono">{r.assists}</td>
                      <td className="py-2 text-right font-mono">{r.saves}</td>
                      <td className="py-2 text-right font-mono">{r.avgFantamedia ?? '—'}</td>
                      <td className="py-2 text-right font-mono font-bold text-[var(--ff-link)]">{r.totalFantasyPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-3">
              Statistiche per squadra reale
            </h3>
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[var(--ff-border)] text-[var(--ff-text-muted)]">
                    <th className="py-2">Club</th>
                    <th className="py-2 text-right">G</th>
                    <th className="py-2 text-right">Gol</th>
                    <th className="py-2 text-right">Ass</th>
                    <th className="py-2 text-right">Gialli</th>
                    <th className="py-2 text-right">FP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ff-border)]">
                  {clubStats.map((c) => (
                    <tr key={c.clubName}>
                      <td className="py-2 font-semibold text-[var(--ff-text)]">{c.clubName}</td>
                      <td className="py-2 text-right font-mono">{c.players}</td>
                      <td className="py-2 text-right font-mono">{c.goals}</td>
                      <td className="py-2 text-right font-mono">{c.assists}</td>
                      <td className="py-2 text-right font-mono">{c.yellowCards}</td>
                      <td className="py-2 text-right font-mono font-bold text-[var(--ff-link)]">{c.totalFantasyPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CONFRONTO */}
      {tab === 'compare' && (
        <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[var(--ff-link)]" />
              Confronto diretto
            </h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setCmpMode('players')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  cmpMode === 'players' ? 'bg-[#6554D9] text-white' : 'bg-[var(--ff-surface-2)] text-[var(--ff-text-muted)]'
                }`}
              >
                2 Giocatori
              </button>
              <button
                type="button"
                onClick={() => setCmpMode('teams')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  cmpMode === 'teams' ? 'bg-[#6554D9] text-white' : 'bg-[var(--ff-surface-2)] text-[var(--ff-text-muted)]'
                }`}
              >
                2 Squadre
              </button>
            </div>
          </div>

          {cmpMode === 'players' ? (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <select value={pA?.playerId || ''} onChange={(e) => setPAId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {advPlayers.map((p) => (
                    <option key={p.playerId} value={p.playerId}>{p.name} ({p.role})</option>
                  ))}
                </select>
                <select value={pB?.playerId || ''} onChange={(e) => setPBId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {advPlayers.map((p) => (
                    <option key={p.playerId} value={p.playerId}>{p.name} ({p.role})</option>
                  ))}
                </select>
              </div>
              {pA && pB && (
                <div className="divide-y divide-[var(--ff-border)] text-xs">
                  {[
                    ['Presenze', pA.matches, pB.matches],
                    ['Gol', pA.goals, pB.goals],
                    ['Assist', pA.assists, pB.assists],
                    ['Fantamedia', pA.fantamedia ?? 0, pB.fantamedia ?? 0],
                    ['Media voto', pA.avgVote ?? 0, pB.avgVote ?? 0],
                    ['Parate', pA.saves, pB.saves],
                    ['Ammonizioni', pA.yellowCards, pB.yellowCards],
                    ['Fantapunti totali', pA.totalFantasyPoints, pB.totalFantasyPoints],
                  ].map(([label, a, b]) => (
                    <div key={String(label)} className="py-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <span className={`text-right font-mono font-bold ${Number(a) >= Number(b) ? 'text-emerald-700' : 'text-[var(--ff-text-muted)]'}`}>{a}</span>
                      <span className="text-[var(--ff-text-muted)] font-semibold text-center min-w-[120px]">{label}</span>
                      <span className={`text-left font-mono font-bold ${Number(b) >= Number(a) ? 'text-emerald-700' : 'text-[var(--ff-text-muted)]'}`}>{b}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <select value={tA?.team.id || ''} onChange={(e) => setTAId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {standings.map((s) => (
                    <option key={s.team.id} value={s.team.id}>{s.team.name}</option>
                  ))}
                </select>
                <select value={tB?.team.id || ''} onChange={(e) => setTBId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {standings.map((s) => (
                    <option key={s.team.id} value={s.team.id}>{s.team.name}</option>
                  ))}
                </select>
              </div>
              {tA && tB && (
                <div className="divide-y divide-[var(--ff-border)] text-xs">
                  {[
                    ['Punti', tA.points, tB.points],
                    ['Vittorie', tA.wins, tB.wins],
                    ['Gol fatti', tA.goalsFor, tB.goalsFor],
                    ['Gol subiti', tA.goalsAgainst, tB.goalsAgainst],
                    ['Diff. reti', tA.goalDiff, tB.goalDiff],
                    ['Fantapunti', tA.fantasyPoints, tB.fantasyPoints],
                    ['Clean sheet', tA.cleanSheets, tB.cleanSheets],
                  ].map(([label, a, b]) => (
                    <div key={String(label)} className="py-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <span className="text-right font-mono font-bold text-[var(--ff-link)]">{a}</span>
                      <span className="text-[var(--ff-text-muted)] font-semibold text-center min-w-[120px]">{label}</span>
                      <span className="text-left font-mono font-bold text-[var(--ff-link)]">{b}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: CASA/TRASFERTA & TREND */}
      {tab === 'trends' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-3">
              Andamento stagionale (punti cumulativi)
            </h3>
            {seasonalTrend.length > 0 ? (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={seasonalTrend}>
                    <CartesianGrid stroke="var(--ff-border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.55} />
                    <XAxis dataKey="giornata" tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--ff-border)' }} />
                    <YAxis tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--ff-surface)',
                        border: '1px solid #6554D9',
                        borderRadius: '10px',
                        color: 'var(--ff-text)',
                        fontSize: '12px',
                      }}
                    />
                    {teams.slice(0, 8).map((t, i) => (
                      <Line
                        key={t.id}
                        type="monotone"
                        dataKey={t.shortName}
                        stroke={CHART_COLORS[i % CHART_COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-[var(--ff-text-muted)] py-8 text-center">Registra delle partite per vedere il trend.</p>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs overflow-x-auto">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-3">
              Rendimento Casa / Trasferta & Punti guadagnati/persi
            </h3>
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-[var(--ff-border)] text-[var(--ff-text-muted)]">
                  <th className="py-2 pr-3">Squadra</th>
                  <th className="py-2 px-2 text-right">Casa (Pt / GF-GS)</th>
                  <th className="py-2 px-2 text-right">Trasf. (Pt / GF-GS)</th>
                  <th className="py-2 px-2 text-right">Pt guadagnati</th>
                  <th className="py-2 px-2 text-right">Pt persi</th>
                  <th className="py-2 px-2 text-right">Media FP</th>
                  <th className="py-2 pl-2 text-center">Ultime 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-border)]">
                {homeAwayStats.map((s) => (
                  <tr key={s.teamId}>
                    <td className="py-2 pr-3 font-semibold text-[var(--ff-text)]">{s.teamName}</td>
                    <td className="py-2 px-2 text-right font-mono">{s.homePoints}pt ({s.homeGoalsFor}-{s.homeGoalsAgainst})</td>
                    <td className="py-2 px-2 text-right font-mono">{s.awayPoints}pt ({s.awayGoalsFor}-{s.awayGoalsAgainst})</td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-700 font-bold">{s.pointsWon}</td>
                    <td className="py-2 px-2 text-right font-mono text-red-600">{s.pointsLost}</td>
                    <td className="py-2 px-2 text-right font-mono">{s.avgFp}</td>
                    <td className="py-2 pl-2">
                      <div className="flex justify-center gap-1">
                        {s.lastFive.length === 0 ? '—' : s.lastFive.map((res, idx) => (
                          <span
                            key={idx}
                            className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center text-white ${
                              res === 'V' ? 'bg-emerald-600' : res === 'P' ? 'bg-amber-500' : 'bg-red-600'
                            }`}
                          >
                            {res}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: POWER RANKING */}
      {tab === 'power' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-1">
              Power Ranking (classifica alternativa)
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)] mb-3">
              Indice ponderato su punti, fantapunti, differenza reti, forma recente e continuità. Non altera la classifica ufficiale.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-[var(--ff-border)] text-[var(--ff-text-muted)]">
                    <th className="py-2 pr-2">Rank</th>
                    <th className="py-2 px-2">Var</th>
                    <th className="py-2 px-2">Squadra</th>
                    <th className="py-2 px-2 text-right">Indice PR</th>
                    <th className="py-2 px-2 text-right">Pt uff.</th>
                    <th className="py-2 px-2 text-right">FP</th>
                    <th className="py-2 px-2 text-right">Forma</th>
                    <th className="py-2 pl-2 text-right">Continuità</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ff-border)]">
                  {powerRankings.map((pr) => (
                    <tr key={pr.teamId}>
                      <td className="py-2 pr-2 font-mono font-bold text-[var(--ff-link)]">#{pr.rank}</td>
                      <td className="py-2 px-2">
                        {pr.delta > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold">
                            <TrendingUp className="w-3.5 h-3.5" />+{pr.delta}
                          </span>
                        ) : pr.delta < 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-red-600 font-bold">
                            <TrendingDown className="w-3.5 h-3.5" />{pr.delta}
                          </span>
                        ) : (
                          <span className="text-[var(--ff-text-muted)]">=</span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-semibold text-[var(--ff-text)]">{pr.teamName}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-[var(--ff-link)]">{pr.score}</td>
                      <td className="py-2 px-2 text-right font-mono">{pr.officialPoints}</td>
                      <td className="py-2 px-2 text-right font-mono">{pr.fantasyPoints}</td>
                      <td className="py-2 px-2 text-right font-mono">{pr.recentFormScore}%</td>
                      <td className="py-2 pl-2 text-right font-mono">{pr.consistencyScore}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {powerHistoryChart.length > 0 && (
            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs">
              <h4 className="font-display font-bold text-[var(--ff-text)] text-sm mb-3">
                Storico indice Power Ranking
              </h4>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={powerHistoryChart}>
                    <CartesianGrid stroke="var(--ff-border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.55} />
                    <XAxis dataKey="giornata" tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--ff-border)' }} />
                    <YAxis tick={{ fill: 'var(--ff-text-muted)', fontSize: 11 }} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--ff-surface)',
                        border: '1px solid #6554D9',
                        borderRadius: '10px',
                        color: 'var(--ff-text)',
                        fontSize: '12px',
                      }}
                    />
                    {powerRankings.slice(0, 8).map((pr, idx) => (
                      <Line
                        key={pr.teamId}
                        type="monotone"
                        dataKey={pr.shortName}
                        stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                        strokeWidth={2}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: WHAT IF SANDBOX */}
      {tab === 'whatif' && (
        <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[var(--ff-link)]" />
              Simulatore What If (sandbox isolato)
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Simula formazioni alternative, capitano e avversario usando le medie reali. Nessuna modifica viene salvata nel database.
            </p>
          </div>

          {!myTeam ? (
            <p className="text-xs text-[var(--ff-text-muted)]">Crea una squadra per utilizzare il simulatore.</p>
          ) : (
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1">
                    Seleziona fino a 5 titolari virtuali ({simStarters.length}/5)
                  </label>
                  <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                    {myRosterPlayers.map((p) => {
                      const active = simStarters.includes(p.id);
                      const st = advPlayers.find((x) => x.playerId === p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSimStarters((prev) => {
                              if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
                              if (prev.length >= 5) return prev;
                              return [...prev, p.id];
                            });
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-[#6554D9] border-[#6554D9]/50 text-white'
                              : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text)]'
                          }`}
                        >
                          <span>{p.firstName} {p.lastName} ({p.role})</span>
                          <span className="font-mono">FM {st?.fantamedia ?? '—'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1">Capitano virtuale</label>
                    <select value={simCaptain} onChange={(e) => setSimCaptain(e.target.value)} className="w-full rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                      {simStarters.map((id) => {
                        const p = myRosterPlayers.find((x) => x.id === id);
                        return <option key={id} value={id}>{p ? `${p.firstName} ${p.lastName}` : id}</option>;
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1">Avversario simulato</label>
                    <select value={simOppId} onChange={(e) => setSimOppId(e.target.value)} className="w-full rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                      {teams.filter((t) => t.id !== myTeam.id).map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {whatIfResult && (
                <div className="rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-white border border-[var(--ff-border)]">
                      <div className="text-[10px] text-[var(--ff-text-muted)]">Attuale</div>
                      <div className="font-mono font-bold text-base text-[var(--ff-text)]">{whatIfResult.currentExpectedFp}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-[var(--ff-border)]">
                      <div className="text-[10px] text-[var(--ff-text-muted)]">Simulata</div>
                      <div className="font-mono font-bold text-base text-[var(--ff-link)]">{whatIfResult.simulatedExpectedFp}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-[var(--ff-border)]">
                      <div className="text-[10px] text-[var(--ff-text-muted)]">Differenza</div>
                      <div className={`font-mono font-bold text-base ${whatIfResult.deltaFp >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {whatIfResult.deltaFp >= 0 ? `+${whatIfResult.deltaFp}` : whatIfResult.deltaFp}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-center font-semibold text-[var(--ff-text)]">
                    Esito stimato vs media avversario ({oppAvgFp} FP):{' '}
                    <span className="text-[var(--ff-link)]">{whatIfResult.expectedResult}</span>
                  </div>
                  <div className="divide-y divide-[var(--ff-border)] text-xs">
                    {whatIfResult.breakdown.map((row) => (
                      <div key={row.playerId} className="py-1.5 flex items-center justify-between">
                        <span>
                          {row.name} {row.isCaptain ? '(C)' : ''}
                        </span>
                        <span className="font-mono font-bold">{row.finalFp} FP</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
