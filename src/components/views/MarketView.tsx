import { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Gavel,
  History,
  Pause,
  Play,
  Plus,
  Search,
  ShoppingBag,
  Tag,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  Auction,
  AuctionBid,
  checkTeamRoleLimit,
  formatTimestamp,
  FUTSAL_ROLE_COLORS,
  FutsalRole,
  getRoleGroupCounts,
  League,
  Player,
  ROLE_GROUP_LIMITS,
  ROLE_GROUP_ORDER,
  Team,
  Transfer,
} from '../../types/futsal';
import {
  cancelAuction,
  closeAndAwardAuction,
  createAuction,
  executeMarketBuy,
  executeMarketSell,
  executeMarketTransfer,
  extendAuctionTime,
  loadAuctionBids,
  pauseAuction,
  placeAuctionBid,
  resumeAuction,
} from '../../lib/futsalService';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { TeamCrest } from '../ui/TeamCrest';
import { Modal } from '../ui/Modal';
import { MarketAdvancedPanel } from './MarketAdvancedPanel';

interface MarketViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  transfers: Transfer[];
  auctions: Auction[];
  isAdmin: boolean;
}

const DURATION_OPTIONS = [
  { label: '2 minuti', value: 2 },
  { label: '5 minuti', value: 5 },
  { label: '15 minuti', value: 15 },
  { label: '1 ora', value: 60 },
  { label: '24 ore', value: 1440 },
];

function formatMs(diff: number): string {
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

function getAuctionRemainingMs(auction: Auction, nowMs: number): number {
  if (auction.status === 'paused') {
    return Math.max(0, auction.pausedRemainingMs ?? 0);
  }
  return auction.endsAtMs - nowMs;
}

function getMinRequiredBid(auction: Auction): number {
  if (auction.bidCount === 0) return auction.basePrice;
  return Math.round((auction.currentBid + auction.minIncrement) * 100) / 100;
}

export function MarketView({
  user,
  league,
  teams,
  players,
  transfers,
  auctions,
  isAdmin,
}: MarketViewProps) {
  const [tab, setTab] = useState<
    'auctions' | 'free' | 'rosters' | 'history' | 'trades' | 'block' | 'waivers' | 'faab' | 'draft'
  >('auctions');
  const [roleFilter, setRoleFilter] = useState<'ALL' | FutsalRole>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Local clock for live countdowns (no Firestore polling)
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Legacy direct buy/sell/transfer modal state
  const [actionMode, setActionMode] = useState<'buy' | 'sell' | 'transfer' | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [targetTeamId, setTargetTeamId] = useState<string>('');
  const [price, setPrice] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Create new auction modal state
  const [newAuctionOpen, setNewAuctionOpen] = useState(false);
  const [auctionPlayerId, setAuctionPlayerId] = useState('');
  const [auctionBasePrice, setAuctionBasePrice] = useState<number>(1);
  const [auctionMinIncrement, setAuctionMinIncrement] = useState<number>(1);
  const [auctionDuration, setAuctionDuration] = useState<number>(15);
  const [auctionNote, setAuctionNote] = useState('');
  const [auctionSearch, setAuctionSearch] = useState('');

  // Per-auction bidding UI state
  const [bidAmounts, setBidAmounts] = useState<Record<string, string>>({});
  const [bidTeams, setBidTeams] = useState<Record<string, string>>({});
  const [busyAuctionId, setBusyAuctionId] = useState<string | null>(null);

  // Lazy bid history state
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [bidHistory, setBidHistory] = useState<Record<string, AuctionBid[]>>({});
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  // Inline confirmation modal for closing/cancelling an auction
  const [confirmAuction, setConfirmAuction] = useState<{
    auction: Auction;
    action: 'award' | 'cancel';
  } | null>(null);
  const [showClosedAuctions, setShowClosedAuctions] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const showToast = (msg: string) => {
    setError('');
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  const myTeams = useMemo(
    () => teams.filter((t) => t.ownerId === user.uid),
    [teams, user.uid],
  );

  const openAuctions = useMemo(
    () => auctions.filter((a) => a.status === 'open' || a.status === 'paused'),
    [auctions],
  );

  const finishedAuctions = useMemo(
    () => auctions.filter((a) => a.status === 'closed' || a.status === 'cancelled'),
    [auctions],
  );

  const openAuctionPlayerIds = useMemo(
    () => new Set(openAuctions.map((a) => a.playerId)),
    [openAuctions],
  );

  const committedCreditsByTeam = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of openAuctions) {
      if (a.highestBidderTeamId && a.currentBid > 0) {
        map[a.highestBidderTeamId] =
          Math.round(((map[a.highestBidderTeamId] ?? 0) + a.currentBid) * 100) / 100;
      }
    }
    return map;
  }, [openAuctions]);

  const filteredOpenAuctions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return openAuctions.filter((a) => {
      if (roleFilter !== 'ALL' && a.playerRole !== roleFilter) return false;
      if (q && !`${a.playerName} ${a.playerClub} ${a.highestBidderTeamName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [openAuctions, roleFilter, searchQuery]);

  const freeAgentsAll = useMemo(
    () =>
      players
        .filter((p) => p.teamId === '')
        .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'it')),
    [players],
  );

  const auctionableFreeAgents = useMemo(() => {
    const q = auctionSearch.trim().toLowerCase();
    return freeAgentsAll.filter((p) => {
      if (openAuctionPlayerIds.has(p.id)) return false;
      if (q && !`${p.firstName} ${p.lastName} ${p.clubName} ${p.role}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [freeAgentsAll, openAuctionPlayerIds, auctionSearch]);

  const freeAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return freeAgentsAll.filter((p) => {
      if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
      if (q && !`${p.firstName} ${p.lastName} ${p.clubName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [freeAgentsAll, roleFilter, searchQuery]);

  const ownedPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players
      .filter((p) => {
        if (p.teamId === '') return false;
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

  // Refresh bid history for currently expanded auction when bidCount changes
  useEffect(() => {
    if (!league || !expandedHistoryId) return;
    const current = auctions.find((a) => a.id === expandedHistoryId);
    if (!current) return;
    let cancelled = false;
    setLoadingHistoryId(expandedHistoryId);
    void loadAuctionBids(league.id, expandedHistoryId)
      .then((rows) => {
        if (!cancelled) {
          setBidHistory((prev) => ({ ...prev, [expandedHistoryId]: rows }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingHistoryId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [league, expandedHistoryId, auctions]);

  // Track auto-award attempts so expired open auctions close automatically once
  const autoAwardingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!league || !isAdmin) return;
    const expired = auctions.filter(
      (a) =>
        a.status === 'open' &&
        nowMs >= a.endsAtMs &&
        !autoAwardingRef.current.has(a.id),
    );
    if (expired.length === 0) return;

    for (const auction of expired) {
      autoAwardingRef.current.add(auction.id);
      void closeAndAwardAuction(league, user.uid, auction)
        .then((result) => {
          if (result === 'awarded') {
            showToast(
              `Asta terminata! ${auction.playerName} assegnato automaticamente a ${auction.highestBidderTeamName} per ${auction.currentBid} cr.`,
            );
          } else if (result === 'cancelled') {
            showToast(`Asta per ${auction.playerName} terminata senza offerte.`);
          }
        })
        .catch((err) => {
          autoAwardingRef.current.delete(auction.id);
          setError(
            err instanceof Error
              ? err.message
              : `Impossibile chiudere automaticamente l’asta per ${auction.playerName}.`,
          );
        });
    }
  }, [auctions, nowMs, isAdmin, league, user.uid]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per accedere al mercato ad asta.
      </div>
    );
  }

  const openNewAuctionModal = (preselectedPlayer?: Player) => {
    setError('');
    setAuctionSearch('');
    const chosen = preselectedPlayer ?? freeAgentsAll.find((p) => !openAuctionPlayerIds.has(p.id));
    setAuctionPlayerId(chosen?.id ?? '');
    setAuctionBasePrice(1);
    setAuctionMinIncrement(1);
    setAuctionDuration(15);
    setAuctionNote('');
    setNewAuctionOpen(true);
  };

  const handleCreateAuction = async (e: React.FormEvent) => {
    e.preventDefault();
    const player = players.find((p) => p.id === auctionPlayerId);
    if (!player) {
      setError('Seleziona un calciatore svincolato per aprire l’asta.');
      return;
    }
    if (openAuctionPlayerIds.has(player.id)) {
      setError('Esiste già un’asta attiva per questo calciatore.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createAuction(league.id, user.uid, {
        player,
        basePrice: auctionBasePrice,
        minIncrement: auctionMinIncrement,
        durationMinutes: auctionDuration,
        note: auctionNote,
      });
      setNewAuctionOpen(false);
      setTab('auctions');
      showToast(`Asta aperta per ${player.firstName} ${player.lastName} da ${auctionBasePrice} cr.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile aprire l’asta.');
    } finally {
      setSaving(false);
    }
  };

  const getSelectedBidTeam = (auctionId: string): Team | undefined => {
    const selectedId = bidTeams[auctionId];
    if (selectedId) {
      const found = myTeams.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return myTeams[0];
  };

  const getBidInputValue = (auction: Auction): string => {
    const raw = bidAmounts[auction.id];
    const minReq = getMinRequiredBid(auction);
    if (raw === undefined) return String(minReq);
    return raw;
  };

  const adjustBidAmount = (auction: Auction, delta: number) => {
    const minReq = getMinRequiredBid(auction);
    const currentVal = Number(bidAmounts[auction.id]);
    const base = Number.isFinite(currentVal) && currentVal >= minReq ? currentVal : (auction.bidCount === 0 ? auction.basePrice : auction.currentBid);
    const next = Math.max(minReq, Math.round((base + delta) * 100) / 100);
    setBidAmounts((prev) => ({ ...prev, [auction.id]: String(next) }));
  };

  const handlePlaceBid = async (auction: Auction) => {
    const team = getSelectedBidTeam(auction.id);
    if (!team) {
      setError('Crea o seleziona prima una squadra per fare offerte.');
      return;
    }
    const minReq = getMinRequiredBid(auction);
    const raw = Number(getBidInputValue(auction));
    if (!Number.isFinite(raw) || raw < minReq) {
      setError(`Offerta minima richiesta per ${auction.playerName}: ${minReq} cr.`);
      return;
    }

    const otherCommitted = Math.max(
      0,
      (committedCreditsByTeam[team.id] ?? 0) -
        (auction.highestBidderTeamId === team.id ? auction.currentBid : 0),
    );

    const teamRoster = players.filter((p) => p.teamId === team.id);
    const roleCheck = checkTeamRoleLimit(teamRoster, auction.playerRole);
    if (!roleCheck.allowed) {
      setError(`${team.name}: ${roleCheck.message}`);
      return;
    }

    setBusyAuctionId(auction.id);
    setError('');
    try {
      const res = await placeAuctionBid(
        league.id,
        user.uid,
        auction.id,
        team,
        raw,
        otherCommitted,
        teamRoster,
        auction.playerRole,
      );
      const nextMin = Math.round((res.nextBid + auction.minIncrement) * 100) / 100;
      setBidAmounts((prev) => ({ ...prev, [auction.id]: String(nextMin) }));
      showToast(
        `${team.name} in testa per ${auction.playerName} a ${res.nextBid} cr${res.extended ? ' (+30s anti-snipe)' : ''}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rilancio non riuscito.');
    } finally {
      setBusyAuctionId(null);
    }
  };

  const handleTogglePauseAuction = async (auction: Auction) => {
    if (!isAdmin) return;
    setBusyAuctionId(auction.id);
    setError('');
    try {
      if (auction.status === 'open') {
        await pauseAuction(league.id, auction.id);
        showToast(`Asta per ${auction.playerName} messa in pausa.`);
      } else if (auction.status === 'paused') {
        await resumeAuction(league.id, auction.id);
        showToast(`Asta per ${auction.playerName} ripresa!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile aggiornare lo stato dell’asta.');
    } finally {
      setBusyAuctionId(null);
    }
  };

  const handleExtendAuction = async (auction: Auction, minutes: number) => {
    if (!isAdmin) return;
    setBusyAuctionId(auction.id);
    setError('');
    try {
      await extendAuctionTime(league.id, auction.id, minutes);
      showToast(`Durata asta per ${auction.playerName} estesa di +${minutes} min.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile estendere la durata dell’asta.');
    } finally {
      setBusyAuctionId(null);
    }
  };

  const handleConfirmAuctionAction = async () => {
    if (!confirmAuction || !isAdmin) return;
    const { auction, action } = confirmAuction;
    setBusyAuctionId(auction.id);
    setError('');
    try {
      if (action === 'award') {
        const result = await closeAndAwardAuction(league, user.uid, auction);
        showToast(
          result === 'awarded'
            ? `${auction.playerName} aggiudicato a ${auction.highestBidderTeamName} per ${auction.currentBid} cr!`
            : result === 'cancelled'
            ? `Asta per ${auction.playerName} chiusa senza offerte.`
            : `Asta per ${auction.playerName} già conclusa.`,
        );
      } else {
        await cancelAuction(league.id, auction.id);
        showToast(`Asta per ${auction.playerName} interrotta: nessun credito scalato.`);
      }
      setConfirmAuction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operazione sull’asta non riuscita.');
    } finally {
      setBusyAuctionId(null);
    }
  };

  const toggleHistory = (auctionId: string) => {
    setExpandedHistoryId((prev) => (prev === auctionId ? null : auctionId));
  };

  // Legacy direct operations
  const openBuy = (p: Player) => {
    setSelectedPlayer(p);
    setActionMode('buy');
    setTargetTeamId(myTeams[0]?.id ?? '');
    setPrice(1);
    setNote('Assegnazione diretta dal mercato');
    setError('');
  };

  const openSell = (p: Player) => {
    setSelectedPlayer(p);
    setActionMode('sell');
    setPrice(1);
    setNote('Cessione sul mercato');
    setError('');
  };

  const openTransfer = (p: Player) => {
    const others = teams.filter((t) => t.id !== p.teamId);
    setSelectedPlayer(p);
    setActionMode('transfer');
    setTargetTeamId(others[0]?.id ?? '');
    setPrice(1);
    setNote('Trasferimento tra squadre');
    setError('');
  };

  const handleConfirmLegacy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayer || !actionMode) return;
    setSaving(true);
    setError('');
    try {
      if (actionMode === 'buy') {
        const toTeam = teams.find((t) => t.id === targetTeamId);
        if (!toTeam) throw new Error('Seleziona una squadra acquirente.');
        const toRoster = players.filter((p) => p.teamId === toTeam.id);
        await executeMarketBuy(league.id, user.uid, selectedPlayer, toTeam, price, note, league.benchSize, toRoster);
        showToast(`${selectedPlayer.firstName} ${selectedPlayer.lastName} assegnato a ${toTeam.name}.`);
      } else if (actionMode === 'sell') {
        const fromTeam = teams.find((t) => t.id === selectedPlayer.teamId);
        if (!fromTeam) throw new Error('Squadra di appartenenza non trovata.');
        await executeMarketSell(league.id, user.uid, selectedPlayer, fromTeam, price, note);
        showToast(`${selectedPlayer.firstName} ${selectedPlayer.lastName} svincolato da ${fromTeam.name}.`);
      } else {
        const fromTeam = teams.find((t) => t.id === selectedPlayer.teamId);
        const toTeam = teams.find((t) => t.id === targetTeamId);
        if (!fromTeam || !toTeam) throw new Error('Seleziona squadre valide per il trasferimento.');
        const toRoster = players.filter((p) => p.teamId === toTeam.id);
        await executeMarketTransfer(league.id, user.uid, selectedPlayer, fromTeam, toTeam, price, note, league.benchSize, toRoster);
        showToast(`${selectedPlayer.firstName} ${selectedPlayer.lastName} trasferito a ${toTeam.name}.`);
      }
      setActionMode(null);
      setSelectedPlayer(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operazione non riuscita.');
    } finally {
      setSaving(false);
    }
  };

  const selectedModalPlayer = players.find((p) => p.id === auctionPlayerId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)] flex items-center gap-2.5">
            <Gavel className="w-6 h-6 text-[var(--ff-link)]" />
            <span>Mercato ad Asta</span>
          </h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            Aste in tempo reale con base d’asta, rilancio minimo e offerte variabili. Anti-snipe automatico negli ultimi 20 secondi.
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            disabled={freeAgentsAll.length === 0}
            onClick={() => openNewAuctionModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#302B68] to-[#6554D9] hover:from-[#0A2F73] hover:to-[#302B68] disabled:opacity-45 text-white text-sm font-semibold shadow-sm cursor-pointer transition-all"
          >
            <Plus className="w-4 h-4" />
            Nuova asta
          </button>
        ) : (
          <span className="px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-medium text-[var(--ff-text-muted)]">
            Solo l&apos;admin gestisce le aste · Puoi rilanciare con i tuoi crediti
          </span>
        )}
      </div>

      {/* Team credits strip with committed auction amounts */}
      {teams.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {teams.slice(0, 8).map((t) => {
            const committed = committedCreditsByTeam[t.id] ?? 0;
            const available = Math.max(0, Math.round((t.credits - committed) * 100) / 100);
            const tCounts = getRoleGroupCounts(players.filter((p) => p.teamId === t.id));
            return (
              <div
                key={t.id}
                className="p-3.5 rounded-xl bg-white border border-[var(--ff-border)] flex items-center gap-3 shadow-xs"
              >
                <TeamCrest
                  crestKey={t.crestKey}
                  primaryColor={t.primaryColor}
                  secondaryColor={t.secondaryColor}
                  label={t.shortName}
                  size="sm"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-[var(--ff-text)] truncate">{t.name}</div>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="font-mono text-sm font-bold text-[var(--ff-link)] tabular-nums">
                      {t.credits} cr
                    </span>
                    {committed > 0 && (
                      <span className="text-[10px] font-mono text-amber-600 font-semibold tabular-nums">
                        ({available} lib.)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {ROLE_GROUP_ORDER.map((gk) => {
                      const cfg = ROLE_GROUP_LIMITS[gk];
                      const cur = tCounts[gk];
                      return (
                        <span
                          key={gk}
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold tabular-nums border ${
                            cur >= cfg.max
                              ? 'bg-amber-50 border-amber-300 text-amber-800'
                              : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-text-muted)]'
                          }`}
                        >
                          {cfg.shortLabel} {cur}/{cfg.max}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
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

      {/* Navigation tabs + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#302B68] border border-[#393451] rounded-2xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('auctions')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 ${
              tab === 'auctions' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            <Gavel className="w-3.5 h-3.5" />
            Aste ({openAuctions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('free')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'free' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Svincolati ({freeAgentsAll.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rosters')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'rosters' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            In squadra ({players.filter((p) => p.teamId !== '').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'history' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Storico ({transfers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('trades')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'trades' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Scambi
          </button>
          <button
            type="button"
            onClick={() => setTab('block')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'block' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Trade Block
          </button>
          <button
            type="button"
            onClick={() => setTab('waivers')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'waivers' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Waivers
          </button>
          <button
            type="button"
            onClick={() => setTab('faab')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'faab' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            FAAB
          </button>
          <button
            type="button"
            onClick={() => setTab('draft')}
            className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'draft' ? 'bg-[#D9F45B] text-[#19172D] font-extrabold' : 'text-[#AAA5B8] hover:text-[#F5F4FC]'
            }`}
          >
            Draft & Keeper
          </button>
        </div>

        {(tab === 'auctions' || tab === 'free' || tab === 'rosters') && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Cerca nome o club..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-2.5 sm:py-2 w-full sm:w-52 bg-[#252344] border border-[#6554D9]/20 rounded-xl text-xs text-white placeholder:text-[#7B95B8] focus:outline-none focus:border-[#9388F0]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#252344] border border-[#6554D9]/18 rounded-xl overflow-x-auto">
              {(['ALL', FutsalRole.POR, FutsalRole.ULT, FutsalRole.LAT, FutsalRole.PIV, FutsalRole.UNI] as const).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      roleFilter === r ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-white'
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

      {/* TAB: LIVE AUCTIONS */}
      {tab === 'auctions' && (
        <div className="space-y-6">
          {filteredOpenAuctions.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-3 shadow-xs">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] flex items-center justify-center text-[var(--ff-link)]">
                <Gavel className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[var(--ff-text)]">
                  Nessuna asta attiva in questo momento
                </h3>
                <p className="text-xs text-[var(--ff-text-muted)] mt-1 max-w-md mx-auto">
                  Apri una nuova asta scegliendo un calciatore svincolato, il prezzo di partenza, il rilancio minimo e la durata.
                </p>
              </div>
              {isAdmin && freeAgentsAll.length > 0 && (
                <button
                  type="button"
                  onClick={() => openNewAuctionModal()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Apri la prima asta
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredOpenAuctions.map((auction) => {
                const player = playerMap.get(auction.playerId);
                const leadingTeam = auction.highestBidderTeamId
                  ? teamMap.get(auction.highestBidderTeamId)
                  : undefined;
                const isPaused = auction.status === 'paused';
                const remainingMs = getAuctionRemainingMs(auction, nowMs);
                const isExpired = !isPaused && remainingMs <= 0;
                const isUrgent = !isPaused && !isExpired && remainingMs < 30000;
                const minRequired = getMinRequiredBid(auction);
                const selectedTeam = getSelectedBidTeam(auction.id);
                const committedOther = selectedTeam
                  ? Math.max(
                      0,
                      (committedCreditsByTeam[selectedTeam.id] ?? 0) -
                        (auction.highestBidderTeamId === selectedTeam.id ? auction.currentBid : 0),
                    )
                  : 0;
                const effectiveAvailable = selectedTeam
                  ? Math.max(0, Math.round((selectedTeam.credits - committedOther) * 100) / 100)
                  : 0;
                const isMyTeamLeading = Boolean(
                  auction.highestBidderTeamId &&
                    selectedTeam &&
                    auction.highestBidderTeamId === selectedTeam.id,
                );
                const canAward = isAdmin && auction.bidCount > 0;
                const canCancel = isAdmin;
                const isExpanded = expandedHistoryId === auction.id;
                const historyRows = bidHistory[auction.id] ?? [];
                const isBusy = busyAuctionId === auction.id;

                return (
                  <div
                    key={auction.id}
                    className={`rounded-2xl bg-[var(--ff-surface)] border overflow-hidden shadow-xs flex flex-col transition-all duration-200 ff-card-hover ${
                      isPaused
                        ? 'border-[#E9B85B]/60'
                        : isExpired
                        ? 'border-[#E9B85B]/75'
                        : isUrgent
                        ? 'border-[#E66B76] ring-1 ring-[#E66B76]/50'
                        : isMyTeamLeading
                        ? 'border-[#55C78A] ring-1 ring-[#55C78A]/40'
                        : 'border-[#6554D9]/65'
                    }`}
                  >
                    {/* Card top header */}
                    <div className="p-4 sm:p-5 bg-[#302B68]/90 border-b border-[#393451] flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          firstName={player?.firstName ?? auction.playerName.split(' ')[0] ?? ''}
                          lastName={
                            player?.lastName ??
                            auction.playerName.split(' ').slice(1).join(' ')
                          }
                          shirtNumber={player?.shirtNumber ?? 0}
                          role={auction.playerRole}
                          photoUrl={player?.photoUrl ?? ''}
                          accentColor={player?.avatarAccent ?? FUTSAL_ROLE_COLORS[auction.playerRole]}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-extrabold text-base text-[#F5F4FC] truncate">
                            {auction.playerName}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#AAA5B8] mt-0.5 flex-wrap">
                            <span
                              className="font-mono font-bold px-1.5 py-0.5 rounded text-[10px] text-[#19172D]"
                              style={{ backgroundColor: FUTSAL_ROLE_COLORS[auction.playerRole] }}
                            >
                              {auction.playerRole}
                            </span>
                            <span className="truncate">{auction.playerClub || 'Svincolato'}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs font-bold tabular-nums border ${
                          isPaused
                            ? 'bg-[#E9B85B]/15 border-[#E9B85B]/60 text-[#E9B85B]'
                            : isExpired
                            ? 'bg-[#E9B85B]/15 border-[#E9B85B]/60 text-[#E9B85B]'
                            : isUrgent
                            ? 'bg-[#E66B76]/20 border-[#E66B76] text-[#E66B76]'
                            : 'bg-[#19172D] border-[#6554D9]/70 text-[#D9F45B]'
                        }`}
                      >
                        {isPaused ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            In pausa · {formatMs(remainingMs)}
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            {formatMs(remainingMs)}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Price & Leader grid */}
                    <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col">
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-[var(--ff-surface-muted)] border border-[var(--ff-border)]">
                          <div className="text-[10px] font-semibold text-[var(--ff-text-muted)] uppercase tracking-wider">
                            Base
                          </div>
                          <div className="font-mono font-bold text-sm text-[var(--ff-text)] tabular-nums mt-0.5">
                            {auction.basePrice} cr
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--ff-surface-muted)] border border-[var(--ff-border)]">
                          <div className="text-[10px] font-semibold text-[var(--ff-text-muted)] uppercase tracking-wider">
                            Rilancio min.
                          </div>
                          <div className="font-mono font-bold text-sm text-[#9388F0] tabular-nums mt-0.5">
                            +{auction.minIncrement} cr
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#302B68] border border-[#6554D9] text-[#F5F4FC]">
                          <div className="text-[10px] font-semibold text-[#AAA5B8] uppercase tracking-wider">
                            {auction.bidCount === 0
                              ? 'Prezzo attuale'
                              : `${auction.bidCount} ${auction.bidCount === 1 ? 'rilancio' : 'rilanci'}`}
                          </div>
                          <div className="font-display font-extrabold text-base text-[#D9F45B] tabular-nums mt-0.5">
                            {auction.bidCount === 0 ? `${auction.basePrice} cr` : `${auction.currentBid} cr`}
                          </div>
                        </div>
                      </div>

                      {/* Current leader banner */}
                      <div
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                          auction.bidCount > 0 && isMyTeamLeading
                            ? 'bg-[#55C78A]/12 border-[#55C78A]/50 text-[#55C78A]'
                            : auction.bidCount > 0
                            ? 'bg-[#6554D9]/15 border-[#6554D9]/45 text-[var(--ff-text)]'
                            : 'bg-[var(--ff-surface-muted)] border-[var(--ff-border)] text-[var(--ff-text-muted)]'
                        }`}
                      >
                        {auction.bidCount > 0 && auction.highestBidderTeamName ? (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              {leadingTeam && (
                                <TeamCrest
                                  crestKey={leadingTeam.crestKey}
                                  primaryColor={leadingTeam.primaryColor}
                                  secondaryColor={leadingTeam.secondaryColor}
                                  label={leadingTeam.shortName}
                                  size="xs"
                                />
                              )}
                              <div className="min-w-0 leading-tight">
                                <span className="text-[10px] uppercase tracking-wider font-semibold opacity-75 block">
                                  {isMyTeamLeading ? 'Sei in vantaggio!' : 'Squadra in vantaggio'}
                                </span>
                                <span className="font-bold truncate block">
                                  {auction.highestBidderTeamName}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono font-extrabold text-xs tabular-nums ${
                                isMyTeamLeading
                                  ? 'bg-[#55C78A] text-[#19172D]'
                                  : 'bg-[#D9F45B] text-[#19172D]'
                              }`}
                            >
                              <Crown className="w-3 h-3" />
                              {auction.currentBid} cr
                            </span>
                          </>
                        ) : (
                          <span>
                            Ancora nessuna offerta — prima puntata da{' '}
                            <strong className="font-mono text-[#D9F45B]">{auction.basePrice} cr</strong>
                          </span>
                        )}
                      </div>

                      {auction.note && (
                        <p className="text-xs text-[var(--ff-text-muted)] italic bg-[var(--ff-surface-muted)] px-3 py-1.5 rounded-lg border border-[var(--ff-border)]">
                          “{auction.note}”
                        </p>
                      )}

                      {/* Paused notice */}
                      {isPaused && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                          <Pause className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>
                            Asta messa in pausa dall&apos;amministratore. I rilanci sono sospesi fino alla ripresa.
                          </span>
                        </div>
                      )}

                      {/* Bidding controls (ONLY while open & not expired) */}
                      {!isPaused && !isExpired && myTeams.length > 0 && (
                        <div className="space-y-2.5 pt-1">
                          {myTeams.length > 1 && (
                            <select
                              value={selectedTeam?.id ?? ''}
                              onChange={(e) =>
                                setBidTeams((prev) => ({ ...prev, [auction.id]: e.target.value }))
                              }
                              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs font-medium text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                            >
                              {myTeams.map((t) => {
                                const cOther = Math.max(
                                  0,
                                  (committedCreditsByTeam[t.id] ?? 0) -
                                    (auction.highestBidderTeamId === t.id ? auction.currentBid : 0),
                                );
                                const avail = Math.max(0, Math.round((t.credits - cOther) * 100) / 100);
                                return (
                                  <option key={t.id} value={t.id}>
                                    {t.name} (disp. {avail} cr)
                                  </option>
                                );
                              })}
                            </select>
                          )}

                          <div className="flex items-stretch gap-2">
                            <input
                              type="number"
                              min={minRequired}
                              max={50000}
                              step="any"
                              value={getBidInputValue(auction)}
                              onChange={(e) =>
                                setBidAmounts((prev) => ({ ...prev, [auction.id]: e.target.value }))
                              }
                              className="w-28 sm:w-32 bg-[var(--ff-surface-muted)] border border-[var(--ff-border)] rounded-lg px-3 py-2 font-mono text-sm font-bold text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#D9F45B]"
                              aria-label="Importo rilancio"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePlaceBid(auction)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] disabled:opacity-50 text-[#19172D] text-sm font-extrabold cursor-pointer transition-all active:scale-[0.98]"
                            >
                              <Gavel className="w-4 h-4" />
                              {isBusy ? 'Invio...' : auction.bidCount === 0 ? 'Fai offerta' : 'Rilancia'}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setBidAmounts((prev) => ({
                                    ...prev,
                                    [auction.id]: String(minRequired),
                                  }))
                                }
                                className="px-2 py-1 rounded bg-[#6554D9]/20 hover:bg-[#6554D9]/35 border border-[#6554D9]/50 font-mono text-[11px] font-semibold text-[#F5F4FC] cursor-pointer transition-colors"
                              >
                                {auction.bidCount === 0 ? `Base ${minRequired}` : `Min +${auction.minIncrement}`}
                              </button>
                              {[5, 10, 20].map((inc) => (
                                <button
                                  key={inc}
                                  type="button"
                                  onClick={() => adjustBidAmount(auction, inc)}
                                  className="px-2 py-1 rounded bg-[var(--ff-surface-muted)] hover:border-[#6554D9] border border-[var(--ff-border)] font-mono text-[11px] font-semibold text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer transition-colors"
                                >
                                  +{inc}
                                </button>
                              ))}
                            </div>
                            <span className="text-[10px] font-mono text-[var(--ff-text-muted)] tabular-nums">
                              Min {minRequired} · Disp {effectiveAvailable} cr
                            </span>
                          </div>
                        </div>
                      )}

                      {!isPaused && !isExpired && myTeams.length === 0 && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs text-[var(--ff-text-muted)]">
                          Crea la tua squadra nella sezione <strong>Squadre</strong> per partecipare alle offerte.
                        </div>
                      )}

                      {isExpired && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                          {auction.bidCount > 0 ? (
                            <>
                              Tempo scaduto:{' '}
                              {isAdmin
                                ? 'assegnazione automatica in corso al miglior offerente...'
                                : `in attesa dell’assegnazione automatica a ${auction.highestBidderTeamName}.`}
                            </>
                          ) : (
                            'Tempo scaduto senza offerte: chiusura automatica in corso...'
                          )}
                        </div>
                      )}

                      {/* Footer action row */}
                      <div className="mt-auto pt-3 border-t border-[var(--ff-border)] flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleHistory(auction.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ff-text-muted)] hover:text-[var(--ff-link)] cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          Storico rilanci
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {isAdmin && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTogglePauseAuction(auction)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                                isPaused
                                  ? 'bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border-[#6554D9] text-[var(--ff-link)]'
                                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                              }`}
                            >
                              {isPaused ? (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  Riprendi
                                </>
                              ) : (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  Pausa
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleExtendAuction(auction, 5)}
                              title="Aggiungi 5 minuti al timer"
                              className="inline-flex items-center px-2 py-1.5 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] font-mono text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              +5m
                            </button>
                            {canAward && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmAuction({ auction, action: 'award' })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                              >
                                <Trophy className="w-3.5 h-3.5" />
                                {isExpired ? 'Aggiudica ora' : 'Aggiudica'}
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmAuction({ auction, action: 'cancel' })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Interrompi
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Expandable bid history */}
                      {isExpanded && (
                        <div className="rounded-xl bg-[var(--ff-surface-muted)] border border-[var(--ff-border)] p-3 space-y-1.5 max-h-48 overflow-y-auto">
                          {loadingHistoryId === auction.id ? (
                            <div className="text-xs text-[var(--ff-text-muted)] text-center py-2">
                              Caricamento storico offerte...
                            </div>
                          ) : historyRows.length === 0 ? (
                            <div className="text-xs text-[var(--ff-text-muted)] text-center py-2">
                              Nessun rilancio registrato.
                            </div>
                          ) : (
                            historyRows.map((b, idx) => (
                              <div
                                key={b.id}
                                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--ff-border)]/70 last:border-0"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      idx === 0
                                        ? 'bg-[#D9F45B] text-[#19172D]'
                                        : 'bg-[#6554D9]/20 text-[#9388F0] border border-[#6554D9]/40'
                                    }`}
                                  >
                                    #{historyRows.length - idx}
                                  </span>
                                  <span className="font-semibold text-[var(--ff-text)] truncate">
                                    {b.teamName}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span
                                    className={`font-mono font-bold tabular-nums ${
                                      idx === 0 ? 'text-[#D9F45B]' : 'text-[#9388F0]'
                                    }`}
                                  >
                                    {b.amount} cr
                                  </span>
                                  <span className="text-[10px] text-[var(--ff-text-muted)]">
                                    {formatTimestamp(b.createdAt)}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Closed / cancelled auctions */}
          {finishedAuctions.length > 0 && (
            <div className="rounded-xl bg-white border border-[var(--ff-border)] overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => setShowClosedAuctions((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[var(--ff-surface-2)] cursor-pointer"
              >
                <span className="font-display font-bold text-sm text-[var(--ff-text)]">
                  Aste concluse e annullate ({finishedAuctions.length})
                </span>
                {showClosedAuctions ? (
                  <ChevronUp className="w-4 h-4 text-[var(--ff-text-muted)]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--ff-text-muted)]" />
                )}
              </button>
              {showClosedAuctions && (
                <div className="divide-y divide-[var(--ff-border)] border-t border-[var(--ff-border)]">
                  {finishedAuctions.map((a) => (
                    <div
                      key={a.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--ff-text)]">{a.playerName}</span>
                        <span className="text-[var(--ff-text-muted)] ml-2">
                          {a.playerRole} · Base {a.basePrice} cr · {a.bidCount} rilanci
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {a.status === 'closed' ? (
                          <>
                            <span className="text-[var(--ff-text-muted)]">
                              Vinta da <strong className="text-[var(--ff-text)]">{a.highestBidderTeamName}</strong>
                            </span>
                            <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded tabular-nums">
                              {a.currentBid} cr
                            </span>
                          </>
                        ) : (
                          <span className="font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                            Annullata
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB: FREE AGENTS */}
      {tab === 'free' && (
        <div className="space-y-2.5 sm:space-y-0 sm:bg-[#252344] sm:border sm:border-[#6554D9]/18 sm:rounded-2xl sm:overflow-hidden sm:divide-y sm:divide-sky-400/10">
          {freeAgents.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#252344] border border-[#6554D9]/18 sm:border-0 text-center text-sm text-[var(--ff-text-muted)]">
              Nessun calciatore svincolato trovato.
            </div>
          ) : (
            freeAgents.map((p) => {
              const inAuction = openAuctionPlayerIds.has(p.id);
              return (
                <div
                  key={p.id}
                  className="p-3.5 sm:px-5 sm:py-3.5 rounded-2xl sm:rounded-none bg-[#252344] border border-[#6554D9]/16 sm:border-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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
                      <div className="font-bold text-sm text-white truncate">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--ff-text-muted)] mt-0.5">
                        <span
                          className="font-mono font-bold px-1.5 py-0.5 rounded-md text-[10px] text-white leading-none"
                          style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                        >
                          {p.role}
                        </span>
                        <span className="truncate">{p.clubName || 'Svincolato'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    {inAuction ? (
                      <button
                        type="button"
                        onClick={() => setTab('auctions')}
                        className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/16 border border-amber-400/35 text-amber-300 text-xs font-bold cursor-pointer"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        In asta
                      </button>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        onClick={() => openNewAuctionModal(p)}
                        className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D9F45B] hover:bg-[#c8e448] text-[#19172D] text-xs font-extrabold cursor-pointer active:scale-95 transition-all"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        Apri asta
                      </button>
                    ) : null}
                    {isAdmin && myTeams.length > 0 && !inAuction && (
                      <button
                        type="button"
                        onClick={() => openBuy(p)}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#081327] hover:bg-[#122D5E] border border-[#6554D9]/22 text-[#9388F0] text-xs font-semibold cursor-pointer"
                        title="Assegna direttamente senza asta"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Assegna
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: OWNED PLAYERS */}
      {tab === 'rosters' && (
        <div className="space-y-2.5 sm:space-y-0 sm:bg-[#252344] sm:border sm:border-[#6554D9]/18 sm:rounded-2xl sm:overflow-hidden sm:divide-y sm:divide-sky-400/10">
          {ownedPlayers.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#252344] border border-[#6554D9]/18 sm:border-0 text-center text-sm text-[var(--ff-text-muted)]">
              Nessun calciatore attualmente assegnato a una squadra.
            </div>
          ) : (
            ownedPlayers.map((p) => {
              const ownerTeam = teams.find((t) => t.id === p.teamId);
              const canSell = Boolean(ownerTeam && ownerTeam.ownerId === user.uid);
              return (
                <div
                  key={p.id}
                  className="p-3.5 sm:px-5 sm:py-3.5 rounded-2xl sm:rounded-none bg-[#252344] border border-[#6554D9]/16 sm:border-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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
                      <div className="font-bold text-sm text-white truncate">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--ff-text-muted)] mt-0.5">
                        <span
                          className="font-mono font-bold px-1.5 py-0.5 rounded-md text-[10px] text-white leading-none"
                          style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                        >
                          {p.role}
                        </span>
                        <span className="truncate">{ownerTeam?.name ?? 'Squadra'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    {isAdmin && teams.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => openTransfer(p)}
                        className="flex-1 sm:flex-none min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#081327] hover:bg-[#122D5E] border border-[#6554D9]/22 text-[#9388F0] text-xs font-semibold cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                        Trasferisci
                      </button>
                    )}
                    {canSell && (
                      <button
                        type="button"
                        onClick={() => openSell(p)}
                        className="flex-1 sm:flex-none min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-red-300 text-xs font-semibold cursor-pointer"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        Svincola
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: TRANSFER HISTORY */}
      {tab === 'history' && (
        <div className="bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden shadow-xs">
          {transfers.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--ff-text-muted)]">
              Nessuna operazione di mercato registrata finora.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--ff-surface-2)] text-[11px] font-semibold text-[var(--ff-text-muted)] border-b border-[var(--ff-border)]">
                    <th className="py-3 pl-5 pr-2 text-left">Tipo</th>
                    <th className="py-3 px-2 text-left">Calciatore</th>
                    <th className="py-3 px-2 text-left">Da</th>
                    <th className="py-3 px-2 text-left">A</th>
                    <th className="py-3 px-2 text-right">Importo</th>
                    <th className="py-3 pl-2 pr-5 text-right">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ff-border)]">
                  {transfers.map((tr) => (
                    <tr key={tr.id} className="hover:bg-[var(--ff-surface-2)]">
                      <td className="py-3 pl-5 pr-2 text-xs font-semibold">
                        <span
                          className={
                            tr.type === 'buy'
                              ? 'text-emerald-700'
                              : tr.type === 'sell'
                              ? 'text-amber-700'
                              : 'text-[var(--ff-link)]'
                          }
                        >
                          {tr.type === 'buy' ? 'Acquisto' : tr.type === 'sell' ? 'Cessione' : 'Scambio'}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-semibold text-[var(--ff-text)]">{tr.playerName}</div>
                        {tr.note && <div className="text-[11px] text-[var(--ff-text-muted)]">{tr.note}</div>}
                      </td>
                      <td className="py-3 px-2 text-xs text-[var(--ff-text-muted)]">{tr.fromTeamName}</td>
                      <td className="py-3 px-2 text-xs text-[var(--ff-text-muted)]">{tr.toTeamName}</td>
                      <td className="py-3 px-2 text-right font-mono text-xs font-bold text-[var(--ff-link)] tabular-nums">
                        {tr.amount} cr
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right text-xs text-[var(--ff-text-muted)]">
                        {formatTimestamp(tr.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(tab === 'trades' || tab === 'block' || tab === 'waivers' || tab === 'faab' || tab === 'draft') && (
        <MarketAdvancedPanel
          user={user}
          league={league}
          teams={teams}
          players={players}
          isAdmin={isAdmin}
          section={tab}
        />
      )}

      {/* MODAL: Create New Auction */}
      <Modal
        open={newAuctionOpen}
        onClose={() => setNewAuctionOpen(false)}
        title="Apri nuova asta a prezzo variabile"
        subtitle="Scegli lo svincolato, personalizza base d’asta, rilancio minimo e durata."
        size="md"
      >
        <form onSubmit={handleCreateAuction} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Cerca svincolato
            </label>
            <input
              type="text"
              placeholder="Filtra per nome, ruolo o club..."
              value={auctionSearch}
              onChange={(e) => setAuctionSearch(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs text-[var(--ff-text)] mb-2 focus:outline-none focus:border-[#6554D9]"
            />
            <select
              required
              value={auctionPlayerId}
              onChange={(e) => {
                setAuctionPlayerId(e.target.value);
                setAuctionBasePrice(1);
              }}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            >
              {auctionableFreeAgents.length === 0 ? (
                <option value="">Nessun svincolato disponibile</option>
              ) : (
                auctionableFreeAgents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} · {p.role} {p.clubName ? `· ${p.clubName}` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Prezzo base (cr)
              </label>
              <input
                type="number"
                required
                min={1}
                max={50000}
                step="any"
                value={auctionBasePrice}
                onChange={(e) => setAuctionBasePrice(Number(e.target.value))}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono font-bold text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="px-2 py-0.5 rounded bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[10px] font-semibold text-[var(--ff-link)]">
                  Tutte le aste partono da 1 cr
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Rilancio minimo (cr)
              </label>
              <input
                type="number"
                required
                min={1}
                max={1000}
                step="any"
                value={auctionMinIncrement}
                onChange={(e) => setAuctionMinIncrement(Number(e.target.value))}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono font-bold text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                {[1, 2, 5, 10].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAuctionMinIncrement(v)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold cursor-pointer ${
                      auctionMinIncrement === v
                        ? 'bg-[#6554D9] border-[#6554D9] text-white'
                        : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-link)]'
                    }`}
                  >
                    +{v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Durata asta
              </label>
              <select
                value={auctionDuration}
                onChange={(e) => setAuctionDuration(Number(e.target.value))}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Nota (opzionale)
              </label>
              <input
                type="text"
                maxLength={200}
                placeholder="Es. Asta lampo serale"
                value={auctionNote}
                onChange={(e) => setAuctionNote(e.target.value)}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setNewAuctionOpen(false)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving || !auctionPlayerId}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              <Gavel className="w-4 h-4" />
              {saving ? 'Apertura...' : 'Avvia asta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Confirm Award or Interrupt Auction */}
      <Modal
        open={Boolean(confirmAuction)}
        onClose={() => setConfirmAuction(null)}
        title={
          confirmAuction?.action === 'award'
            ? 'Conferma aggiudicazione asta'
            : 'Interrompi asta'
        }
        subtitle={confirmAuction?.auction.playerName ?? ''}
        size="sm"
      >
        {confirmAuction && (
          <div className="space-y-4">
            {confirmAuction.action === 'award' ? (
              <p className="text-sm text-[var(--ff-text-muted)] leading-relaxed">
                Confermi di assegnare <strong>{confirmAuction.auction.playerName}</strong> a{' '}
                <strong>{confirmAuction.auction.highestBidderTeamName}</strong> per{' '}
                <strong className="font-mono text-[var(--ff-link)]">
                  {confirmAuction.auction.currentBid} cr
                </strong>
                ? I crediti verranno scalati automaticamente e l’operazione verrà registrata nello storico.
              </p>
            ) : (
              <p className="text-sm text-[var(--ff-text-muted)] leading-relaxed">
                Vuoi interrompere l’asta per <strong>{confirmAuction.auction.playerName}</strong>?
                Nessun partecipante perderà crediti e il calciatore rimarrà svincolato.
              </p>
            )}
            <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
              <button
                type="button"
                onClick={() => setConfirmAuction(null)}
                className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              >
                Indietro
              </button>
              <button
                type="button"
                disabled={busyAuctionId === confirmAuction.auction.id}
                onClick={() => void handleConfirmAuctionAction()}
                className={`px-5 py-2 rounded-lg text-white text-sm font-semibold disabled:opacity-50 cursor-pointer ${
                  confirmAuction.action === 'award'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {busyAuctionId === confirmAuction.auction.id
                  ? 'Elaborazione...'
                  : confirmAuction.action === 'award'
                  ? 'Conferma e aggiudica'
                  : 'Interrompi asta'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Direct Buy / Sell / Transfer */}
      <Modal
        open={Boolean(actionMode && selectedPlayer)}
        onClose={() => setActionMode(null)}
        title={
          actionMode === 'buy'
            ? 'Assegna calciatore'
            : actionMode === 'sell'
            ? 'Svincola calciatore'
            : 'Trasferisci tra squadre'
        }
        subtitle={
          selectedPlayer ? `${selectedPlayer.firstName} ${selectedPlayer.lastName} · ${selectedPlayer.role}` : ''
        }
        size="sm"
      >
        <form onSubmit={handleConfirmLegacy} className="space-y-4">
          {actionMode !== 'sell' && (
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Squadra di destinazione
              </label>
              <select
                required
                value={targetTeamId}
                onChange={(e) => setTargetTeamId(e.target.value)}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                {(actionMode === 'buy'
                  ? myTeams
                  : teams.filter((t) => t.id !== selectedPlayer?.teamId)
                ).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.credits} cr disponibili)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Prezzo in crediti
            </label>
            <input
              type="number"
              required
              min={0}
              max={50000}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
              Nota operazione
            </label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setActionMode(null)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Elaborazione...' : 'Conferma operazione'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
