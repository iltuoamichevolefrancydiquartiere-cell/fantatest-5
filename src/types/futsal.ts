export const GENERATED_IMAGES = {
  heroArena: '/src/assets/images/hero_futsal_indigo_arena_1798813834935.jpg',
  ballSpotlight: '/src/assets/images/ball_futsal_indigo_spotlight_1798813834151.jpg',
  benchTactics: '/src/assets/images/futsal_bench_tactics_1798213415070.jpg',
  wordmark: '/assets/aistudio/fantafutsal_wordmark_viola.png',
  emblem: '/assets/aistudio/vioa_b463a186.png',
  mascot: '/assets/aistudio/vioa_b463a186.png',
} as const;

export enum FutsalRole {
  POR = 'POR',
  ULT = 'ULT',
  LAT = 'LAT',
  PIV = 'PIV',
  UNI = 'UNI',
}

export type SecondaryRole = FutsalRole | 'CEN' | '';

export const SECONDARY_ROLE_LABELS: Record<Exclude<SecondaryRole, ''>, string> = {
  [FutsalRole.POR]: 'Portiere',
  [FutsalRole.ULT]: 'Ultimo',
  [FutsalRole.LAT]: 'Laterale',
  [FutsalRole.PIV]: 'Pivot',
  [FutsalRole.UNI]: 'Universale',
  CEN: 'Centrocampista',
};

export type LeagueMode = 'standard' | 'custom';
export type LeagueDataSource = 'manual' | 'external' | 'import';

export const FUTSAL_CUSTOM_MAX_PARTICIPANTS = 10;
export const FUTSAL_SERIE_A_MAX_PARTICIPANTS = 10;

export type RoleGroupKey = 'goalkeeper' | 'defense' | 'center' | 'attack';

export interface RoleGroupLimitConfig {
  key: RoleGroupKey;
  label: string;
  shortLabel: string;
  roles: FutsalRole[];
  max: number;
}

export const ROLE_GROUP_LIMITS: Record<RoleGroupKey, RoleGroupLimitConfig> = {
  goalkeeper: {
    key: 'goalkeeper',
    label: 'Portieri',
    shortLabel: 'POR',
    roles: [FutsalRole.POR],
    max: 2,
  },
  defense: {
    key: 'defense',
    label: 'Dietro (Ultimi)',
    shortLabel: 'ULT',
    roles: [FutsalRole.ULT],
    max: 3,
  },
  center: {
    key: 'center',
    label: 'Centro (Laterali / Universali)',
    shortLabel: 'LAT/UNI',
    roles: [FutsalRole.LAT, FutsalRole.UNI],
    max: 4,
  },
  attack: {
    key: 'attack',
    label: 'Davanti (Pivot)',
    shortLabel: 'PIV',
    roles: [FutsalRole.PIV],
    max: 3,
  },
};

export const ROLE_GROUP_ORDER: RoleGroupKey[] = ['goalkeeper', 'defense', 'center', 'attack'];

export function getRoleGroup(role: FutsalRole): RoleGroupKey {
  switch (role) {
    case FutsalRole.POR:
      return 'goalkeeper';
    case FutsalRole.ULT:
      return 'defense';
    case FutsalRole.LAT:
    case FutsalRole.UNI:
      return 'center';
    case FutsalRole.PIV:
      return 'attack';
  }
}

export function getRoleGroupCounts(
  roster: Array<Pick<Player, 'role'>>,
): Record<RoleGroupKey, number> {
  const counts: Record<RoleGroupKey, number> = {
    goalkeeper: 0,
    defense: 0,
    center: 0,
    attack: 0,
  };
  for (const p of roster) {
    counts[getRoleGroup(p.role)] += 1;
  }
  return counts;
}

export function checkTeamRoleLimit(
  roster: Array<Pick<Player, 'id' | 'role'>>,
  candidateRole: FutsalRole,
  excludePlayerId?: string,
): { allowed: boolean; group: RoleGroupLimitConfig; current: number; max: number; message: string } {
  const filtered = excludePlayerId ? roster.filter((p) => p.id !== excludePlayerId) : roster;
  const counts = getRoleGroupCounts(filtered);
  const groupKey = getRoleGroup(candidateRole);
  const group = ROLE_GROUP_LIMITS[groupKey];
  const current = counts[groupKey];
  const allowed = current < group.max;
  return {
    allowed,
    group,
    current,
    max: group.max,
    message: allowed
      ? ''
      : `Limite ruolo raggiunto per ${group.label}: massimo ${group.max} giocatori (${current}/${group.max}).`,
  };
}

export function didPerformancePlay(
  perf: Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'> | MatchPerformance | null | undefined,
): boolean {
  if (!perf) return false;
  return Boolean(
    perf.minutesPlayed > 0 ||
      perf.subbedIn ||
      perf.subbedOut ||
      perf.goals > 0 ||
      perf.assists > 0 ||
      perf.saves > 0 ||
      perf.penaltiesSaved > 0 ||
      perf.yellowCards > 0 ||
      perf.doubleYellowRed ||
      perf.redCards > 0 ||
      perf.ownGoals > 0,
  );
}

export interface AutoSubstitutionRecord {
  outPlayerId: string;
  outPlayerName: string;
  outRole: FutsalRole;
  inPlayerId: string;
  inPlayerName: string;
  inRole: FutsalRole;
  exactRoleMatch: boolean;
}

export interface TeamAutoSubResult {
  activePlayerIds: string[];
  absentStarterIds: string[];
  autoSubbedInIds: string[];
  substitutions: AutoSubstitutionRecord[];
  replacedByMap: Record<string, AutoSubstitutionRecord>; // outPlayerId -> record
  replacedForMap: Record<string, AutoSubstitutionRecord>; // inPlayerId -> record
  totalPoints: number;
  averagePoints: number;
  countedCount: number;
}

/**
 * Automatically replaces any starter who did not play with the first bench
 * player (in benchIds order) of the exact same role — or same role group if
 * no exact match played — and computes active team total & average score.
 */
export function resolveTeamAutoSubstitutions(params: {
  starterIds: string[];
  benchIds: string[];
  performances: Array<Pick<MatchPerformance, 'playerId' | 'playerName' | 'role' | 'started' | 'subbedIn' | 'subbedOut' | 'minutesPlayed' | 'goals' | 'assists' | 'saves' | 'penaltiesSaved' | 'yellowCards' | 'doubleYellowRed' | 'redCards' | 'ownGoals'> & { fantasyPoints?: number }>;
  players?: Array<Pick<Player, 'id' | 'firstName' | 'lastName' | 'role'>>;
}): TeamAutoSubResult {
  const perfById = new Map(params.performances.map((p) => [p.playerId, p]));
  const playerById = new Map((params.players ?? []).map((p) => [p.id, p]));

  const cleanStarters = params.starterIds.filter(Boolean);
  const starterSet = new Set(cleanStarters);
  const cleanBench = params.benchIds.filter((id) => Boolean(id) && !starterSet.has(id));

  const getRole = (id: string): FutsalRole =>
    perfById.get(id)?.role ?? playerById.get(id)?.role ?? FutsalRole.UNI;
  const getName = (id: string): string => {
    const perf = perfById.get(id);
    if (perf?.playerName) return perf.playerName;
    const p = playerById.get(id);
    return p ? `${p.firstName} ${p.lastName}`.trim() : 'Giocatore';
  };

  // Fallback: if no explicit starterIds are saved, use performances marked started
  const effectiveStarters =
    cleanStarters.length > 0
      ? cleanStarters
      : params.performances.filter((p) => p.started).map((p) => p.playerId).slice(0, 5);

  const effectiveStarterSet = new Set(effectiveStarters);
  const effectiveBench =
    cleanBench.length > 0
      ? cleanBench
      : params.performances
          .filter((p) => !effectiveStarterSet.has(p.playerId))
          .map((p) => p.playerId);

  const activePlayerIds: string[] = [];
  const absentStarterIds: string[] = [];
  const autoSubbedInIds: string[] = [];
  const usedBenchIds = new Set<string>();
  const substitutions: AutoSubstitutionRecord[] = [];
  const replacedByMap: Record<string, AutoSubstitutionRecord> = {};
  const replacedForMap: Record<string, AutoSubstitutionRecord> = {};

  for (const starterId of effectiveStarters) {
    const starterPerf = perfById.get(starterId);
    if (didPerformancePlay(starterPerf as MatchPerformance | undefined)) {
      activePlayerIds.push(starterId);
      continue;
    }

    absentStarterIds.push(starterId);
    const starterRole = getRole(starterId);
    const starterGroup = getRoleGroup(starterRole);

    // 1. Prefer first unused bench player of the EXACT same role who played
    let replacementId = effectiveBench.find((bid) => {
      if (usedBenchIds.has(bid)) return false;
      if (!didPerformancePlay(perfById.get(bid) as MatchPerformance | undefined)) return false;
      return getRole(bid) === starterRole;
    });
    let exactRoleMatch = Boolean(replacementId);

    // 2. Fallback: first unused bench player in the same role group (e.g. LAT <-> UNI) who played
    if (!replacementId) {
      replacementId = effectiveBench.find((bid) => {
        if (usedBenchIds.has(bid)) return false;
        if (!didPerformancePlay(perfById.get(bid) as MatchPerformance | undefined)) return false;
        return getRoleGroup(getRole(bid)) === starterGroup;
      });
      exactRoleMatch = false;
    }

    if (replacementId) {
      usedBenchIds.add(replacementId);
      autoSubbedInIds.push(replacementId);
      activePlayerIds.push(replacementId);
      const record: AutoSubstitutionRecord = {
        outPlayerId: starterId,
        outPlayerName: getName(starterId),
        outRole: starterRole,
        inPlayerId: replacementId,
        inPlayerName: getName(replacementId),
        inRole: getRole(replacementId),
        exactRoleMatch,
      };
      substitutions.push(record);
      replacedByMap[starterId] = record;
      replacedForMap[replacementId] = record;
    }
  }

  let totalPoints = 0;
  let countedCount = 0;
  for (const pid of activePlayerIds) {
    const perf = perfById.get(pid);
    if (perf && typeof perf.fantasyPoints === 'number') {
      totalPoints += perf.fantasyPoints;
      countedCount += 1;
    }
  }
  const roundedTotal = Math.round(totalPoints * 100) / 100;
  const averagePoints = countedCount > 0 ? Math.round((roundedTotal / countedCount) * 100) / 100 : 0;

  return {
    activePlayerIds,
    absentStarterIds,
    autoSubbedInIds,
    substitutions,
    replacedByMap,
    replacedForMap,
    totalPoints: roundedTotal,
    averagePoints,
    countedCount,
  };
}

export const DATA_SOURCE_LABELS: Record<LeagueDataSource, { label: string; description: string }> = {
  manual: {
    label: 'Manuale (ufficiale lega)',
    description: 'Inserisci tu o il creatore i voti e le statistiche reali della giornata.',
  },
  external: {
    label: 'Fonte esterna (Serie A C5)',
    description: 'Collega un feed API esterno quando disponibile. Nessun voto viene simulato automaticamente.',
  },
  import: {
    label: 'Importazione pagelle',
    description: 'Prepara e inserisci i dati ufficiali provenienti da tabellini o file della lega.',
  },
};

export const FUTSAL_ROLE_LABELS: Record<FutsalRole, string> = {
  [FutsalRole.POR]: 'Portiere',
  [FutsalRole.ULT]: 'Ultimo',
  [FutsalRole.LAT]: 'Laterale',
  [FutsalRole.PIV]: 'Pivot',
  [FutsalRole.UNI]: 'Universale',
};

export const FUTSAL_ROLE_SHORT: Record<FutsalRole, string> = {
  [FutsalRole.POR]: 'POR',
  [FutsalRole.ULT]: 'ULT',
  [FutsalRole.LAT]: 'LAT',
  [FutsalRole.PIV]: 'PIV',
  [FutsalRole.UNI]: 'UNI',
};

export const FUTSAL_ROLE_COLORS: Record<FutsalRole, string> = {
  [FutsalRole.POR]: '#E9B85B',
  [FutsalRole.ULT]: '#8299ED',
  [FutsalRole.LAT]: '#9388F0',
  [FutsalRole.PIV]: '#E66B76',
  [FutsalRole.UNI]: '#55C78A',
};

export type FutsalFormation =
  | '1-2-1'
  | '2-2'
  | '3-1'
  | '1-1-2'
  | '2-1-1'
  | '4-0'
  | 'custom';

export interface FormationTemplate {
  key: FutsalFormation;
  label: string;
  description: string;
  slotLabels: string[];
  slotX: number[]; // 0..100 horizontal (left -> right)
  slotY: number[]; // 0..100 vertical (0 = opponent goal, 100 = own goal)
}

export const FORMATION_ORDER: FutsalFormation[] = [
  '1-2-1',
  '2-2',
  '3-1',
  '1-1-2',
  '2-1-1',
  '4-0',
  'custom',
];

export const FORMATION_TEMPLATES: Record<Exclude<FutsalFormation, 'custom'>, FormationTemplate> = {
  '1-2-1': {
    key: '1-2-1',
    label: '1-2-1 (Rombo)',
    description: 'Classico rombo Futsal con ultimo, due laterali larghi e pivot avanzato.',
    slotLabels: ['POR', 'ULT', 'LAT SX', 'LAT DX', 'PIV'],
    slotX: [50, 50, 18, 82, 50],
    slotY: [88, 67, 46, 46, 20],
  },
  '2-2': {
    key: '2-2',
    label: '2-2 (Quadrato)',
    description: 'Due linee compatte per pressing alto e rotazioni rapide.',
    slotLabels: ['POR', 'ULT SX', 'ULT DX', 'PIV SX', 'PIV DX'],
    slotX: [50, 27, 73, 27, 73],
    slotY: [88, 63, 63, 26, 26],
  },
  '3-1': {
    key: '3-1',
    label: '3-1 (Linea a tre)',
    description: 'Grande solidità difensiva con ultimo, due laterali e pivot puro.',
    slotLabels: ['POR', 'LAT SX', 'ULT', 'LAT DX', 'PIV'],
    slotX: [50, 17, 50, 83, 50],
    slotY: [88, 53, 65, 53, 22],
  },
  '1-1-2': {
    key: '1-1-2',
    label: '1-1-2 (Offensivo)',
    description: 'Ultimo basso, universale in regia e doppia punta alta.',
    slotLabels: ['POR', 'ULT', 'UNI', 'PIV SX', 'PIV DX'],
    slotX: [50, 50, 50, 28, 72],
    slotY: [88, 68, 45, 22, 22],
  },
  '2-1-1': {
    key: '2-1-1',
    label: '2-1-1 (Asimmetrico)',
    description: 'Doppia copertura arretrata, trequartista mobile e pivot di riferimento.',
    slotLabels: ['POR', 'ULT SX', 'ULT DX', 'UNI', 'PIV'],
    slotX: [50, 27, 73, 50, 50],
    slotY: [88, 65, 65, 42, 19],
  },
  '4-0': {
    key: '4-0',
    label: '4-0 (Movimento)',
    description: 'Tutti i quattro di movimento sulla stessa linea: ammette fino a 4 laterali o universali.',
    slotLabels: ['POR', 'LAT 1', 'LAT 2', 'LAT 3', 'LAT 4'],
    slotX: [50, 15, 38, 62, 85],
    slotY: [88, 47, 54, 54, 47],
  },
};

const MATCH_HALF_COORDS: Record<
  Exclude<FutsalFormation, 'custom'>,
  Array<[number, number]>
> = {
  '1-2-1': [
    [50, 9.5],
    [50, 21.5],
    [20, 31.5],
    [80, 31.5],
    [50, 41],
  ],
  '2-2': [
    [50, 9.5],
    [28, 24],
    [72, 24],
    [28, 39.5],
    [72, 39.5],
  ],
  '3-1': [
    [50, 9.5],
    [19, 28.5],
    [50, 21],
    [81, 28.5],
    [50, 40.5],
  ],
  '1-1-2': [
    [50, 9.5],
    [50, 21],
    [50, 31],
    [28, 41],
    [72, 41],
  ],
  '2-1-1': [
    [50, 9.5],
    [28, 22],
    [72, 22],
    [50, 32],
    [50, 41.5],
  ],
  '4-0': [
    [50, 9.5],
    [16, 30.5],
    [38.5, 24],
    [61.5, 24],
    [84, 30.5],
  ],
};

export function getMatchHalfPitchCoords(
  formation: FutsalFormation,
  slotIndex: number,
  customSlotX: number[] | undefined,
  customSlotY: number[] | undefined,
  isHome: boolean,
): { x: number; y: number } {
  let homeX: number;
  let homeY: number;

  if (formation !== 'custom') {
    const preset = MATCH_HALF_COORDS[formation][slotIndex] ?? [50, 28];
    homeX = preset[0];
    homeY = preset[1];
  } else {
    const rx = customSlotX && customSlotX.length === 5 ? customSlotX[slotIndex] : 50;
    const ry = customSlotY && customSlotY.length === 5 ? customSlotY[slotIndex] : 50;
    homeX = Math.max(15, Math.min(85, rx ?? 50));
    const normY = Math.max(14, Math.min(92, ry ?? 50));
    const ratioFromOwnGoal = (92 - normY) / 78;
    homeY = 9.5 + ratioFromOwnGoal * 32.5;
  }

  return {
    x: isHome ? homeX : 100 - homeX,
    y: isHome ? homeY : 100 - homeY,
  };
}

export function getFormationSlotAllowedRoles(
  formation: FutsalFormation,
  slotIndex: number,
): FutsalRole[] | null {
  if (formation === 'custom') return null; // Custom allows full freedom
  if (slotIndex === 0) return [FutsalRole.POR]; // Fixed goalkeeper in predefined formations
  const tpl = FORMATION_TEMPLATES[formation];
  const label = (tpl.slotLabels[slotIndex] || '').toUpperCase();
  if (label.startsWith('ULT')) return [FutsalRole.ULT, FutsalRole.UNI];
  if (label.startsWith('LAT')) return [FutsalRole.LAT, FutsalRole.UNI];
  if (label.startsWith('PIV')) return [FutsalRole.PIV, FutsalRole.UNI];
  if (label.startsWith('UNI')) return [FutsalRole.UNI, FutsalRole.LAT, FutsalRole.ULT, FutsalRole.PIV];
  return [FutsalRole.ULT, FutsalRole.LAT, FutsalRole.PIV, FutsalRole.UNI];
}

function getSlotPrimaryRole(formation: Exclude<FutsalFormation, 'custom'>, slotIndex: number): FutsalRole {
  if (slotIndex === 0) return FutsalRole.POR;
  const label = (FORMATION_TEMPLATES[formation].slotLabels[slotIndex] || '').toUpperCase();
  if (label.startsWith('ULT')) return FutsalRole.ULT;
  if (label.startsWith('LAT')) return FutsalRole.LAT;
  if (label.startsWith('PIV')) return FutsalRole.PIV;
  if (label.startsWith('UNI')) return FutsalRole.UNI;
  return FutsalRole.UNI;
}

export function canPlayerFillSlot(
  player: Pick<Player, 'role' | 'secondaryRole'>,
  formation: FutsalFormation,
  slotIndex: number,
): boolean {
  const allowed = getFormationSlotAllowedRoles(formation, slotIndex);
  if (!allowed) return true;
  if (allowed.includes(player.role)) return true;
  if (player.secondaryRole && player.secondaryRole !== 'CEN' && allowed.includes(player.secondaryRole)) {
    return true;
  }
  return false;
}

/**
 * Deterministically maps up to 5 starter IDs onto the 5 formation slots
 * so goalkeepers stay in goal (slot 0), laterali on the wings, ultimo in defense,
 * and pivot up front.
 */
export function alignStartersToFormation(
  formation: FutsalFormation,
  rawStarterIds: string[],
  players: Array<Pick<Player, 'id' | 'role' | 'secondaryRole'>>,
): string[] {
  if (formation === 'custom') {
    const out = rawStarterIds.slice(0, 5);
    while (out.length < 5) out.push('');
    return out;
  }

  const seen = new Set<string>();
  const uniqueIds: string[] = [];
  for (const id of rawStarterIds) {
    if (id && !seen.has(id) && uniqueIds.length < 5) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  const playerById = new Map(players.map((p) => [p.id, p]));
  const result: string[] = ['', '', '', '', ''];
  const assigned = new Set<string>();

  // Pass 1: exact primary role match (POR -> slot 0, ULT -> ULT, LAT -> LAT, PIV -> PIV, UNI -> UNI)
  for (let slot = 0; slot < 5; slot += 1) {
    const targetRole = getSlotPrimaryRole(formation, slot);
    const matchId = uniqueIds.find((id) => {
      if (assigned.has(id)) return false;
      const p = playerById.get(id);
      return p?.role === targetRole;
    });
    if (matchId) {
      result[slot] = matchId;
      assigned.add(matchId);
    }
  }

  // Pass 2: compatible role / secondaryRole match (never put a POR in an outfield slot)
  for (let slot = 0; slot < 5; slot += 1) {
    if (result[slot]) continue;
    const matchId = uniqueIds.find((id) => {
      if (assigned.has(id)) return false;
      const p = playerById.get(id);
      if (!p) return false;
      if (slot !== 0 && p.role === FutsalRole.POR) return false;
      return canPlayerFillSlot(p, formation, slot);
    });
    if (matchId) {
      result[slot] = matchId;
      assigned.add(matchId);
    }
  }

  // Pass 3: remaining players into empty outfield slots first (never push outfielder into GK if an outfield slot is free)
  const outfieldOrder = [1, 2, 3, 4, 0];
  for (const id of uniqueIds) {
    if (assigned.has(id)) continue;
    const p = playerById.get(id);
    const preferredOrder = p?.role === FutsalRole.POR ? [0, 1, 2, 3, 4] : outfieldOrder;
    const freeSlot = preferredOrder.find((s) => !result[s]);
    if (freeSlot !== undefined) {
      result[freeSlot] = id;
      assigned.add(id);
    }
  }

  return result;
}

export interface ScoringRules {
  goal: number;
  assist: number;
  cleanSheetGK: number;
  cleanSheetTeam: number;
  save: number;
  penaltySaved: number;
  yellowCard: number;
  doubleYellowRed: number;
  redCard: number;
  ownGoal: number;
  goalConcededGK: number;
  mvpBonus: number;
  captainMultiplier: number;
  // Optional CUSTOM-only scoring fields (never break STANDARD docs)
  baseVote?: number;
  penaltyMissed?: number;
  winningGoal?: number;
  drawGoal?: number;
  foulNormal?: number;
  foulNoCard?: number;
  foulFreeKick?: number;
  derbyHomeBonus?: number;
}

export interface CustomLeagueSettings {
  useBaseVoteSix: boolean;
  enableProgressiveGoals: boolean;
  enableSavesBonus: boolean;
  enableCaptain: boolean;
  enableViceCaptain: boolean;
  enableMvp: boolean;
  enableWinningGoal: boolean;
  enableDrawGoal: boolean;
  enableDerby: boolean;
  enableFouls: boolean;
}

export const DEFAULT_CUSTOM_SETTINGS: CustomLeagueSettings = {
  useBaseVoteSix: true,
  enableProgressiveGoals: true,
  enableSavesBonus: true,
  enableCaptain: true,
  enableViceCaptain: true,
  enableMvp: true,
  enableWinningGoal: true,
  enableDrawGoal: true,
  enableDerby: true,
  enableFouls: true,
};

export const DEFAULT_SCORING_RULES: ScoringRules = {
  goal: 3,
  assist: 1,
  cleanSheetGK: 2,
  cleanSheetTeam: 0,
  save: 0.5,
  penaltySaved: 3,
  yellowCard: -0.5,
  doubleYellowRed: -1.5,
  redCard: -2,
  ownGoal: -2,
  goalConcededGK: -1,
  mvpBonus: 2,
  captainMultiplier: 1.5,
};

export const DEFAULT_CUSTOM_SCORING_RULES: ScoringRules = {
  ...DEFAULT_SCORING_RULES,
  baseVote: 6,
  penaltyMissed: -3,
  winningGoal: 1,
  drawGoal: 0.5,
  foulNormal: -0.2,
  foulNoCard: -0.1,
  foulFreeKick: -0.5,
  derbyHomeBonus: 0.5,
};

export function getProgressiveGoalValue(goalNumber: number): number {
  const n = Math.max(1, Math.round(goalNumber));
  return 30 + (n - 1) * 6;
}

export function getProgressiveGoalSequence(count = 6): Array<{ goalNumber: number; quota: number }> {
  return Array.from({ length: count }, (_, idx) => ({
    goalNumber: idx + 1,
    quota: getProgressiveGoalValue(idx + 1),
  }));
}

export interface League {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  logoKey: string;
  inviteCode: string;
  maxParticipants: number;
  initialCredits: number;
  benchSize: number;
  halfDurationMinutes: number;
  doubleRoundRobin: boolean;
  scoringRules: ScoringRules;
  ownerId: string;
  memberUids: string[];
  mode?: LeagueMode;
  dataSource?: LeagueDataSource;
  customSettings?: CustomLeagueSettings;
  advancedConfig?: {
    keeperMode?: 'none' | 'keeper' | 'dynasty';
    maxKeepers?: number;
    faabEnabled?: boolean;
    faabBudget?: number;
    requireTradeApproval?: boolean;
    transferWindowOpen?: boolean;
    banterEnabled?: boolean;
    draftOrder?: string[];
  };
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function isCustomLeague(league?: Pick<League, 'mode'> | null): boolean {
  return league?.mode === 'custom';
}

export function resolveCustomSettings(league?: Pick<League, 'customSettings'> | null): CustomLeagueSettings {
  return {
    ...DEFAULT_CUSTOM_SETTINGS,
    ...(league?.customSettings ?? {}),
  };
}

export type LeagueMemberRole = 'president' | 'admin' | 'manager';

export interface MemberPermissions {
  canEditScores?: boolean;
  canManageMarket?: boolean;
  canApproveTrades?: boolean;
  canManageCompetitions?: boolean;
  canManageMembers?: boolean;
  canPostNotices?: boolean;
}

export interface LeagueMember {
  uid: string;
  displayName: string;
  role: LeagueMemberRole;
  inviteCode: string;
  teamId: string;
  permissions?: MemberPermissions;
  joinedAt?: unknown;
}

export interface Team {
  id: string;
  leagueId: string;
  ownerId: string;
  name: string;
  shortName: string;
  crestKey: string;
  primaryColor: string;
  secondaryColor: string;
  credits: number;
  formation: FutsalFormation;
  starterIds: string[];
  benchIds: string[];
  captainId: string;
  viceCaptainId?: string;
  coCoachEmails?: string[];
  coCoachUids?: string[];
  slotX: number[];
  slotY: number[];
  kit?: TeamKit;
  faabCredits?: number;
  keeperPlayerIds?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlayerStats {
  matches: number;
  goals: number;
  assists: number;
  saves: number;
  penaltiesSaved: number;
  cleanSheets: number;
  goalsConceded: number;
  yellowCards: number;
  redCards: number;
  ownGoals: number;
  mvps: number;
  fantasyPoints: number;
}

export const EMPTY_PLAYER_STATS: PlayerStats = {
  matches: 0,
  goals: 0,
  assists: 0,
  saves: 0,
  penaltiesSaved: 0,
  cleanSheets: 0,
  goalsConceded: 0,
  yellowCards: 0,
  redCards: 0,
  ownGoals: 0,
  mvps: 0,
  fantasyPoints: 0,
};

export interface PlayerAttributes {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  stamina: number;
}

export interface Player {
  id: string;
  leagueId: string;
  createdBy: string;
  firstName: string;
  lastName: string;
  age: number;
  role: FutsalRole;
  secondaryRole?: SecondaryRole;
  nationality: string;
  clubName: string;
  teamId: string;
  value: number;
  overall: number;
  shirtNumber: number;
  photoUrl: string;
  avatarAccent: string;
  stats: PlayerStats;
  attributes: PlayerAttributes;
  injury?: PlayerInjury | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transfer {
  id: string;
  leagueId: string;
  playerId: string;
  playerName: string;
  type: 'buy' | 'sell' | 'transfer';
  fromTeamId: string;
  fromTeamName: string;
  toTeamId: string;
  toTeamName: string;
  amount: number;
  note: string;
  executedBy: string;
  createdAt?: unknown;
}

export type AuctionStatus = 'open' | 'paused' | 'closed' | 'cancelled';

export interface Auction {
  id: string;
  leagueId: string;
  playerId: string;
  playerName: string;
  playerRole: FutsalRole;
  playerClub: string;
  playerOverall: number;
  basePrice: number;
  minIncrement: number;
  currentBid: number;
  highestBidderTeamId: string;
  highestBidderTeamName: string;
  highestBidderUid: string;
  bidCount: number;
  status: AuctionStatus;
  endsAtMs: number;
  pausedRemainingMs?: number;
  note: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuctionBid {
  id: string;
  auctionId: string;
  teamId: string;
  teamName: string;
  bidderUid: string;
  amount: number;
  createdAt?: unknown;
}

export type SealedRoundStatus = 'draft' | 'open' | 'resolving' | 'closed' | 'cancelled';

export interface SealedRound {
  id: string;
  leagueId: string;
  title: string;
  note: string;
  status: SealedRoundStatus;
  endsAtMs: number;
  openedAtMs: number;
  closedAtMs: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SealedEnvelopeStatus = 'pending' | 'won' | 'lost' | 'tie_lost' | 'unassigned';

export interface SealedEnvelope {
  id: string;
  leagueId: string;
  roundId: string;
  teamId: string;
  teamName: string;
  ownerUid: string;
  playerId: string;
  playerName: string;
  playerRole: FutsalRole;
  playerClub: string;
  playerOverall: number;
  amount: number;
  note: string;
  status: SealedEnvelopeStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SealedResultOutcome = 'assigned' | 'unassigned';
export type SealedTieResolution = '' | 'admin' | 'random' | 'unassigned';

export interface SealedResult {
  id: string;
  leagueId: string;
  roundId: string;
  playerId: string;
  playerName: string;
  playerRole: FutsalRole;
  playerClub: string;
  playerOverall: number;
  outcome: SealedResultOutcome;
  winnerTeamId: string;
  winnerTeamName: string;
  winningAmount: number;
  wasTie: boolean;
  tieResolution: SealedTieResolution;
  totalOffers: number;
  note: string;
  createdAt?: unknown;
}

export interface Match {
  id: string;
  leagueId: string;
  matchday: number;
  leg: 'andata' | 'ritorno';
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  status: 'scheduled' | 'played';
  halfDurationMinutes: number;
  homeGoals: number;
  awayGoals: number;
  homeFantasyPoints: number;
  awayFantasyPoints: number;
  mvpPlayerId: string;
  mvpPlayerName: string;
  isDerby?: boolean;
  competitionId?: string;
  stageLabel?: string;
  postponed?: boolean;
  postponedReason?: string;
  notes: string;
  playedAt: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchPerformance {
  playerId: string;
  playerName: string;
  teamId: string;
  role: FutsalRole;
  started: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  minutesPlayed: number;
  goals: number;
  assists: number;
  saves: number;
  penaltiesSaved: number;
  cleanSheet: boolean;
  goalsConceded: number;
  yellowCards: number;
  doubleYellowRed: boolean;
  redCards: number;
  ownGoals: number;
  isMvp: boolean;
  isCaptain: boolean;
  isViceCaptain?: boolean;
  isWinningGoal?: boolean;
  isDrawGoal?: boolean;
  penaltyMissed?: number;
  foulsNormal?: number;
  foulsNoCard?: number;
  foulsFreeKick?: number;
  baseVote?: number;
  fantasyPoints: number;
  updatedAt?: unknown;
}

export interface MatchEvent {
  id: string;
  minute: number;
  half: 1 | 2;
  type:
    | 'goal'
    | 'assist'
    | 'save'
    | 'yellow'
    | 'red'
    | 'sub'
    | 'own_goal'
    | 'penalty_saved'
    | 'penalty'
    | 'free_kick'
    | 'injury';
  teamId: string;
  playerId: string;
  playerName: string;
  secondaryPlayerId: string;
  secondaryPlayerName: string;
  createdAt?: unknown;
}

export type LeagueNotificationType =
  | 'goal'
  | 'assist'
  | 'goal_conceded'
  | 'red'
  | 'yellow'
  | 'injury';

export interface LeagueNotification {
  id: string;
  leagueId: string;
  matchId: string;
  type: LeagueNotificationType;
  title: string;
  body: string;
  teamId: string;
  playerName: string;
  minute: number;
  createdBy: string;
  createdAt?: unknown;
}

export interface StandingRow {
  team: Team;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  fantasyPoints: number;
  cleanSheets: number;
}

export type AppView =
  | 'dashboard'
  | 'leagues'
  | 'players'
  | 'teams'
  | 'infirmary'
  | 'market'
  | 'sealed'
  | 'championship'
  | 'livecenter'
  | 'pressroom'
  | 'social'
  | 'stats'
  | 'hof'
  | 'assistant'
  | 'admin'
  | 'scoring'
  | 'settings'
  | 'bugs';

export const CREST_PRESETS = [
  { key: 'shield', label: 'Scudo Classico' },
  { key: 'diamond', label: 'Diamante Futsal' },
  { key: 'hex', label: 'Esagono Arena' },
  { key: 'banner', label: 'Stendardo' },
  { key: 'circle', label: 'Cerchio Pro' },
  { key: 'crown', label: 'Corona' },
  { key: 'bolt', label: 'Folgore' },
  { key: 'pentagon', label: 'Pentagono' },
] as const;

export const COLOR_SWATCHES = [
  '#2563EB',
  '#3B82F6',
  '#06B6D4',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#F8FAFC',
  '#6366F1',
] as const;

export function makeId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36).slice(-5);
  return `${prefix}_${time}_${random}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `F5-${part}`;
}

export function isValidHex(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color);
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function calculatePerformancePoints(
  perf: Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'>,
  rules: ScoringRules,
  teamConcededZero: boolean,
): number {
  let pts = 0;
  pts += perf.goals * rules.goal;
  pts += perf.assists * rules.assist;
  pts += perf.saves * rules.save;
  pts += perf.penaltiesSaved * rules.penaltySaved;
  if (perf.role === FutsalRole.POR) {
    if (perf.cleanSheet) pts += rules.cleanSheetGK;
    pts += perf.goalsConceded * rules.goalConcededGK;
  }
  pts += perf.yellowCards * rules.yellowCard;
  if (perf.doubleYellowRed) {
    pts += rules.doubleYellowRed;
  } else {
    pts += perf.redCards * rules.redCard;
  }
  pts += perf.ownGoals * rules.ownGoal;
  if (perf.isMvp) pts += rules.mvpBonus;

  if (perf.isCaptain) {
    pts = pts * rules.captainMultiplier;
  }

  return Math.round(pts * 100) / 100;
}

export function calculateCustomPerformancePoints(
  perf: Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'>,
  rules: ScoringRules,
  settings: CustomLeagueSettings,
  options?: { isHomeTeam?: boolean; isDerby?: boolean },
): { total: number; baseVote: number; bonusTotal: number; derbyBonus: number } {
  const baseVote = settings.useBaseVoteSix ? (perf.baseVote ?? rules.baseVote ?? 6) : 0;
  let bonus = 0;

  bonus += perf.goals * rules.goal;
  bonus += perf.assists * rules.assist;
  if (settings.enableSavesBonus) {
    bonus += perf.saves * rules.save;
  }
  bonus += perf.penaltiesSaved * rules.penaltySaved;
  if (perf.role === FutsalRole.POR) {
    if (perf.cleanSheet) bonus += rules.cleanSheetGK;
    bonus += perf.goalsConceded * rules.goalConcededGK;
  }
  bonus += perf.yellowCards * rules.yellowCard;
  if (perf.doubleYellowRed) {
    bonus += rules.doubleYellowRed;
  } else {
    bonus += perf.redCards * rules.redCard;
  }
  bonus += perf.ownGoals * rules.ownGoal;
  bonus += (perf.penaltyMissed ?? 0) * (rules.penaltyMissed ?? -3);

  if (settings.enableWinningGoal && perf.isWinningGoal) {
    bonus += rules.winningGoal ?? 1;
  }
  if (settings.enableDrawGoal && perf.isDrawGoal) {
    bonus += rules.drawGoal ?? 0.5;
  }
  if (settings.enableFouls) {
    bonus += (perf.foulsNormal ?? 0) * (rules.foulNormal ?? -0.2);
    bonus += (perf.foulsNoCard ?? 0) * (rules.foulNoCard ?? -0.1);
    bonus += (perf.foulsFreeKick ?? 0) * (rules.foulFreeKick ?? -0.5);
  }
  if (settings.enableMvp && perf.isMvp) {
    bonus += rules.mvpBonus;
  }

  let total = baseVote + bonus;

  if (settings.enableCaptain && perf.isCaptain && rules.captainMultiplier > 1) {
    total = total * rules.captainMultiplier;
  }

  const derbyBonus =
    settings.enableDerby && options?.isDerby && options?.isHomeTeam
      ? (rules.derbyHomeBonus ?? 0.5)
      : 0;
  total += derbyBonus;

  return {
    total: Math.round(total * 100) / 100,
    baseVote: Math.round(baseVote * 100) / 100,
    bonusTotal: Math.round(bonus * 100) / 100,
    derbyBonus,
  };
}

export function computeStandings(teams: Team[], matches: Match[]): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const team of teams) {
    map.set(team.id, {
      team,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      fantasyPoints: 0,
      cleanSheets: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== 'played') continue;
    const home = map.get(m.homeTeamId);
    const away = map.get(m.awayTeamId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += m.homeGoals;
    home.goalsAgainst += m.awayGoals;
    away.goalsFor += m.awayGoals;
    away.goalsAgainst += m.homeGoals;
    home.fantasyPoints += m.homeFantasyPoints;
    away.fantasyPoints += m.awayFantasyPoints;

    if (m.awayGoals === 0) home.cleanSheets += 1;
    if (m.homeGoals === 0) away.cleanSheets += 1;

    if (m.homeGoals > m.awayGoals) {
      home.wins += 1;
      home.points += 3;
      away.losses += 1;
    } else if (m.awayGoals > m.homeGoals) {
      away.wins += 1;
      away.points += 3;
      home.losses += 1;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    goalDiff: r.goalsFor - r.goalsAgainst,
    fantasyPoints: Math.round(r.fantasyPoints * 100) / 100,
  }));

  return rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (b.fantasyPoints !== a.fantasyPoints) return b.fantasyPoints - a.fantasyPoints;
    return a.team.name.localeCompare(b.team.name);
  });
}

export interface GeneratedFixture {
  matchday: number;
  leg: 'andata' | 'ritorno';
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
}

export function generateRoundRobinSchedule(
  teams: Team[],
  doubleRoundRobin: boolean,
): GeneratedFixture[] {
  if (teams.length < 2) return [];
  const pool: (Team | null)[] = [...teams];
  if (pool.length % 2 === 1) {
    pool.push(null); // bye
  }
  const n = pool.length;
  const rounds = n - 1;
  const half = n / 2;
  const fixtures: GeneratedFixture[] = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const a = pool[i];
      const b = pool[n - 1 - i];
      if (!a || !b) continue;
      const flip = r % 2 === 1 && i === 0;
      fixtures.push({
        matchday: r + 1,
        leg: 'andata',
        homeTeamId: flip ? b.id : a.id,
        homeTeamName: flip ? b.name : a.name,
        awayTeamId: flip ? a.id : b.id,
        awayTeamName: flip ? a.name : b.name,
      });
    }
    // Rotate keeping first element fixed
    const last = pool.pop()!;
    pool.splice(1, 0, last);
  }

  if (doubleRoundRobin) {
    const returnFixtures = fixtures.map((f) => ({
      matchday: f.matchday + rounds,
      leg: 'ritorno' as const,
      homeTeamId: f.awayTeamId,
      homeTeamName: f.awayTeamName,
      awayTeamId: f.homeTeamId,
      awayTeamName: f.homeTeamName,
    }));
    fixtures.push(...returnFixtures);
  }

  return fixtures;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
    }
  }
  return '—';
}

// ---------------------------------------------------------------------------
// Maglie da gioco del club & Template Storici (RGB personalizzabili)
// ---------------------------------------------------------------------------
export type KitPattern =
  | 'solid'
  | 'stripes'
  | 'stripes_wide'
  | 'hoops'
  | 'halves'
  | 'sash'
  | 'chevron'
  | 'cross'
  | 'band_horizontal'
  | 'vertical_center'
  | 'pinstripes'
  | 'gradient'
  | 'dragon'
  | 'checkers';

export type KitCollar = 'round' | 'vneck' | 'polo';

export interface TeamKit {
  templateId: string;
  pattern: KitPattern;
  collar: KitCollar;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  numberColor: string;
  shirtNumber: number;
}

export interface HistoricKitTemplate {
  id: string;
  name: string;
  subtitle: string;
  kit: TeamKit;
}

export const KIT_PATTERN_LABELS: Record<KitPattern, string> = {
  solid: 'Tinta unita',
  stripes: 'Strisce verticali',
  stripes_wide: 'Strisce larghe',
  hoops: 'Righe orizzontali',
  halves: 'Metà e metà',
  sash: 'Banda diagonale',
  chevron: 'Banda a V',
  cross: 'Croce centrale',
  band_horizontal: 'Fascia sul petto',
  vertical_center: 'Palo centrale',
  pinstripes: 'Gessata sottile',
  gradient: 'Sfumatura',
  dragon: 'Trama geometrica',
  checkers: 'Scacchi',
};

export const KIT_COLLAR_LABELS: Record<KitCollar, string> = {
  round: 'Girocollo',
  vneck: 'Scollo a V',
  polo: 'Colletto polo',
};

export const HISTORIC_KIT_TEMPLATES: HistoricKitTemplate[] = [
  {
    id: 'milan-2007',
    name: 'MILAN 2007',
    subtitle: 'Rossonera classica',
    kit: {
      templateId: 'milan-2007',
      pattern: 'stripes',
      collar: 'vneck',
      primaryColor: '#C8102E',
      secondaryColor: '#111111',
      accentColor: '#FFFFFF',
      numberColor: '#FFFFFF',
      shirtNumber: 22,
    },
  },
  {
    id: 'juve-2016',
    name: 'JUVE 2016',
    subtitle: 'Bianconera strisce larghe',
    kit: {
      templateId: 'juve-2016',
      pattern: 'stripes_wide',
      collar: 'vneck',
      primaryColor: '#FFFFFF',
      secondaryColor: '#111111',
      accentColor: '#D4AF37',
      numberColor: '#D4AF37',
      shirtNumber: 10,
    },
  },
  {
    id: 'inter-2010',
    name: 'INTER 2010',
    subtitle: 'Nerazzurra triplete',
    kit: {
      templateId: 'inter-2010',
      pattern: 'stripes',
      collar: 'polo',
      primaryColor: '#003399',
      secondaryColor: '#111111',
      accentColor: '#D4AF37',
      numberColor: '#FFFFFF',
      shirtNumber: 22,
    },
  },
  {
    id: 'barca-2009',
    name: 'BARÇA 2009',
    subtitle: 'Blaugrana a metà',
    kit: {
      templateId: 'barca-2009',
      pattern: 'halves',
      collar: 'round',
      primaryColor: '#004D98',
      secondaryColor: '#A50044',
      accentColor: '#EDBB00',
      numberColor: '#EDBB00',
      shirtNumber: 10,
    },
  },
  {
    id: 'real-2014',
    name: 'REAL 2014',
    subtitle: 'Blanca con oro',
    kit: {
      templateId: 'real-2014',
      pattern: 'pinstripes',
      collar: 'polo',
      primaryColor: '#FFFFFF',
      secondaryColor: '#E5ECF4',
      accentColor: '#D4AF37',
      numberColor: '#1E293B',
      shirtNumber: 7,
    },
  },
  {
    id: 'napoli-1987',
    name: 'NAPOLI 1987',
    subtitle: 'Azzurro polo bianco',
    kit: {
      templateId: 'napoli-1987',
      pattern: 'solid',
      collar: 'polo',
      primaryColor: '#12A0D7',
      secondaryColor: '#0D86B8',
      accentColor: '#FFFFFF',
      numberColor: '#FFFFFF',
      shirtNumber: 10,
    },
  },
  {
    id: 'roma-2001',
    name: 'ROMA 2001',
    subtitle: 'Giallorossa scudetto',
    kit: {
      templateId: 'roma-2001',
      pattern: 'solid',
      collar: 'round',
      primaryColor: '#8E1F2F',
      secondaryColor: '#761826',
      accentColor: '#F0BC42',
      numberColor: '#FFFFFF',
      shirtNumber: 10,
    },
  },
  {
    id: 'lazio-2000',
    name: 'LAZIO 2000',
    subtitle: 'Celeste fascia bianca',
    kit: {
      templateId: 'lazio-2000',
      pattern: 'band_horizontal',
      collar: 'polo',
      primaryColor: '#7DD3FC',
      secondaryColor: '#FFFFFF',
      accentColor: '#0B3B8C',
      numberColor: '#0B3B8C',
      shirtNumber: 9,
    },
  },
  {
    id: 'ajax-1995',
    name: 'AJAX 1995',
    subtitle: 'Palo centrale rosso',
    kit: {
      templateId: 'ajax-1995',
      pattern: 'vertical_center',
      collar: 'vneck',
      primaryColor: '#FFFFFF',
      secondaryColor: '#D2122E',
      accentColor: '#D2122E',
      numberColor: '#111111',
      shirtNumber: 10,
    },
  },
  {
    id: 'argentina-1986',
    name: 'ARGENTINA 1986',
    subtitle: 'Albiceleste classica',
    kit: {
      templateId: 'argentina-1986',
      pattern: 'stripes',
      collar: 'vneck',
      primaryColor: '#74ACDF',
      secondaryColor: '#FFFFFF',
      accentColor: '#0B2F6B',
      numberColor: '#111111',
      shirtNumber: 10,
    },
  },
  {
    id: 'brasile-2002',
    name: 'BRASILE 2002',
    subtitle: 'Seleção verdeoro',
    kit: {
      templateId: 'brasile-2002',
      pattern: 'solid',
      collar: 'vneck',
      primaryColor: '#FDE100',
      secondaryColor: '#ECCB00',
      accentColor: '#009B3A',
      numberColor: '#009B3A',
      shirtNumber: 9,
    },
  },
  {
    id: 'boca-2003',
    name: 'BOCA 2003',
    subtitle: 'Blu e fascia oro',
    kit: {
      templateId: 'boca-2003',
      pattern: 'band_horizontal',
      collar: 'round',
      primaryColor: '#003DA5',
      secondaryColor: '#FCD116',
      accentColor: '#FCD116',
      numberColor: '#FFFFFF',
      shirtNumber: 10,
    },
  },
  {
    id: 'croazia-2018',
    name: 'CROAZIA 2018',
    subtitle: 'Scacchi biancorossi',
    kit: {
      templateId: 'croazia-2018',
      pattern: 'checkers',
      collar: 'round',
      primaryColor: '#FFFFFF',
      secondaryColor: '#E30613',
      accentColor: '#0057B8',
      numberColor: '#0057B8',
      shirtNumber: 10,
    },
  },
  {
    id: 'italia-2006',
    name: 'ITALIA 2006',
    subtitle: 'Azzurro mondiale',
    kit: {
      templateId: 'italia-2006',
      pattern: 'gradient',
      collar: 'round',
      primaryColor: '#0066B2',
      secondaryColor: '#083D77',
      accentColor: '#D4AF37',
      numberColor: '#FFFFFF',
      shirtNumber: 10,
    },
  },
  {
    id: 'francia-1998',
    name: 'FRANCIA 1998',
    subtitle: 'Blu royal con banda',
    kit: {
      templateId: 'francia-1998',
      pattern: 'band_horizontal',
      collar: 'polo',
      primaryColor: '#0B3B8C',
      secondaryColor: '#E11D48',
      accentColor: '#FFFFFF',
      numberColor: '#FFFFFF',
      shirtNumber: 10,
    },
  },
  {
    id: 'olanda-1988',
    name: 'OLANDA 1988',
    subtitle: 'Oranje geometrica',
    kit: {
      templateId: 'olanda-1988',
      pattern: 'dragon',
      collar: 'vneck',
      primaryColor: '#F36C21',
      secondaryColor: '#C94E0C',
      accentColor: '#FFFFFF',
      numberColor: '#FFFFFF',
      shirtNumber: 12,
    },
  },
  {
    id: 'sampdoria-1991',
    name: 'SAMPDORIA 1991',
    subtitle: 'Blucerchiata iconica',
    kit: {
      templateId: 'sampdoria-1991',
      pattern: 'band_horizontal',
      collar: 'round',
      primaryColor: '#005AA7',
      secondaryColor: '#FFFFFF',
      accentColor: '#E30613',
      numberColor: '#FFFFFF',
      shirtNumber: 9,
    },
  },
  {
    id: 'river-plate',
    name: 'RIVER BANDA',
    subtitle: 'Banda diagonale rossa',
    kit: {
      templateId: 'river-plate',
      pattern: 'sash',
      collar: 'vneck',
      primaryColor: '#FFFFFF',
      secondaryColor: '#D91E2A',
      accentColor: '#111111',
      numberColor: '#111111',
      shirtNumber: 9,
    },
  },
];

export function createDefaultTeamKit(primaryColor = '#0EA5E9', secondaryColor = '#FFFFFF'): TeamKit {
  const safePrimary = isValidHex(primaryColor) ? primaryColor.toUpperCase() : '#0EA5E9';
  const safeSecondary = isValidHex(secondaryColor) ? secondaryColor.toUpperCase() : '#FFFFFF';
  return {
    templateId: 'custom',
    pattern: 'stripes',
    collar: 'vneck',
    primaryColor: safePrimary,
    secondaryColor: safeSecondary,
    accentColor: '#0B3B8C',
    numberColor: safeSecondary,
    shirtNumber: 10,
  };
}

export function resolveTeamKit(team?: Pick<Team, 'primaryColor' | 'secondaryColor' | 'kit'> | null): TeamKit {
  if (team?.kit) {
    return team.kit;
  }
  return createDefaultTeamKit(team?.primaryColor, team?.secondaryColor);
}

// ---------------------------------------------------------------------------
// Infermeria & Infortuni Giocatori
// ---------------------------------------------------------------------------
export type InjuryStatus = 'infortunato' | 'in_dubbio' | 'recupero';
export type InjurySeverity = 'lieve' | 'media' | 'grave';

export interface PlayerInjury {
  status: InjuryStatus;
  severity: InjurySeverity;
  type: string;
  expectedReturn: string;
  notes: string;
  reportedAt: string;
  reportedBy: string;
}

export const INJURY_STATUS_LABELS: Record<InjuryStatus, string> = {
  infortunato: 'Infortunato',
  in_dubbio: 'In dubbio',
  recupero: 'In recupero',
};

export const INJURY_SEVERITY_LABELS: Record<InjurySeverity, string> = {
  lieve: 'Lieve',
  media: 'Media',
  grave: 'Grave',
};

export const COMMON_INJURY_TYPES = [
  'Distorsione caviglia',
  'Stiramento flessore',
  'Contusione ginocchio',
  'Affaticamento muscolare',
  'Lesione legamento',
  'Trauma mano / polso',
  'Botta alla caviglia',
  'Contrattura polpaccio',
] as const;

export const COMMON_RETURN_WINDOWS = [
  '1 giornata',
  '2 giornate',
  '3 giornate',
  '1 mese',
  'Da valutare',
] as const;


