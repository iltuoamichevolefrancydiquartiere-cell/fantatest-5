import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isSafeImageDataUrl } from './imageUtils';
import {
  Auction,
  AuctionBid,
  calculateCustomPerformancePoints,
  calculatePerformancePoints,
  checkTeamRoleLimit,
  CustomLeagueSettings,
  DEFAULT_CUSTOM_SETTINGS,
  DEFAULT_SCORING_RULES,
  EMPTY_PLAYER_STATS,
  FORMATION_TEMPLATES,
  FUTSAL_CUSTOM_MAX_PARTICIPANTS,
  FUTSAL_SERIE_A_MAX_PARTICIPANTS,
  FutsalFormation,
  FutsalRole,
  generateInviteCode,
  generateRoundRobinSchedule,
  InjurySeverity,
  InjuryStatus,
  INJURY_SEVERITY_LABELS,
  INJURY_STATUS_LABELS,
  isCustomLeague,
  isValidHex,
  KitCollar,
  KitPattern,
  KIT_COLLAR_LABELS,
  KIT_PATTERN_LABELS,
  League,
  LeagueDataSource,
  LeagueMember,
  LeagueMode,
  LeagueNotificationType,
  makeId,
  Match,
  MatchEvent,
  MatchPerformance,
  Player,
  PlayerAttributes,
  PlayerInjury,
  PlayerStats,
  resolveCustomSettings,
  resolveTeamAutoSubstitutions,
  ScoringRules,
  SecondaryRole,
  Team,
  TeamKit,
  FUTSAL_ROLE_COLORS,
  createDefaultTeamKit,
} from '../types/futsal';
import {
  buildAttributesForRole,
  SERIE_A1_CLUBS,
  SERIE_A1_PLAYERS,
} from '../data/serieA1Futsal';

function clampInt(val: number, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: number, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
}

function cleanStr(val: string, maxLen: number, fallback = ''): string {
  const s = (val ?? '').trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function cleanHex(val: string, fallback = '#2563EB'): string {
  const s = (val ?? '').trim();
  return isValidHex(s) ? s : fallback;
}

export async function ensureUserProfile(user: FirebaseUser): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const dirPath = `userDirectory/${uid}`;
  const displayName = cleanStr(user.displayName || user.email?.split('@')[0] || 'Mister', 80, 'Mister');
  const photoURL = cleanStr(user.photoURL || '', 500, '');
  const email = cleanStr(user.email || '', 200, '');

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    const batch = writeBatch(db);
    const dirRef = doc(db, 'userDirectory', uid);

    if (!snap.exists()) {
      batch.set(userRef, {
        uid,
        email,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(dirRef, {
        uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing.displayName !== displayName || existing.photoURL !== photoURL) {
        batch.update(userRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
        batch.update(dirRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
      } else {
        return;
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${dirPath}`);
  }
}

export interface CreateLeagueInput {
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  logoKey: string;
  maxParticipants: number;
  initialCredits: number;
  benchSize: number;
  halfDurationMinutes: number;
  doubleRoundRobin: boolean;
  scoringRules?: Partial<ScoringRules>;
  mode?: LeagueMode;
  dataSource?: LeagueDataSource;
  customSettings?: Partial<CustomLeagueSettings>;
}

export function sanitizeCustomSettings(input?: Partial<CustomLeagueSettings>): CustomLeagueSettings {
  return {
    useBaseVoteSix: input?.useBaseVoteSix ?? DEFAULT_CUSTOM_SETTINGS.useBaseVoteSix,
    enableProgressiveGoals: input?.enableProgressiveGoals ?? DEFAULT_CUSTOM_SETTINGS.enableProgressiveGoals,
    enableSavesBonus: input?.enableSavesBonus ?? DEFAULT_CUSTOM_SETTINGS.enableSavesBonus,
    enableCaptain: input?.enableCaptain ?? DEFAULT_CUSTOM_SETTINGS.enableCaptain,
    enableViceCaptain: input?.enableViceCaptain ?? DEFAULT_CUSTOM_SETTINGS.enableViceCaptain,
    enableMvp: input?.enableMvp ?? DEFAULT_CUSTOM_SETTINGS.enableMvp,
    enableWinningGoal: input?.enableWinningGoal ?? DEFAULT_CUSTOM_SETTINGS.enableWinningGoal,
    enableDrawGoal: input?.enableDrawGoal ?? DEFAULT_CUSTOM_SETTINGS.enableDrawGoal,
    enableDerby: input?.enableDerby ?? DEFAULT_CUSTOM_SETTINGS.enableDerby,
    enableFouls: input?.enableFouls ?? DEFAULT_CUSTOM_SETTINGS.enableFouls,
  };
}

export function sanitizeScoringRules(input?: Partial<ScoringRules>, mode?: LeagueMode): ScoringRules {
  const base: ScoringRules = {
    goal: clampNum(input?.goal ?? DEFAULT_SCORING_RULES.goal, -20, 20, DEFAULT_SCORING_RULES.goal),
    assist: clampNum(input?.assist ?? DEFAULT_SCORING_RULES.assist, -20, 20, DEFAULT_SCORING_RULES.assist),
    cleanSheetGK: clampNum(input?.cleanSheetGK ?? DEFAULT_SCORING_RULES.cleanSheetGK, -20, 20, DEFAULT_SCORING_RULES.cleanSheetGK),
    cleanSheetTeam: 0,
    save: clampNum(input?.save ?? DEFAULT_SCORING_RULES.save, -10, 10, DEFAULT_SCORING_RULES.save),
    penaltySaved: clampNum(input?.penaltySaved ?? DEFAULT_SCORING_RULES.penaltySaved, -20, 20, DEFAULT_SCORING_RULES.penaltySaved),
    yellowCard: clampNum(input?.yellowCard ?? DEFAULT_SCORING_RULES.yellowCard, -20, 20, DEFAULT_SCORING_RULES.yellowCard),
    doubleYellowRed: clampNum(input?.doubleYellowRed ?? DEFAULT_SCORING_RULES.doubleYellowRed, -20, 20, DEFAULT_SCORING_RULES.doubleYellowRed),
    redCard: clampNum(input?.redCard ?? DEFAULT_SCORING_RULES.redCard, -20, 20, DEFAULT_SCORING_RULES.redCard),
    ownGoal: clampNum(input?.ownGoal ?? DEFAULT_SCORING_RULES.ownGoal, -20, 20, DEFAULT_SCORING_RULES.ownGoal),
    goalConcededGK: clampNum(input?.goalConcededGK ?? DEFAULT_SCORING_RULES.goalConcededGK, -20, 20, DEFAULT_SCORING_RULES.goalConcededGK),
    mvpBonus: clampNum(input?.mvpBonus ?? DEFAULT_SCORING_RULES.mvpBonus, -20, 20, DEFAULT_SCORING_RULES.mvpBonus),
    captainMultiplier: clampNum(input?.captainMultiplier ?? DEFAULT_SCORING_RULES.captainMultiplier, 1, 3, DEFAULT_SCORING_RULES.captainMultiplier),
  };

  if (mode === 'custom' || input?.baseVote !== undefined || input?.foulNormal !== undefined) {
    base.baseVote = clampNum(input?.baseVote ?? 6, 0, 10, 6);
    base.penaltyMissed = clampNum(input?.penaltyMissed ?? -3, -20, 20, -3);
    base.winningGoal = clampNum(input?.winningGoal ?? 1, -20, 20, 1);
    base.drawGoal = clampNum(input?.drawGoal ?? 0.5, -20, 20, 0.5);
    base.foulNormal = clampNum(input?.foulNormal ?? -0.2, -5, 5, -0.2);
    base.foulNoCard = clampNum(input?.foulNoCard ?? -0.1, -5, 5, -0.1);
    base.foulFreeKick = clampNum(input?.foulFreeKick ?? -0.5, -5, 5, -0.5);
    base.derbyHomeBonus = clampNum(input?.derbyHomeBonus ?? 0.5, 0, 5, 0.5);
  }
  return base;
}

export async function createLeague(input: CreateLeagueInput, user: FirebaseUser): Promise<string> {
  const leagueId = makeId('lg');
  const inviteCode = generateInviteCode();
  const displayName = cleanStr(user.displayName || user.email?.split('@')[0] || 'Mister', 80, 'Mister');
  const leagueName = cleanStr(input.name, 80, 'Nuova Lega Futsal');
  const mode: LeagueMode = input.mode ?? 'custom';
  const maxCap = mode === 'custom' ? FUTSAL_CUSTOM_MAX_PARTICIPANTS : FUTSAL_SERIE_A_MAX_PARTICIPANTS;

  try {
    const batch = writeBatch(db);
    const leagueRef = doc(db, 'leagues', leagueId);
    const memberRef = doc(db, 'leagues', leagueId, 'members', user.uid);
    const inviteRef = doc(db, 'leagueInvites', inviteCode);

    const payload: Record<string, unknown> = {
      id: leagueId,
      name: leagueName,
      description: cleanStr(input.description, 400, ''),
      primaryColor: cleanHex(input.primaryColor, '#2563EB'),
      secondaryColor: cleanHex(input.secondaryColor, '#FFFFFF'),
      logoKey: cleanStr(input.logoKey, 300, 'shield'),
      inviteCode,
      maxParticipants: clampInt(input.maxParticipants, 2, maxCap, Math.min(8, maxCap)),
      initialCredits: clampInt(input.initialCredits, 50, 10000, 500),
      benchSize: clampInt(input.benchSize, 1, 10, 5),
      halfDurationMinutes: clampInt(input.halfDurationMinutes, 10, 120, 60),
      doubleRoundRobin: Boolean(input.doubleRoundRobin),
      scoringRules: sanitizeScoringRules(input.scoringRules, mode),
      ownerId: user.uid,
      memberUids: [user.uid],
      mode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (mode === 'custom') {
      payload.dataSource = input.dataSource ?? 'manual';
      payload.customSettings = sanitizeCustomSettings(input.customSettings);
    }

    batch.set(leagueRef, payload);

    batch.set(memberRef, {
      uid: user.uid,
      displayName,
      role: 'admin',
      inviteCode,
      teamId: '',
      joinedAt: serverTimestamp(),
    });

    batch.set(inviteRef, {
      inviteCode,
      leagueId,
      leagueName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return leagueId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}`);
  }
}

export async function joinLeagueByCode(rawCode: string, user: FirebaseUser): Promise<{ leagueId: string; leagueName: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (!code || code.length < 4 || code.length > 20) {
    throw new Error('Inserisci un codice invito valido (es. F5-AB12CD).');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'leagueInvites', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leagueInvites/${code}`);
  }

  if (!inviteSnap.exists()) {
    throw new Error('Codice invito non trovato. Verifica il codice con il creatore della lega.');
  }

  const invite = inviteSnap.data() as { leagueId: string; leagueName: string; inviteCode: string };
  const leagueId = invite.leagueId;
  const displayName = cleanStr(user.displayName || user.email?.split('@')[0] || 'Mister', 80, 'Mister');

  try {
    const memberRef = doc(db, 'leagues', leagueId, 'members', user.uid);
    const leagueRef = doc(db, 'leagues', leagueId);
    const batch = writeBatch(db);

    batch.set(memberRef, {
      uid: user.uid,
      displayName,
      role: 'manager',
      inviteCode: code,
      teamId: '',
      joinedAt: serverTimestamp(),
    });

    batch.update(leagueRef, {
      memberUids: arrayUnion(user.uid),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { leagueId, leagueName: invite.leagueName };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('already')) {
      throw new Error('Sei già iscritto a questa lega oppure la lega ha raggiunto il limite massimo di partecipanti.');
    }
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}`);
  }
}

export async function updateLeagueSettings(
  league: League,
  patch: Partial<{
    name: string;
    description: string;
    primaryColor: string;
    secondaryColor: string;
    logoKey: string;
    maxParticipants: number;
    initialCredits: number;
    benchSize: number;
    halfDurationMinutes: number;
    doubleRoundRobin: boolean;
    scoringRules: ScoringRules;
    mode: LeagueMode;
    dataSource: LeagueDataSource;
    customSettings: CustomLeagueSettings;
  }>,
): Promise<void> {
  const path = `leagues/${league.id}`;
  const effectiveMode = patch.mode ?? league.mode ?? 'standard';
  const maxCap = effectiveMode === 'custom' ? FUTSAL_CUSTOM_MAX_PARTICIPANTS : FUTSAL_SERIE_A_MAX_PARTICIPANTS;
  try {
    const leagueName = cleanStr(patch.name ?? league.name, 80, league.name);
    const minParticipants = Math.max(2, league.memberUids.length);
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = {
      name: leagueName,
      description: cleanStr(patch.description ?? league.description, 400, ''),
      primaryColor: cleanHex(patch.primaryColor ?? league.primaryColor, league.primaryColor),
      secondaryColor: cleanHex(patch.secondaryColor ?? league.secondaryColor, league.secondaryColor),
      logoKey: cleanStr(patch.logoKey ?? league.logoKey, 300, 'shield'),
      maxParticipants: clampInt(
        patch.maxParticipants ?? league.maxParticipants,
        minParticipants,
        Math.max(maxCap, minParticipants),
        Math.min(league.maxParticipants, maxCap),
      ),
      initialCredits: clampInt(patch.initialCredits ?? league.initialCredits, 50, 10000, league.initialCredits),
      benchSize: clampInt(patch.benchSize ?? league.benchSize, 1, 10, league.benchSize),
      halfDurationMinutes: clampInt(patch.halfDurationMinutes ?? league.halfDurationMinutes, 10, 120, league.halfDurationMinutes),
      doubleRoundRobin: patch.doubleRoundRobin ?? league.doubleRoundRobin,
      scoringRules: sanitizeScoringRules(patch.scoringRules ?? league.scoringRules, effectiveMode),
      updatedAt: serverTimestamp(),
    };
    if (patch.mode !== undefined) payload.mode = patch.mode;
    if (patch.dataSource !== undefined) payload.dataSource = patch.dataSource;
    if (patch.customSettings !== undefined) payload.customSettings = sanitizeCustomSettings(patch.customSettings);

    batch.update(doc(db, 'leagues', league.id), payload);
    if (patch.name && leagueName !== league.name) {
      batch.update(doc(db, 'leagueInvites', league.inviteCode), {
        leagueName,
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLeague(leagueId: string, inviteCode: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'leagueInvites', inviteCode));
    batch.delete(doc(db, 'leagues', leagueId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}`);
  }
}

export async function updateMemberRole(
  leagueId: string,
  memberUid: string,
  role: 'admin' | 'manager',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'members', memberUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/members/${memberUid}`);
  }
}

const VALID_KIT_PATTERNS = new Set(Object.keys(KIT_PATTERN_LABELS) as KitPattern[]);
const VALID_KIT_COLLARS = new Set(Object.keys(KIT_COLLAR_LABELS) as KitCollar[]);

export function sanitizeTeamKit(
  input?: Partial<TeamKit>,
  fallbackPrimary = '#0EA5E9',
  fallbackSecondary = '#FFFFFF',
): TeamKit {
  const base = createDefaultTeamKit(fallbackPrimary, fallbackSecondary);
  const pattern = input?.pattern && VALID_KIT_PATTERNS.has(input.pattern) ? input.pattern : base.pattern;
  const collar = input?.collar && VALID_KIT_COLLARS.has(input.collar) ? input.collar : base.collar;
  return {
    templateId: cleanStr(input?.templateId || base.templateId, 40, 'custom'),
    pattern,
    collar,
    primaryColor: cleanHex(input?.primaryColor ?? base.primaryColor, base.primaryColor).toUpperCase(),
    secondaryColor: cleanHex(input?.secondaryColor ?? base.secondaryColor, base.secondaryColor).toUpperCase(),
    accentColor: cleanHex(input?.accentColor ?? base.accentColor, base.accentColor).toUpperCase(),
    numberColor: cleanHex(input?.numberColor ?? base.numberColor, base.numberColor).toUpperCase(),
    shirtNumber: clampInt(input?.shirtNumber ?? base.shirtNumber, 1, 99, 10),
  };
}

export interface CreateTeamInput {
  name: string;
  shortName: string;
  crestKey: string;
  primaryColor: string;
  secondaryColor: string;
  ownerId: string;
  credits: number;
  formation: FutsalFormation;
  kit?: TeamKit;
  uploadedCrestDataUrl?: string;
}

export async function createTeam(league: League, input: CreateTeamInput): Promise<string> {
  const teamId = makeId('tm');
  const template =
    input.formation === 'custom'
      ? FORMATION_TEMPLATES['1-2-1']
      : FORMATION_TEMPLATES[input.formation];

  const hasUpload = Boolean(input.uploadedCrestDataUrl && isSafeImageDataUrl(input.uploadedCrestDataUrl));
  const crestKey = hasUpload ? `upload:${teamId}` : cleanStr(input.crestKey, 300, 'shield');
  const primaryColor = cleanHex(input.primaryColor, '#0EA5E9');
  const secondaryColor = cleanHex(input.secondaryColor, '#FFFFFF');

  try {
    // Enforce strictly 1 team per user in the league
    const existingOwnedSnap = await getDocs(
      query(
        collection(db, 'leagues', league.id, 'teams'),
        where('ownerId', '==', input.ownerId),
        limit(1),
      ),
    );
    if (!existingOwnedSnap.empty) {
      throw new Error('Hai già creato la tua squadra in questa lega. Ogni utente può creare e modificare solo la propria squadra.');
    }

    const memberRef = doc(db, 'leagues', league.id, 'members', input.ownerId);
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      throw new Error('Devi essere membro della lega per creare una squadra.');
    }
    const memberData = memberSnap.data() as { teamId?: string };
    if (memberData.teamId) {
      throw new Error('Hai già una squadra associata al tuo account in questa lega.');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'leagues', league.id, 'teams', teamId), {
      id: teamId,
      leagueId: league.id,
      ownerId: input.ownerId,
      name: cleanStr(input.name, 60, 'Nuova Squadra'),
      shortName: cleanStr(input.shortName, 5, input.name.slice(0, 3) || 'FC').toUpperCase(),
      crestKey,
      primaryColor,
      secondaryColor,
      credits: clampNum(input.credits, 0, 100000, league.initialCredits),
      formation: input.formation,
      starterIds: [],
      benchIds: [],
      captainId: '',
      slotX: [...template.slotX],
      slotY: [...template.slotY],
      kit: sanitizeTeamKit(input.kit, primaryColor, secondaryColor),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(memberRef, {
      teamId,
    });
    if (hasUpload && input.uploadedCrestDataUrl) {
      batch.set(doc(db, 'leagues', league.id, 'teamCrests', teamId), {
        teamId,
        leagueId: league.id,
        dataUrl: input.uploadedCrestDataUrl,
        updatedBy: input.ownerId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return teamId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Hai già')) {
      throw error;
    }
    if (error instanceof Error && error.message.includes('Devi essere membro')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `leagues/${league.id}/teams/${teamId}`);
  }
}

export async function updateTeam(
  leagueId: string,
  teamId: string,
  patch: Partial<{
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
    viceCaptainId: string;
    coCoachEmails: string[];
    coCoachUids: string[];
    slotX: number[];
    slotY: number[];
    kit: TeamKit;
    uploadedCrestDataUrl: string | null;
    updatedBy: string;
  }>,
): Promise<void> {
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) data.name = cleanStr(patch.name, 60, 'Squadra');
  if (patch.shortName !== undefined) data.shortName = cleanStr(patch.shortName, 5, 'FC').toUpperCase();
  if (patch.crestKey !== undefined) data.crestKey = cleanStr(patch.crestKey, 300, 'shield');
  if (patch.primaryColor !== undefined) data.primaryColor = cleanHex(patch.primaryColor);
  if (patch.secondaryColor !== undefined) data.secondaryColor = cleanHex(patch.secondaryColor, '#FFFFFF');
  if (patch.credits !== undefined) data.credits = clampNum(patch.credits, 0, 100000, 0);
  if (patch.formation !== undefined) data.formation = patch.formation;
  if (patch.starterIds !== undefined) data.starterIds = patch.starterIds.slice(0, 5);
  if (patch.benchIds !== undefined) data.benchIds = patch.benchIds.slice(0, 10);
  if (patch.captainId !== undefined) data.captainId = cleanStr(patch.captainId, 128, '');
  if (patch.viceCaptainId !== undefined) data.viceCaptainId = cleanStr(patch.viceCaptainId, 128, '');
  if (patch.coCoachEmails !== undefined) {
    data.coCoachEmails = patch.coCoachEmails
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@') && e.length <= 200)
      .slice(0, 3);
  }
  if (patch.coCoachUids !== undefined) data.coCoachUids = patch.coCoachUids.slice(0, 3);
  if (patch.slotX !== undefined && patch.slotX.length === 5) {
    data.slotX = patch.slotX.map((n) => clampNum(n, 8, 92, 50));
  }
  if (patch.slotY !== undefined && patch.slotY.length === 5) {
    data.slotY = patch.slotY.map((n) => clampNum(n, 8, 94, 50));
  }
  if (patch.kit !== undefined) {
    data.kit = sanitizeTeamKit(patch.kit, patch.primaryColor, patch.secondaryColor);
  }

  try {
    const hasNewUpload =
      typeof patch.uploadedCrestDataUrl === 'string' &&
      isSafeImageDataUrl(patch.uploadedCrestDataUrl) &&
      Boolean(patch.updatedBy);
    if (hasNewUpload) {
      data.crestKey = `upload:${teamId}`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'leagues', leagueId, 'teams', teamId), data);
      batch.set(doc(db, 'leagues', leagueId, 'teamCrests', teamId), {
        teamId,
        leagueId,
        dataUrl: patch.uploadedCrestDataUrl,
        updatedBy: patch.updatedBy,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'leagues', leagueId, 'teams', teamId), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/teams/${teamId}`);
  }
}

export async function autoLinkCoCoachUid(leagueId: string, team: Team, user: FirebaseUser): Promise<void> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return;
  const emails = (team.coCoachEmails ?? []).map((e) => e.toLowerCase());
  const uids = team.coCoachUids ?? [];
  if (!emails.includes(email) || uids.includes(user.uid)) return;
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'teams', team.id), {
      coCoachUids: arrayUnion(user.uid),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if rules deny on race
  }
}

export async function deleteTeam(
  leagueId: string,
  teamId: string,
  teamPlayers: Player[],
  hasUploadedCrest = false,
  ownerId?: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const p of teamPlayers) {
      batch.update(doc(db, 'leagues', leagueId, 'players', p.id), {
        teamId: '',
        updatedAt: serverTimestamp(),
      });
    }
    if (hasUploadedCrest) {
      batch.delete(doc(db, 'leagues', leagueId, 'teamCrests', teamId));
    }
    if (ownerId) {
      const memberRef = doc(db, 'leagues', leagueId, 'members', ownerId);
      const memberSnap = await getDoc(memberRef);
      if (memberSnap.exists() && (memberSnap.data() as { teamId?: string }).teamId === teamId) {
        batch.update(memberRef, { teamId: '' });
      }
    }
    batch.delete(doc(db, 'leagues', leagueId, 'teams', teamId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}/teams/${teamId}`);
  }
}

export interface CreatePlayerInput {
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
  attributes: PlayerAttributes;
  stats?: Partial<PlayerStats>;
  uploadedAvatarDataUrl?: string | null;
}

function sanitizeAttrs(attrs: PlayerAttributes): PlayerAttributes {
  return {
    pace: clampInt(attrs.pace, 1, 100, 70),
    shooting: clampInt(attrs.shooting, 1, 100, 70),
    passing: clampInt(attrs.passing, 1, 100, 70),
    dribbling: clampInt(attrs.dribbling, 1, 100, 70),
    defending: clampInt(attrs.defending, 1, 100, 70),
    stamina: clampInt(attrs.stamina, 1, 100, 70),
  };
}

function sanitizeStats(stats?: Partial<PlayerStats>): PlayerStats {
  return {
    matches: clampNum(stats?.matches ?? 0, 0, 1000, 0),
    goals: clampNum(stats?.goals ?? 0, 0, 2000, 0),
    assists: clampNum(stats?.assists ?? 0, 0, 2000, 0),
    saves: clampNum(stats?.saves ?? 0, 0, 5000, 0),
    penaltiesSaved: clampNum(stats?.penaltiesSaved ?? 0, 0, 500, 0),
    cleanSheets: clampNum(stats?.cleanSheets ?? 0, 0, 1000, 0),
    goalsConceded: clampNum(stats?.goalsConceded ?? 0, 0, 5000, 0),
    yellowCards: clampNum(stats?.yellowCards ?? 0, 0, 500, 0),
    redCards: clampNum(stats?.redCards ?? 0, 0, 200, 0),
    ownGoals: clampNum(stats?.ownGoals ?? 0, 0, 200, 0),
    mvps: clampNum(stats?.mvps ?? 0, 0, 500, 0),
    fantasyPoints: clampNum(stats?.fantasyPoints ?? 0, -5000, 10000, 0),
  };
}

const VALID_INJURY_STATUSES = new Set(Object.keys(INJURY_STATUS_LABELS) as InjuryStatus[]);
const VALID_INJURY_SEVERITIES = new Set(Object.keys(INJURY_SEVERITY_LABELS) as InjurySeverity[]);

export function sanitizePlayerInjury(
  input: Partial<PlayerInjury>,
  reportedBy: string,
): PlayerInjury {
  const status = input.status && VALID_INJURY_STATUSES.has(input.status) ? input.status : 'infortunato';
  const severity = input.severity && VALID_INJURY_SEVERITIES.has(input.severity) ? input.severity : 'media';
  return {
    status,
    severity,
    type: cleanStr(input.type || 'Infortunio da valutare', 80, 'Infortunio da valutare'),
    expectedReturn: cleanStr(input.expectedReturn || 'Da valutare', 40, 'Da valutare'),
    notes: cleanStr(input.notes || '', 200, ''),
    reportedAt: cleanStr(input.reportedAt || new Date().toISOString().slice(0, 10), 40, new Date().toISOString().slice(0, 10)),
    reportedBy: cleanStr(reportedBy, 128, 'system'),
  };
}

export async function setPlayerInjury(
  leagueId: string,
  playerId: string,
  injury: Partial<PlayerInjury> | null,
  reportedBy: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leagues', leagueId, 'players', playerId), {
      injury: injury ? sanitizePlayerInjury(injury, reportedBy) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${playerId}`);
  }
}

export async function createPlayer(
  leagueId: string,
  userId: string,
  input: CreatePlayerInput,
): Promise<string> {
  const playerId = makeId('pl');
  const hasUpload = Boolean(
    typeof input.uploadedAvatarDataUrl === 'string' && isSafeImageDataUrl(input.uploadedAvatarDataUrl),
  );
  const photoUrl = hasUpload ? `upload:${playerId}` : cleanStr(input.photoUrl, 300, '');

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'leagues', leagueId, 'players', playerId), {
      id: playerId,
      leagueId,
      createdBy: userId,
      firstName: cleanStr(input.firstName, 50, 'Nome'),
      lastName: cleanStr(input.lastName, 50, 'Cognome'),
      age: clampInt(input.age, 14, 60, 24),
      role: input.role,
      ...(input.secondaryRole ? { secondaryRole: input.secondaryRole } : {}),
      nationality: cleanStr(input.nationality, 50, 'Italia'),
      clubName: cleanStr(input.clubName, 60, 'Svincolato'),
      teamId: cleanStr(input.teamId, 128, ''),
      value: clampNum(input.value, 1, 50000, 10),
      overall: clampInt(input.overall, 1, 100, 72),
      shirtNumber: clampInt(input.shirtNumber, 1, 99, 10),
      photoUrl,
      avatarAccent: cleanHex(input.avatarAccent, '#2563EB'),
      stats: sanitizeStats(input.stats ?? EMPTY_PLAYER_STATS),
      attributes: sanitizeAttrs(input.attributes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (hasUpload && input.uploadedAvatarDataUrl) {
      batch.set(doc(db, 'leagues', leagueId, 'playerAvatars', playerId), {
        playerId,
        leagueId,
        dataUrl: input.uploadedAvatarDataUrl,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return playerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}/players/${playerId}`);
  }
}

export async function updatePlayer(
  leagueId: string,
  playerId: string,
  patch: Partial<CreatePlayerInput> & { updatedBy?: string; removeUploadedAvatar?: boolean },
  isAdmin: boolean,
): Promise<void> {
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.firstName !== undefined) data.firstName = cleanStr(patch.firstName, 50, 'Nome');
  if (patch.lastName !== undefined) data.lastName = cleanStr(patch.lastName, 50, 'Cognome');
  if (patch.age !== undefined) data.age = clampInt(patch.age, 14, 60, 24);
  if (patch.role !== undefined) data.role = patch.role;
  if (patch.secondaryRole !== undefined) data.secondaryRole = patch.secondaryRole;
  if (patch.nationality !== undefined) data.nationality = cleanStr(patch.nationality, 50, 'Italia');
  if (patch.clubName !== undefined) data.clubName = cleanStr(patch.clubName, 60, 'Svincolato');
  if (patch.value !== undefined) data.value = clampNum(patch.value, 1, 50000, 10);
  if (patch.overall !== undefined) data.overall = clampInt(patch.overall, 1, 100, 70);
  if (patch.shirtNumber !== undefined) data.shirtNumber = clampInt(patch.shirtNumber, 1, 99, 10);
  if (patch.photoUrl !== undefined) data.photoUrl = cleanStr(patch.photoUrl, 300, '');
  if (patch.avatarAccent !== undefined) data.avatarAccent = cleanHex(patch.avatarAccent, '#2563EB');
  if (patch.attributes !== undefined) data.attributes = sanitizeAttrs(patch.attributes);
  if (isAdmin) {
    if (patch.teamId !== undefined) data.teamId = cleanStr(patch.teamId, 128, '');
    if (patch.stats !== undefined) data.stats = sanitizeStats(patch.stats);
  }

  try {
    const hasNewUpload =
      typeof patch.uploadedAvatarDataUrl === 'string' &&
      isSafeImageDataUrl(patch.uploadedAvatarDataUrl) &&
      Boolean(patch.updatedBy);

    if (hasNewUpload) {
      data.photoUrl = `upload:${playerId}`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'leagues', leagueId, 'players', playerId), data);
      batch.set(doc(db, 'leagues', leagueId, 'playerAvatars', playerId), {
        playerId,
        leagueId,
        dataUrl: patch.uploadedAvatarDataUrl,
        updatedBy: patch.updatedBy,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    if (patch.removeUploadedAvatar) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'leagues', leagueId, 'players', playerId), data);
      batch.delete(doc(db, 'leagues', leagueId, 'playerAvatars', playerId));
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'leagues', leagueId, 'players', playerId), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/players/${playerId}`);
  }
}

export async function deletePlayer(leagueId: string, player: Player, ownerTeam?: Team): Promise<void> {
  try {
    const batch = writeBatch(db);
    if (ownerTeam) {
      batch.update(doc(db, 'leagues', leagueId, 'teams', ownerTeam.id), {
        starterIds: ownerTeam.starterIds.filter((id) => id !== player.id),
        benchIds: ownerTeam.benchIds.filter((id) => id !== player.id),
        captainId: ownerTeam.captainId === player.id ? '' : ownerTeam.captainId,
        updatedAt: serverTimestamp(),
      });
    }
    if (player.photoUrl.startsWith('upload:')) {
      batch.delete(doc(db, 'leagues', leagueId, 'playerAvatars', player.id));
    }
    batch.delete(doc(db, 'leagues', leagueId, 'players', player.id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leagues/${leagueId}/players/${player.id}`);
  }
}

export async function executeMarketBuy(
  leagueId: string,
  executedBy: string,
  player: Player,
  toTeam: Team,
  price: number,
  note: string,
  benchMax: number,
  teamPlayers?: Player[],
): Promise<void> {
  const amount = clampNum(price, 0, 50000, player.value);
  if (toTeam.credits < amount) {
    throw new Error(`${toTeam.name} non ha crediti sufficienti (${toTeam.credits} disponibili, ${amount} richiesti).`);
  }
  const currentRoster =
    teamPlayers ??
    (
      await getDocs(
        query(collection(db, 'leagues', leagueId, 'players'), where('teamId', '==', toTeam.id)),
      )
    ).docs.map((d) => d.data() as Player);
  const roleCheck = checkTeamRoleLimit(currentRoster, player.role, player.id);
  if (!roleCheck.allowed) {
    throw new Error(`${toTeam.name}: ${roleCheck.message}`);
  }
  const transferId = makeId('tr');
  const shouldAddStarter = toTeam.starterIds.length < 5 && !toTeam.starterIds.includes(player.id);
  const nextStarters = shouldAddStarter ? [...toTeam.starterIds, player.id] : toTeam.starterIds;
  const nextBench =
    !shouldAddStarter && toTeam.benchIds.length < benchMax && !toTeam.benchIds.includes(player.id)
      ? [...toTeam.benchIds, player.id]
      : toTeam.benchIds;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      teamId: toTeam.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', toTeam.id), {
      credits: clampNum(toTeam.credits - amount, 0, 100000, 0),
      starterIds: nextStarters,
      benchIds: nextBench,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leagues', leagueId, 'transfers', transferId), {
      id: transferId,
      leagueId,
      playerId: player.id,
      playerName: cleanStr(`${player.firstName} ${player.lastName}`, 110),
      type: 'buy',
      fromTeamId: '',
      fromTeamName: 'Mercato Svincolati',
      toTeamId: toTeam.id,
      toTeamName: cleanStr(toTeam.name, 80),
      amount,
      note: cleanStr(note, 200, 'Acquisto dal mercato'),
      executedBy,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/transfers/${transferId}`);
  }
}

export async function executeMarketSell(
  leagueId: string,
  executedBy: string,
  player: Player,
  fromTeam: Team,
  price: number,
  note: string,
): Promise<void> {
  const amount = clampNum(price, 0, 50000, player.value);
  const transferId = makeId('tr');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      teamId: '',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', fromTeam.id), {
      credits: clampNum(fromTeam.credits + amount, 0, 100000, fromTeam.credits),
      starterIds: fromTeam.starterIds.filter((id) => id !== player.id),
      benchIds: fromTeam.benchIds.filter((id) => id !== player.id),
      captainId: fromTeam.captainId === player.id ? '' : fromTeam.captainId,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leagues', leagueId, 'transfers', transferId), {
      id: transferId,
      leagueId,
      playerId: player.id,
      playerName: cleanStr(`${player.firstName} ${player.lastName}`, 110),
      type: 'sell',
      fromTeamId: fromTeam.id,
      fromTeamName: cleanStr(fromTeam.name, 80),
      toTeamId: '',
      toTeamName: 'Mercato Svincolati',
      amount,
      note: cleanStr(note, 200, 'Cessione sul mercato'),
      executedBy,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/transfers/${transferId}`);
  }
}

export async function executeMarketTransfer(
  leagueId: string,
  executedBy: string,
  player: Player,
  fromTeam: Team,
  toTeam: Team,
  price: number,
  note: string,
  benchMax: number,
  toTeamPlayers?: Player[],
): Promise<void> {
  const amount = clampNum(price, 0, 50000, player.value);
  if (toTeam.credits < amount) {
    throw new Error(`${toTeam.name} non ha crediti sufficienti.`);
  }
  const currentRoster =
    toTeamPlayers ??
    (
      await getDocs(
        query(collection(db, 'leagues', leagueId, 'players'), where('teamId', '==', toTeam.id)),
      )
    ).docs.map((d) => d.data() as Player);
  const roleCheck = checkTeamRoleLimit(currentRoster, player.role, player.id);
  if (!roleCheck.allowed) {
    throw new Error(`${toTeam.name}: ${roleCheck.message}`);
  }
  const transferId = makeId('tr');
  const shouldAddStarter = toTeam.starterIds.length < 5 && !toTeam.starterIds.includes(player.id);
  const nextStarters = shouldAddStarter ? [...toTeam.starterIds, player.id] : toTeam.starterIds;
  const nextBench =
    !shouldAddStarter && toTeam.benchIds.length < benchMax && !toTeam.benchIds.includes(player.id)
      ? [...toTeam.benchIds, player.id]
      : toTeam.benchIds;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leagues', leagueId, 'players', player.id), {
      teamId: toTeam.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', fromTeam.id), {
      credits: clampNum(fromTeam.credits + amount, 0, 100000, fromTeam.credits),
      starterIds: fromTeam.starterIds.filter((id) => id !== player.id),
      benchIds: fromTeam.benchIds.filter((id) => id !== player.id),
      captainId: fromTeam.captainId === player.id ? '' : fromTeam.captainId,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leagues', leagueId, 'teams', toTeam.id), {
      credits: clampNum(toTeam.credits - amount, 0, 100000, 0),
      starterIds: nextStarters,
      benchIds: nextBench,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leagues', leagueId, 'transfers', transferId), {
      id: transferId,
      leagueId,
      playerId: player.id,
      playerName: cleanStr(`${player.firstName} ${player.lastName}`, 110),
      type: 'transfer',
      fromTeamId: fromTeam.id,
      fromTeamName: cleanStr(fromTeam.name, 80),
      toTeamId: toTeam.id,
      toTeamName: cleanStr(toTeam.name, 80),
      amount,
      note: cleanStr(note, 200, 'Trasferimento tra squadre'),
      executedBy,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/transfers/${transferId}`);
  }
}

export async function generateLeagueSchedule(
  league: League,
  teams: Team[],
  existingMatches: Match[],
  adminUid: string,
  replacePlayed = false,
): Promise<number> {
  if (teams.length < 2) {
    throw new Error('Servono almeno 2 squadre per generare il calendario.');
  }
  const fixtures = generateRoundRobinSchedule(teams, league.doubleRoundRobin);
  try {
    const batch = writeBatch(db);
    for (const m of existingMatches) {
      if (replacePlayed || m.status === 'scheduled') {
        batch.delete(doc(db, 'leagues', league.id, 'matches', m.id));
      }
    }
    for (const f of fixtures) {
      const matchId = makeId('mt');
      batch.set(doc(db, 'leagues', league.id, 'matches', matchId), {
        id: matchId,
        leagueId: league.id,
        matchday: f.matchday,
        leg: f.leg,
        homeTeamId: f.homeTeamId,
        homeTeamName: cleanStr(f.homeTeamName, 80),
        awayTeamId: f.awayTeamId,
        awayTeamName: cleanStr(f.awayTeamName, 80),
        status: 'scheduled',
        halfDurationMinutes: league.halfDurationMinutes,
        homeGoals: 0,
        awayGoals: 0,
        homeFantasyPoints: 0,
        awayFantasyPoints: 0,
        mvpPlayerId: '',
        mvpPlayerName: '',
        notes: '',
        playedAt: '',
        updatedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return fixtures.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${league.id}/matches`);
  }
}

export async function loadMatchDetails(
  leagueId: string,
  matchId: string,
): Promise<{ performances: MatchPerformance[]; events: MatchEvent[] }> {
  try {
    const [perfSnap, evtSnap] = await Promise.all([
      getDocs(query(collection(db, 'leagues', leagueId, 'matches', matchId, 'performances'), limit(60))),
      getDocs(query(collection(db, 'leagues', leagueId, 'matches', matchId, 'events'), limit(100))),
    ]);
    const performances = perfSnap.docs.map((d) => d.data() as MatchPerformance);
    const events = evtSnap.docs
      .map((d) => d.data() as MatchEvent)
      .sort((a, b) => a.half - b.half || a.minute - b.minute);
    return { performances, events };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `leagues/${leagueId}/matches/${matchId}`);
  }
}

export interface SaveMatchResultInput {
  league: League;
  match: Match;
  adminUid: string;
  halfDurationMinutes: number;
  homeGoals: number;
  awayGoals: number;
  mvpPlayerId: string;
  mvpPlayerName: string;
  notes: string;
  performances: Omit<MatchPerformance, 'fantasyPoints' | 'updatedAt'>[];
  events: Omit<MatchEvent, 'createdAt'>[];
  previousPerformances: MatchPerformance[];
  previousEvents: MatchEvent[];
  allPlayers: Player[];
  homeTeam?: Team;
  awayTeam?: Team;
}

export async function saveMatchResult(input: SaveMatchResultInput): Promise<void> {
  const { league, match, adminUid, performances, previousPerformances, events, previousEvents, allPlayers, homeTeam, awayTeam } = input;
  const homeConcededZero = input.awayGoals === 0;
  const awayConcededZero = input.homeGoals === 0;

  const isCustom = isCustomLeague(league);
  const customSettings = resolveCustomSettings(league);

  const computedPerfs = performances.map((p) => {
    const isHome = p.teamId === match.homeTeamId;
    const teamZero = isHome ? homeConcededZero : awayConcededZero;
    const pts = isCustom
      ? calculateCustomPerformancePoints(p, league.scoringRules, customSettings, {
          isHomeTeam: isHome,
          isDerby: Boolean(match.isDerby),
        }).total
      : calculatePerformancePoints(p, league.scoringRules, teamZero);
    return { ...p, fantasyPoints: pts };
  });

  // Resolve automatic bench substitutions by role and compute team fantasy totals from active players
  const homePerfsList = computedPerfs.filter((p) => p.teamId === match.homeTeamId);
  const awayPerfsList = computedPerfs.filter((p) => p.teamId === match.awayTeamId);

  const homeSubs = resolveTeamAutoSubstitutions({
    starterIds: homeTeam?.starterIds ?? [],
    benchIds: homeTeam?.benchIds ?? [],
    performances: homePerfsList,
    players: allPlayers.filter((p) => p.teamId === match.homeTeamId),
  });
  const awaySubs = resolveTeamAutoSubstitutions({
    starterIds: awayTeam?.starterIds ?? [],
    benchIds: awayTeam?.benchIds ?? [],
    performances: awayPerfsList,
    players: allPlayers.filter((p) => p.teamId === match.awayTeamId),
  });

  const autoSubInSet = new Set([...homeSubs.autoSubbedInIds, ...awaySubs.autoSubbedInIds]);
  for (const p of computedPerfs) {
    if (autoSubInSet.has(p.playerId)) {
      p.subbedIn = true;
    }
  }

  const homeFantasyPoints = homePerfsList.length > 0 ? homeSubs.totalPoints : 0;
  const awayFantasyPoints = awayPerfsList.length > 0 ? awaySubs.totalPoints : 0;

  // Compute player stat deltas between previous saved performances and new ones
  const prevMap = new Map<string, MatchPerformance>();
  for (const pp of previousPerformances) {
    prevMap.set(pp.playerId, pp);
  }
  const newMap = new Map<string, Omit<MatchPerformance, 'updatedAt'>>();
  for (const np of computedPerfs) {
    newMap.set(np.playerId, np);
  }
  const touchedPlayerIds = new Set<string>([...prevMap.keys(), ...newMap.keys()]);

  try {
    const batch = writeBatch(db);
    const matchRef = doc(db, 'leagues', league.id, 'matches', match.id);

    const matchPatch: Record<string, unknown> = {
      status: 'played',
      halfDurationMinutes: clampInt(input.halfDurationMinutes, 10, 120, league.halfDurationMinutes),
      homeGoals: clampInt(input.homeGoals, 0, 100, 0),
      awayGoals: clampInt(input.awayGoals, 0, 100, 0),
      homeFantasyPoints: Math.round(homeFantasyPoints * 100) / 100,
      awayFantasyPoints: Math.round(awayFantasyPoints * 100) / 100,
      mvpPlayerId: cleanStr(input.mvpPlayerId, 128, ''),
      mvpPlayerName: cleanStr(input.mvpPlayerName, 110, ''),
      notes: cleanStr(input.notes, 300, ''),
      playedAt: match.playedAt || new Date().toISOString().slice(0, 10),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (match.isDerby !== undefined) matchPatch.isDerby = Boolean(match.isDerby);

    batch.update(matchRef, matchPatch);

    // Save performances
    for (const p of computedPerfs) {
      const perfRef = doc(db, 'leagues', league.id, 'matches', match.id, 'performances', p.playerId);
      const perfPayload: Record<string, unknown> = {
        playerId: p.playerId,
        playerName: cleanStr(p.playerName, 110),
        teamId: p.teamId,
        role: p.role,
        started: Boolean(p.started),
        subbedIn: Boolean(p.subbedIn),
        subbedOut: Boolean(p.subbedOut),
        minutesPlayed: clampInt(p.minutesPlayed, 0, 100, 0),
        goals: clampInt(p.goals, 0, 30, 0),
        assists: clampInt(p.assists, 0, 30, 0),
        saves: clampInt(p.saves, 0, 80, 0),
        penaltiesSaved: clampInt(p.penaltiesSaved, 0, 10, 0),
        cleanSheet: Boolean(p.cleanSheet),
        goalsConceded: clampInt(p.goalsConceded, 0, 30, 0),
        yellowCards: clampInt(p.yellowCards, 0, 2, 0),
        doubleYellowRed: Boolean(p.doubleYellowRed),
        redCards: clampInt(p.redCards, 0, 1, 0),
        ownGoals: clampInt(p.ownGoals, 0, 10, 0),
        isMvp: Boolean(p.isMvp),
        isCaptain: Boolean(p.isCaptain),
        fantasyPoints: p.fantasyPoints,
        updatedAt: serverTimestamp(),
      };
      if (isCustom) {
        perfPayload.isViceCaptain = Boolean(p.isViceCaptain);
        perfPayload.isWinningGoal = Boolean(p.isWinningGoal);
        perfPayload.isDrawGoal = Boolean(p.isDrawGoal);
        perfPayload.penaltyMissed = clampInt(p.penaltyMissed ?? 0, 0, 10, 0);
        perfPayload.foulsNormal = clampInt(p.foulsNormal ?? 0, 0, 30, 0);
        perfPayload.foulsNoCard = clampInt(p.foulsNoCard ?? 0, 0, 30, 0);
        perfPayload.foulsFreeKick = clampInt(p.foulsFreeKick ?? 0, 0, 20, 0);
        perfPayload.baseVote = clampNum(p.baseVote ?? league.scoringRules.baseVote ?? 6, 0, 10, 6);
      }
      batch.set(perfRef, perfPayload);
    }

    // Delete removed old events and write new events
    for (const oldEvt of previousEvents) {
      batch.delete(doc(db, 'leagues', league.id, 'matches', match.id, 'events', oldEvt.id));
    }
    for (const evt of events) {
      const eid = evt.id || makeId('ev');
      batch.set(doc(db, 'leagues', league.id, 'matches', match.id, 'events', eid), {
        id: eid,
        minute: clampInt(evt.minute, 0, 100, 1),
        half: evt.half === 2 ? 2 : 1,
        type: evt.type,
        teamId: evt.teamId,
        playerId: evt.playerId,
        playerName: cleanStr(evt.playerName, 110),
        secondaryPlayerId: cleanStr(evt.secondaryPlayerId, 128, ''),
        secondaryPlayerName: cleanStr(evt.secondaryPlayerName, 110, ''),
        createdAt: serverTimestamp(),
      });
    }

    // Update cumulative stats on players
    for (const pid of touchedPlayerIds) {
      const player = allPlayers.find((pl) => pl.id === pid);
      if (!player) continue;
      const oldP = prevMap.get(pid);
      const newP = newMap.get(pid);

      const oldPlayed = oldP && (oldP.started || oldP.subbedIn) ? 1 : 0;
      const newPlayed = newP && (newP.started || newP.subbedIn) ? 1 : 0;

      const updatedStats: PlayerStats = {
        matches: Math.max(0, player.stats.matches - oldPlayed + newPlayed),
        goals: Math.max(0, player.stats.goals - (oldP?.goals ?? 0) + (newP?.goals ?? 0)),
        assists: Math.max(0, player.stats.assists - (oldP?.assists ?? 0) + (newP?.assists ?? 0)),
        saves: Math.max(0, player.stats.saves - (oldP?.saves ?? 0) + (newP?.saves ?? 0)),
        penaltiesSaved: Math.max(0, player.stats.penaltiesSaved - (oldP?.penaltiesSaved ?? 0) + (newP?.penaltiesSaved ?? 0)),
        cleanSheets: Math.max(0, player.stats.cleanSheets - (oldP?.cleanSheet ? 1 : 0) + (newP?.cleanSheet ? 1 : 0)),
        goalsConceded: Math.max(0, player.stats.goalsConceded - (oldP?.goalsConceded ?? 0) + (newP?.goalsConceded ?? 0)),
        yellowCards: Math.max(0, player.stats.yellowCards - (oldP?.yellowCards ?? 0) + (newP?.yellowCards ?? 0)),
        redCards: Math.max(
          0,
          player.stats.redCards - (oldP?.redCards ?? 0) - (oldP?.doubleYellowRed ? 1 : 0) + (newP?.redCards ?? 0) + (newP?.doubleYellowRed ? 1 : 0),
        ),
        ownGoals: Math.max(0, player.stats.ownGoals - (oldP?.ownGoals ?? 0) + (newP?.ownGoals ?? 0)),
        mvps: Math.max(0, player.stats.mvps - (oldP?.isMvp ? 1 : 0) + (newP?.isMvp ? 1 : 0)),
        fantasyPoints: Math.round((player.stats.fantasyPoints - (oldP?.fantasyPoints ?? 0) + (newP?.fantasyPoints ?? 0)) * 100) / 100,
      };

      batch.update(doc(db, 'leagues', league.id, 'players', pid), {
        stats: updatedStats,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${league.id}/matches/${match.id}`);
  }
}

export async function createInventedPlayersBatch(leagueId: string, userId: string): Promise<number> {
  // Explicitly user-triggered fictional test roster (100% invented names, Futsal roles only)
  const fictional: Array<{
    firstName: string;
    lastName: string;
    age: number;
    role: FutsalRole;
    nationality: string;
    clubName: string;
    value: number;
    overall: number;
    shirtNumber: number;
    accent: string;
    attrs: PlayerAttributes;
  }> = [
    { firstName: 'Dario', lastName: 'Bellini', age: 27, role: FutsalRole.POR, nationality: 'Italia', clubName: 'Vortex Arena', value: 28, overall: 83, shirtNumber: 1, accent: '#F59E0B', attrs: { pace: 68, shooting: 48, passing: 79, dribbling: 62, defending: 86, stamina: 80 } },
    { firstName: 'Tomas', lastName: 'Navarro', age: 25, role: FutsalRole.POR, nationality: 'Spagna', clubName: 'Real Nord', value: 24, overall: 79, shirtNumber: 12, accent: '#D97706', attrs: { pace: 64, shooting: 45, passing: 76, dribbling: 58, defending: 82, stamina: 77 } },
    { firstName: 'Matteo', lastName: 'Riva', age: 29, role: FutsalRole.ULT, nationality: 'Italia', clubName: 'Atletico Vetro', value: 30, overall: 84, shirtNumber: 4, accent: '#2563EB', attrs: { pace: 78, shooting: 74, passing: 87, dribbling: 76, defending: 89, stamina: 85 } },
    { firstName: 'Lucas', lastName: 'Ferraz', age: 24, role: FutsalRole.LAT, nationality: 'Brasile', clubName: 'Olimpia Porto', value: 38, overall: 87, shirtNumber: 7, accent: '#06B6D4', attrs: { pace: 92, shooting: 83, passing: 84, dribbling: 91, defending: 69, stamina: 88 } },
    { firstName: 'Nikola', lastName: 'Kovac', age: 26, role: FutsalRole.PIV, nationality: 'Croazia', clubName: 'Dynamo Stella', value: 36, overall: 86, shirtNumber: 9, accent: '#EF4444', attrs: { pace: 80, shooting: 91, passing: 77, dribbling: 82, defending: 60, stamina: 81 } },
    { firstName: 'Enzo', lastName: 'Moretti', age: 23, role: FutsalRole.UNI, nationality: 'Italia', clubName: 'Vortex Arena', value: 32, overall: 82, shirtNumber: 10, accent: '#10B981', attrs: { pace: 84, shooting: 80, passing: 85, dribbling: 84, defending: 79, stamina: 89 } },
    { firstName: 'Samuele', lastName: 'Greco', age: 22, role: FutsalRole.LAT, nationality: 'Italia', clubName: 'Aurora Five', value: 22, overall: 76, shirtNumber: 11, accent: '#0EA5E9', attrs: { pace: 86, shooting: 72, passing: 75, dribbling: 81, defending: 65, stamina: 83 } },
    { firstName: 'Rafael', lastName: 'Mendes', age: 28, role: FutsalRole.PIV, nationality: 'Portogallo', clubName: 'Sporting Borgo', value: 31, overall: 81, shirtNumber: 19, accent: '#DC2626', attrs: { pace: 76, shooting: 86, passing: 73, dribbling: 79, defending: 58, stamina: 79 } },
  ];

  try {
    const batch = writeBatch(db);
    for (const f of fictional) {
      const pid = makeId('pl');
      batch.set(doc(db, 'leagues', leagueId, 'players', pid), {
        id: pid,
        leagueId,
        createdBy: userId,
        firstName: f.firstName,
        lastName: f.lastName,
        age: f.age,
        role: f.role,
        nationality: f.nationality,
        clubName: f.clubName,
        teamId: '',
        value: f.value,
        overall: f.overall,
        shirtNumber: f.shirtNumber,
        photoUrl: '',
        avatarAccent: f.accent,
        stats: { ...EMPTY_PLAYER_STATS },
        attributes: f.attrs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return fictional.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/players`);
  }
}

export interface SeedSerieA1Options {
  includeRealTeams: boolean;
  generateSchedule: boolean;
  initialCredits: number;
  halfDurationMinutes: number;
  doubleRoundRobin: boolean;
  benchSize: number;
}

export async function seedSerieA1IntoLeague(
  leagueId: string,
  adminUid: string,
  options: SeedSerieA1Options,
): Promise<{ teamsCreated: number; playersCreated: number; matchesCreated: number }> {
  const clubToTeamId = new Map<string, string>();
  const createdTeams: Team[] = [];
  const teamPlayerIds = new Map<string, Array<{ id: string; role: FutsalRole; overall: number }>>();
  const template = FORMATION_TEMPLATES['1-2-1'];

  // Prepare batch operations in chunks (< 400 per Firestore batch)
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  if (options.includeRealTeams) {
    for (const club of SERIE_A1_CLUBS) {
      const teamId = makeId('tm');
      clubToTeamId.set(club.id, teamId);
      teamPlayerIds.set(teamId, []);
    }
  }

  let playersCreated = 0;
  for (const pl of SERIE_A1_PLAYERS) {
    const playerId = makeId('pl');
    const assignedTeamId = options.includeRealTeams ? (clubToTeamId.get(pl.clubId) ?? '') : '';
    if (assignedTeamId) {
      teamPlayerIds.get(assignedTeamId)?.push({
        id: playerId,
        role: pl.role,
        overall: pl.overall,
      });
    }
    playersCreated += 1;

    ops.push((batch) => {
      batch.set(doc(db, 'leagues', leagueId, 'players', playerId), {
        id: playerId,
        leagueId,
        createdBy: adminUid,
        firstName: cleanStr(pl.firstName, 50, 'Nome'),
        lastName: cleanStr(pl.lastName, 50, 'Cognome'),
        age: clampInt(pl.age, 14, 60, 26),
        role: pl.role,
        nationality: cleanStr(pl.nationality, 50, 'Italia'),
        clubName: cleanStr(pl.clubName, 60, 'Serie A1'),
        teamId: assignedTeamId,
        value: clampNum(pl.value, 1, 50000, 20),
        overall: clampInt(pl.overall, 1, 100, 78),
        shirtNumber: clampInt(pl.shirtNumber, 1, 99, 10),
        photoUrl: '',
        avatarAccent: cleanHex(FUTSAL_ROLE_COLORS[pl.role], '#0EA5E9'),
        stats: { ...EMPTY_PLAYER_STATS },
        attributes: sanitizeAttrs(buildAttributesForRole(pl.role, pl.overall)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  }

  const teamOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  if (options.includeRealTeams) {
    const maxBench = clampInt(options.benchSize, 1, 10, 7);
    for (const club of SERIE_A1_CLUBS) {
      const teamId = clubToTeamId.get(club.id)!;
      const roster = [...(teamPlayerIds.get(teamId) ?? [])];
      // Pick 1 best POR + 4 best outfield players as starters
      const gks = roster.filter((r) => r.role === FutsalRole.POR).sort((a, b) => b.overall - a.overall);
      const outfield = roster.filter((r) => r.role !== FutsalRole.POR).sort((a, b) => b.overall - a.overall);
      const starters = [
        ...(gks.slice(0, 1)),
        ...(outfield.slice(0, 4)),
      ].slice(0, 5);
      const starterSet = new Set(starters.map((s) => s.id));
      const bench = roster
        .filter((r) => !starterSet.has(r.id))
        .slice(0, maxBench)
        .map((r) => r.id);
      const captainId = starters[starters.length - 1]?.id ?? starters[0]?.id ?? '';
      const kit = sanitizeTeamKit(
        {
          templateId: 'custom',
          pattern: club.kitPattern,
          collar: club.kitCollar,
          primaryColor: club.primaryColor,
          secondaryColor: club.secondaryColor,
          accentColor: club.accentColor,
          numberColor: club.numberColor,
          shirtNumber: 10,
        },
        club.primaryColor,
        club.secondaryColor,
      );
      const teamDoc: Team = {
        id: teamId,
        leagueId,
        ownerId: adminUid,
        name: cleanStr(club.name, 60),
        shortName: cleanStr(club.shortName, 5, 'FC').toUpperCase(),
        crestKey: club.crestKey,
        primaryColor: cleanHex(club.primaryColor, '#0B3B8C'),
        secondaryColor: cleanHex(club.secondaryColor, '#FFFFFF'),
        credits: clampNum(options.initialCredits, 0, 100000, 500),
        formation: '1-2-1',
        starterIds: starters.map((s) => s.id),
        benchIds: bench,
        captainId,
        slotX: [...template.slotX],
        slotY: [...template.slotY],
        kit,
      };
      createdTeams.push(teamDoc);

      teamOps.push((batch) => {
        batch.set(doc(db, 'leagues', leagueId, 'teams', teamId), {
          ...teamDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }
  }

  let matchesCreated = 0;
  const matchOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  if (options.includeRealTeams && options.generateSchedule && createdTeams.length >= 2) {
    const fixtures = generateRoundRobinSchedule(createdTeams, options.doubleRoundRobin);
    matchesCreated = fixtures.length;
    for (const f of fixtures) {
      const matchId = makeId('mt');
      matchOps.push((batch) => {
        batch.set(doc(db, 'leagues', leagueId, 'matches', matchId), {
          id: matchId,
          leagueId,
          matchday: f.matchday,
          leg: f.leg,
          homeTeamId: f.homeTeamId,
          homeTeamName: cleanStr(f.homeTeamName, 80),
          awayTeamId: f.awayTeamId,
          awayTeamName: cleanStr(f.awayTeamName, 80),
          status: 'scheduled',
          halfDurationMinutes: clampInt(options.halfDurationMinutes, 10, 120, 40),
          homeGoals: 0,
          awayGoals: 0,
          homeFantasyPoints: 0,
          awayFantasyPoints: 0,
          mvpPlayerId: '',
          mvpPlayerName: '',
          notes: '',
          playedAt: '',
          updatedBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }
  }

  const allOps = [...teamOps, ...ops, ...matchOps];
  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < allOps.length; i += CHUNK_SIZE) {
      const chunk = allOps.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const apply of chunk) {
        apply(batch);
      }
      await batch.commit();
    }
    return {
      teamsCreated: options.includeRealTeams ? createdTeams.length : 0,
      playersCreated,
      matchesCreated,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/serieA1Seed`);
  }
}

// ------------------------------------------------------------------
// Variable-Price Live Auctions (Mercato ad Asta)
// ------------------------------------------------------------------

export async function createAuction(
  leagueId: string,
  userId: string,
  input: {
    player: Player;
    basePrice: number;
    minIncrement: number;
    durationMinutes: number;
    note?: string;
  },
): Promise<string> {
  if (input.player.teamId !== '') {
    throw new Error('Puoi aprire un’asta solo per un calciatore svincolato.');
  }
  const basePrice = clampNum(input.basePrice, 1, 50000, Math.max(1, input.player.value));
  const minIncrement = clampNum(input.minIncrement, 1, 1000, 1);
  const durationMinutes = clampInt(input.durationMinutes, 1, 10080, 15);
  const endsAtMs = Math.round(Date.now() + durationMinutes * 60 * 1000);
  const auctionId = makeId('au');
  const path = `leagues/${leagueId}/auctions/${auctionId}`;
  const fullName = cleanStr(`${input.player.firstName} ${input.player.lastName}`, 110, 'Calciatore');

  try {
    await setDoc(doc(db, path), {
      id: auctionId,
      leagueId,
      playerId: input.player.id,
      playerName: fullName,
      playerRole: input.player.role,
      playerClub: cleanStr(input.player.clubName, 60),
      playerOverall: clampInt(input.player.overall, 1, 100, 70),
      basePrice,
      minIncrement,
      currentBid: 0,
      highestBidderTeamId: '',
      highestBidderTeamName: '',
      highestBidderUid: '',
      bidCount: 0,
      status: 'open',
      endsAtMs,
      note: cleanStr(input.note ?? '', 200),
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return auctionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function placeAuctionBid(
  leagueId: string,
  bidderUid: string,
  auctionId: string,
  team: Team,
  rawAmount: number,
  committedOnOtherAuctions = 0,
  teamPlayers?: Player[],
  expectedPlayerRole?: FutsalRole,
): Promise<{ nextBid: number; extended: boolean }> {
  const amount = clampNum(rawAmount, 1, 50000, 0);
  if (amount <= 0) {
    throw new Error('Inserisci un importo valido in crediti.');
  }

  const liveTeamPlayers =
    teamPlayers ??
    (
      await getDocs(
        query(collection(db, 'leagues', leagueId, 'players'), where('teamId', '==', team.id)),
      )
    ).docs.map((d) => d.data() as Player);

  if (expectedPlayerRole) {
    const roleCheck = checkTeamRoleLimit(liveTeamPlayers, expectedPlayerRole);
    if (!roleCheck.allowed) {
      throw new Error(`${team.name}: ${roleCheck.message}`);
    }
  }

  const auctionRef = doc(db, 'leagues', leagueId, 'auctions', auctionId);
  const teamRef = doc(db, 'leagues', leagueId, 'teams', team.id);
  const bidId = makeId('bid');
  const bidRef = doc(db, 'leagues', leagueId, 'auctions', auctionId, 'bids', bidId);

  try {
    return await runTransaction(db, async (tx) => {
      const [snap, tmSnap] = await Promise.all([tx.get(auctionRef), tx.get(teamRef)]);
      if (!snap.exists()) {
        throw new Error('Asta non trovata.');
      }
      if (!tmSnap.exists()) {
        throw new Error('Squadra non trovata.');
      }
      const live = snap.data() as Auction;
      const liveTeam = tmSnap.data() as Team;

      if (liveTeam.ownerId !== bidderUid) {
        throw new Error('Puoi fare offerte solo con la tua squadra.');
      }
      if (live.status === 'paused') {
        throw new Error('Questa asta è momentaneamente in pausa: attendi la ripresa dell’amministratore.');
      }
      if (live.status !== 'open') {
        throw new Error('Questa asta non è più attiva.');
      }
      const now = Date.now();
      if (now >= live.endsAtMs) {
        throw new Error('Tempo scaduto: l’asta si sta chiudendo automaticamente.');
      }

      const minRequired =
        live.bidCount === 0
          ? live.basePrice
          : Math.round((live.currentBid + live.minIncrement) * 100) / 100;

      if (amount < minRequired) {
        throw new Error(`Offerta troppo bassa: il minimo richiesto è ${minRequired} cr.`);
      }

      // Check live credits against other open/paused auctions where this team already leads
      const effectiveAvailable = Math.round((liveTeam.credits - committedOnOtherAuctions) * 100) / 100;
      if (amount > effectiveAvailable) {
        throw new Error(
          `Crediti insufficienti per ${liveTeam.name} (disponibili al netto delle altre aste: ${Math.max(0, effectiveAvailable)} cr).`,
        );
      }

      // Anti-snipe: extend by +30s if bid arrives in the last 20s (max +120s per rules)
      const remaining = live.endsAtMs - now;
      let nextEndsAtMs = live.endsAtMs;
      let extended = false;
      if (remaining < 20000) {
        const target = Math.max(live.endsAtMs, now + 30000);
        nextEndsAtMs = Math.min(live.endsAtMs + 120000, Math.round(target));
        extended = nextEndsAtMs > live.endsAtMs;
      }

      tx.update(auctionRef, {
        currentBid: amount,
        highestBidderTeamId: liveTeam.id,
        highestBidderTeamName: cleanStr(liveTeam.name, 80, 'Squadra'),
        highestBidderUid: bidderUid,
        bidCount: live.bidCount + 1,
        endsAtMs: nextEndsAtMs,
        updatedAt: serverTimestamp(),
      });

      tx.set(bidRef, {
        id: bidId,
        auctionId,
        teamId: liveTeam.id,
        teamName: cleanStr(liveTeam.name, 80, 'Squadra'),
        bidderUid,
        amount,
        createdAt: serverTimestamp(),
      });

      return { nextBid: amount, extended };
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Asta non trovata') ||
      error.message.includes('Squadra non trovata') ||
      error.message.includes('solo con la tua squadra') ||
      error.message.includes('momentaneamente in pausa') ||
      error.message.includes('non è più attiva') ||
      error.message.includes('Tempo scaduto') ||
      error.message.includes('Offerta troppo bassa') ||
      error.message.includes('Crediti insufficienti') ||
      error.message.includes('Limite ruolo raggiunto')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/auctions/${auctionId}`);
  }
}

export async function pauseAuction(
  leagueId: string,
  auctionId: string,
): Promise<number> {
  const auctionRef = doc(db, 'leagues', leagueId, 'auctions', auctionId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(auctionRef);
      if (!snap.exists()) throw new Error('Asta non trovata.');
      const live = snap.data() as Auction;
      if (live.status !== 'open') {
        throw new Error('Puoi mettere in pausa solo un’asta attiva.');
      }
      const remaining = Math.min(604800000, Math.max(0, Math.round(live.endsAtMs - Date.now())));
      tx.update(auctionRef, {
        status: 'paused',
        pausedRemainingMs: remaining,
        updatedAt: serverTimestamp(),
      });
      return remaining;
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Asta non trovata') ||
      error.message.includes('mettere in pausa solo')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/auctions/${auctionId}`);
  }
}

export async function resumeAuction(
  leagueId: string,
  auctionId: string,
): Promise<number> {
  const auctionRef = doc(db, 'leagues', leagueId, 'auctions', auctionId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(auctionRef);
      if (!snap.exists()) throw new Error('Asta non trovata.');
      const live = snap.data() as Auction;
      if (live.status !== 'paused') {
        throw new Error('Questa asta non è in pausa.');
      }
      const restoreMs = Math.min(604800000, Math.max(15000, Math.round(live.pausedRemainingMs ?? 60000)));
      const nextEndsAtMs = Math.round(Date.now() + restoreMs);
      tx.update(auctionRef, {
        status: 'open',
        endsAtMs: nextEndsAtMs,
        pausedRemainingMs: 0,
        updatedAt: serverTimestamp(),
      });
      return nextEndsAtMs;
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Asta non trovata') ||
      error.message.includes('non è in pausa')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/auctions/${auctionId}`);
  }
}

export async function extendAuctionTime(
  leagueId: string,
  auctionId: string,
  addMinutes: number,
): Promise<void> {
  const auctionRef = doc(db, 'leagues', leagueId, 'auctions', auctionId);
  const deltaMs = clampInt(addMinutes, 1, 1440, 5) * 60 * 1000;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(auctionRef);
      if (!snap.exists()) throw new Error('Asta non trovata.');
      const live = snap.data() as Auction;
      if (live.status === 'open') {
        const nextEndsAtMs = Math.round(Math.max(Date.now(), live.endsAtMs) + deltaMs);
        tx.update(auctionRef, {
          endsAtMs: nextEndsAtMs,
          updatedAt: serverTimestamp(),
        });
      } else if (live.status === 'paused') {
        const nextRem = Math.min(604800000, Math.round((live.pausedRemainingMs ?? 0) + deltaMs));
        tx.update(auctionRef, {
          pausedRemainingMs: nextRem,
          updatedAt: serverTimestamp(),
        });
      } else {
        throw new Error('Non puoi modificare la durata di un’asta già conclusa.');
      }
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Asta non trovata') ||
      error.message.includes('già conclusa')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `leagues/${leagueId}/auctions/${auctionId}`);
  }
}

export async function closeAndAwardAuction(
  league: League,
  executedBy: string,
  auction: Auction,
): Promise<'awarded' | 'cancelled' | 'already_closed'> {
  const auctionRef = doc(db, 'leagues', league.id, 'auctions', auction.id);

  // Pre-fetch the leading team's live roster to enforce 2/3/4/3 role limits
  const preRosterSnap = auction.highestBidderTeamId
    ? await getDocs(
        query(
          collection(db, 'leagues', league.id, 'players'),
          where('teamId', '==', auction.highestBidderTeamId),
        ),
      )
    : null;
  const preRoster = preRosterSnap ? preRosterSnap.docs.map((d) => d.data() as Player) : [];

  try {
    return await runTransaction(db, async (tx) => {
      const auSnap = await tx.get(auctionRef);
      if (!auSnap.exists()) {
        throw new Error('Asta non trovata.');
      }
      const live = auSnap.data() as Auction;
      if (live.status === 'closed' || live.status === 'cancelled') {
        return 'already_closed';
      }

      if (live.bidCount === 0 || !live.highestBidderTeamId) {
        tx.update(auctionRef, {
          status: 'cancelled',
          pausedRemainingMs: 0,
          updatedAt: serverTimestamp(),
        });
        return 'cancelled';
      }

      const playerRef = doc(db, 'leagues', league.id, 'players', live.playerId);
      const teamRef = doc(db, 'leagues', league.id, 'teams', live.highestBidderTeamId);
      const [plSnap, tmSnap] = await Promise.all([tx.get(playerRef), tx.get(teamRef)]);

      if (!plSnap.exists()) {
        throw new Error('Calciatore non più presente in lega.');
      }
      if (!tmSnap.exists()) {
        throw new Error('Squadra vincitrice non trovata.');
      }

      const player = plSnap.data() as Player;
      const winnerTeam = tmSnap.data() as Team;

      if (player.teamId !== '') {
        throw new Error('Il calciatore è già stato assegnato a un’altra squadra.');
      }
      if (winnerTeam.id === auction.highestBidderTeamId) {
        const roleCheck = checkTeamRoleLimit(preRoster, player.role, player.id);
        if (!roleCheck.allowed) {
          throw new Error(`${winnerTeam.name}: ${roleCheck.message}`);
        }
      }
      if (winnerTeam.credits < live.currentBid) {
        throw new Error(
          `${winnerTeam.name} non ha crediti sufficienti (${winnerTeam.credits} cr) per chiudere l’asta a ${live.currentBid} cr.`,
        );
      }

      const nextCredits = Math.round((winnerTeam.credits - live.currentBid) * 100) / 100;
      const starterIds = [...winnerTeam.starterIds];
      const benchIds = [...winnerTeam.benchIds];
      if (!starterIds.includes(player.id) && !benchIds.includes(player.id)) {
        if (starterIds.length < 5) {
          starterIds.push(player.id);
        } else if (benchIds.length < league.benchSize) {
          benchIds.push(player.id);
        }
      }

      const transferId = makeId('tr');
      const transferRef = doc(db, 'leagues', league.id, 'transfers', transferId);

      tx.update(auctionRef, {
        status: 'closed',
        pausedRemainingMs: 0,
        updatedAt: serverTimestamp(),
      });

      tx.update(playerRef, {
        teamId: winnerTeam.id,
        updatedAt: serverTimestamp(),
      });

      tx.update(teamRef, {
        credits: nextCredits,
        starterIds,
        benchIds,
        updatedAt: serverTimestamp(),
      });

      tx.set(transferRef, {
        id: transferId,
        leagueId: league.id,
        playerId: player.id,
        playerName: cleanStr(`${player.firstName} ${player.lastName}`, 110, live.playerName),
        type: 'buy',
        fromTeamId: '',
        fromTeamName: 'Svincolato',
        toTeamId: winnerTeam.id,
        toTeamName: cleanStr(winnerTeam.name, 80, live.highestBidderTeamName),
        amount: live.currentBid,
        note: cleanStr(
          `Asta aggiudicata (${live.bidCount} rilanci, base ${live.basePrice} cr)`,
          200,
        ),
        executedBy,
        createdAt: serverTimestamp(),
      });

      return 'awarded';
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Asta non trovata') ||
      error.message.includes('Calciatore non più') ||
      error.message.includes('Squadra vincitrice') ||
      error.message.includes('già stato assegnato') ||
      error.message.includes('non ha crediti sufficienti') ||
      error.message.includes('Limite ruolo raggiunto')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `leagues/${league.id}/auctions/${auction.id}`);
  }
}

export async function cancelAuction(leagueId: string, auctionId: string): Promise<void> {
  const path = `leagues/${leagueId}/auctions/${auctionId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'cancelled',
      pausedRemainingMs: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAuctionBids(leagueId: string, auctionId: string): Promise<AuctionBid[]> {
  const path = `leagues/${leagueId}/auctions/${auctionId}/bids`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const rows = snap.docs.map((d) => d.data() as AuctionBid);
    rows.sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleMatchDerby(
  leagueId: string,
  matchId: string,
  isDerby: boolean,
  updatedBy: string,
): Promise<void> {
  const path = `leagues/${leagueId}/matches/${matchId}`;
  try {
    await updateDoc(doc(db, path), {
      isDerby: Boolean(isDerby),
      updatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushLeagueNotification(
  leagueId: string,
  userId: string,
  input: {
    matchId?: string;
    type: LeagueNotificationType;
    title: string;
    body: string;
    teamId?: string;
    playerName?: string;
    minute?: number;
  },
): Promise<void> {
  const notifId = makeId('nt');
  const path = `leagues/${leagueId}/notifications/${notifId}`;
  try {
    await setDoc(doc(db, path), {
      id: notifId,
      leagueId,
      matchId: cleanStr(input.matchId || '', 128, ''),
      type: input.type,
      title: cleanStr(input.title, 100, 'Aggiornamento partita'),
      body: cleanStr(input.body, 240, ''),
      teamId: cleanStr(input.teamId || '', 128, ''),
      playerName: cleanStr(input.playerName || '', 110, ''),
      minute: clampInt(input.minute ?? 0, 0, 120, 0),
      createdBy: userId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}


