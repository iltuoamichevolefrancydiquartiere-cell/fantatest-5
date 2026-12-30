import {
  computeStandings,
  FutsalRole,
  League,
  Match,
  MatchPerformance,
  Player,
  ScoringRules,
  Team,
} from '../types/futsal';
import {
  AdvancedPlayerStatRow,
  ClubStatRow,
  HallOfFameAward,
  HomeAwayTeamStat,
  MatchReportSummary,
  PowerRankingRow,
  RoleStatRow,
} from '../types/advanced';

export interface PerformanceWithMatch {
  matchId: string;
  matchday: number;
  perf: MatchPerformance;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Calcola tutte le statistiche avanzate dei giocatori usando ESCLUSIVAMENTE
 * dati reali salvati in Firestore (stats aggregate del giocatore + eventuali
 * pagelle caricate dalle partite).
 */
export function computeAdvancedPlayerStats(
  players: Player[],
  teams: Team[],
  rules: ScoringRules,
  matchPerformances: PerformanceWithMatch[] = [],
  leagueHalfDuration = 40,
): AdvancedPlayerStatRow[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const perfsByPlayer = new Map<string, PerformanceWithMatch[]>();

  for (const item of matchPerformances) {
    const arr = perfsByPlayer.get(item.perf.playerId) || [];
    arr.push(item);
    perfsByPlayer.set(item.perf.playerId, arr);
  }

  return players.map((p) => {
    const team = p.teamId ? teamMap.get(p.teamId) : undefined;
    const pPerfs = (perfsByPlayer.get(p.id) || []).sort((a, b) => a.matchday - b.matchday);

    const hasDetailed = pPerfs.length > 0;
    const matches = hasDetailed ? pPerfs.length : p.stats.matches;
    const minutes = hasDetailed
      ? pPerfs.reduce((sum, x) => sum + (x.perf.minutesPlayed || 0), 0)
      : p.stats.matches * Math.min(leagueHalfDuration, 40);

    const goals = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.goals, 0)
      : p.stats.goals;
    const assists = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.assists, 0)
      : p.stats.assists;
    const saves = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.saves, 0)
      : p.stats.saves;
    const penaltiesSaved = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.penaltiesSaved, 0)
      : p.stats.penaltiesSaved;
    const goalsConceded = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.goalsConceded, 0)
      : p.stats.goalsConceded;
    const yellowCards = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.yellowCards, 0)
      : p.stats.yellowCards;
    const redCards = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.redCards + (x.perf.doubleYellowRed ? 1 : 0), 0)
      : p.stats.redCards;
    const ownGoals = hasDetailed
      ? pPerfs.reduce((s, x) => s + x.perf.ownGoals, 0)
      : p.stats.ownGoals;
    const cleanSheets = hasDetailed
      ? pPerfs.reduce((s, x) => s + (x.perf.cleanSheet ? 1 : 0), 0)
      : p.stats.cleanSheets;
    const mvps = hasDetailed
      ? pPerfs.reduce((s, x) => s + (x.perf.isMvp ? 1 : 0), 0)
      : p.stats.mvps;
    const totalFantasyPoints = hasDetailed
      ? round2(pPerfs.reduce((s, x) => s + x.perf.fantasyPoints, 0))
      : round2(p.stats.fantasyPoints);

    const baseVotes = pPerfs
      .map((x) => x.perf.baseVote)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const avgVote =
      baseVotes.length > 0
        ? round2(baseVotes.reduce((s, v) => s + v, 0) / baseVotes.length)
        : null;
    const fantamedia = matches > 0 ? round2(totalFantasyPoints / matches) : null;

    const bonusTotal = round2(
      goals * Math.max(0, rules.goal) +
        assists * Math.max(0, rules.assist) +
        saves * Math.max(0, rules.save) +
        penaltiesSaved * Math.max(0, rules.penaltySaved) +
        (p.role === FutsalRole.POR ? cleanSheets * Math.max(0, rules.cleanSheetGK) : 0) +
        mvps * Math.max(0, rules.mvpBonus),
    );
    const malusTotal = round2(
      yellowCards * Math.min(0, rules.yellowCard) +
        redCards * Math.min(0, rules.redCard) +
        ownGoals * Math.min(0, rules.ownGoal) +
        (p.role === FutsalRole.POR ? goalsConceded * Math.min(0, rules.goalConcededGK) : 0),
    );

    const starterCount = hasDetailed
      ? pPerfs.filter((x) => x.perf.started).length
      : team?.starterIds.includes(p.id)
      ? matches
      : 0;
    const starterPct = matches > 0 ? Math.round((starterCount / matches) * 100) : 0;

    const recentVotes = pPerfs.slice(-6).map((x) => ({
      matchday: x.matchday,
      fp: round2(x.perf.fantasyPoints),
      baseVote: typeof x.perf.baseVote === 'number' ? x.perf.baseVote : null,
    }));
    const recentFormAvg =
      recentVotes.length > 0
        ? round2(recentVotes.reduce((s, x) => s + x.fp, 0) / recentVotes.length)
        : fantamedia;

    return {
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`.trim(),
      firstName: p.firstName,
      lastName: p.lastName,
      role: p.role,
      clubName: p.clubName,
      teamId: p.teamId,
      teamName: team?.name || 'Svincolato',
      shirtNumber: p.shirtNumber,
      photoUrl: p.photoUrl,
      avatarAccent: p.avatarAccent,
      matches,
      minutes,
      goals,
      assists,
      avgVote,
      fantamedia,
      totalFantasyPoints,
      yellowCards,
      redCards,
      ownGoals,
      saves,
      penaltiesSaved,
      goalsConceded,
      cleanSheets,
      mvps,
      bonusTotal,
      malusTotal,
      starterPct,
      recentVotes,
      recentFormAvg,
    };
  });
}

export function computeRoleStats(rows: AdvancedPlayerStatRow[]): RoleStatRow[] {
  const roles: FutsalRole[] = [
    FutsalRole.POR,
    FutsalRole.ULT,
    FutsalRole.LAT,
    FutsalRole.PIV,
    FutsalRole.UNI,
  ];
  return roles.map((role) => {
    const group = rows.filter((r) => r.role === role);
    const active = group.filter((r) => r.matches > 0);
    const avgFantamedia =
      active.length > 0
        ? round2(active.reduce((s, r) => s + (r.fantamedia ?? 0), 0) / active.length)
        : null;
    return {
      role,
      count: group.length,
      matches: group.reduce((s, r) => s + r.matches, 0),
      goals: group.reduce((s, r) => s + r.goals, 0),
      assists: group.reduce((s, r) => s + r.assists, 0),
      saves: group.reduce((s, r) => s + r.saves, 0),
      avgFantamedia,
      totalFantasyPoints: round2(group.reduce((s, r) => s + r.totalFantasyPoints, 0)),
    };
  });
}

export function computeClubStats(rows: AdvancedPlayerStatRow[]): ClubStatRow[] {
  const map = new Map<string, ClubStatRow>();
  for (const r of rows) {
    const key = r.clubName || 'Senza club';
    const curr = map.get(key) || {
      clubName: key,
      players: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      totalFantasyPoints: 0,
    };
    curr.players += 1;
    curr.goals += r.goals;
    curr.assists += r.assists;
    curr.saves += r.saves;
    curr.yellowCards += r.yellowCards;
    curr.redCards += r.redCards;
    curr.totalFantasyPoints = round2(curr.totalFantasyPoints + r.totalFantasyPoints);
    map.set(key, curr);
  }
  return Array.from(map.values()).sort(
    (a, b) => b.totalFantasyPoints - a.totalFantasyPoints || b.goals - a.goals,
  );
}

export function computeTeamHomeAway(teams: Team[], matches: Match[]): HomeAwayTeamStat[] {
  const played = [...matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => a.matchday - b.matchday);

  return teams.map((team) => {
    let homePlayed = 0;
    let homePoints = 0;
    let homeGoalsFor = 0;
    let homeGoalsAgainst = 0;
    let homeFp = 0;
    let awayPlayed = 0;
    let awayPoints = 0;
    let awayGoalsFor = 0;
    let awayGoalsAgainst = 0;
    let awayFp = 0;
    const results: Array<'V' | 'P' | 'S'> = [];

    for (const m of played) {
      if (m.homeTeamId === team.id) {
        homePlayed += 1;
        homeGoalsFor += m.homeGoals;
        homeGoalsAgainst += m.awayGoals;
        homeFp += m.homeFantasyPoints;
        if (m.homeGoals > m.awayGoals) {
          homePoints += 3;
          results.push('V');
        } else if (m.homeGoals === m.awayGoals) {
          homePoints += 1;
          results.push('P');
        } else {
          results.push('S');
        }
      } else if (m.awayTeamId === team.id) {
        awayPlayed += 1;
        awayGoalsFor += m.awayGoals;
        awayGoalsAgainst += m.homeGoals;
        awayFp += m.awayFantasyPoints;
        if (m.awayGoals > m.homeGoals) {
          awayPoints += 3;
          results.push('V');
        } else if (m.awayGoals === m.homeGoals) {
          awayPoints += 1;
          results.push('P');
        } else {
          results.push('S');
        }
      }
    }

    const totalPlayed = homePlayed + awayPlayed;
    const totalPoints = homePoints + awayPoints;
    const maxPossible = totalPlayed * 3;
    return {
      teamId: team.id,
      teamName: team.name,
      homePlayed,
      homePoints,
      homeGoalsFor,
      homeGoalsAgainst,
      homeFp: round2(homeFp),
      awayPlayed,
      awayPoints,
      awayGoalsFor,
      awayGoalsAgainst,
      awayFp: round2(awayFp),
      lastFive: results.slice(-5),
      avgFp: totalPlayed > 0 ? round2((homeFp + awayFp) / totalPlayed) : 0,
      pointsWon: totalPoints,
      pointsLost: Math.max(0, maxPossible - totalPoints),
    };
  });
}

export function computeTeamSeasonalTrend(
  teams: Team[],
  matches: Match[],
): Array<Record<string, string | number>> {
  const played = [...matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => a.matchday - b.matchday);
  const matchdays = Array.from(new Set(played.map((m) => m.matchday))).sort((a, b) => a - b);
  if (matchdays.length === 0) return [];

  const cumulative = new Map<string, number>();
  teams.forEach((t) => cumulative.set(t.id, 0));

  return matchdays.map((md) => {
    const mdMatches = played.filter((m) => m.matchday === md);
    for (const m of mdMatches) {
      if (m.homeGoals > m.awayGoals) {
        cumulative.set(m.homeTeamId, (cumulative.get(m.homeTeamId) ?? 0) + 3);
      } else if (m.awayGoals > m.homeGoals) {
        cumulative.set(m.awayTeamId, (cumulative.get(m.awayTeamId) ?? 0) + 3);
      } else {
        cumulative.set(m.homeTeamId, (cumulative.get(m.homeTeamId) ?? 0) + 1);
        cumulative.set(m.awayTeamId, (cumulative.get(m.awayTeamId) ?? 0) + 1);
      }
    }
    const row: Record<string, string | number> = { giornata: `G${md}` };
    teams.forEach((t) => {
      row[t.shortName] = cumulative.get(t.id) ?? 0;
    });
    return row;
  });
}

/**
 * Power Ranking alternativo — NON modifica la classifica ufficiale.
 * Combina punti ottenuti, fantapunti, gol fatti/subiti, forma recente e continuità.
 */
export function computePowerRankings(teams: Team[], matches: Match[]): PowerRankingRow[] {
  const played = [...matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => a.matchday - b.matchday);
  const matchdays = Array.from(new Set(played.map((m) => m.matchday))).sort((a, b) => a - b);

  const calcSnapshotAt = (upToMd: number) => {
    const subset = played.filter((m) => m.matchday <= upToMd);
    const standings = computeStandings(teams, subset);
    const scored = standings.map((s) => {
      const teamGames = subset.filter(
        (m) => m.homeTeamId === s.team.id || m.awayTeamId === s.team.id,
      );
      const fps = teamGames.map((m) =>
        m.homeTeamId === s.team.id ? m.homeFantasyPoints : m.awayFantasyPoints,
      );
      const recentGames = teamGames.slice(-4);
      const recentPts = recentGames.reduce((acc, m) => {
        const isHome = m.homeTeamId === s.team.id;
        const gf = isHome ? m.homeGoals : m.awayGoals;
        const ga = isHome ? m.awayGoals : m.homeGoals;
        return acc + (gf > ga ? 3 : gf === ga ? 1 : 0);
      }, 0);
      const recentFormScore = recentGames.length > 0 ? (recentPts / (recentGames.length * 3)) * 100 : 0;

      // Continuità = stabilità del rendimento (bassa deviazione standard relativa dei risultati)
      let consistencyScore = 50;
      if (fps.length >= 2) {
        const mean = fps.reduce((a, b) => a + b, 0) / fps.length;
        const variance = fps.reduce((a, b) => a + (b - mean) ** 2, 0) / fps.length;
        const std = Math.sqrt(variance);
        consistencyScore = Math.max(10, Math.min(100, 100 - (mean > 0 ? (std / mean) * 60 : std * 2)));
      }

      const avgPts = s.played > 0 ? (s.points / (s.played * 3)) * 100 : 0;
      const avgFp = s.played > 0 ? s.fantasyPoints / s.played : 0;
      const gdTerm = s.played > 0 ? (s.goalsFor - s.goalsAgainst) / s.played : 0;
      const attackTerm = s.played > 0 ? s.goalsFor / s.played : 0;

      const score = round2(
        avgPts * 0.34 +
          Math.min(100, avgFp * 2.2) * 0.24 +
          recentFormScore * 0.2 +
          consistencyScore * 0.12 +
          Math.max(-15, Math.min(20, gdTerm * 4 + attackTerm * 1.5)),
      );

      return {
        team: s.team,
        score,
        officialPoints: s.points,
        fantasyPoints: round2(s.fantasyPoints),
        goalsFor: s.goalsFor,
        goalsAgainst: s.goalsAgainst,
        recentFormScore: round2(recentFormScore),
        consistencyScore: round2(consistencyScore),
        played: s.played,
      };
    });

    scored.sort((a, b) => b.score - a.score || b.officialPoints - a.officialPoints);
    return scored.map((item, idx) => ({ ...item, rank: idx + 1 }));
  };

  if (matchdays.length === 0) {
    return teams.map((team, idx) => ({
      rank: idx + 1,
      previousRank: null,
      delta: 0,
      teamId: team.id,
      teamName: team.name,
      shortName: team.shortName,
      score: 0,
      officialPoints: 0,
      fantasyPoints: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      recentFormScore: 0,
      consistencyScore: 0,
      played: 0,
      history: [],
    }));
  }

  const historyByTeam = new Map<string, Array<{ matchday: number; rank: number; score: number }>>();
  let prevRankMap = new Map<string, number>();
  let latest: ReturnType<typeof calcSnapshotAt> = [];

  for (let i = 0; i < matchdays.length; i += 1) {
    const md = matchdays[i];
    const snap = calcSnapshotAt(md);
    if (i === matchdays.length - 2) {
      prevRankMap = new Map(snap.map((x) => [x.team.id, x.rank]));
    }
    snap.forEach((x) => {
      const arr = historyByTeam.get(x.team.id) || [];
      arr.push({ matchday: md, rank: x.rank, score: x.score });
      historyByTeam.set(x.team.id, arr);
    });
    if (i === matchdays.length - 1) latest = snap;
  }

  return latest.map((item) => {
    const prev = prevRankMap.get(item.team.id) ?? null;
    const delta = prev !== null ? prev - item.rank : 0;
    return {
      rank: item.rank,
      previousRank: prev,
      delta,
      teamId: item.team.id,
      teamName: item.team.name,
      shortName: item.team.shortName,
      score: item.score,
      officialPoints: item.officialPoints,
      fantasyPoints: item.fantasyPoints,
      goalsFor: item.goalsFor,
      goalsAgainst: item.goalsAgainst,
      recentFormScore: item.recentFormScore,
      consistencyScore: item.consistencyScore,
      played: item.played,
      history: historyByTeam.get(item.team.id) || [],
    };
  });
}

/**
 * Calcola Hall of Fame, trofei automatici, record storici e medaglie virtuali
 * basati rigorosamente sulle partite e statistiche reali presenti nel database.
 */
export function computeHallOfFameRecords(
  teams: Team[],
  players: Player[],
  matches: Match[],
): {
  awards: HallOfFameAward[];
  medalsByTeam: Array<{ teamId: string; teamName: string; medals: string[] }>;
} {
  const played = [...matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => a.matchday - b.matchday);
  const standings = computeStandings(teams, matches);
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const awards: HallOfFameAward[] = [];
  const medalMap = new Map<string, string[]>();
  const addMedal = (teamId: string, label: string) => {
    if (!teamId) return;
    const list = medalMap.get(teamId) || [];
    if (!list.includes(label)) list.push(label);
    medalMap.set(teamId, list);
  };

  if (standings.length > 0 && played.length > 0) {
    const leader = standings[0];
    awards.push({
      id: 'leader',
      category: 'Classifica',
      title: 'Capolista / Campione in carica',
      holderName: leader.team.name,
      teamName: leader.team.name,
      valueLabel: `${leader.points} pt`,
      detail: `${leader.wins}V · ${leader.draws}P · ${leader.losses}S`,
      medal: 'gold',
    });
    addMedal(leader.team.id, 'Leader classifica');

    const bestAttack = [...standings].sort((a, b) => b.goalsFor - a.goalsFor)[0];
    awards.push({
      id: 'best_attack',
      category: 'Squadra',
      title: 'Miglior attacco',
      holderName: bestAttack.team.name,
      teamName: bestAttack.team.name,
      valueLabel: `${bestAttack.goalsFor} gol`,
      detail: `${bestAttack.played > 0 ? round2(bestAttack.goalsFor / bestAttack.played) : 0} gol/gara`,
      medal: 'gold',
    });
    addMedal(bestAttack.team.id, 'Miglior attacco');

    const bestDefense = [...standings].sort((a, b) => a.goalsAgainst - b.goalsAgainst)[0];
    awards.push({
      id: 'best_defense',
      category: 'Squadra',
      title: 'Miglior difesa',
      holderName: bestDefense.team.name,
      teamName: bestDefense.team.name,
      valueLabel: `${bestDefense.goalsAgainst} subiti`,
      detail: `${bestDefense.cleanSheets} clean sheet`,
      medal: 'silver',
    });
    addMedal(bestDefense.team.id, 'Muro difensivo');
  }

  const topScorer = [...players]
    .filter((p) => p.stats.goals > 0)
    .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)[0];
  if (topScorer) {
    const tName = topScorer.teamId ? teamMap.get(topScorer.teamId)?.name || '' : 'Svincolato';
    awards.push({
      id: 'capocannoniere',
      category: 'Individuale',
      title: 'Capocannoniere',
      holderName: `${topScorer.firstName} ${topScorer.lastName}`,
      teamName: tName,
      valueLabel: `${topScorer.stats.goals} gol`,
      detail: `${topScorer.stats.assists} assist`,
      medal: 'gold',
    });
    if (topScorer.teamId) addMedal(topScorer.teamId, 'Scarpa d’oro');
  }

  const bestGk = [...players]
    .filter((p) => p.role === FutsalRole.POR && (p.stats.matches > 0 || p.stats.saves > 0))
    .sort((a, b) => b.stats.fantasyPoints - a.stats.fantasyPoints || b.stats.saves - a.stats.saves)[0];
  if (bestGk) {
    const tName = bestGk.teamId ? teamMap.get(bestGk.teamId)?.name || '' : 'Svincolato';
    awards.push({
      id: 'best_gk',
      category: 'Individuale',
      title: 'Miglior portiere',
      holderName: `${bestGk.firstName} ${bestGk.lastName}`,
      teamName: tName,
      valueLabel: `${bestGk.stats.saves} parate`,
      detail: `${bestGk.stats.cleanSheets} porte inviolate`,
      medal: 'silver',
    });
    if (bestGk.teamId) addMedal(bestGk.teamId, 'Guanto d’oro');
  }

  if (played.length > 0) {
    const byMargin = [...played].sort(
      (a, b) => Math.abs(b.homeGoals - b.awayGoals) - Math.abs(a.homeGoals - a.awayGoals),
    )[0];
    const margin = Math.abs(byMargin.homeGoals - byMargin.awayGoals);
    if (margin > 0) {
      const winTeam =
        byMargin.homeGoals > byMargin.awayGoals ? byMargin.homeTeamName : byMargin.awayTeamName;
      const loseTeam =
        byMargin.homeGoals > byMargin.awayGoals ? byMargin.awayTeamName : byMargin.homeTeamName;
      awards.push({
        id: 'biggest_win',
        category: 'Record partita',
        title: 'Vittoria più ampia',
        holderName: winTeam,
        teamName: `G${byMargin.matchday} vs ${loseTeam}`,
        valueLabel: `${byMargin.homeGoals}-${byMargin.awayGoals}`,
        detail: `Scarto di ${margin} gol`,
        medal: 'special',
      });
      awards.push({
        id: 'heaviest_defeat',
        category: 'Record partita',
        title: 'Sconfitta più pesante',
        holderName: loseTeam,
        teamName: `G${byMargin.matchday} vs ${winTeam}`,
        valueLabel: `${byMargin.homeGoals}-${byMargin.awayGoals}`,
        detail: `Subiti ${Math.max(byMargin.homeGoals, byMargin.awayGoals)} gol`,
        medal: 'bronze',
      });
    }

    let bestScore = { teamName: '', fp: -Infinity, md: 0 };
    for (const m of played) {
      if (m.homeFantasyPoints > bestScore.fp) {
        bestScore = { teamName: m.homeTeamName, fp: m.homeFantasyPoints, md: m.matchday };
      }
      if (m.awayFantasyPoints > bestScore.fp) {
        bestScore = { teamName: m.awayTeamName, fp: m.awayFantasyPoints, md: m.matchday };
      }
    }
    if (bestScore.fp > -Infinity && bestScore.fp > 0) {
      awards.push({
        id: 'record_fp',
        category: 'Record punteggio',
        title: 'Punteggio fantasy record',
        holderName: bestScore.teamName,
        teamName: `Giornata ${bestScore.md}`,
        valueLabel: `${round2(bestScore.fp)} FP`,
        detail: 'Massimo stagionale in gara singola',
        medal: 'gold',
      });
    }

    // Strisce di vittorie e sconfitte
    let bestWinStreak = { teamId: '', teamName: '', count: 0 };
    let bestLossStreak = { teamId: '', teamName: '', count: 0 };
    for (const t of teams) {
      let curW = 0;
      let curL = 0;
      for (const m of played) {
        if (m.homeTeamId !== t.id && m.awayTeamId !== t.id) continue;
        const isHome = m.homeTeamId === t.id;
        const gf = isHome ? m.homeGoals : m.awayGoals;
        const ga = isHome ? m.awayGoals : m.homeGoals;
        if (gf > ga) {
          curW += 1;
          curL = 0;
          if (curW > bestWinStreak.count) {
            bestWinStreak = { teamId: t.id, teamName: t.name, count: curW };
          }
        } else if (gf < ga) {
          curL += 1;
          curW = 0;
          if (curL > bestLossStreak.count) {
            bestLossStreak = { teamId: t.id, teamName: t.name, count: curL };
          }
        } else {
          curW = 0;
          curL = 0;
        }
      }
    }
    if (bestWinStreak.count >= 2) {
      awards.push({
        id: 'win_streak',
        category: 'Striscia',
        title: 'Serie di vittorie più lunga',
        holderName: bestWinStreak.teamName,
        teamName: bestWinStreak.teamName,
        valueLabel: `${bestWinStreak.count} di fila`,
        detail: 'Record stagionale di imbattibilità vincente',
        medal: 'gold',
      });
      addMedal(bestWinStreak.teamId, 'Inarrestabile');
    }
    if (bestLossStreak.count >= 2) {
      awards.push({
        id: 'loss_streak',
        category: 'Striscia',
        title: 'Serie negativa più lunga',
        holderName: bestLossStreak.teamName,
        teamName: bestLossStreak.teamName,
        valueLabel: `${bestLossStreak.count} sconfitte`,
        detail: 'Striscia più dura da ribaltare',
        medal: 'bronze',
      });
    }

    // Allenatore del mese (mese più recente con partite giocate)
    const latestPlayed = played[played.length - 1];
    const recentMonthKey = latestPlayed.playedAt ? latestPlayed.playedAt.slice(0, 7) : '';
    const monthMatches = recentMonthKey
      ? played.filter((m) => (m.playedAt || '').startsWith(recentMonthKey))
      : played.slice(-Math.max(1, teams.length));
    const monthStandings = computeStandings(teams, monthMatches);
    if (monthStandings.length > 0 && monthMatches.length > 0) {
      const mLeader = monthStandings[0];
      awards.push({
        id: 'coach_month',
        category: 'Premio mensile',
        title: 'Allenatore del periodo',
        holderName: mLeader.team.name,
        teamName: mLeader.team.name,
        valueLabel: `${mLeader.points} pt`,
        detail: `${round2(mLeader.fantasyPoints)} FP nel periodo recente`,
        medal: 'special',
      });
      addMedal(mLeader.team.id, 'Allenatore del mese');
    }
  }

  return {
    awards,
    medalsByTeam: teams
      .map((t) => ({
        teamId: t.id,
        teamName: t.name,
        medals: medalMap.get(t.id) || [],
      }))
      .filter((x) => x.medals.length > 0),
  };
}

/**
 * Genera automaticamente un Match Report leggibile dai dati reali della partita.
 */
export function generateMatchReport(
  match: Match,
  performances: MatchPerformance[],
  teams: Team[],
): MatchReportSummary {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const sorted = [...performances].sort((a, b) => b.fantasyPoints - a.fantasyPoints);
  const best = sorted[0] || null;
  const worst = sorted.length > 1 ? sorted[sorted.length - 1] : null;
  const decisive = sorted.slice(0, 3).map((p) => {
    const reasons: string[] = [];
    if (p.goals > 0) reasons.push(`${p.goals} gol`);
    if (p.assists > 0) reasons.push(`${p.assists} assist`);
    if (p.saves > 0) reasons.push(`${p.saves} parate`);
    if (p.penaltiesSaved > 0) reasons.push(`${p.penaltiesSaved} rig. parati`);
    if (p.isMvp) reasons.push('MVP');
    return {
      name: p.playerName,
      teamName: teamMap.get(p.teamId)?.name || '',
      fp: round2(p.fantasyPoints),
      reason: reasons.join(', ') || 'Prestazione solida',
    };
  });

  const winner =
    match.homeGoals > match.awayGoals
      ? match.homeTeamName
      : match.awayGoals > match.homeGoals
      ? match.awayTeamName
      : null;

  const headline =
    match.status !== 'played'
      ? `Anteprima: ${match.homeTeamName} vs ${match.awayTeamName}`
      : winner
      ? `${winner} conquista i 3 punti (${match.homeGoals}-${match.awayGoals})`
      : `Equilibrio totale tra ${match.homeTeamName} e ${match.awayTeamName} (${match.homeGoals}-${match.awayGoals})`;

  const summary =
    match.status !== 'played'
      ? `Gara valida per la giornata ${match.matchday}. Ancora nessun punteggio ufficiale registrato.`
      : `Termina ${match.homeGoals}-${match.awayGoals} (fantasy ${round2(match.homeFantasyPoints)} - ${round2(match.awayFantasyPoints)} FP).${
          best ? ` Migliore in campo: ${best.playerName} (${round2(best.fantasyPoints)} FP).` : ''
        }`;

  const highlights: string[] = [];
  if (match.isDerby) highlights.push('Sfida segnata come Derby ufficiale.');
  if (match.mvpPlayerName) highlights.push(`MVP ufficiale: ${match.mvpPlayerName}.`);
  const redCount = performances.reduce((s, p) => s + p.redCards + (p.doubleYellowRed ? 1 : 0), 0);
  if (redCount > 0) highlights.push(`${redCount} espulsione/i registrata/e nel tabellino.`);
  const totalGoals = match.homeGoals + match.awayGoals;
  if (match.status === 'played' && totalGoals >= 8) {
    highlights.push(`Gara spettacolare con ben ${totalGoals} reti complessive.`);
  }

  return {
    matchId: match.id,
    headline,
    summary,
    decisivePlayers: decisive,
    bestPlayer: best ? { name: best.playerName, fp: round2(best.fantasyPoints) } : null,
    worstPlayer: worst ? { name: worst.playerName, fp: round2(worst.fantasyPoints) } : null,
    highlights,
  };
}

export function generateMatchdayReport(
  matchday: number,
  matches: Match[],
): {
  headline: string;
  playedCount: number;
  totalGoals: number;
  bestTeam: { name: string; fp: number } | null;
  worstTeam: { name: string; fp: number } | null;
  biggestWin: string;
} {
  const mdMatches = matches.filter((m) => m.matchday === matchday && m.status === 'played');
  if (mdMatches.length === 0) {
    return {
      headline: `Giornata ${matchday}: nessuna partita ancora conclusa`,
      playedCount: 0,
      totalGoals: 0,
      bestTeam: null,
      worstTeam: null,
      biggestWin: '—',
    };
  }

  const teamScores: Array<{ name: string; fp: number }> = [];
  let totalGoals = 0;
  let maxMargin = -1;
  let biggestWin = '—';

  for (const m of mdMatches) {
    totalGoals += m.homeGoals + m.awayGoals;
    teamScores.push({ name: m.homeTeamName, fp: round2(m.homeFantasyPoints) });
    teamScores.push({ name: m.awayTeamName, fp: round2(m.awayFantasyPoints) });
    const margin = Math.abs(m.homeGoals - m.awayGoals);
    if (margin > maxMargin) {
      maxMargin = margin;
      biggestWin = `${m.homeTeamName} ${m.homeGoals}-${m.awayGoals} ${m.awayTeamName}`;
    }
  }
  teamScores.sort((a, b) => b.fp - a.fp);

  return {
    headline: `Report Giornata ${matchday}: ${totalGoals} gol in ${mdMatches.length} partite`,
    playedCount: mdMatches.length,
    totalGoals,
    bestTeam: teamScores[0] || null,
    worstTeam: teamScores[teamScores.length - 1] || null,
    biggestWin,
  };
}

export function generateBanterLine(match: Match): string {
  const diff = Math.abs(match.homeGoals - match.awayGoals);
  if (match.status !== 'played') return '';
  if (diff === 0) {
    return `Sfottò live: ${match.homeTeamName} e ${match.awayTeamName} si spartiscono il punto. Nessun coraggio in attacco oggi!`;
  }
  const winner = match.homeGoals > match.awayGoals ? match.homeTeamName : match.awayTeamName;
  const loser = match.homeGoals > match.awayGoals ? match.awayTeamName : match.homeTeamName;
  if (diff >= 5) {
    return `Goleada clamorosa! ${winner} travolge ${loser} ${match.homeGoals}-${match.awayGoals}. Serve un timeout tattico d'urgenza!`;
  }
  if (diff === 1) {
    return `Vittoria di misura per ${winner} su ${loser} (${match.homeGoals}-${match.awayGoals}): batticuore fino all'ultimo secondo!`;
  }
  return `${winner} porta a casa il bottino pieno contro ${loser} (${match.homeGoals}-${match.awayGoals}). Chi offre il caffè allo spogliatoio?`;
}

/**
 * Simulatore What If — completamente isolato in memoria (non modifica MAI Firestore).
 */
export function simulateWhatIf(params: {
  myTeam: Team;
  allPlayers: Player[];
  playerStats: AdvancedPlayerStatRow[];
  starterIds: string[];
  captainId: string;
  opponentAvgFp: number;
  league: League;
}): {
  currentExpectedFp: number;
  simulatedExpectedFp: number;
  deltaFp: number;
  expectedResult: 'Vittoria' | 'Pareggio' | 'Sconfitta';
  breakdown: Array<{ playerId: string; name: string; baseFp: number; finalFp: number; isCaptain: boolean }>;
} {
  const statMap = new Map(params.playerStats.map((s) => [s.playerId, s]));
  const playerMap = new Map(params.allPlayers.map((p) => [p.id, p]));
  const capMult = Math.max(1, params.league.scoringRules.captainMultiplier || 1.5);

  const calcLineup = (ids: string[], capId: string) => {
    const rows = ids
      .filter(Boolean)
      .slice(0, 5)
      .map((pid) => {
        const st = statMap.get(pid);
        const pl = playerMap.get(pid);
        const base = st?.recentFormAvg ?? st?.fantamedia ?? 0;
        const isCap = pid === capId;
        const finalFp = round2(isCap ? base * capMult : base);
        return {
          playerId: pid,
          name: st?.name || (pl ? `${pl.firstName} ${pl.lastName}` : 'Giocatore'),
          baseFp: round2(base),
          finalFp,
          isCaptain: isCap,
        };
      });
    const total = round2(rows.reduce((s, r) => s + r.finalFp, 0));
    return { rows, total };
  };

  const current = calcLineup(params.myTeam.starterIds, params.myTeam.captainId);
  const simulated = calcLineup(params.starterIds, params.captainId);
  const deltaFp = round2(simulated.total - current.total);

  let expectedResult: 'Vittoria' | 'Pareggio' | 'Sconfitta' = 'Pareggio';
  if (simulated.total > params.opponentAvgFp + 0.5) expectedResult = 'Vittoria';
  else if (simulated.total < params.opponentAvgFp - 0.5) expectedResult = 'Sconfitta';

  return {
    currentExpectedFp: current.total,
    simulatedExpectedFp: simulated.total,
    deltaFp,
    expectedResult,
    breakdown: simulated.rows,
  };
}

export function buildLeagueAssistantContext(params: {
  league: League;
  teams: Team[];
  players: Player[];
  matches: Match[];
  myTeam: Team | null;
  playerStats: AdvancedPlayerStatRow[];
}): string {
  const standings = computeStandings(params.teams, params.matches);
  const myRoster = params.myTeam
    ? params.playerStats
        .filter((p) => p.teamId === params.myTeam!.id)
        .map(
          (p) =>
            `${p.name} (${p.role}, pres:${p.matches}, gol:${p.goals}, ass:${p.assists}, par:${p.saves}, FM:${p.fantamedia ?? 'n/d'}, form:${p.recentFormAvg ?? 'n/d'})`,
        )
    : [];

  const freeAgents = params.playerStats
    .filter((p) => !p.teamId)
    .sort((a, b) => (b.fantamedia ?? 0) - (a.fantamedia ?? 0))
    .slice(0, 15)
    .map((p) => `${p.name} (${p.role}, club:${p.clubName}, gol:${p.goals}, FM:${p.fantamedia ?? 'n/d'})`);

  const recentMatches = [...params.matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => b.matchday - a.matchday)
    .slice(0, 12)
    .map(
      (m) =>
        `G${m.matchday}: ${m.homeTeamName} ${m.homeGoals}-${m.awayGoals} ${m.awayTeamName} (${round2(m.homeFantasyPoints)}-${round2(m.awayFantasyPoints)} FP)`,
    );

  return [
    `LEGA: ${params.league.name} (${params.teams.length} squadre, ${params.players.length} giocatori, ${params.matches.filter((m) => m.status === 'played').length} partite giocate)`,
    `CLASSIFICA:\n${standings.map((s, i) => `${i + 1}. ${s.team.name} — ${s.points}pt, ${s.played}G (${s.wins}V/${s.draws}P/${s.losses}S), GF:${s.goalsFor} GS:${s.goalsAgainst}, FP:${round2(s.fantasyPoints)}`).join('\n') || 'Nessuna squadra'}`,
    params.myTeam
      ? `LA MIA SQUADRA: ${params.myTeam.name} (crediti:${params.myTeam.credits}, modulo:${params.myTeam.formation})\nROSA:\n${myRoster.join('\n') || 'Rosa vuota'}`
      : 'LA MIA SQUADRA: nessuna squadra associata.',
    `TOP SVINCOLATI (max 15):\n${freeAgents.join('\n') || 'Nessuno'}`,
    `ULTIME PARTITE:\n${recentMatches.join('\n') || 'Nessuna partita giocata ancora.'}`,
  ].join('\n\n');
}
