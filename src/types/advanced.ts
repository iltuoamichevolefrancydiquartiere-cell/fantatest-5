import { FutsalRole, StandingRow } from './futsal';

// ---------------------------------------------------------------------------
// Configurazione Avanzata Lega
// ---------------------------------------------------------------------------
export interface LeagueAdvancedConfig {
  keeperMode: 'none' | 'keeper' | 'dynasty';
  maxKeepers: number;
  faabEnabled: boolean;
  faabBudget: number;
  requireTradeApproval: boolean;
  transferWindowOpen: boolean;
  banterEnabled: boolean;
  draftOrder: string[];
}

export const DEFAULT_ADVANCED_CONFIG: LeagueAdvancedConfig = {
  keeperMode: 'none',
  maxKeepers: 2,
  faabEnabled: false,
  faabBudget: 100,
  requireTradeApproval: false,
  transferWindowOpen: true,
  banterEnabled: true,
  draftOrder: [],
};

// ---------------------------------------------------------------------------
// Trade Center, Trade Block, Waivers, FAAB
// ---------------------------------------------------------------------------
export type TradeStatus =
  | 'pending'
  | 'countered'
  | 'awaiting_approval'
  | 'accepted'
  | 'rejected'
  | 'vetoed'
  | 'expired'
  | 'cancelled';

export interface TradeHistoryEntry {
  atMs: number;
  actorUid: string;
  actorName: string;
  action: string;
  note: string;
}

export interface TradeOffer {
  id: string;
  leagueId: string;
  fromTeamId: string;
  fromTeamName: string;
  fromOwnerUid: string;
  toTeamId: string;
  toTeamName: string;
  toOwnerUid: string;
  offeredPlayerIds: string[];
  requestedPlayerIds: string[];
  offeredCredits: number;
  requestedCredits: number;
  note: string;
  status: TradeStatus;
  expiresAtMs: number;
  parentTradeId: string;
  history: TradeHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TradeBlockEntry {
  playerId: string;
  leagueId: string;
  teamId: string;
  ownerUid: string;
  note: string;
  updatedAt?: unknown;
}

export type WaiverStatus = 'pending' | 'awarded' | 'rejected' | 'cancelled';

export interface WaiverClaim {
  id: string;
  leagueId: string;
  teamId: string;
  teamName: string;
  ownerUid: string;
  playerId: string;
  playerName: string;
  dropPlayerId: string;
  priority: number;
  note: string;
  status: WaiverStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FaabBidStatus = 'pending' | 'won' | 'lost' | 'cancelled';

export interface FaabBid {
  id: string;
  leagueId: string;
  roundKey: string;
  teamId: string;
  teamName: string;
  ownerUid: string;
  playerId: string;
  playerName: string;
  amount: number;
  status: FaabBidStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ---------------------------------------------------------------------------
// Competizioni Parallele (Playoff, Playout, Coppa, Supercoppa) & Archivio
// ---------------------------------------------------------------------------
export type CompetitionType = 'playoff' | 'playout' | 'coppa' | 'supercoppa' | 'torneo';
export type CompetitionStatus = 'draft' | 'active' | 'completed';

export interface CompetitionMatch {
  id: string;
  stage: string;
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  homeGoals: number;
  awayGoals: number;
  played: boolean;
  winnerTeamId: string;
}

export interface Competition {
  id: string;
  leagueId: string;
  name: string;
  type: CompetitionType;
  status: CompetitionStatus;
  teamIds: string[];
  matches: CompetitionMatch[];
  winnerTeamId: string;
  winnerTeamName: string;
  notes: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeasonStandingSnapshot {
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  fantasyPoints: number;
}

export interface SeasonArchive {
  id: string;
  leagueId: string;
  seasonLabel: string;
  championTeamId: string;
  championTeamName: string;
  runnerUpTeamName: string;
  topScorerName: string;
  topScorerGoals: number;
  bestGoalkeeperName: string;
  mvpName: string;
  standings: SeasonStandingSnapshot[];
  keeperSnapshots: Record<string, string[]>;
  notes: string;
  archivedBy: string;
  createdAt?: unknown;
}

// ---------------------------------------------------------------------------
// Audit Log & Rollback
// ---------------------------------------------------------------------------
export type AuditCategory =
  | 'role'
  | 'score'
  | 'credits'
  | 'roster'
  | 'match'
  | 'trade'
  | 'competition'
  | 'settings'
  | 'backup'
  | 'dispute'
  | 'season';

export interface AuditLogEntry {
  id: string;
  leagueId: string;
  actorUid: string;
  actorName: string;
  category: AuditCategory;
  action: string;
  targetPath: string;
  beforeJson: string;
  afterJson: string;
  reversible: boolean;
  reverted: boolean;
  createdAt?: unknown;
}

// ---------------------------------------------------------------------------
// Social, Chat, Sondaggi, Commenti
// ---------------------------------------------------------------------------
export interface ChatMessage {
  id: string;
  leagueId: string;
  channelKey: string; // 'general' oppure 'dm:<uidA>_<uidB>' oppure 'board'
  senderUid: string;
  senderName: string;
  senderTeamName: string;
  text: string;
  mediaUrl: string;
  reactions: Record<string, string[]>; // emoji -> lista uid (max limitata)
  isBanter: boolean;
  pinned: boolean;
  createdAt?: unknown;
}

export interface LeaguePollOption {
  id: string;
  label: string;
  voterUids: string[];
}

export interface LeaguePoll {
  id: string;
  leagueId: string;
  question: string;
  options: LeaguePollOption[];
  closed: boolean;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CommentTargetType = 'match' | 'lineup';

export interface EntityComment {
  id: string;
  leagueId: string;
  targetType: CommentTargetType;
  targetId: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

// ---------------------------------------------------------------------------
// Notifiche Intelligenti
// ---------------------------------------------------------------------------
export type NotificationCategory =
  | 'trade_offer'
  | 'trade_counter'
  | 'trade_result'
  | 'free_agent'
  | 'match_start'
  | 'goal_assist'
  | 'cards'
  | 'injury'
  | 'match_final'
  | 'standings_shift'
  | 'message'
  | 'admin_notice';

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  trade_offer: 'Nuove offerte di scambio',
  trade_counter: 'Controproposte di mercato',
  trade_result: 'Scambi accettati o rifiutati',
  free_agent: 'Giocatori disponibili / waivers',
  match_start: 'Inizio partite',
  goal_assist: 'Gol e assist',
  cards: 'Ammonizioni ed espulsioni',
  injury: 'Infortuni',
  match_final: 'Risultati finali',
  standings_shift: 'Cambi di classifica',
  message: 'Nuovi messaggi chat',
  admin_notice: 'Avvisi amministratore',
};

export interface SmartNotification {
  id: string;
  leagueId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  targetUid: string; // '' = tutta la lega
  targetView: string;
  createdBy: string;
  createdAt?: unknown;
}

// ---------------------------------------------------------------------------
// Analytics Output Types (100% Real Data)
// ---------------------------------------------------------------------------
export interface AdvancedPlayerStatRow {
  playerId: string;
  name: string;
  firstName: string;
  lastName: string;
  role: FutsalRole;
  clubName: string;
  teamId: string;
  teamName: string;
  shirtNumber: number;
  photoUrl: string;
  avatarAccent: string;
  matches: number;
  minutes: number;
  goals: number;
  assists: number;
  avgVote: number | null;
  fantamedia: number | null;
  totalFantasyPoints: number;
  yellowCards: number;
  redCards: number;
  ownGoals: number;
  saves: number;
  penaltiesSaved: number;
  goalsConceded: number;
  cleanSheets: number;
  mvps: number;
  bonusTotal: number;
  malusTotal: number;
  starterPct: number;
  recentVotes: Array<{ matchday: number; fp: number; baseVote: number | null }>;
  recentFormAvg: number | null;
}

export interface RoleStatRow {
  role: FutsalRole;
  count: number;
  matches: number;
  goals: number;
  assists: number;
  saves: number;
  avgFantamedia: number | null;
  totalFantasyPoints: number;
}

export interface ClubStatRow {
  clubName: string;
  players: number;
  goals: number;
  assists: number;
  saves: number;
  yellowCards: number;
  redCards: number;
  totalFantasyPoints: number;
}

export interface HomeAwayTeamStat {
  teamId: string;
  teamName: string;
  homePlayed: number;
  homePoints: number;
  homeGoalsFor: number;
  homeGoalsAgainst: number;
  homeFp: number;
  awayPlayed: number;
  awayPoints: number;
  awayGoalsFor: number;
  awayGoalsAgainst: number;
  awayFp: number;
  lastFive: Array<'V' | 'P' | 'S'>;
  avgFp: number;
  pointsWon: number;
  pointsLost: number;
}

export interface PowerRankingRow {
  rank: number;
  previousRank: number | null;
  delta: number; // positivo = salito
  teamId: string;
  teamName: string;
  shortName: string;
  score: number;
  officialPoints: number;
  fantasyPoints: number;
  goalsFor: number;
  goalsAgainst: number;
  recentFormScore: number;
  consistencyScore: number;
  played: number;
  history: Array<{ matchday: number; rank: number; score: number }>;
}

export interface HallOfFameAward {
  id: string;
  category: string;
  title: string;
  holderName: string;
  teamName: string;
  valueLabel: string;
  detail: string;
  medal: 'gold' | 'silver' | 'bronze' | 'special';
}

export interface MatchReportSummary {
  matchId: string;
  headline: string;
  summary: string;
  decisivePlayers: Array<{ name: string; teamName: string; fp: number; reason: string }>;
  bestPlayer: { name: string; fp: number } | null;
  worstPlayer: { name: string; fp: number } | null;
  highlights: string[];
}

// ---------------------------------------------------------------------------
// Preferenze UI Utente
// ---------------------------------------------------------------------------
export type DashboardWidgetKey =
  | 'kpiSummary'
  | 'nextMatch'
  | 'lastMatch'
  | 'miniStandings'
  | 'quickHub'
  | 'ticker'
  | 'formStrip';

export const DASHBOARD_WIDGET_LABELS: Record<DashboardWidgetKey, string> = {
  kpiSummary: 'Riepilogo rapido lega',
  nextMatch: 'Prossima giornata',
  lastMatch: 'Ultimo risultato',
  miniStandings: 'Mini classifica',
  quickHub: 'Scorciatoie rapide',
  ticker: 'Barra notizie giornata',
  formStrip: 'Striscia di forma',
};

export interface UserPreferences {
  theme: 'dark' | 'light';
  density: 'extended' | 'compact';
  cardStyle: 'modern' | 'classic';
  animationsEnabled: boolean;
  soundEffects: boolean;
  banterEnabled: boolean;
  widgets: Record<DashboardWidgetKey, boolean>;
  notifications: Record<NotificationCategory, boolean>;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'dark',
  density: 'extended',
  cardStyle: 'modern',
  animationsEnabled: true,
  soundEffects: false,
  banterEnabled: true,
  widgets: {
    kpiSummary: true,
    nextMatch: true,
    lastMatch: true,
    miniStandings: true,
    quickHub: true,
    ticker: true,
    formStrip: true,
  },
  notifications: {
    trade_offer: true,
    trade_counter: true,
    trade_result: true,
    free_agent: true,
    match_start: true,
    goal_assist: true,
    cards: true,
    injury: true,
    match_final: true,
    standings_shift: true,
    message: true,
    admin_notice: true,
  },
};

export type StandingMapInput = StandingRow[];
