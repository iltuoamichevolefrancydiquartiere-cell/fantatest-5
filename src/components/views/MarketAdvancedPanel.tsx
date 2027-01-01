import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Lock,
  Shuffle,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  createTradeOffer,
  resolveFaabBid,
  resolveWaiverClaim,
  respondToTradeOffer,
  saveTeamKeepers,
  submitFaabBid,
  submitWaiverClaim,
  toggleTradeBlockPlayer,
  updateLeagueAdvancedConfig,
} from '../../lib/advancedService';
import {
  DEFAULT_ADVANCED_CONFIG,
  FaabBid,
  TradeBlockEntry,
  TradeOffer,
  WaiverClaim,
} from '../../types/advanced';
import { League, Player, Team } from '../../types/futsal';

interface MarketAdvancedPanelProps {
  user: FirebaseUser;
  league: League;
  teams: Team[];
  players: Player[];
  isAdmin: boolean;
  section: 'trades' | 'block' | 'waivers' | 'faab' | 'draft';
}

export function MarketAdvancedPanel({
  user,
  league,
  teams,
  players,
  isAdmin,
  section,
}: MarketAdvancedPanelProps) {
  const [trades, setTrades] = useState<TradeOffer[]>([]);
  const [tradeBlock, setTradeBlock] = useState<TradeBlockEntry[]>([]);
  const [waivers, setWaivers] = useState<WaiverClaim[]>([]);
  const [faabBids, setFaabBids] = useState<FaabBid[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Trade form state
  const myTeam = useMemo(
    () => teams.find((t) => t.ownerId === user.uid) ?? null,
    [teams, user.uid],
  );
  const [toTeamId, setToTeamId] = useState('');
  const [offerIds, setOfferIds] = useState<string[]>([]);
  const [requestIds, setRequestIds] = useState<string[]>([]);
  const [offerCr, setOfferCr] = useState(0);
  const [requestCr, setRequestCr] = useState(0);
  const [tradeNote, setTradeNote] = useState('');
  const [expiresHours, setExpiresHours] = useState(48);

  // Waiver / FAAB form state
  const [selectedFreeId, setSelectedFreeId] = useState('');
  const [dropId, setDropId] = useState('');
  const [faabAmount, setFaabAmount] = useState(10);
  const [faabRoundKey, setFaabRoundKey] = useState(() => new Date().toISOString().slice(0, 10));
  const [blockNote, setBlockNote] = useState('');

  const advConfig = { ...DEFAULT_ADVANCED_CONFIG, ...(league.advancedConfig ?? {}) };
  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const myPlayers = useMemo(
    () => (myTeam ? players.filter((p) => p.teamId === myTeam.id) : []),
    [players, myTeam],
  );
  const freeAgents = useMemo(() => players.filter((p) => !p.teamId), [players]);
  const targetTeam = useMemo(
    () => teams.find((t) => t.id === toTeamId) ?? teams.find((t) => t.id !== myTeam?.id) ?? null,
    [teams, toTeamId, myTeam],
  );
  const targetPlayers = useMemo(
    () => (targetTeam ? players.filter((p) => p.teamId === targetTeam.id) : []),
    [players, targetTeam],
  );

  useEffect(() => {
    const base = `leagues/${league.id}`;
    const u1 = onSnapshot(
      query(collection(db, base, 'trades'), limit(60)),
      (s) => setTrades(s.docs.map((d) => d.data() as TradeOffer).sort((a, b) => (b.expiresAtMs || 0) - (a.expiresAtMs || 0))),
      (e) => handleFirestoreError(e, OperationType.LIST, `${base}/trades`),
    );
    const u2 = onSnapshot(
      query(collection(db, base, 'tradeBlock'), limit(80)),
      (s) => setTradeBlock(s.docs.map((d) => d.data() as TradeBlockEntry)),
      (e) => handleFirestoreError(e, OperationType.LIST, `${base}/tradeBlock`),
    );
    const u3 = onSnapshot(
      query(collection(db, base, 'waivers'), limit(60)),
      (s) => setWaivers(s.docs.map((d) => d.data() as WaiverClaim)),
      (e) => handleFirestoreError(e, OperationType.LIST, `${base}/waivers`),
    );
    const u4 = onSnapshot(
      query(collection(db, base, 'faabBids'), limit(60)),
      (s) => setFaabBids(s.docs.map((d) => d.data() as FaabBid)),
      () => setFaabBids([]),
    );
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [league.id]);

  const showNotice = (ok: string) => {
    setErr('');
    setMsg(ok);
    window.setTimeout(() => setMsg(''), 3200);
  };

  const handleSendTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myTeam || !targetTeam) return;
    if (offerIds.length === 0 && offerCr <= 0 && requestIds.length === 0 && requestCr <= 0) {
      setErr('Inserisci almeno un giocatore o crediti nello scambio.');
      return;
    }
    try {
      await createTradeOffer({
        leagueId: league.id,
        fromTeam: myTeam,
        toTeam: targetTeam,
        offeredPlayerIds: offerIds,
        requestedPlayerIds: requestIds,
        offeredCredits: offerCr,
        requestedCredits: requestCr,
        expiresHours,
        note: tradeNote,
        user,
      });
      setOfferIds([]);
      setRequestIds([]);
      setOfferCr(0);
      setRequestCr(0);
      setTradeNote('');
      showNotice('Proposta di scambio inviata con notifica.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Errore durante la creazione dello scambio.');
    }
  };

  const handleRunDraftLottery = async () => {
    if (!isAdmin || teams.length < 2) return;
    const pool = [...teams].map((t) => t.id);
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    await updateLeagueAdvancedConfig(league.id, { draftOrder: pool }, advConfig, user);
    showNotice('Ordine Draft Lottery estratto e salvato!');
  };

  const handleToggleKeeper = async (playerId: string) => {
    if (!myTeam) return;
    const cur = myTeam.keeperPlayerIds ?? [];
    const maxK = advConfig.maxKeepers || 2;
    const next = cur.includes(playerId)
      ? cur.filter((x) => x !== playerId)
      : cur.length < maxK
      ? [...cur, playerId]
      : cur;
    await saveTeamKeepers(league.id, myTeam.id, next);
    showNotice('Lista Keeper aggiornata.');
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {err}
        </div>
      )}

      {/* TRADE CENTER */}
      {section === 'trades' && (
        <div className="space-y-4">
          {myTeam && targetTeam && advConfig.transferWindowOpen ? (
            <form onSubmit={handleSendTrade} className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-[var(--ff-text)] flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-[var(--ff-link)]" />
                  Nuova proposta di scambio (multiplo + crediti)
                </h3>
                <select value={targetTeam.id} onChange={(e) => { setToTeamId(e.target.value); setRequestIds([]); }} className="rounded-xl border border-[var(--ff-border)] px-3 py-1.5 text-xs">
                  {teams.filter((t) => t.id !== myTeam.id).map((t) => (
                    <option key={t.id} value={t.id}>Verso: {t.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--ff-text)]">Offri ({myTeam.name})</div>
                  <div className="max-h-[160px] overflow-y-auto space-y-1">
                    {myPlayers.map((p) => {
                      const sel = offerIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setOfferIds((prev) => sel ? prev.filter((x) => x !== p.id) : [...prev, p.id].slice(0, 5))}
                          className={`w-full px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer ${sel ? 'bg-[#6554D9] text-white border-[#6554D9]' : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]'}`}
                        >
                          {p.firstName} {p.lastName} · {p.role}
                        </button>
                      );
                    })}
                  </div>
                  <label className="block text-[11px] text-[var(--ff-text-muted)]">
                    Crediti offerti (disp. {myTeam.credits})
                    <input type="number" min={0} max={myTeam.credits} value={offerCr} onChange={(e) => setOfferCr(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[var(--ff-border)] px-2.5 py-1.5 text-xs font-mono" />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--ff-text)]">Chiedi ({targetTeam.name})</div>
                  <div className="max-h-[160px] overflow-y-auto space-y-1">
                    {targetPlayers.map((p) => {
                      const sel = requestIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setRequestIds((prev) => sel ? prev.filter((x) => x !== p.id) : [...prev, p.id].slice(0, 5))}
                          className={`w-full px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer ${sel ? 'bg-[#6554D9] text-white border-[#6554D9]' : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]'}`}
                        >
                          {p.firstName} {p.lastName} · {p.role}
                        </button>
                      );
                    })}
                  </div>
                  <label className="block text-[11px] text-[var(--ff-text-muted)]">
                    Crediti richiesti
                    <input type="number" min={0} value={requestCr} onChange={(e) => setRequestCr(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[var(--ff-border)] px-2.5 py-1.5 text-xs font-mono" />
                  </label>
                </div>
              </div>

              <div className="grid sm:grid-cols-[1fr_140px_auto] gap-2">
                <input type="text" placeholder="Nota o motivazione dello scambio..." value={tradeNote} onChange={(e) => setTradeNote(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs" />
                <select value={expiresHours} onChange={(e) => setExpiresHours(Number(e.target.value))} className="rounded-xl border border-[var(--ff-border)] px-2.5 py-2 text-xs">
                  <option value={12}>Scade in 12h</option>
                  <option value={24}>Scade in 24h</option>
                  <option value={48}>Scade in 48h</option>
                  <option value={72}>Scade in 72h</option>
                </select>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer">
                  Invia offerta
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {!advConfig.transferWindowOpen ? 'La finestra di mercato è attualmente chiusa dall’amministratore.' : 'Servono almeno due squadre nella lega per proporre scambi.'}
            </div>
          )}

          {/* Lista Trattative */}
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
            <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">Trattative e cronologia ({trades.length})</h4>
            {trades.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] py-4 text-center">Nessuna trattativa registrata.</p>
            ) : (
              <div className="space-y-2.5">
                {trades.map((tr) => {
                  const expired = tr.status === 'pending' && Date.now() > tr.expiresAtMs;
                  const canRespond = tr.status === 'pending' && !expired && tr.toOwnerUid === user.uid;
                  const canApprove = tr.status === 'awaiting_approval' && isAdmin;
                  const offeredNames = tr.offeredPlayerIds.map((id) => playerMap.get(id)?.lastName || id).join(', ');
                  const reqNames = tr.requestedPlayerIds.map((id) => playerMap.get(id)?.lastName || id).join(', ');
                  return (
                    <div key={tr.id} className="p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-[var(--ff-text)]">{tr.fromTeamName} ↔ {tr.toTeamName}</div>
                        <span className="px-2 py-0.5 rounded bg-white border border-[var(--ff-border)] text-[10px] font-mono uppercase">
                          {expired ? 'scaduto' : tr.status}
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                        <div>Offre: {offeredNames || '—'} {tr.offeredCredits > 0 ? `+ ${tr.offeredCredits} cr` : ''}</div>
                        <div>Chiede: {reqNames || '—'} {tr.requestedCredits > 0 ? `+ ${tr.requestedCredits} cr` : ''}</div>
                      </div>
                      {tr.note && <div className="text-[11px] italic text-[var(--ff-text-muted)]">&ldquo;{tr.note}&rdquo;</div>}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-[var(--ff-text-muted)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Scade: {new Date(tr.expiresAtMs).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {canRespond && (
                            <>
                              <button
                                type="button"
                                onClick={() => void respondToTradeOffer({ leagueId: league.id, trade: tr, action: 'accept', requireAdminApproval: advConfig.requireTradeApproval, user })}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Accetta
                              </button>
                              <button
                                type="button"
                                onClick={() => void respondToTradeOffer({ leagueId: league.id, trade: tr, action: 'reject', requireAdminApproval: false, user })}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" /> Rifiuta
                              </button>
                            </>
                          )}
                          {canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => void respondToTradeOffer({ leagueId: league.id, trade: tr, action: 'approve', requireAdminApproval: true, user })}
                                className="px-2.5 py-1 rounded-lg bg-[#6554D9] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3" /> Approva ed esegui
                              </button>
                              <button
                                type="button"
                                onClick={() => void respondToTradeOffer({ leagueId: league.id, trade: tr, action: 'veto', requireAdminApproval: true, user })}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                              >
                                Veto admin
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRADE BLOCK */}
      {section === 'block' && (
        <div className="space-y-4">
          {myTeam && (
            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
              <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
                <Tag className="w-4 h-4 text-[var(--ff-link)]" />
                Metti i tuoi giocatori sul Trade Block
              </h3>
              <input type="text" placeholder="Nota opzionale (es. cerco un pivot)..." value={blockNote} onChange={(e) => setBlockNote(e.target.value)} className="w-full rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs" />
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {myPlayers.map((p) => {
                  const listed = tradeBlock.some((b) => b.playerId === p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void toggleTradeBlockPlayer({ leagueId: league.id, player: p, team: myTeam, user, note: blockNote, listed: !listed })}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${listed ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]'}`}
                    >
                      <span>{p.firstName} {p.lastName} ({p.role})</span>
                      <span className="font-bold">{listed ? 'Rimuovi' : 'Disponibile'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4">
            <h4 className="font-display font-bold text-sm text-[var(--ff-text)] mb-2">Giocatori sul mercato ({tradeBlock.length})</h4>
            {tradeBlock.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] py-4 text-center">Nessun giocatore segnalato come scambiabile.</p>
            ) : (
              <div className="divide-y divide-[var(--ff-border)] text-xs">
                {tradeBlock.map((tb) => {
                  const p = playerMap.get(tb.playerId);
                  const t = teams.find((x) => x.id === tb.teamId);
                  return (
                    <div key={tb.playerId} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[var(--ff-text)]">{p ? `${p.firstName} ${p.lastName} (${p.role})` : tb.playerId}</div>
                        <div className="text-[11px] text-[var(--ff-text-muted)]">{t?.name || ''} {tb.note ? `· "${tb.note}"` : ''}</div>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">Scambiabile</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WAIVERS */}
      {section === 'waivers' && (
        <div className="space-y-4">
          {myTeam && freeAgents.length > 0 && (
            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
              <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">Richiesta Waiver su svincolato</h3>
              <div className="grid sm:grid-cols-3 gap-2">
                <select value={selectedFreeId || freeAgents[0]?.id || ''} onChange={(e) => setSelectedFreeId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {freeAgents.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.role})</option>)}
                </select>
                <select value={dropId} onChange={(e) => setDropId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  <option value="">Svincola giocatore (opz.)</option>
                  {myPlayers.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const p = players.find((x) => x.id === (selectedFreeId || freeAgents[0]?.id));
                    if (!p) return;
                    await submitWaiverClaim({ leagueId: league.id, team: myTeam, player: p, dropPlayerId: dropId, priority: waivers.length + 1, note: '', user });
                    showNotice('Richiesta Waiver inviata!');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#6554D9] text-white text-xs font-semibold cursor-pointer"
                >
                  Invia Waiver
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-2">
            <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">Coda Waivers ({waivers.length})</h4>
            {waivers.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] py-3 text-center">Nessuna richiesta Waiver attiva.</p>
            ) : (
              waivers.map((w) => (
                <div key={w.id} className="p-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--ff-text)]">{w.playerName}</span> → {w.teamName} ({w.status})
                  </div>
                  {isAdmin && w.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void resolveWaiverClaim(league.id, w, 'awarded', user)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer">Assegna</button>
                      <button type="button" onClick={() => void resolveWaiverClaim(league.id, w, 'rejected', user)} className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold cursor-pointer">Rifiuta</button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* FAAB */}
      {section === 'faab' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--ff-link)]" />
                Sistema FAAB (offerte segrete)
              </h3>
              {myTeam && (
                <span className="font-mono text-xs font-bold text-[var(--ff-link)]">
                  Budget FAAB: {myTeam.faabCredits ?? advConfig.faabBudget} cr
                </span>
              )}
            </div>
            {myTeam && freeAgents.length > 0 && (
              <div className="grid sm:grid-cols-4 gap-2">
                <select value={selectedFreeId || freeAgents[0]?.id || ''} onChange={(e) => setSelectedFreeId(e.target.value)} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs">
                  {freeAgents.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.role})</option>)}
                </select>
                <input type="text" value={faabRoundKey} onChange={(e) => setFaabRoundKey(e.target.value)} placeholder="Sessione" className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs" />
                <input type="number" min={0} max={myTeam.faabCredits ?? advConfig.faabBudget} value={faabAmount} onChange={(e) => setFaabAmount(Number(e.target.value))} className="rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs font-mono" />
                <button
                  type="button"
                  onClick={async () => {
                    const p = players.find((x) => x.id === (selectedFreeId || freeAgents[0]?.id));
                    if (!p) return;
                    await submitFaabBid({ leagueId: league.id, team: myTeam, player: p, amount: faabAmount, roundKey: faabRoundKey, user });
                    showNotice('Offerta segreta FAAB registrata!');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#6554D9] text-white text-xs font-semibold cursor-pointer"
                >
                  Invia busta FAAB
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-2">
            <h4 className="font-display font-bold text-sm text-[var(--ff-text)]">Offerte FAAB ({faabBids.length})</h4>
            {faabBids.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] py-3 text-center">Nessuna offerta FAAB visibile.</p>
            ) : (
              faabBids.map((b) => (
                <div key={b.id} className="p-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--ff-text)]">{b.playerName}</span> · {b.teamName} · <span className="font-mono font-bold">{b.amount} cr</span> ({b.status})
                  </div>
                  {isAdmin && b.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void resolveFaabBid(league.id, b, teams.find((t) => t.id === b.teamId), 'won', user)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer">Assegna</button>
                      <button type="button" onClick={() => void resolveFaabBid(league.id, b, undefined, 'lost', user)} className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold cursor-pointer">Scarta</button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DRAFT LOTTERY & KEEPER / DYNASTY */}
      {section === 'draft' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-[var(--ff-text)] flex items-center gap-2">
                <Shuffle className="w-4 h-4 text-[var(--ff-link)]" />
                Draft Lottery
              </h3>
              {isAdmin && (
                <button type="button" onClick={() => void handleRunDraftLottery()} className="px-3 py-1.5 rounded-xl bg-[#6554D9] text-white text-xs font-semibold cursor-pointer">
                  Estrai ordine
                </button>
              )}
            </div>
            {advConfig.draftOrder.length === 0 ? (
              <p className="text-xs text-[var(--ff-text-muted)] py-4 text-center">Nessuna estrazione effettuata ancora.</p>
            ) : (
              <div className="divide-y divide-[var(--ff-border)] text-xs">
                {advConfig.draftOrder.map((tid, idx) => (
                  <div key={tid} className="py-2 flex items-center gap-2.5">
                    <span className="font-mono font-bold text-[var(--ff-link)] w-6">#{idx + 1}</span>
                    <span className="font-semibold text-[var(--ff-text)]">{teams.find((t) => t.id === tid)?.name || tid}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
                Keeper / Dynasty ({advConfig.keeperMode})
              </h3>
              <span className="text-[11px] font-mono text-[var(--ff-text-muted)]">
                Max: {advConfig.maxKeepers}
              </span>
            </div>
            {myTeam ? (
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                {myPlayers.map((p) => {
                  const kept = (myTeam.keeperPlayerIds ?? []).includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void handleToggleKeeper(p.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${kept ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]'}`}
                    >
                      <span>{p.firstName} {p.lastName} ({p.role})</span>
                      <span className="font-bold">{kept ? 'Keeper' : 'Seleziona'}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--ff-text-muted)]">Crea una squadra per selezionare i tuoi Keeper.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
