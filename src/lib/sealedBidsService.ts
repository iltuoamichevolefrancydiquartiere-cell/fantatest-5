import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  checkTeamRoleLimit,
  getRoleGroup,
  League,
  makeId,
  Player,
  ROLE_GROUP_LIMITS,
  RoleGroupKey,
  SealedEnvelope,
  SealedEnvelopeStatus,
  SealedResult,
  SealedRound,
  SealedTieResolution,
  Team,
} from '../types/futsal';

function cleanStr(val: string, maxLen: number, fallback = ''): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampNum(val: number, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
}

export function getEnvelopeId(teamId: string, playerId: string): string {
  return `${teamId}_${playerId}`;
}

export async function createSealedRound(
  leagueId: string,
  adminUid: string,
  input: {
    title: string;
    note?: string;
    endsAtMs: number;
    openImmediately: boolean;
  },
): Promise<string> {
  const roundId = makeId('br');
  const path = `leagues/${leagueId}/sealedRounds/${roundId}`;
  const safeEndsAtMs = Math.max(Date.now() + 60_000, Math.round(input.endsAtMs));
  const title = cleanStr(input.title, 80, 'Sessione Buste');

  try {
    await setDoc(doc(db, path), {
      id: roundId,
      leagueId,
      title,
      note: cleanStr(input.note ?? '', 240),
      status: input.openImmediately ? 'open' : 'draft',
      endsAtMs: safeEndsAtMs,
      openedAtMs: input.openImmediately ? Date.now() : 0,
      closedAtMs: 0,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roundId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function openSealedRound(
  leagueId: string,
  roundId: string,
  endsAtMs?: number,
): Promise<void> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}`;
  try {
    const patch: Record<string, unknown> = {
      status: 'open',
      openedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (endsAtMs !== undefined) {
      patch.endsAtMs = Math.max(Date.now() + 60_000, Math.round(endsAtMs));
    }
    await updateDoc(doc(db, path), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSealedRoundDeadline(
  leagueId: string,
  roundId: string,
  endsAtMs: number,
  note?: string,
): Promise<void> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}`;
  try {
    const patch: Record<string, unknown> = {
      endsAtMs: Math.max(Date.now() + 60_000, Math.round(endsAtMs)),
      updatedAt: serverTimestamp(),
    };
    if (note !== undefined) {
      patch.note = cleanStr(note, 240);
    }
    await updateDoc(doc(db, path), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startResolvingSealedRound(
  leagueId: string,
  roundId: string,
): Promise<void> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'resolving',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelSealedRound(
  leagueId: string,
  roundId: string,
): Promise<void> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'cancelled',
      closedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSealedEnvelope(
  leagueId: string,
  roundId: string,
  userId: string,
  team: Team,
  player: Player,
  rawAmount: number,
  note: string,
  committedOtherInRound: number,
  committedInAuctions: number,
  teamPlayers?: Player[],
): Promise<number> {
  const amount = clampNum(rawAmount, 1, 50000, 0);
  if (amount < 1) {
    throw new Error('Inserisci un’offerta valida di almeno 1 credito.');
  }
  if (player.teamId !== '') {
    throw new Error('Puoi inserire in busta solo giocatori svincolati.');
  }
  if (teamPlayers) {
    const roleCheck = checkTeamRoleLimit(teamPlayers, player.role, player.id);
    if (!roleCheck.allowed) {
      throw new Error(`${team.name}: ${roleCheck.message}`);
    }
  }

  const envelopeId = getEnvelopeId(team.id, player.id);
  const roundRef = doc(db, 'leagues', leagueId, 'sealedRounds', roundId);
  const teamRef = doc(db, 'leagues', leagueId, 'teams', team.id);
  const playerRef = doc(db, 'leagues', leagueId, 'players', player.id);
  const envRef = doc(db, 'leagues', leagueId, 'sealedRounds', roundId, 'envelopes', envelopeId);

  try {
    return await runTransaction(db, async (tx) => {
      const [roundSnap, teamSnap, playerSnap, envSnap] = await Promise.all([
        tx.get(roundRef),
        tx.get(teamRef),
        tx.get(playerRef),
        tx.get(envRef),
      ]);
      if (!roundSnap.exists()) throw new Error('Sessione buste non trovata.');
      if (!teamSnap.exists()) throw new Error('Squadra non trovata.');
      if (!playerSnap.exists()) throw new Error('Calciatore non trovato.');

      const round = roundSnap.data() as SealedRound;
      const liveTeam = teamSnap.data() as Team;
      const livePlayer = playerSnap.data() as Player;

      if (round.status !== 'open') {
        throw new Error('Questa sessione di buste non è aperta alle offerte.');
      }
      if (Date.now() >= round.endsAtMs) {
        throw new Error('Tempo scaduto per questa sessione di buste.');
      }
      if (liveTeam.ownerId !== userId) {
        throw new Error('Puoi fare offerte segrete solo con la tua squadra.');
      }
      if (livePlayer.teamId !== '') {
        throw new Error('Questo giocatore è già stato assegnato a una squadra.');
      }

      const maxSpendable = Math.round(
        (liveTeam.credits - committedOtherInRound - committedInAuctions) * 100,
      ) / 100;
      if (amount > maxSpendable) {
        throw new Error(
          `Crediti insufficienti: puoi offrire al massimo ${Math.max(0, maxSpendable)} cr (al netto delle altre buste e aste attive).`,
        );
      }

      const safeNote = cleanStr(note, 160);
      if (envSnap.exists()) {
        tx.update(envRef, {
          amount,
          note: safeNote,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(envRef, {
          id: envelopeId,
          leagueId,
          roundId,
          teamId: liveTeam.id,
          teamName: cleanStr(liveTeam.name, 80, 'Squadra'),
          ownerUid: userId,
          playerId: livePlayer.id,
          playerName: cleanStr(`${livePlayer.firstName} ${livePlayer.lastName}`, 110, 'Calciatore'),
          playerRole: livePlayer.role,
          playerClub: cleanStr(livePlayer.clubName, 60),
          playerOverall: Math.min(100, Math.max(1, Math.round(Number.isFinite(livePlayer.overall) ? livePlayer.overall : 70))),
          amount,
          note: safeNote,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return amount;
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Sessione buste') ||
      error.message.includes('Squadra non trovata') ||
      error.message.includes('Calciatore non trovato') ||
      error.message.includes('non è aperta') ||
      error.message.includes('Tempo scaduto') ||
      error.message.includes('solo con la tua squadra') ||
      error.message.includes('già stato assegnato') ||
      error.message.includes('Crediti insufficienti') ||
      error.message.includes('Limite ruolo raggiunto')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `leagues/${leagueId}/sealedRounds/${roundId}/envelopes/${envelopeId}`);
  }
}

export async function deleteSealedEnvelope(
  leagueId: string,
  roundId: string,
  envelopeId: string,
): Promise<void> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}/envelopes/${envelopeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadAllSealedEnvelopes(
  leagueId: string,
  roundId: string,
): Promise<SealedEnvelope[]> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}/envelopes`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    const rows = snap.docs.map((d) => d.data() as SealedEnvelope);
    rows.sort((a, b) => b.amount - a.amount);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSealedResults(
  leagueId: string,
  roundId: string,
): Promise<SealedResult[]> {
  const path = `leagues/${leagueId}/sealedRounds/${roundId}/results`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    const rows = snap.docs.map((d) => d.data() as SealedResult);
    rows.sort((a, b) => b.winningAmount - a.winningAmount);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SealedPlayerProposal {
  playerId: string;
  playerName: string;
  playerRole: SealedEnvelope['playerRole'];
  playerClub: string;
  playerOverall: number;
  alreadyAssigned: boolean;
  offers: SealedEnvelope[];
  topAmount: number;
  topOffers: SealedEnvelope[];
  isTie: boolean;
  defaultWinnerTeamId: string;
}

export function computeSealedProposals(
  envelopes: SealedEnvelope[],
  players: Player[],
): SealedPlayerProposal[] {
  const playerMap = new Map<string, Player>();
  for (const p of players) playerMap.set(p.id, p);

  const grouped = new Map<string, SealedEnvelope[]>();
  for (const env of envelopes) {
    const list = grouped.get(env.playerId) ?? [];
    list.push(env);
    grouped.set(env.playerId, list);
  }

  const proposals: SealedPlayerProposal[] = [];
  for (const [playerId, offers] of grouped.entries()) {
    const sorted = [...offers].sort((a, b) => b.amount - a.amount);
    const livePlayer = playerMap.get(playerId);
    const alreadyAssigned = !livePlayer || livePlayer.teamId !== '';
    const topAmount = sorted[0]?.amount ?? 0;
    const topOffers = sorted.filter((o) => o.amount === topAmount);
    const isTie = !alreadyAssigned && topOffers.length > 1;
    const defaultWinnerTeamId =
      alreadyAssigned || isTie ? '' : topOffers[0]?.teamId ?? '';

    const sample = sorted[0];
    proposals.push({
      playerId,
      playerName: sample.playerName,
      playerRole: sample.playerRole,
      playerClub: sample.playerClub,
      playerOverall: sample.playerOverall,
      alreadyAssigned,
      offers: sorted,
      topAmount,
      topOffers,
      isTie,
      defaultWinnerTeamId,
    });
  }

  proposals.sort((a, b) => {
    if (a.isTie !== b.isTie) return a.isTie ? -1 : 1;
    return b.topAmount - a.topAmount;
  });

  return proposals;
}

export interface SealedResolutionDecision {
  winnerTeamId: string; // '' means leave unassigned
  tieResolution: SealedTieResolution;
  note?: string;
}

export async function finalizeSealedRound(
  league: League,
  round: SealedRound,
  adminUid: string,
  envelopes: SealedEnvelope[],
  decisions: Record<string, SealedResolutionDecision>,
): Promise<{ assignedCount: number; unassignedCount: number; totalSpent: number }> {
  const roundRef = doc(db, 'leagues', league.id, 'sealedRounds', round.id);
  const proposals = computeSealedProposals(envelopes, []);

  // Re-group envelopes strictly from the passed array
  const byPlayer = new Map<string, SealedEnvelope[]>();
  for (const env of envelopes) {
    const list = byPlayer.get(env.playerId) ?? [];
    list.push(env);
    byPlayer.set(env.playerId, list);
  }

  const playerIds = Array.from(byPlayer.keys());
  const teamIdsSet = new Set<string>();
  for (const pId of playerIds) {
    const dec = decisions[pId];
    if (dec?.winnerTeamId) teamIdsSet.add(dec.winnerTeamId);
  }
  const teamIds = Array.from(teamIdsSet);

  // Pre-fetch current league players to track cumulative 2/3/4/3 role counts per winning team
  const existingPlayersSnap = await getDocs(
    query(collection(db, 'leagues', league.id, 'players'), limit(500)),
  );
  const initialRoleCountsByTeam = new Map<string, Record<RoleGroupKey, number>>();
  for (const d of existingPlayersSnap.docs) {
    const p = d.data() as Player;
    if (!p.teamId) continue;
    const cur = initialRoleCountsByTeam.get(p.teamId) ?? {
      goalkeeper: 0,
      defense: 0,
      center: 0,
      attack: 0,
    };
    cur[getRoleGroup(p.role)] += 1;
    initialRoleCountsByTeam.set(p.teamId, cur);
  }

  try {
    return await runTransaction(db, async (tx) => {
      const roundSnap = await tx.get(roundRef);
      if (!roundSnap.exists()) throw new Error('Sessione buste non trovata.');
      const liveRound = roundSnap.data() as SealedRound;
      if (liveRound.status === 'closed') {
        return { assignedCount: 0, unassignedCount: 0, totalSpent: 0 };
      }
      if (liveRound.status !== 'resolving') {
        throw new Error('Chiudi prima le buste per avviare la fase di assegnazione.');
      }

      const playerSnaps = await Promise.all(
        playerIds.map((pid) => tx.get(doc(db, 'leagues', league.id, 'players', pid))),
      );
      const teamSnaps = await Promise.all(
        teamIds.map((tid) => tx.get(doc(db, 'leagues', league.id, 'teams', tid))),
      );

      const livePlayers = new Map<string, Player>();
      playerSnaps.forEach((s) => {
        if (s.exists()) {
          const p = s.data() as Player;
          livePlayers.set(p.id, p);
        }
      });

      const liveTeams = new Map<string, Team>();
      const workingCredits = new Map<string, number>();
      const workingStarters = new Map<string, string[]>();
      const workingBench = new Map<string, string[]>();
      const workingRoleCounts = new Map<string, Record<RoleGroupKey, number>>();
      teamSnaps.forEach((s) => {
        if (s.exists()) {
          const t = s.data() as Team;
          liveTeams.set(t.id, t);
          workingCredits.set(t.id, t.credits);
          workingStarters.set(t.id, [...t.starterIds]);
          workingBench.set(t.id, [...t.benchIds]);
          const baseCounts = initialRoleCountsByTeam.get(t.id) ?? {
            goalkeeper: 0,
            defense: 0,
            center: 0,
            attack: 0,
          };
          workingRoleCounts.set(t.id, { ...baseCounts });
        }
      });

      const assignedPlayerIds = new Set<string>();
      let assignedCount = 0;
      let unassignedCount = 0;
      let totalSpent = 0;

      // Sort by top amount descending so higher-value won bids get priority when budget is tight
      const ordered = [...proposals].sort((a, b) => b.topAmount - a.topAmount);

      for (const prop of ordered) {
        const offers = byPlayer.get(prop.playerId) ?? [];
        const livePlayer = livePlayers.get(prop.playerId);
        const topAmount = offers[0]?.amount ?? 0;
        const topOffers = offers.filter((o) => o.amount === topAmount);
        const wasTie = topOffers.length > 1;
        const decision = decisions[prop.playerId];
        const chosenTeamId = decision?.winnerTeamId ?? '';

        let finalWinner: SealedEnvelope | null = null;
        let finalNote = cleanStr(decision?.note ?? '', 200);
        let finalTieRes: SealedTieResolution = wasTie
          ? decision?.tieResolution || (chosenTeamId ? 'admin' : 'unassigned')
          : '';

        if (!livePlayer || livePlayer.teamId !== '' || assignedPlayerIds.has(prop.playerId)) {
          finalWinner = null;
          finalTieRes = wasTie ? 'unassigned' : '';
          finalNote = finalNote || 'Giocatore già assegnato in precedenza';
        } else if (chosenTeamId) {
          const candidateEnv = topOffers.find((o) => o.teamId === chosenTeamId) ?? null;
          const winnerTeam = liveTeams.get(chosenTeamId);
          if (!candidateEnv || !winnerTeam) {
            finalWinner = null;
            finalTieRes = wasTie ? 'unassigned' : '';
            finalNote = finalNote || 'Offerta non più valida';
          } else {
            const avail = workingCredits.get(chosenTeamId) ?? 0;
            const roleCounts = workingRoleCounts.get(chosenTeamId)!;
            const roleGroupKey = getRoleGroup(livePlayer.role);
            const roleGroupCfg = ROLE_GROUP_LIMITS[roleGroupKey];
            if (roleCounts[roleGroupKey] >= roleGroupCfg.max) {
              finalWinner = null;
              finalTieRes = wasTie ? 'unassigned' : '';
              finalNote = `${winnerTeam.name} ha raggiunto il limite per ${roleGroupCfg.label} (${roleCounts[roleGroupKey]}/${roleGroupCfg.max}).`;
            } else if (avail < candidateEnv.amount) {
              finalWinner = null;
              finalTieRes = wasTie ? 'unassigned' : '';
              finalNote = `${winnerTeam.name} non ha crediti residui sufficienti (${avail} cr).`;
            } else {
              finalWinner = candidateEnv;
              roleCounts[roleGroupKey] += 1;
              workingCredits.set(
                chosenTeamId,
                Math.round((avail - candidateEnv.amount) * 100) / 100,
              );
              const starters = workingStarters.get(chosenTeamId)!;
              const bench = workingBench.get(chosenTeamId)!;
              if (!starters.includes(prop.playerId) && !bench.includes(prop.playerId)) {
                if (starters.length < 5) starters.push(prop.playerId);
                else if (bench.length < league.benchSize) bench.push(prop.playerId);
              }
              assignedPlayerIds.add(prop.playerId);
            }
          }
        } else {
          finalWinner = null;
          finalTieRes = wasTie ? 'unassigned' : '';
          finalNote = finalNote || (wasTie ? 'Parità lasciata svincolata' : 'Nessun vincitore selezionato');
        }

        const resultRef = doc(
          db,
          'leagues',
          league.id,
          'sealedRounds',
          round.id,
          'results',
          prop.playerId,
        );

        if (finalWinner) {
          assignedCount += 1;
          totalSpent = Math.round((totalSpent + finalWinner.amount) * 100) / 100;

          tx.update(doc(db, 'leagues', league.id, 'players', prop.playerId), {
            teamId: finalWinner.teamId,
            updatedAt: serverTimestamp(),
          });

          const transferId = makeId('tr');
          tx.set(doc(db, 'leagues', league.id, 'transfers', transferId), {
            id: transferId,
            leagueId: league.id,
            playerId: prop.playerId,
            playerName: prop.playerName,
            type: 'buy',
            fromTeamId: '',
            fromTeamName: 'Svincolato',
            toTeamId: finalWinner.teamId,
            toTeamName: finalWinner.teamName,
            amount: finalWinner.amount,
            note: cleanStr(
              `Busta vinta · ${round.title}${wasTie ? ' (spareggio)' : ''}`,
              200,
            ),
            executedBy: adminUid,
            createdAt: serverTimestamp(),
          });

          tx.set(resultRef, {
            id: prop.playerId,
            leagueId: league.id,
            roundId: round.id,
            playerId: prop.playerId,
            playerName: prop.playerName,
            playerRole: prop.playerRole,
            playerClub: prop.playerClub,
            playerOverall: prop.playerOverall,
            outcome: 'assigned',
            winnerTeamId: finalWinner.teamId,
            winnerTeamName: finalWinner.teamName,
            winningAmount: finalWinner.amount,
            wasTie,
            tieResolution: finalTieRes,
            totalOffers: offers.length,
            note: finalNote,
            createdAt: serverTimestamp(),
          });
        } else {
          unassignedCount += 1;
          tx.set(resultRef, {
            id: prop.playerId,
            leagueId: league.id,
            roundId: round.id,
            playerId: prop.playerId,
            playerName: prop.playerName,
            playerRole: prop.playerRole,
            playerClub: prop.playerClub,
            playerOverall: prop.playerOverall,
            outcome: 'unassigned',
            winnerTeamId: '',
            winnerTeamName: '',
            winningAmount: 0,
            wasTie,
            tieResolution: finalTieRes,
            totalOffers: offers.length,
            note: finalNote,
            createdAt: serverTimestamp(),
          });
        }

        // Mark every envelope status explicitly so won vs lost vs tie_lost is crystal clear
        for (const env of offers) {
          let nextStatus: SealedEnvelopeStatus;
          if (!finalWinner) {
            nextStatus = 'unassigned';
          } else if (env.id === finalWinner.id) {
            nextStatus = 'won';
          } else if (wasTie && env.amount === topAmount) {
            nextStatus = 'tie_lost';
          } else {
            nextStatus = 'lost';
          }
          tx.update(
            doc(db, 'leagues', league.id, 'sealedRounds', round.id, 'envelopes', env.id),
            {
              status: nextStatus,
              updatedAt: serverTimestamp(),
            },
          );
        }
      }

      // Persist updated team credits & rosters ONCE per winning team
      for (const teamId of teamIds) {
        const liveTeam = liveTeams.get(teamId);
        if (!liveTeam) continue;
        const nextCredits = workingCredits.get(teamId) ?? liveTeam.credits;
        const nextStarters = workingStarters.get(teamId) ?? liveTeam.starterIds;
        const nextBench = workingBench.get(teamId) ?? liveTeam.benchIds;
        if (
          nextCredits !== liveTeam.credits ||
          nextStarters.length !== liveTeam.starterIds.length ||
          nextBench.length !== liveTeam.benchIds.length
        ) {
          tx.update(doc(db, 'leagues', league.id, 'teams', teamId), {
            credits: nextCredits,
            starterIds: nextStarters,
            benchIds: nextBench,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Close round permanently
      tx.update(roundRef, {
        status: 'closed',
        closedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });

      return { assignedCount, unassignedCount, totalSpent };
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('Sessione buste') ||
      error.message.includes('Chiudi prima le buste')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `leagues/${league.id}/sealedRounds/${round.id}`);
  }
}
