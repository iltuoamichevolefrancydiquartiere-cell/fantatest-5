import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Dices,
  EyeOff,
  Lock,
  Mail,
  MailOpen,
  Plus,
  Scale,
  Search,
  Trash2,
  Trophy,
  Wallet,
  XCircle,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import {
  Auction,
  checkTeamRoleLimit,
  FUTSAL_ROLE_COLORS,
  FutsalRole,
  getRoleGroupCounts,
  League,
  Player,
  ROLE_GROUP_LIMITS,
  ROLE_GROUP_ORDER,
  SealedEnvelope,
  SealedResult,
  SealedRound,
  Team,
} from '../../types/futsal';
import {
  cancelSealedRound,
  computeSealedProposals,
  createSealedRound,
  deleteSealedEnvelope,
  finalizeSealedRound,
  getEnvelopeId,
  loadAllSealedEnvelopes,
  loadSealedResults,
  openSealedRound,
  saveSealedEnvelope,
  SealedResolutionDecision,
  startResolvingSealedRound,
  updateSealedRoundDeadline,
} from '../../lib/sealedBidsService';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { TeamCrest } from '../ui/TeamCrest';
import { Modal } from '../ui/Modal';

interface SealedBidsViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  auctions: Auction[];
  sealedRounds: SealedRound[];
  isAdmin: boolean;
}

const DEADLINE_PRESETS = [
  { label: '30 minuti', minutes: 30 },
  { label: '2 ore', minutes: 120 },
  { label: '24 ore', minutes: 1440 },
  { label: '48 ore', minutes: 2880 },
];

function formatCountdown(endsAtMs: number, nowMs: number): string {
  const diff = endsAtMs - nowMs;
  if (diff <= 0) return 'Scaduta';
  const totalSec = Math.ceil(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}g ${pad(hours)}h ${pad(minutes)}m`;
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUS_BADGE: Record<
  SealedRound['status'],
  { label: string; className: string }
> = {
  draft: {
    label: 'Bozza',
    className: 'bg-slate-100 border-slate-300 text-slate-700',
  },
  open: {
    label: 'Aperta',
    className: 'bg-emerald-50 border-emerald-300 text-emerald-700',
  },
  resolving: {
    label: 'Spareggi / Chiusura',
    className: 'bg-amber-50 border-amber-300 text-amber-800',
  },
  closed: {
    label: 'Chiusa',
    className: 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-link)]',
  },
  cancelled: {
    label: 'Annullata',
    className: 'bg-red-50 border-red-200 text-red-600',
  },
};

export function SealedBidsView({
  user,
  league,
  teams,
  players,
  auctions,
  sealedRounds,
  isAdmin,
}: SealedBidsViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [tab, setTab] = useState<'offer' | 'mine' | 'results' | 'resolve'>('offer');
  const [roleFilter, setRoleFilter] = useState<'ALL' | FutsalRole>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Secret own envelopes (always strictly filtered by ownerUid == user.uid)
  const [myEnvelopes, setMyEnvelopes] = useState<SealedEnvelope[]>([]);
  // Revealed envelopes & results (ONLY loaded when round.status in ['resolving', 'closed'])
  const [allEnvelopes, setAllEnvelopes] = useState<SealedEnvelope[]>([]);
  const [results, setResults] = useState<SealedResult[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [expandedResultId, setExpandedResultId] = useState<string | null>(null);

  // Admin tie-breaking decisions map (playerId -> decision)
  const [decisions, setDecisions] = useState<Record<string, SealedResolutionDecision>>({});

  // Create / edit session modal state
  const [newRoundOpen, setNewRoundOpen] = useState(false);
  const [roundTitle, setRoundTitle] = useState('Buste Mercato Futsal');
  const [roundNote, setRoundNote] = useState('');
  const [roundEndsAt, setRoundEndsAt] = useState(() =>
    toDateTimeLocalValue(Date.now() + 24 * 60 * 60 * 1000),
  );
  const [roundOpenNow, setRoundOpenNow] = useState(true);

  const [deadlineModalRound, setDeadlineModalRound] = useState<SealedRound | null>(null);
  const [editDeadlineValue, setEditDeadlineValue] = useState('');
  const [editRoundNote, setEditRoundNote] = useState('');

  // Offer modal state
  const [offerPlayer, setOfferPlayer] = useState<Player | null>(null);
  const [offerAmount, setOfferAmount] = useState<string>('');
  const [offerNote, setOfferNote] = useState('');

  // Confirm close / cancel modal
  const [confirmModal, setConfirmModal] = useState<{
    round: SealedRound;
    action: 'close' | 'cancel';
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const showToast = (msg: string) => {
    setError('');
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  // Pick default round intelligently
  useEffect(() => {
    if (sealedRounds.length === 0) {
      setSelectedRoundId('');
      return;
    }
    if (selectedRoundId && sealedRounds.some((r) => r.id === selectedRoundId)) {
      return;
    }
    const preferred =
      sealedRounds.find((r) => r.status === 'resolving') ??
      sealedRounds.find((r) => r.status === 'open') ??
      sealedRounds.find((r) => r.status === 'draft') ??
      sealedRounds[0];
    setSelectedRoundId(preferred.id);
  }, [sealedRounds, selectedRoundId]);

  const activeRound = useMemo(
    () => sealedRounds.find((r) => r.id === selectedRoundId) ?? null,
    [sealedRounds, selectedRoundId],
  );

  const myTeam = useMemo(
    () => teams.find((t) => t.ownerId === user.uid) ?? null,
    [teams, user.uid],
  );

  // Switch default tab when round status changes
  useEffect(() => {
    if (!activeRound) return;
    if (activeRound.status === 'resolving' && isAdmin) {
      setTab('resolve');
    } else if (activeRound.status === 'closed') {
      setTab('results');
    } else if (activeRound.status === 'draft' || activeRound.status === 'cancelled') {
      setTab('mine');
    } else {
      setTab((prev) => (prev === 'resolve' || prev === 'results' ? 'offer' : prev));
    }
  }, [activeRound?.id, activeRound?.status, isAdmin]);

  // Real-time listener strictly for the current user's own secret envelopes
  useEffect(() => {
    if (!league || !activeRound) {
      setMyEnvelopes([]);
      return;
    }
    const path = `leagues/${league.id}/sealedRounds/${activeRound.id}/envelopes`;
    const q = query(
      collection(db, path),
      where('ownerUid', '==', user.uid),
      limit(150),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as SealedEnvelope);
        rows.sort((a, b) => b.amount - a.amount);
        setMyEnvelopes(rows);
      },
      () => setMyEnvelopes([]),
    );
    return unsub;
  }, [league, activeRound?.id, user.uid]);

  // Load revealed envelopes + results ONLY when round is resolving or closed
  useEffect(() => {
    if (!league || !activeRound) {
      setAllEnvelopes([]);
      setResults([]);
      return;
    }
    if (activeRound.status !== 'resolving' && activeRound.status !== 'closed') {
      setAllEnvelopes([]);
      setResults([]);
      return;
    }

    let cancelled = false;
    setLoadingResults(true);
    Promise.all([
      loadAllSealedEnvelopes(league.id, activeRound.id),
      activeRound.status === 'closed'
        ? loadSealedResults(league.id, activeRound.id)
        : Promise.resolve([] as SealedResult[]),
    ])
      .then(([envs, res]) => {
        if (cancelled) return;
        setAllEnvelopes(envs);
        setResults(res);
        if (activeRound.status === 'resolving') {
          const props = computeSealedProposals(envs, players);
          const initial: Record<string, SealedResolutionDecision> = {};
          for (const p of props) {
            initial[p.playerId] = {
              winnerTeamId: p.defaultWinnerTeamId,
              tieResolution: p.isTie ? 'unassigned' : '',
            };
          }
          setDecisions(initial);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAllEnvelopes([]);
          setResults([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingResults(false);
      });

    return () => {
      cancelled = true;
    };
  }, [league, activeRound?.id, activeRound?.status, players.length]);

  const myEnvelopeByPlayerId = useMemo(() => {
    const m = new Map<string, SealedEnvelope>();
    for (const env of myEnvelopes) m.set(env.playerId, env);
    return m;
  }, [myEnvelopes]);

  // Shared budget calculation across regular Auctions + my own open Sealed Bids
  const committedInAuctions = useMemo(() => {
    if (!myTeam) return 0;
    let sum = 0;
    for (const a of auctions) {
      if (
        (a.status === 'open' || a.status === 'paused') &&
        a.highestBidderTeamId === myTeam.id &&
        a.currentBid > 0
      ) {
        sum += a.currentBid;
      }
    }
    return Math.round(sum * 100) / 100;
  }, [auctions, myTeam]);

  const committedInSealed = useMemo(() => {
    if (!activeRound || (activeRound.status !== 'open' && activeRound.status !== 'resolving')) {
      return 0;
    }
    let sum = 0;
    for (const e of myEnvelopes) {
      if (e.status === 'pending') sum += e.amount;
    }
    return Math.round(sum * 100) / 100;
  }, [activeRound, myEnvelopes]);

  const availableBudget = myTeam
    ? Math.max(0, Math.round((myTeam.credits - committedInAuctions - committedInSealed) * 100) / 100)
    : 0;

  const freeAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players
      .filter((p) => {
        if (p.teamId !== '') return false;
        if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
        if (q && !`${p.firstName} ${p.lastName} ${p.clubName}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'it'));
  }, [players, roleFilter, searchQuery]);

  const playerMap = useMemo(() => {
    const m = new Map<string, Player>();
    for (const p of players) m.set(p.id, p);
    return m;
  }, [players]);

  const teamMap = useMemo(() => {
    const m = new Map<string, Team>();
    for (const t of teams) m.set(t.id, t);
    return m;
  }, [teams]);

  const envelopesByPlayer = useMemo(() => {
    const m = new Map<string, SealedEnvelope[]>();
    for (const e of allEnvelopes) {
      const list = m.get(e.playerId) ?? [];
      list.push(e);
      m.set(e.playerId, list);
    }
    for (const list of m.values()) {
      list.sort((a, b) => b.amount - a.amount);
    }
    return m;
  }, [allEnvelopes]);

  const proposals = useMemo(
    () =>
      activeRound?.status === 'resolving'
        ? computeSealedProposals(allEnvelopes, players)
        : [],
    [activeRound?.status, allEnvelopes, players],
  );

  // Track projected spending per team while admin resolves ties
  const projectedSpendByTeam = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of proposals) {
      const dec = decisions[p.playerId];
      if (!dec?.winnerTeamId || p.alreadyAssigned) continue;
      const offer = p.topOffers.find((o) => o.teamId === dec.winnerTeamId);
      if (offer) {
        map[dec.winnerTeamId] = Math.round(((map[dec.winnerTeamId] ?? 0) + offer.amount) * 100) / 100;
      }
    }
    return map;
  }, [proposals, decisions]);

  const overBudgetTeamIds = useMemo(() => {
    const set = new Set<string>();
    for (const [tid, spent] of Object.entries(projectedSpendByTeam)) {
      const t = teamMap.get(tid);
      if (t && spent > t.credits) set.add(tid);
    }
    return set;
  }, [projectedSpendByTeam, teamMap]);

  const unresolvedTiesCount = useMemo(
    () =>
      proposals.filter(
        (p) =>
          p.isTie &&
          !decisions[p.playerId]?.winnerTeamId &&
          decisions[p.playerId]?.tieResolution !== 'unassigned',
      ).length,
    [proposals, decisions],
  );

  const isRoundExpired = Boolean(activeRound && activeRound.status === 'open' && nowMs >= activeRound.endsAtMs);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per accedere alla schermata delle buste segrete.
      </div>
    );
  }

  const handleCreateRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const parsedMs = new Date(roundEndsAt).getTime();
    if (!Number.isFinite(parsedMs) || parsedMs <= Date.now() + 30_000) {
      setError('Imposta una scadenza futura valida.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const id = await createSealedRound(league.id, user.uid, {
        title: roundTitle,
        note: roundNote,
        endsAtMs: parsedMs,
        openImmediately: roundOpenNow,
      });
      setSelectedRoundId(id);
      setNewRoundOpen(false);
      setRoundNote('');
      showToast(
        roundOpenNow
          ? 'Sessione di buste creata e aperta! Le offerte restano segrete fino alla chiusura.'
          : 'Sessione di buste salvata come bozza.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile creare la sessione buste.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRound = async (round: SealedRound) => {
    if (!isAdmin) return;
    setBusy(true);
    setError('');
    try {
      await openSealedRound(league.id, round.id, Math.max(round.endsAtMs, Date.now() + 60 * 60 * 1000));
      showToast(`Sessione "${round.title}" aperta alle offerte segrete!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile aprire la sessione.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deadlineModalRound || !isAdmin) return;
    const parsedMs = new Date(editDeadlineValue).getTime();
    if (!Number.isFinite(parsedMs) || parsedMs <= Date.now() + 30_000) {
      setError('Imposta una nuova scadenza futura valida.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateSealedRoundDeadline(league.id, deadlineModalRound.id, parsedMs, editRoundNote);
      setDeadlineModalRound(null);
      showToast('Scadenza delle buste aggiornata.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile aggiornare la scadenza.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseAndCompare = async (round: SealedRound) => {
    if (!isAdmin) return;
    setBusy(true);
    setError('');
    try {
      await startResolvingSealedRound(league.id, round.id);
      const envs = await loadAllSealedEnvelopes(league.id, round.id);
      setAllEnvelopes(envs);
      const props = computeSealedProposals(envs, players);
      const initial: Record<string, SealedResolutionDecision> = {};
      for (const p of props) {
        initial[p.playerId] = {
          winnerTeamId: p.defaultWinnerTeamId,
          tieResolution: p.isTie ? 'unassigned' : '',
        };
      }
      setDecisions(initial);
      setConfirmModal(null);

      // Check if everything can be assigned automatically right away (no ties & no budget conflict)
      const hasTies = props.some((p) => p.isTie);
      const spendMap: Record<string, number> = {};
      for (const p of props) {
        if (!p.defaultWinnerTeamId) continue;
        spendMap[p.defaultWinnerTeamId] = (spendMap[p.defaultWinnerTeamId] ?? 0) + p.topAmount;
      }
      const hasBudgetIssue = Object.entries(spendMap).some(([tid, amt]) => {
        const t = teamMap.get(tid);
        return t ? amt > t.credits : true;
      });

      if (envs.length === 0) {
        await finalizeSealedRound(league, round, user.uid, [], {});
        setTab('results');
        showToast('Buste chiuse: nessuna offerta presentata.');
      } else if (!hasTies && !hasBudgetIssue) {
        const summary = await finalizeSealedRound(league, round, user.uid, envs, initial);
        const published = await loadSealedResults(league.id, round.id);
        setResults(published);
        setTab('results');
        showToast(
          `Buste aperte e assegnate automaticamente! ${summary.assignedCount} giocatori assegnati (${summary.totalSpent} cr totali).`,
        );
      } else {
        setTab('resolve');
        showToast(
          hasTies
            ? 'Buste aperte! Risolvi le parità rilevate e conferma le assegnazioni.'
            : 'Buste aperte! Verifica il budget delle squadre prima di confermare.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile chiudere le buste.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRound = async (round: SealedRound) => {
    if (!isAdmin) return;
    setBusy(true);
    setError('');
    try {
      await cancelSealedRound(league.id, round.id);
      setConfirmModal(null);
      showToast('Sessione buste annullata: nessun credito è stato scalato.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile annullare la sessione.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeResolved = async () => {
    if (!isAdmin || !activeRound || activeRound.status !== 'resolving') return;
    if (overBudgetTeamIds.size > 0) {
      setError('Una o più squadre superano il budget disponibile. Lascia svincolato qualche giocatore prima di confermare.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const summary = await finalizeSealedRound(league, activeRound, user.uid, allEnvelopes, decisions);
      const published = await loadSealedResults(league.id, activeRound.id);
      setResults(published);
      setTab('results');
      showToast(
        `Assegnazione completata! ${summary.assignedCount} assegnati, ${summary.unassignedCount} svincolati (${summary.totalSpent} cr scalati).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la chiusura definitiva.');
    } finally {
      setBusy(false);
    }
  };

  const handleRandomTieBreak = (playerId: string, topOffers: SealedEnvelope[]) => {
    if (topOffers.length === 0) return;
    const picked = topOffers[Math.floor(Math.random() * topOffers.length)];
    setDecisions((prev) => ({
      ...prev,
      [playerId]: {
        winnerTeamId: picked.teamId,
        tieResolution: 'random',
        note: `Parità risolta tramite sorteggio casuale (${picked.teamName})`,
      },
    }));
  };

  const openOfferModal = (player: Player) => {
    const existing = myEnvelopeByPlayerId.get(player.id);
    setOfferPlayer(player);
    setOfferAmount(existing ? String(existing.amount) : '1');
    setOfferNote(existing?.note ?? '');
    setError('');
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRound || !myTeam || !offerPlayer) return;
    const amount = Number(offerAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      setError('Inserisci almeno 1 credito.');
      return;
    }
    const existing = myEnvelopeByPlayerId.get(offerPlayer.id);
    const otherCommitted = Math.max(
      0,
      Math.round((committedInSealed - (existing?.amount ?? 0)) * 100) / 100,
    );

    const myTeamRoster = players.filter((p) => p.teamId === myTeam.id);
    const roleCheck = checkTeamRoleLimit(myTeamRoster, offerPlayer.role, offerPlayer.id);
    if (!roleCheck.allowed) {
      setError(`${myTeam.name}: ${roleCheck.message}`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      await saveSealedEnvelope(
        league.id,
        activeRound.id,
        user.uid,
        myTeam,
        offerPlayer,
        amount,
        offerNote,
        otherCommitted,
        committedInAuctions,
        myTeamRoster,
      );
      setOfferPlayer(null);
      showToast(
        existing
          ? `Offerta segreta aggiornata a ${amount} cr per ${offerPlayer.firstName} ${offerPlayer.lastName}.`
          : `Offerta segreta di ${amount} cr salvata per ${offerPlayer.firstName} ${offerPlayer.lastName}!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Offerta segreta non salvata.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawOffer = async (env: SealedEnvelope) => {
    if (!activeRound || activeRound.status !== 'open') return;
    setBusy(true);
    setError('');
    try {
      await deleteSealedEnvelope(league.id, activeRound.id, env.id);
      showToast(`Offerta ritirata per ${env.playerName}. I crediti sono di nuovo disponibili.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile ritirare l’offerta.');
    } finally {
      setBusy(false);
    }
  };

  const existingOfferForModal = offerPlayer ? myEnvelopeByPlayerId.get(offerPlayer.id) : undefined;
  const maxForModal = myTeam
    ? Math.max(
        0,
        Math.round(
          (myTeam.credits -
            committedInAuctions -
            Math.max(0, committedInSealed - (existingOfferForModal?.amount ?? 0))) *
            100,
        ) / 100,
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)] flex items-center gap-2.5">
            <Mail className="w-6 h-6 text-[var(--ff-link)]" />
            <span>Buste Segrete</span>
          </h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1 flex items-center gap-1.5 flex-wrap">
            <Lock className="w-3.5 h-3.5 text-[var(--ff-link)]" />
            <span>
              Offerte completamente segrete fino alla chiusura. Budget condiviso con le aste; i crediti si scalano solo sulle offerte vinte.
            </span>
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setError('');
              setRoundTitle(`Sessione Buste #${sealedRounds.length + 1}`);
              setRoundEndsAt(toDateTimeLocalValue(Date.now() + 24 * 60 * 60 * 1000));
              setRoundNote('');
              setRoundOpenNow(true);
              setNewRoundOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#302B68] to-[#6554D9] hover:from-[#0A2F73] hover:to-[#302B68] text-white text-sm font-semibold shadow-sm cursor-pointer transition-all"
          >
            <Plus className="w-4 h-4" />
            Nuova sessione buste
          </button>
        )}
      </div>

      {/* Shared Budget Card */}
      {myTeam ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-white border border-[var(--ff-border)] shadow-xs">
            <div className="text-[11px] font-semibold text-[var(--ff-text-muted)] flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[var(--ff-link)]" />
              Budget totale ({myTeam.shortName})
            </div>
            <div className="font-mono font-bold text-xl text-[var(--ff-text)] tabular-nums mt-1">
              {myTeam.credits} cr
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white border border-[var(--ff-border)] shadow-xs">
            <div className="text-[11px] font-semibold text-[var(--ff-text-muted)] flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5 text-amber-600" />
              Impegnati nelle buste
            </div>
            <div className="font-mono font-bold text-xl text-amber-700 tabular-nums mt-1">
              {committedInSealed} cr
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white border border-[var(--ff-border)] shadow-xs">
            <div className="text-[11px] font-semibold text-[var(--ff-text-muted)] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[var(--ff-link)]" />
              Impegnati nelle aste
            </div>
            <div className="font-mono font-bold text-xl text-[var(--ff-link)] tabular-nums mt-1">
              {committedInAuctions} cr
            </div>
          </div>
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#302B68] to-[#6554D9] text-white shadow-xs">
            <div className="text-[11px] font-semibold text-[#9388F0]">
              Crediti disponibili
            </div>
            <div className="font-mono font-extrabold text-xl tabular-nums mt-1">
              {availableBudget} cr
            </div>
          </div>
          {(() => {
            const counts = getRoleGroupCounts(players.filter((p) => p.teamId === myTeam.id));
            return (
              <div className="sm:col-span-2 lg:col-span-4 px-3.5 py-2.5 rounded-xl bg-white border border-[var(--ff-border)] flex flex-wrap items-center justify-between gap-2 shadow-xs">
                <span className="text-[11px] font-semibold text-[var(--ff-text-muted)]">
                  Limiti rosa ({players.filter((p) => p.teamId === myTeam.id).length}/12):
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {ROLE_GROUP_ORDER.map((gk) => {
                    const cfg = ROLE_GROUP_LIMITS[gk];
                    const cur = counts[gk];
                    return (
                      <span
                        key={gk}
                        className={`px-2 py-0.5 rounded-md border font-mono text-[10px] font-bold tabular-nums ${
                          cur >= cfg.max
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-link)]'
                        }`}
                      >
                        {cfg.shortLabel} {cur}/{cfg.max}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Crea prima la tua squadra nella sezione <strong>Squadre</strong> per inserire offerte segrete nelle buste.
        </div>
      )}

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

      {/* Session List */}
      {sealedRounds.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] flex items-center justify-center text-[var(--ff-link)]">
            <Mail className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-base text-[var(--ff-text)]">
            Nessuna sessione di buste presente
          </h3>
          <p className="text-xs text-[var(--ff-text-muted)] max-w-md mx-auto">
            {isAdmin
              ? 'Crea una nuova sessione di buste e scegli la scadenza per far inviare ai partecipanti le loro offerte segrete.'
              : 'L’amministratore della lega non ha ancora aperto una sessione di buste segrete.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
            {sealedRounds.map((r) => {
              const badge = STATUS_BADGE[r.status];
              const selected = activeRound?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoundId(r.id)}
                  className={`shrink-0 w-64 text-left p-3.5 rounded-xl border transition-all cursor-pointer shadow-xs ${
                    selected
                      ? 'bg-white border-[#6554D9] ring-2 ring-[#6554D9]/30'
                      : 'bg-white border-[var(--ff-border)] hover:border-[#6554D9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.className}`}>
                      {badge.label}
                    </span>
                    {r.status === 'open' && (
                      <span className="font-mono text-[10px] font-bold text-[var(--ff-link)] tabular-nums">
                        {formatCountdown(r.endsAtMs, nowMs)}
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm text-[var(--ff-text)] truncate">
                    {r.title}
                  </div>
                  <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5 flex items-center gap-1">
                    <CalendarClock className="w-3 h-3 shrink-0" />
                    <span className="truncate">Scad. {formatDateTime(r.endsAtMs)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Session Banner + Admin Controls */}
          {activeRound && (
            <section className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3 sm:gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-bold text-lg text-[var(--ff-text)] break-words">
                      {activeRound.title}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${STATUS_BADGE[activeRound.status].className}`}>
                      {STATUS_BADGE[activeRound.status].label}
                    </span>
                    {activeRound.status === 'open' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--ff-surface-2)] border border-[var(--ff-border)] font-mono text-[11px] font-bold text-[var(--ff-link)] tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatCountdown(activeRound.endsAtMs, nowMs)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ff-text-muted)]">
                    Scadenza: <strong>{formatDateTime(activeRound.endsAtMs)}</strong>
                    {activeRound.note ? ` · ${activeRound.note}` : ''}
                  </p>
                  {activeRound.status === 'open' && (
                    <p className="text-[11px] font-medium text-emerald-700 flex items-start gap-1.5">
                      <Lock className="w-3 h-3 shrink-0 mt-0.5" />
                      <span>
                        Segretezza garantita dal database: nessuno può vedere le offerte degli altri finché l&apos;admin non chiude le buste.
                      </span>
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
                    {activeRound.status === 'draft' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleOpenRound(activeRound)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <MailOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>Apri buste</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeadlineModalRound(activeRound);
                            setEditDeadlineValue(toDateTimeLocalValue(activeRound.endsAtMs));
                            setEditRoundNote(activeRound.note);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-xs font-semibold cursor-pointer"
                        >
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                          <span>Scadenza</span>
                        </button>
                      </>
                    )}

                    {activeRound.status === 'open' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setDeadlineModalRound(activeRound);
                            setEditDeadlineValue(toDateTimeLocalValue(activeRound.endsAtMs));
                            setEditRoundNote(activeRound.note);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-xs font-semibold cursor-pointer text-center leading-tight"
                        >
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                          <span>Scadenza</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmModal({ round: activeRound, action: 'close' })}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 text-center leading-tight"
                        >
                          <MailOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>Chiudi e apri</span>
                        </button>
                      </>
                    )}

                    {(activeRound.status === 'draft' ||
                      activeRound.status === 'open' ||
                      activeRound.status === 'resolving') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmModal({ round: activeRound, action: 'cancel' })}
                        className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Annulla sessione</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--ff-border)]">
                <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg overflow-x-auto w-full sm:w-auto max-w-full">
                  {activeRound.status === 'open' && !isRoundExpired && (
                    <button
                      type="button"
                      onClick={() => setTab('offer')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        tab === 'offer' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                      }`}
                    >
                      Fai offerte ({freeAgents.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('mine')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      tab === 'mine' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                    }`}
                  >
                    Le mie offerte ({myEnvelopes.length})
                  </button>
                  {isAdmin && activeRound.status === 'resolving' && (
                    <button
                      type="button"
                      onClick={() => setTab('resolve')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                        tab === 'resolve' ? 'bg-amber-400 text-[var(--ff-text)]' : 'text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      <Scale className="w-3.5 h-3.5" />
                      Spareggi ({proposals.length})
                    </button>
                  )}
                  {(activeRound.status === 'closed' || activeRound.status === 'resolving') && (
                    <button
                      type="button"
                      onClick={() => setTab('results')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        tab === 'results' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                      }`}
                    >
                      Risultati ({results.length || proposals.length})
                    </button>
                  )}
                </div>

                {tab === 'offer' && activeRound.status === 'open' && !isRoundExpired && (
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 min-w-[140px] sm:flex-none">
                      <Search className="w-3.5 h-3.5 text-[var(--ff-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Cerca giocatore..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-8 pr-3 py-1.5 w-full sm:w-44 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg text-xs text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg overflow-x-auto max-w-full">
                      {(['ALL', FutsalRole.POR, FutsalRole.ULT, FutsalRole.LAT, FutsalRole.PIV, FutsalRole.UNI] as const).map(
                        (r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRoleFilter(r)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              roleFilter === r ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                            }`}
                          >
                            {r === 'ALL' ? 'Tutti' : r}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* TAB: FAI OFFERTE */}
              {tab === 'offer' && activeRound.status === 'open' && !isRoundExpired && (
                <div className="divide-y divide-[var(--ff-border)] rounded-xl border border-[var(--ff-border)] overflow-hidden">
                  {freeAgents.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                      Nessun giocatore svincolato disponibile.
                    </div>
                  ) : (
                    freeAgents.map((p) => {
                      const existing = myEnvelopeByPlayerId.get(p.id);
                      return (
                        <div
                          key={p.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--ff-surface-2)] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <PlayerAvatar
                              firstName={p.firstName}
                              lastName={p.lastName}
                              shirtNumber={p.shirtNumber}
                              role={p.role}
                              photoUrl={p.photoUrl}
                              accentColor={p.avatarAccent}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-[var(--ff-text)] truncate">
                                {p.firstName} {p.lastName}
                              </div>
                              <div className="text-xs text-[var(--ff-text-muted)]">
                                <span
                                  className="font-mono font-semibold"
                                  style={{ color: FUTSAL_ROLE_COLORS[p.role] }}
                                >
                                  {p.role}
                                </span>{' '}
                                · {p.clubName || 'Svincolato'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {existing && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-mono text-xs font-bold text-amber-800 tabular-nums">
                                <Lock className="w-3 h-3" />
                                In busta: {existing.amount} cr
                              </span>
                            )}
                            {myTeam && (
                              <button
                                type="button"
                                onClick={() => openOfferModal(p)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  existing
                                    ? 'bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)]'
                                    : 'bg-[#6554D9] hover:bg-[#302B68] text-white'
                                }`}
                              >
                                <Mail className="w-3.5 h-3.5" />
                                {existing ? 'Modifica' : 'Inserisci offerta'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB: LE MIE OFFERTE */}
              {tab === 'mine' && (
                <div className="space-y-3">
                  {myEnvelopes.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
                      Non hai ancora inserito offerte segrete in questa sessione.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--ff-border)] rounded-xl border border-[var(--ff-border)] overflow-hidden">
                      {myEnvelopes.map((env) => {
                        const pl = playerMap.get(env.playerId);
                        const outcomeBadge =
                          env.status === 'won'
                            ? { label: 'Vinta · Crediti scalati', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' }
                            : env.status === 'lost'
                            ? { label: 'Persa · Crediti liberi', cls: 'bg-slate-100 border-slate-200 text-slate-600' }
                            : env.status === 'tie_lost'
                            ? { label: 'Parità persa · Crediti liberi', cls: 'bg-amber-50 border-amber-200 text-amber-700' }
                            : env.status === 'unassigned'
                            ? { label: 'Non assegnato · Crediti liberi', cls: 'bg-red-50 border-red-200 text-red-600' }
                            : { label: 'Segreta · In attesa', cls: 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-link)]' };

                        return (
                          <div
                            key={env.id}
                            className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 hover:bg-[var(--ff-surface-2)]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-sm text-[var(--ff-text)] truncate">
                                {env.playerName}
                              </div>
                              <div className="text-xs text-[var(--ff-text-muted)] flex items-center gap-2 flex-wrap mt-0.5">
                                <span
                                  className="font-mono font-semibold"
                                  style={{ color: FUTSAL_ROLE_COLORS[env.playerRole] }}
                                >
                                  {env.playerRole}
                                </span>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${outcomeBadge.cls}`}>
                                  {outcomeBadge.label}
                                </span>
                              </div>
                              {env.note && (
                                <p className="text-[11px] italic text-[var(--ff-text-muted)] mt-0.5 break-words">
                                  “{env.note}”
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t border-[var(--ff-border)]/80 sm:border-t-0 shrink-0">
                              <span className="font-mono font-bold text-sm text-[var(--ff-link)] tabular-nums">
                                {env.amount} cr
                              </span>
                              {activeRound.status === 'open' && !isRoundExpired && pl && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openOfferModal(pl)}
                                    className="px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-xs font-semibold cursor-pointer"
                                  >
                                    Modifica
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleWithdrawOffer(env)}
                                    aria-label="Ritira offerta"
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Ritira</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ADMIN TIE RESOLUTION */}
              {tab === 'resolve' && isAdmin && activeRound.status === 'resolving' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <Scale className="w-4 h-4" />
                      Buste aperte! Controlla le assegnazioni e risolvi eventuali parità.
                    </div>
                    <p>
                      Nessuno può più modificare le offerte. Ogni giocatore sarà assegnato a una sola squadra e i crediti verranno scalati solo per le offerte vinte.
                    </p>
                  </div>

                  {overBudgetTeamIds.size > 0 && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <strong>Attenzione budget:</strong>{' '}
                        {Array.from(overBudgetTeamIds)
                          .map((tid) => {
                            const t = teamMap.get(tid);
                            return `${t?.name ?? tid} (${projectedSpendByTeam[tid]} / ${t?.credits ?? 0} cr)`;
                          })
                          .join(', ')}{' '}
                        supera i crediti disponibili. Deseleziona almeno un giocatore di quella squadra prima di confermare.
                      </div>
                    </div>
                  )}

                  {loadingResults ? (
                    <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                      Confronto offerte in corso...
                    </div>
                  ) : proposals.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                      Nessuna offerta trovata in questa sessione.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {proposals.map((prop) => {
                        const dec = decisions[prop.playerId];
                        return (
                          <div
                            key={prop.playerId}
                            className={`p-4 rounded-xl border space-y-3 ${
                              prop.isTie
                                ? 'bg-amber-50/60 border-amber-300'
                                : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
                                  <span>{prop.playerName}</span>
                                  <span
                                    className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
                                    style={{ backgroundColor: FUTSAL_ROLE_COLORS[prop.playerRole] }}
                                  >
                                    {prop.playerRole}
                                  </span>
                                  {prop.isTie && (
                                    <span className="px-2 py-0.5 rounded bg-amber-300 text-[var(--ff-text)] text-[10px] font-extrabold">
                                      PARITÀ a {prop.topAmount} cr
                                    </span>
                                  )}
                                  {prop.alreadyAssigned && (
                                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                                      Già assegnato
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5">
                                  {prop.offers.length} {prop.offers.length === 1 ? 'offerta ricevuta' : 'offerte ricevute'} · Massima: {prop.topAmount} cr
                                </div>
                              </div>

                              {prop.isTie && (
                                <button
                                  type="button"
                                  onClick={() => handleRandomTieBreak(prop.playerId, prop.topOffers)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Dices className="w-3.5 h-3.5" />
                                  Sorteggio casuale
                                </button>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              {prop.offers.map((o) => {
                                const isTop = o.amount === prop.topAmount;
                                const isChosen = dec?.winnerTeamId === o.teamId;
                                const liveTeam = teamMap.get(o.teamId);
                                return (
                                  <div
                                    key={o.id}
                                    className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                                      isChosen
                                        ? 'bg-emerald-50 border-emerald-300'
                                        : 'bg-white border-[var(--ff-border)]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {liveTeam && (
                                        <TeamCrest
                                          crestKey={liveTeam.crestKey}
                                          primaryColor={liveTeam.primaryColor}
                                          secondaryColor={liveTeam.secondaryColor}
                                          label={liveTeam.shortName}
                                          size="xs"
                                        />
                                      )}
                                      <span className="font-semibold text-[var(--ff-text)] truncate">
                                        {o.teamName}
                                      </span>
                                      <span className="font-mono font-bold text-[var(--ff-link)] tabular-nums">
                                        {o.amount} cr
                                      </span>
                                      {isChosen && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                          <Crown className="w-3 h-3" />
                                          Vincitore
                                          {dec?.tieResolution === 'random' ? ' (sorteggio)' : ''}
                                        </span>
                                      )}
                                    </div>

                                    {isTop && !prop.alreadyAssigned && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDecisions((prev) => ({
                                            ...prev,
                                            [prop.playerId]: {
                                              winnerTeamId: o.teamId,
                                              tieResolution: prop.isTie ? 'admin' : '',
                                            },
                                          }))
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                          isChosen
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)]'
                                        }`}
                                      >
                                        {isChosen ? 'Selezionata' : 'Assegna'}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {!prop.alreadyAssigned && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDecisions((prev) => ({
                                      ...prev,
                                      [prop.playerId]: {
                                        winnerTeamId: '',
                                        tieResolution: 'unassigned',
                                      },
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                    !dec?.winnerTeamId
                                      ? 'bg-slate-200 border-slate-400 text-slate-800'
                                      : 'bg-white border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                                  }`}
                                >
                                  Lascia svincolato
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--ff-border)]">
                    <span className="text-xs text-[var(--ff-text-muted)]">
                      {unresolvedTiesCount > 0
                        ? `${unresolvedTiesCount} parità lasciate svincolate (oppure assegnale sopra).`
                        : 'Pronto per la chiusura definitiva e la scala dei crediti.'}
                    </span>
                    <button
                      type="button"
                      disabled={busy || overBudgetTeamIds.size > 0}
                      onClick={() => void handleFinalizeResolved()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold cursor-pointer shadow-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {busy ? 'Assegnazione...' : 'Conferma e assegna giocatori'}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: RISULTATI */}
              {tab === 'results' && (
                <div className="space-y-3">
                  {loadingResults ? (
                    <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                      Caricamento risultati...
                    </div>
                  ) : results.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
                      {activeRound.status === 'resolving'
                        ? 'L’amministratore sta completando l’apertura delle buste e gli eventuali spareggi.'
                        : 'Nessun risultato registrato per questa sessione.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--ff-border)] rounded-xl border border-[var(--ff-border)] overflow-hidden">
                      {results.map((res) => {
                        const revealed = envelopesByPlayer.get(res.playerId) ?? [];
                        const isExpanded = expandedResultId === res.playerId;
                        return (
                          <div key={res.id} className="bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedResultId((prev) =>
                                  prev === res.playerId ? null : res.playerId,
                                )
                              }
                              className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--ff-surface-2)] cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-sm text-[var(--ff-text)] flex items-center gap-2 flex-wrap">
                                  <span>{res.playerName}</span>
                                  <span
                                    className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
                                    style={{ backgroundColor: FUTSAL_ROLE_COLORS[res.playerRole] }}
                                  >
                                    {res.playerRole}
                                  </span>
                                  {res.wasTie && (
                                    <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-bold">
                                      Spareggio
                                      {res.tieResolution === 'random'
                                        ? ' · Sorteggio'
                                        : res.tieResolution === 'admin'
                                        ? ' · Admin'
                                        : ''}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                                  {res.totalOffers} {res.totalOffers === 1 ? 'busta' : 'buste'}
                                  {res.note ? ` · ${res.note}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {res.outcome === 'assigned' ? (
                                  <>
                                    <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                                      <Trophy className="w-3.5 h-3.5" />
                                      {res.winnerTeamName}
                                    </span>
                                    <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 tabular-nums">
                                      {res.winningAmount} cr
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
                                    Svincolato
                                  </span>
                                )}
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-[var(--ff-text-muted)]" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[var(--ff-text-muted)]" />
                                )}
                              </div>
                            </button>

                            {isExpanded && revealed.length > 0 && (
                              <div className="px-4 pb-3 pt-1 bg-[var(--ff-surface-2)] border-t border-[var(--ff-border)] space-y-1.5">
                                {revealed.map((env) => (
                                  <div
                                    key={env.id}
                                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--ff-border)]/70 last:border-0"
                                  >
                                    <span className="font-semibold text-[var(--ff-text)] flex items-center gap-2">
                                      <span>{env.teamName}</span>
                                      {env.status === 'won' && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                          Vinta
                                        </span>
                                      )}
                                      {env.status === 'tie_lost' && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                                          Parità persa
                                        </span>
                                      )}
                                    </span>
                                    <span className="font-mono font-bold text-[var(--ff-link)] tabular-nums">
                                      {env.amount} cr
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* MODAL: Create New Sealed-Bid Session */}
      <Modal
        open={newRoundOpen}
        onClose={() => setNewRoundOpen(false)}
        title="Nuova sessione di buste segrete"
        subtitle="Decidi nome, scadenza e se aprirla subito alle offerte segrete."
        size="md"
      >
        <form onSubmit={handleCreateRound} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Titolo sessione *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={roundTitle}
              onChange={(e) => setRoundTitle(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Scadenza offerte *
            </label>
            <input
              type="datetime-local"
              required
              value={roundEndsAt}
              onChange={(e) => setRoundEndsAt(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DEADLINE_PRESETS.map((p) => (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() =>
                    setRoundEndsAt(toDateTimeLocalValue(Date.now() + p.minutes * 60 * 1000))
                  }
                  className="px-2.5 py-1 rounded bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[11px] font-semibold text-[var(--ff-link)] cursor-pointer"
                >
                  +{p.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Regole / Nota (opzionale)
            </label>
            <input
              type="text"
              maxLength={240}
              placeholder="Es. Buste di riparazione invernale"
              value={roundNote}
              onChange={(e) => setRoundNote(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--ff-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={roundOpenNow}
              onChange={(e) => setRoundOpenNow(e.target.checked)}
              className="accent-[#D9F45B]"
            />
            Apri subito alle offerte segrete
          </label>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setNewRoundOpen(false)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer text-center"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              {busy ? 'Creazione...' : roundOpenNow ? 'Crea e apri buste' : 'Salva bozza'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Update Deadline */}
      <Modal
        open={Boolean(deadlineModalRound)}
        onClose={() => setDeadlineModalRound(null)}
        title="Modifica scadenza buste"
        subtitle={deadlineModalRound?.title ?? ''}
        size="sm"
      >
        <form onSubmit={handleSaveDeadline} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Nuova scadenza
            </label>
            <input
              type="datetime-local"
              required
              value={editDeadlineValue}
              onChange={(e) => setEditDeadlineValue(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Nota
            </label>
            <input
              type="text"
              maxLength={240}
              value={editRoundNote}
              onChange={(e) => setEditRoundNote(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)]"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setDeadlineModalRound(null)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-sm text-[var(--ff-text-muted)] cursor-pointer text-center"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 text-center"
            >
              {busy ? 'Salvataggio...' : 'Salva scadenza'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Secret Bid Entry */}
      <Modal
        open={Boolean(offerPlayer)}
        onClose={() => setOfferPlayer(null)}
        title={existingOfferForModal ? 'Modifica offerta segreta' : 'Inserisci offerta segreta'}
        subtitle={
          offerPlayer
            ? `${offerPlayer.firstName} ${offerPlayer.lastName} · ${offerPlayer.role}`
            : ''
        }
        size="sm"
      >
        {offerPlayer && (
          <form onSubmit={handleSubmitOffer} className="space-y-4">
            <div className="p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs text-[var(--ff-link)] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                La tua offerta è segreta: nessuno (nemmeno l&apos;admin) può vederla finché la sessione non viene chiusa.
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Offerta segreta in crediti (max {maxForModal} cr)
              </label>
              <input
                type="number"
                required
                min={1}
                max={Math.max(1, maxForModal)}
                step="any"
                value={offerAmount}
                onChange={(e) => setOfferAmount(e.target.value)}
                className="w-full bg-[var(--ff-surface-2)] border border-[#6554D9] rounded-lg px-3.5 py-2.5 font-mono text-base font-bold text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Appunto personale (opzionale)
              </label>
              <input
                type="text"
                maxLength={160}
                placeholder="Visibile solo a te prima della chiusura"
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-[var(--ff-border)]">
              <button
                type="button"
                onClick={() => setOfferPlayer(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-sm text-[var(--ff-text-muted)] cursor-pointer text-center"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={busy || maxForModal < 1}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {busy ? 'Salvataggio...' : 'Sigilla offerta'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: Confirm Close / Cancel */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title={
          confirmModal?.action === 'close'
            ? 'Chiudi e confronta tutte le buste'
            : 'Annulla sessione buste'
        }
        subtitle={confirmModal?.round.title ?? ''}
        size="sm"
      >
        {confirmModal && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ff-text-muted)] leading-relaxed">
              {confirmModal.action === 'close'
                ? 'Le offerte segrete verranno bloccate e confrontate automaticamente. Se non ci sono parità i giocatori saranno assegnati subito (scalando i crediti solo per le offerte vinte); in caso di parità potrai risolverla tramite assegnazione o sorteggio casuale.'
                : 'Vuoi annullare questa sessione di buste? Nessun partecipante perderà crediti e nessun giocatore verrà assegnato.'}
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-[var(--ff-border)]">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer text-center"
              >
                Indietro
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  confirmModal.action === 'close'
                    ? void handleCloseAndCompare(confirmModal.round)
                    : void handleCancelRound(confirmModal.round)
                }
                className={`w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-lg text-white text-sm font-semibold cursor-pointer disabled:opacity-50 text-center ${
                  confirmModal.action === 'close'
                    ? 'bg-[#6554D9] hover:bg-[#302B68]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {busy
                  ? 'Elaborazione...'
                  : confirmModal.action === 'close'
                  ? 'Chiudi e apri buste'
                  : 'Conferma annullamento'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
