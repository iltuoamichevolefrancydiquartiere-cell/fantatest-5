import { computeStandings, League, Match, Player, Team } from '../types/futsal';
import { AdvancedPlayerStatRow } from '../types/advanced';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportStandingsCsv(league: League, teams: Team[], matches: Match[]): void {
  const rows = computeStandings(teams, matches);
  const header = ['Pos', 'Squadra', 'G', 'V', 'P', 'S', 'GF', 'GS', 'DR', 'PT', 'FP', 'CS'];
  const lines = [
    header.join(','),
    ...rows.map((r, i) =>
      [
        i + 1,
        r.team.name,
        r.played,
        r.wins,
        r.draws,
        r.losses,
        r.goalsFor,
        r.goalsAgainst,
        r.goalDiff,
        r.points,
        r.fantasyPoints,
        r.cleanSheets,
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  downloadTextFile(
    `classifica_${league.inviteCode.toLowerCase()}.csv`,
    lines.join('\n'),
    'text/csv;charset=utf-8;',
  );
}

export function exportRostersCsv(league: League, teams: Team[], players: Player[]): void {
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const header = ['Squadra', 'Nome', 'Cognome', 'Ruolo', 'ClubReale', 'Maglia', 'Gol', 'Assist', 'Presenze', 'FP'];
  const lines = [
    header.join(','),
    ...players.map((p) =>
      [
        p.teamId ? teamName.get(p.teamId) || 'Squadra' : 'Svincolato',
        p.firstName,
        p.lastName,
        p.role,
        p.clubName,
        p.shirtNumber,
        p.stats.goals,
        p.stats.assists,
        p.stats.matches,
        p.stats.fantasyPoints,
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  downloadTextFile(
    `rose_${league.inviteCode.toLowerCase()}.csv`,
    lines.join('\n'),
    'text/csv;charset=utf-8;',
  );
}

export function exportStatsCsv(league: League, rows: AdvancedPlayerStatRow[]): void {
  const header = [
    'Giocatore',
    'Ruolo',
    'Club',
    'Squadra',
    'Presenze',
    'Minuti',
    'Gol',
    'Assist',
    'MediaVoto',
    'Fantamedia',
    'Gialli',
    'Rossi',
    'Autogol',
    'Parate',
    'RigoriParati',
    'GolSubiti',
    'Bonus',
    'Malus',
    'TitolarePct',
  ];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.name,
        r.role,
        r.clubName,
        r.teamName,
        r.matches,
        r.minutes,
        r.goals,
        r.assists,
        r.avgVote ?? '',
        r.fantamedia ?? '',
        r.yellowCards,
        r.redCards,
        r.ownGoals,
        r.saves,
        r.penaltiesSaved,
        r.goalsConceded,
        r.bonusTotal,
        r.malusTotal,
        `${r.starterPct}%`,
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  downloadTextFile(
    `statistiche_${league.inviteCode.toLowerCase()}.csv`,
    lines.join('\n'),
    'text/csv;charset=utf-8;',
  );
}

export interface LeagueBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  league: League;
  teams: Team[];
  players: Player[];
  matches: Match[];
}

export function exportLeagueBackupJson(
  league: League,
  teams: Team[],
  players: Player[],
  matches: Match[],
): void {
  const payload: LeagueBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    league,
    teams,
    players,
    matches,
  };
  downloadTextFile(
    `backup_${league.inviteCode.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;',
  );
}

export function parseAndValidateBackupJson(rawText: string): LeagueBackupPayload {
  if (rawText.length > 5_000_000) {
    throw new Error('File backup troppo grande (limite 5 MB).');
  }
  const parsed = JSON.parse(rawText) as Partial<LeagueBackupPayload>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.schemaVersion !== 1 ||
    !parsed.league ||
    typeof parsed.league.id !== 'string' ||
    !Array.isArray(parsed.teams) ||
    !Array.isArray(parsed.players) ||
    !Array.isArray(parsed.matches)
  ) {
    throw new Error('Formato backup non valido o incompatibile.');
  }
  return parsed as LeagueBackupPayload;
}
