import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  isSafeHttpUrl,
  League,
  LeagueMemberRole,
  makeId,
  Match,
  MatchPerformance,
  MemberPermissions,
  Player,
  Team,
} from '../types/futsal';
import {
  AuditCategory,
  AuditLogEntry,
  ChatMessage,
  CommentTargetType,
  Competition,
  CompetitionMatch,
  CompetitionType,
  EntityComment,
  FaabBid,
  LeagueAdvancedConfig,
  LeaguePoll,
  NotificationCategory,
  SeasonArchive,
  SmartNotification,
  TradeBlockEntry,
  TradeHistoryEntry,
  TradeOffer,
  WaiverClaim,
} from '../types/advanced';

function actorDisplayName(user: FirebaseUser): string {
  return (user.displayName || user.email?.split('@')[0] || 'Mister').slice(0, 80);
}

// ---------------------------------------------------------------------------
// Audit Log & Rollback
// ---------------------------------------------------------------------------
export async function logAdminAction(params: {
  leagueId: string;
  user: FirebaseUser;
  category: AuditCategory;
  action: string;
  targetPath?: string;
  before?: unknown;
  after?: unknown;
  reversible?: boolean;
}): Promise<string> {
  const id = makeId('aud');
  const path = `leagues/${params.leagueId}/auditLogs/${id}`;
  try {
    const beforeJson = params.before !== undefined ? JSON.stringify(params.before).slice(0, 3500) : '';
    const afterJson = params.after !== undefined ? JSON.stringify(params.after).slice(0, 3500) : '';
    await setDoc(doc(db, 'leagues', params.leagueId, 'auditLogs', id), {
      id,
      leagueId: params.leagueId,
      actorUid: params.user.uid,
      actorName: actorDisplayName(params.user),
      category: params.category,
      action: params.action.slice(0, 200),
      targetPath: (params.targetPath || '').slice(0, 240),
      beforeJson,
      afterJson,
      reversible: Boolean(params.reversible && beforeJson && params.targetPath),
      reverted: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function revertAuditAction(
  leagueId: string,
  entry: AuditLogEntry,
  user: FirebaseUser,
): Promise<void> {
  if (!entry.reversible || entry.reverted || !entry.beforeJson || !entry.targetPath) {
    throw new Error('Questa operazione non è annullabile.');
  }
  const path = `leagues/${leagueId}/auditLogs/${entry.id}`;
  try {
    const before = JSON.parse(entry.beforeJson) as Record<string, unknown>;
    const segments = entry.targetPath.split('/').filter(Boolean);
    if (segments.length < 4 || segments[0] !== 'leagues' || segments[1] !== leagueId) {
      throw new Error('Percorso obiettivo non valido per il ripristino.');
    }
    const targetRef = doc(db, segments[0], ...segments.slice(1));
    await updateDoc(targetRef, {
      ...before,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'leagues', leagueId, 'auditLogs', entry.id), {
      reverted: true,
    });
    await logAdminAction({
      leagueId,
      user,
      category: entry.category,
      action: `Rollback eseguito: ${entry.action}`,
      targetPath: entry.targetPath,
      reversible: false,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Smart Notifications
// ---------------------------------------------------------------------------
export async function pushSmartNotification(params: {
  leagueId: string;
  user: FirebaseUser;
  category: NotificationCategory;
  title: string;
  body: string;
  targetUid?: string;
  targetView?: string;
}): Promise<void> {
  const id = makeId('sn');
  const path = `leagues/${params.leagueId}/smartNotifications/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'smartNotifications', id), {
      id,
      leagueId: params.leagueId,
      category: params.category,
      title: params.title.slice(0, 100),
      body: params.body.slice(0, 260),
      targetUid: params.targetUid || '',
      targetView: params.targetView || 'dashboard',
      createdBy: params.user.uid,
      createdAt: serverTimestamp(),
    } satisfies Omit<SmartNotification, 'createdAt'> & { createdAt: unknown });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Configurazione Avanzata Lega
// ---------------------------------------------------------------------------
export async function updateLeagueAdvancedConfig(
  leagueId: string,
  config: Partial<LeagueAdvancedConfig>,
  current: LeagueAdvancedConfig,
  user: FirebaseUser,
): Promise<void> {
  const path = `leagues/${leagueId}`;
  const next: LeagueAdvancedConfig = { ...current, ...config };
  try {
    await updateDoc(doc(db, 'leagues', leagueId), {
      advancedConfig: next,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      leagueId,
      user,
      category: 'settings',
      action: 'Aggiornata configurazione avanzata lega',
      targetPath: path,
      before: { advancedConfig: current },
      after: { advancedConfig: next },
      reversible: false,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Ruoli, Permessi & Trasferimento Proprietà Squadra
// ---------------------------------------------------------------------------
export async function updateMemberRoleAndPermissions(params: {
  leagueId: string;
  memberUid: string;
  memberName: string;
  role: LeagueMemberRole;
  permissions: MemberPermissions;
  user: FirebaseUser;
}): Promise<void> {
  const path = `leagues/${params.leagueId}/members/${params.memberUid}`;
  try {
    await updateDoc(doc(db, 'leagues', params.leagueId, 'members', params.memberUid), {
      role: params.role,
      permissions: params.permissions,
    });
    await logAdminAction({
      leagueId: params.leagueId,
      user: params.user,
      category: 'role',
      action: `Ruolo di ${params.memberName} impostato a ${params.role}`,
      targetPath: path,
      after: { role: params.role, permissions: params.permissions },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function transferTeamOwnership(params: {
  leagueId: string;
  team: Team;
  newOwnerUid: string;
  newOwnerName: string;
  adminUser: FirebaseUser;
}): Promise<void> {
  const teamPath = `leagues/${params.leagueId}/teams/${params.team.id}`;
  try {
    const batch = writeBatch(db);
    const oldOwnerRef = doc(db, 'leagues', params.leagueId, 'members', params.team.ownerId);
    const newOwnerRef = doc(db, 'leagues', params.leagueId, 'members', params.newOwnerUid);
    const teamRef = doc(db, 'leagues', params.leagueId, 'teams', params.team.id);

    batch.update(teamRef, {
      ownerId: params.newOwnerUid,
      updatedAt: serverTimestamp(),
    });
    batch.update(oldOwnerRef, { teamId: '' });
    batch.update(newOwnerRef, { teamId: params.team.id });
    await batch.commit();

    await logAdminAction({
      leagueId: params.leagueId,
      user: params.adminUser,
      category: 'role',
      action: `Trasferita proprietà di ${params.team.name} a ${params.newOwnerName}`,
      targetPath: teamPath,
      before: { ownerId: params.team.ownerId },
      after: { ownerId: params.newOwnerUid },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, teamPath);
  }
}

// ---------------------------------------------------------------------------
// Admin Overrides (Crediti, Punteggi Partita, Rinvii, Keeper)
// ---------------------------------------------------------------------------
export async function adminUpdateTeamCredits(params: {
  leagueId: string;
  team: Team;
  newCredits: number;
  newFaabCredits?: number;
  reason: string;
  user: FirebaseUser;
}): Promise<void> {
  const path = `leagues/${params.leagueId}/teams/${params.team.id}`;
  try {
    const before: Record<string, unknown> = { credits: params.team.credits };
    const patch: Record<string, unknown> = {
      credits: Math.max(0, Math.round(params.newCredits * 100) / 100),
      updatedAt: serverTimestamp(),
    };
    if (typeof params.newFaabCredits === 'number') {
      before.faabCredits = params.team.faabCredits ?? 0;
      patch.faabCredits = Math.max(0, Math.round(params.newFaabCredits));
    }
    await updateDoc(doc(db, 'leagues', params.leagueId, 'teams', params.team.id), patch);
    await logAdminAction({
      leagueId: params.leagueId,
      user: params.user,
      category: 'credits',
      action: `Crediti ${params.team.name}: ${params.team.credits} -> ${patch.credits} (${params.reason || 'modifica admin'})`,
      targetPath: path,
      before,
      after: { credits: patch.credits },
      reversible: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateMatchOverride(params: {
  leagueId: string;
  match: Match;
  patch: Partial<
    Pick<
      Match,
      | 'homeGoals'
      | 'awayGoals'
      | 'homeFantasyPoints'
      | 'awayFantasyPoints'
      | 'status'
      | 'postponed'
      | 'postponedReason'
      | 'notes'
    >
  >;
  reason: string;
  user: FirebaseUser;
}): Promise<void> {
  const path = `leagues/${params.leagueId}/matches/${params.match.id}`;
  try {
    const before = {
      homeGoals: params.match.homeGoals,
      awayGoals: params.match.awayGoals,
      homeFantasyPoints: params.match.homeFantasyPoints,
      awayFantasyPoints: params.match.awayFantasyPoints,
      status: params.match.status,
      postponed: Boolean(params.match.postponed),
      postponedReason: params.match.postponedReason || '',
    };
    await updateDoc(doc(db, 'leagues', params.leagueId, 'matches', params.match.id), {
      ...params.patch,
      updatedBy: params.user.uid,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      leagueId: params.leagueId,
      user: params.user,
      category: 'score',
      action: `Modifica gara ${params.match.homeTeamName}-${params.match.awayTeamName}: ${params.reason}`,
      targetPath: path,
      before,
      after: params.patch,
      reversible: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveTeamKeepers(
  leagueId: string,
  teamId: string,
  keeperPlayerIds: string[],
): Promise<void> {
  const path = `leagues/${leagueId}/teams/${teamId}`;
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'teams', teamId), {
      keeperPlayerIds: keeperPlayerIds.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Trade Center & Trade Block
// ---------------------------------------------------------------------------
export async function toggleTradeBlockPlayer(params: {
  leagueId: string;
  player: Player;
  team: Team;
  user: FirebaseUser;
  note: string;
  listed: boolean;
}): Promise<void> {
  const path = `leagues/${params.leagueId}/tradeBlock/${params.player.id}`;
  try {
    if (params.listed) {
      await setDoc(doc(db, 'leagues', params.leagueId, 'tradeBlock', params.player.id), {
        playerId: params.player.id,
        leagueId: params.leagueId,
        teamId: params.team.id,
        ownerUid: params.user.uid,
        note: params.note.slice(0, 160),
        updatedAt: serverTimestamp(),
      } satisfies Omit<TradeBlockEntry, 'updatedAt'> & { updatedAt: unknown });
    } else {
      await deleteDoc(doc(db, 'leagues', params.leagueId, 'tradeBlock', params.player.id));
    }
  } catch (err) {
    handleFirestoreError(err, params.listed ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function createTradeOffer(params: {
  leagueId: string;
  fromTeam: Team;
  toTeam: Team;
  offeredPlayerIds: string[];
  requestedPlayerIds: string[];
  offeredCredits: number;
  requestedCredits: number;
  expiresHours: number;
  note: string;
  parentTradeId?: string;
  user: FirebaseUser;
}): Promise<string> {
  const id = makeId('trd');
  const path = `leagues/${params.leagueId}/trades/${id}`;
  const nowMs = Date.now();
  const historyEntry: TradeHistoryEntry = {
    atMs: nowMs,
    actorUid: params.user.uid,
    actorName: actorDisplayName(params.user),
    action: params.parentTradeId ? 'Controproposta inviata' : 'Proposta inviata',
    note: params.note.slice(0, 200),
  };
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'trades', id), {
      id,
      leagueId: params.leagueId,
      fromTeamId: params.fromTeam.id,
      fromTeamName: params.fromTeam.name,
      fromOwnerUid: params.fromTeam.ownerId,
      toTeamId: params.toTeam.id,
      toTeamName: params.toTeam.name,
      toOwnerUid: params.toTeam.ownerId,
      offeredPlayerIds: params.offeredPlayerIds.slice(0, 5),
      requestedPlayerIds: params.requestedPlayerIds.slice(0, 5),
      offeredCredits: Math.max(0, Math.round(params.offeredCredits)),
      requestedCredits: Math.max(0, Math.round(params.requestedCredits)),
      note: params.note.slice(0, 200),
      status: 'pending',
      expiresAtMs: nowMs + Math.max(1, params.expiresHours) * 3_600_000,
      parentTradeId: params.parentTradeId || '',
      history: [historyEntry],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    } satisfies Omit<TradeOffer, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    });

    await pushSmartNotification({
      leagueId: params.leagueId,
      user: params.user,
      category: params.parentTradeId ? 'trade_counter' : 'trade_offer',
      title: params.parentTradeId
        ? `Controproposta da ${params.fromTeam.name}`
        : `Offerta di scambio da ${params.fromTeam.name}`,
      body: `${params.offeredPlayerIds.length} giocatori (+${params.offeredCredits}cr) per ${params.requestedPlayerIds.length} giocatori (+${params.requestedCredits}cr).`,
      targetUid: params.toTeam.ownerId,
      targetView: 'market',
    });

    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function respondToTradeOffer(params: {
  leagueId: string;
  trade: TradeOffer;
  action: 'accept' | 'reject' | 'cancel' | 'approve' | 'veto';
  requireAdminApproval: boolean;
  user: FirebaseUser;
  note?: string;
}): Promise<void> {
  const path = `leagues/${params.leagueId}/trades/${params.trade.id}`;
  const actorName = actorDisplayName(params.user);
  const nextStatus =
    params.action === 'accept'
      ? params.requireAdminApproval
        ? 'awaiting_approval'
        : 'accepted'
      : params.action === 'approve'
      ? 'accepted'
      : params.action === 'veto'
      ? 'vetoed'
      : params.action === 'reject'
      ? 'rejected'
      : 'cancelled';

  const history = [
    ...(params.trade.history || []).slice(-14),
    {
      atMs: Date.now(),
      actorUid: params.user.uid,
      actorName,
      action: nextStatus,
      note: (params.note || '').slice(0, 160),
    },
  ];

  try {
    await updateDoc(doc(db, 'leagues', params.leagueId, 'trades', params.trade.id), {
      status: nextStatus,
      history,
      updatedAt: serverTimestamp(),
    });

    // Quando accettato definitivamente, se l'utente è admin/presidente applica lo scambio atomico
    if (nextStatus === 'accepted' && params.action === 'approve') {
      await executeAcceptedTradeAtomic(params.leagueId, params.trade, params.user);
    }

    await pushSmartNotification({
      leagueId: params.leagueId,
      user: params.user,
      category: 'trade_result',
      title: `Scambio ${nextStatus === 'accepted' ? 'accettato' : nextStatus === 'awaiting_approval' ? 'in attesa approvazione' : 'aggiornato'}`,
      body: `${params.trade.fromTeamName} ↔ ${params.trade.toTeamName}`,
      targetView: 'market',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function executeAcceptedTradeAtomic(
  leagueId: string,
  trade: TradeOffer,
  adminUser: FirebaseUser,
): Promise<void> {
  const path = `leagues/${leagueId}/trades/${trade.id}`;
  try {
    const batch = writeBatch(db);
    const fromSnap = await getDoc(doc(db, 'leagues', leagueId, 'teams', trade.fromTeamId));
    const toSnap = await getDoc(doc(db, 'leagues', leagueId, 'teams', trade.toTeamId));
    if (!fromSnap.exists() || !toSnap.exists()) {
      throw new Error('Squadra non trovata per eseguire lo scambio.');
    }
    const fromTeam = fromSnap.data() as Team;
    const toTeam = toSnap.data() as Team;

    const newFromCredits = Math.max(0, fromTeam.credits - trade.offeredCredits + trade.requestedCredits);
    const newToCredits = Math.max(0, toTeam.credits - trade.requestedCredits + trade.offeredCredits);

    batch.update(doc(db, 'leagues', leagueId, 'teams', fromTeam.id), {
      credits: newFromCredits,
      starterIds: fromTeam.starterIds.filter((id) => !trade.offeredPlayerIds.includes(id)),
      benchIds: fromTeam.benchIds.filter((id) => !trade.offeredPlayerIds.includes(id)),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', toTeam.id), {
      credits: newToCredits,
      starterIds: toTeam.starterIds.filter((id) => !trade.requestedPlayerIds.includes(id)),
      benchIds: toTeam.benchIds.filter((id) => !trade.requestedPlayerIds.includes(id)),
      updatedAt: serverTimestamp(),
    });

    for (const pid of trade.offeredPlayerIds) {
      batch.update(doc(db, 'leagues', leagueId, 'players', pid), {
        teamId: toTeam.id,
        updatedAt: serverTimestamp(),
      });
    }
    for (const pid of trade.requestedPlayerIds) {
      batch.update(doc(db, 'leagues', leagueId, 'players', pid), {
        teamId: fromTeam.id,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await logAdminAction({
      leagueId,
      user: adminUser,
      category: 'trade',
      action: `Scambio eseguito: ${fromTeam.name} ↔ ${toTeam.name}`,
      targetPath: path,
      after: {
        offeredPlayerIds: trade.offeredPlayerIds,
        requestedPlayerIds: trade.requestedPlayerIds,
        offeredCredits: trade.offeredCredits,
        requestedCredits: trade.requestedCredits,
      },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Waivers & FAAB
// ---------------------------------------------------------------------------
export async function submitWaiverClaim(params: {
  leagueId: string;
  team: Team;
  player: Player;
  dropPlayerId: string;
  priority: number;
  note: string;
  user: FirebaseUser;
}): Promise<string> {
  const id = makeId('wav');
  const path = `leagues/${params.leagueId}/waivers/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'waivers', id), {
      id,
      leagueId: params.leagueId,
      teamId: params.team.id,
      teamName: params.team.name,
      ownerUid: params.user.uid,
      playerId: params.player.id,
      playerName: `${params.player.firstName} ${params.player.lastName}`.trim(),
      dropPlayerId: params.dropPlayerId || '',
      priority: Math.max(1, Math.min(20, params.priority)),
      note: params.note.slice(0, 160),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    } satisfies Omit<WaiverClaim, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function resolveWaiverClaim(
  leagueId: string,
  claim: WaiverClaim,
  status: 'awarded' | 'rejected' | 'cancelled',
  user: FirebaseUser,
): Promise<void> {
  const path = `leagues/${leagueId}/waivers/${claim.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'waivers', claim.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'awarded') {
      batch.update(doc(db, 'leagues', leagueId, 'players', claim.playerId), {
        teamId: claim.teamId,
        updatedAt: serverTimestamp(),
      });
      if (claim.dropPlayerId) {
        batch.update(doc(db, 'leagues', leagueId, 'players', claim.dropPlayerId), {
          teamId: '',
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    if (status !== 'cancelled') {
      await logAdminAction({
        leagueId,
        user,
        category: 'roster',
        action: `Waiver ${status}: ${claim.playerName} → ${claim.teamName}`,
        targetPath: path,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitFaabBid(params: {
  leagueId: string;
  team: Team;
  player: Player;
  amount: number;
  roundKey: string;
  user: FirebaseUser;
}): Promise<string> {
  const id = makeId('faab');
  const path = `leagues/${params.leagueId}/faabBids/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'faabBids', id), {
      id,
      leagueId: params.leagueId,
      roundKey: params.roundKey.slice(0, 40),
      teamId: params.team.id,
      teamName: params.team.name,
      ownerUid: params.user.uid,
      playerId: params.player.id,
      playerName: `${params.player.firstName} ${params.player.lastName}`.trim(),
      amount: Math.max(0, Math.round(params.amount)),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    } satisfies Omit<FaabBid, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function resolveFaabBid(
  leagueId: string,
  bid: FaabBid,
  team: Team | undefined,
  status: 'won' | 'lost' | 'cancelled',
  user: FirebaseUser,
): Promise<void> {
  const path = `leagues/${leagueId}/faabBids/${bid.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'faabBids', bid.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'won' && team) {
      batch.update(doc(db, 'leagues', leagueId, 'players', bid.playerId), {
        teamId: bid.teamId,
        updatedAt: serverTimestamp(),
      });
      const currentFaab = team.faabCredits ?? 100;
      batch.update(doc(db, 'leagues', leagueId, 'teams', team.id), {
        faabCredits: Math.max(0, currentFaab - bid.amount),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    if (status !== 'cancelled') {
      await logAdminAction({
        leagueId,
        user,
        category: 'credits',
        action: `FAAB ${status}: ${bid.playerName} (${bid.amount}) → ${bid.teamName}`,
        targetPath: path,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Competizioni Parallele (Playoff, Playout, Coppa, Supercoppa)
// ---------------------------------------------------------------------------
export async function createCompetition(params: {
  leagueId: string;
  name: string;
  type: CompetitionType;
  teams: Team[];
  user: FirebaseUser;
  notes?: string;
}): Promise<string> {
  const id = makeId('cmp');
  const path = `leagues/${params.leagueId}/competitions/${id}`;
  const matches: CompetitionMatch[] = [];
  for (let i = 0; i + 1 < params.teams.length; i += 2) {
    const a = params.teams[i];
    const b = params.teams[i + 1];
    matches.push({
      id: makeId('cm'),
      stage: params.teams.length === 2 ? 'Finale' : params.teams.length <= 4 ? 'Semifinale' : 'Turno 1',
      homeTeamId: a.id,
      homeTeamName: a.name,
      awayTeamId: b.id,
      awayTeamName: b.name,
      homeGoals: 0,
      awayGoals: 0,
      played: false,
      winnerTeamId: '',
    });
  }

  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'competitions', id), {
      id,
      leagueId: params.leagueId,
      name: params.name.slice(0, 80),
      type: params.type,
      status: 'active',
      teamIds: params.teams.map((t) => t.id).slice(0, 20),
      matches,
      winnerTeamId: '',
      winnerTeamName: '',
      notes: (params.notes || '').slice(0, 240),
      createdBy: params.user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    } satisfies Omit<Competition, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    });
    await logAdminAction({
      leagueId: params.leagueId,
      user: params.user,
      category: 'competition',
      action: `Creata competizione ${params.name} (${params.type})`,
      targetPath: path,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCompetitionMatch(
  leagueId: string,
  competition: Competition,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
): Promise<void> {
  const path = `leagues/${leagueId}/competitions/${competition.id}`;
  const updatedMatches = competition.matches.map((m) => {
    if (m.id !== matchId) return m;
    const winnerTeamId =
      homeGoals > awayGoals ? m.homeTeamId : awayGoals > homeGoals ? m.awayTeamId : m.homeTeamId;
    return { ...m, homeGoals, awayGoals, played: true, winnerTeamId };
  });
  const allPlayed = updatedMatches.length > 0 && updatedMatches.every((m) => m.played);
  const lastMatch = updatedMatches[updatedMatches.length - 1];
  const winnerTeamId =
    allPlayed && updatedMatches.length === 1 ? lastMatch.winnerTeamId : competition.winnerTeamId;
  const winnerTeamName =
    allPlayed && updatedMatches.length === 1
      ? winnerTeamId === lastMatch.homeTeamId
        ? lastMatch.homeTeamName
        : lastMatch.awayTeamName
      : competition.winnerTeamName;

  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'competitions', competition.id), {
      matches: updatedMatches,
      status: allPlayed && updatedMatches.length === 1 ? 'completed' : competition.status,
      winnerTeamId,
      winnerTeamName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Archivio Stagioni
// ---------------------------------------------------------------------------
export async function archiveCurrentSeason(params: {
  league: League;
  seasonLabel: string;
  championTeamId: string;
  championTeamName: string;
  runnerUpTeamName: string;
  topScorerName: string;
  topScorerGoals: number;
  bestGoalkeeperName: string;
  mvpName: string;
  standings: SeasonArchive['standings'];
  teams: Team[];
  notes: string;
  user: FirebaseUser;
}): Promise<string> {
  const id = makeId('sea');
  const path = `leagues/${params.league.id}/seasons/${id}`;
  const keeperSnapshots: Record<string, string[]> = {};
  params.teams.forEach((t) => {
    if (t.keeperPlayerIds && t.keeperPlayerIds.length > 0) {
      keeperSnapshots[t.id] = t.keeperPlayerIds.slice(0, 10);
    }
  });
  try {
    await setDoc(doc(db, 'leagues', params.league.id, 'seasons', id), {
      id,
      leagueId: params.league.id,
      seasonLabel: params.seasonLabel.slice(0, 60),
      championTeamId: params.championTeamId,
      championTeamName: params.championTeamName.slice(0, 80),
      runnerUpTeamName: params.runnerUpTeamName.slice(0, 80),
      topScorerName: params.topScorerName.slice(0, 100),
      topScorerGoals: params.topScorerGoals,
      bestGoalkeeperName: params.bestGoalkeeperName.slice(0, 100),
      mvpName: params.mvpName.slice(0, 100),
      standings: params.standings.slice(0, 20),
      keeperSnapshots,
      notes: params.notes.slice(0, 240),
      archivedBy: params.user.uid,
      createdAt: serverTimestamp(),
    } satisfies Omit<SeasonArchive, 'createdAt'> & { createdAt: unknown });
    await logAdminAction({
      leagueId: params.league.id,
      user: params.user,
      category: 'season',
      action: `Archiviata stagione ${params.seasonLabel} (Campione: ${params.championTeamName})`,
      targetPath: path,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Social: Chat, DM, Reazioni, Sondaggi, Commenti
// ---------------------------------------------------------------------------
export async function sendChatMessage(params: {
  leagueId: string;
  channelKey: string;
  user: FirebaseUser;
  senderTeamName: string;
  text: string;
  mediaUrl?: string;
  isBanter?: boolean;
  pinned?: boolean;
}): Promise<string> {
  const safeMedia = params.mediaUrl?.trim() || '';
  if (safeMedia && !isSafeHttpUrl(safeMedia)) {
    throw new Error('URL immagine/GIF non valido: usa solo collegamenti http o https.');
  }
  const cleanText = params.text.trim();
  if (!cleanText && !safeMedia) {
    throw new Error('Scrivi un messaggio o inserisci un URL media valido.');
  }
  const id = makeId('msg');
  const path = `leagues/${params.leagueId}/chatMessages/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'chatMessages', id), {
      id,
      leagueId: params.leagueId,
      channelKey: params.channelKey.slice(0, 120),
      senderUid: params.user.uid,
      senderName: actorDisplayName(params.user),
      senderTeamName: (params.senderTeamName || '').slice(0, 60),
      text: cleanText.slice(0, 600),
      mediaUrl: safeMedia.slice(0, 400),
      reactions: {},
      isBanter: Boolean(params.isBanter),
      pinned: Boolean(params.pinned),
      createdAt: serverTimestamp(),
    } satisfies Omit<ChatMessage, 'createdAt'> & { createdAt: unknown });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleMessageReaction(
  leagueId: string,
  message: ChatMessage,
  emoji: string,
  uid: string,
): Promise<void> {
  const path = `leagues/${leagueId}/chatMessages/${message.id}`;
  const current = message.reactions || {};
  const list = [...(current[emoji] || [])];
  const exists = list.includes(uid);
  const nextList = exists ? list.filter((x) => x !== uid) : [...list.slice(0, 19), uid];
  const nextReactions = { ...current, [emoji]: nextList };
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'chatMessages', message.id), {
      reactions: nextReactions,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createLeaguePoll(params: {
  leagueId: string;
  question: string;
  options: string[];
  user: FirebaseUser;
}): Promise<string> {
  const cleanOptions = params.options
    .map((o) => o.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((label, idx) => ({ id: `opt_${idx + 1}`, label: label.slice(0, 80), voterUids: [] }));
  if (cleanOptions.length < 2) {
    throw new Error('Inserisci almeno 2 opzioni per il sondaggio.');
  }
  const id = makeId('pol');
  const path = `leagues/${params.leagueId}/polls/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'polls', id), {
      id,
      leagueId: params.leagueId,
      question: params.question.trim().slice(0, 180),
      options: cleanOptions,
      closed: false,
      createdBy: params.user.uid,
      createdByName: actorDisplayName(params.user),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    } satisfies Omit<LeaguePoll, 'createdAt' | 'updatedAt'> & {
      createdAt: unknown;
      updatedAt: unknown;
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function voteLeaguePoll(
  leagueId: string,
  poll: LeaguePoll,
  optionId: string,
  uid: string,
): Promise<void> {
  if (poll.closed) return;
  const path = `leagues/${leagueId}/polls/${poll.id}`;
  const updatedOptions = poll.options.map((o) => {
    const without = o.voterUids.filter((u) => u !== uid);
    if (o.id === optionId) {
      return { ...o, voterUids: [...without.slice(0, 19), uid] };
    }
    return { ...o, voterUids: without };
  });
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'polls', poll.id), {
      options: updatedOptions,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addEntityComment(params: {
  leagueId: string;
  targetType: CommentTargetType;
  targetId: string;
  user: FirebaseUser;
  text: string;
}): Promise<string> {
  const id = makeId('cmt');
  const path = `leagues/${params.leagueId}/comments/${id}`;
  try {
    await setDoc(doc(db, 'leagues', params.leagueId, 'comments', id), {
      id,
      leagueId: params.leagueId,
      targetType: params.targetType,
      targetId: params.targetId,
      authorUid: params.user.uid,
      authorName: actorDisplayName(params.user),
      text: params.text.trim().slice(0, 320),
      createdAt: serverTimestamp(),
    } satisfies Omit<EntityComment, 'createdAt'> & { createdAt: unknown });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Loader pagelle reali di tutte le partite giocate (max 30 partite recenti)
// ---------------------------------------------------------------------------
export async function loadLeagueMatchPerformances(
  leagueId: string,
  matches: Match[],
  maxMatches = 30,
): Promise<Array<{ matchId: string; matchday: number; perf: MatchPerformance }>> {
  const played = [...matches]
    .filter((m) => m.status === 'played')
    .sort((a, b) => b.matchday - a.matchday)
    .slice(0, maxMatches);
  if (played.length === 0) return [];

  const out: Array<{ matchId: string; matchday: number; perf: MatchPerformance }> = [];
  await Promise.all(
    played.map(async (m) => {
      const path = `leagues/${leagueId}/matches/${m.id}/performances`;
      try {
        const snap = await getDocs(query(collection(db, path), limit(40)));
        snap.docs.forEach((d) => {
          out.push({
            matchId: m.id,
            matchday: m.matchday,
            perf: d.data() as MatchPerformance,
          });
        });
      } catch (err) {
        console.warn('Impossibile leggere pagelle gara', m.id, err);
      }
    }),
  );
  return out;
}

export async function loadEntityComments(
  leagueId: string,
  targetType: CommentTargetType,
  targetId: string,
): Promise<EntityComment[]> {
  const path = `leagues/${leagueId}/comments`;
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('targetType', '==', targetType),
        where('targetId', '==', targetId),
        limit(40),
      ),
    );
    return snap.docs.map((d) => d.data() as EntityComment);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
