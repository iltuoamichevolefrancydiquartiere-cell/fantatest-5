import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  Plus,
  Radio,
} from 'lucide-react';
import {
  computeStandings,
  League,
  Match,
  MatchEvent,
  MatchPerformance,
  Player,
  Team,
} from '../../types/futsal';
import { loadMatchDetails } from '../../lib/futsalService';
import { generateMatchdayReport, generateMatchReport } from '../../lib/advancedAnalytics';
import { addEntityComment, loadEntityComments, pushSmartNotification } from '../../lib/advancedService';
import { EntityComment } from '../../types/advanced';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId } from '../../types/futsal';
import { usePreferences } from '../../lib/preferences';
import { playSoundCue } from '../../lib/soundEffects';

interface LiveCenterViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  isAdmin: boolean;
  onOpenMatchPitch: (matchId: string) => void;
}

const LIVE_EVENT_OPTIONS: Array<{ type: MatchEvent['type']; label: string }> = [
  { type: 'goal', label: 'Gol' },
  { type: 'assist', label: 'Assist' },
  { type: 'save', label: 'Parata' },
  { type: 'penalty_saved', label: 'Rigore parato' },
  { type: 'penalty', label: 'Rigore' },
  { type: 'free_kick', label: 'Tiro libero' },
  { type: 'yellow', label: 'Ammonizione' },
  { type: 'red', label: 'Espulsione' },
  { type: 'injury', label: 'Infortunio' },
  { type: 'sub', label: 'Sostituzione' },
  { type: 'own_goal', label: 'Autogol' },
];

export function LiveCenterView({
  user,
  league,
  teams,
  players,
  matches,
  isAdmin,
  onOpenMatchPitch,
}: LiveCenterViewProps) {
  const { prefs } = usePreferences();
  const matchdays = useMemo(
    () => Array.from(new Set(matches.map((m) => m.matchday))).sort((a, b) => a - b),
    [matches],
  );
  const [selectedMd, setSelectedMd] = useState<number>(matchdays[matchdays.length - 1] ?? 1);
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [perfs, setPerfs] = useState<MatchPerformance[]>([]);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [comments, setComments] = useState<EntityComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Nuovo evento live (admin)
  const [evType, setEvType] = useState<MatchEvent['type']>('goal');
  const [evMinute, setEvMinute] = useState(10);
  const [evHalf, setEvHalf] = useState<1 | 2>(1);
  const [evPlayerId, setEvPlayerId] = useState('');
  const [evBusy, setEvBusy] = useState(false);

  useEffect(() => {
    if (matchdays.length > 0 && !matchdays.includes(selectedMd)) {
      setSelectedMd(matchdays[matchdays.length - 1]);
    }
  }, [matchdays, selectedMd]);

  const mdMatches = useMemo(
    () => matches.filter((m) => m.matchday === selectedMd),
    [matches, selectedMd],
  );

  const activeMatch = useMemo(
    () => mdMatches.find((m) => m.id === selectedMatchId) ?? mdMatches[0] ?? null,
    [mdMatches, selectedMatchId],
  );

  useEffect(() => {
    if (!league || !activeMatch) {
      setPerfs([]);
      setEvents([]);
      setComments([]);
      return;
    }
    let alive = true;
    setLoadingDetail(true);
    Promise.all([
      loadMatchDetails(league.id, activeMatch.id),
      loadEntityComments(league.id, 'match', activeMatch.id),
    ])
      .then(([detail, cmts]) => {
        if (!alive) return;
        setPerfs(detail.performances);
        setEvents(detail.events);
        setComments(cmts);
      })
      .finally(() => {
        if (alive) setLoadingDetail(false);
      });
    return () => {
      alive = false;
    };
  }, [league?.id, activeMatch?.id]);

  const liveStandings = useMemo(() => computeStandings(teams, matches), [teams, matches]);
  const mdReport = useMemo(() => generateMatchdayReport(selectedMd, matches), [selectedMd, matches]);
  const matchReport = useMemo(
    () => (activeMatch ? generateMatchReport(activeMatch, perfs, teams) : null),
    [activeMatch, perfs, teams],
  );

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
        Seleziona una lega per aprire il Live Center.
      </div>
    );
  }

  const matchPlayers = activeMatch
    ? players.filter(
        (p) => p.teamId === activeMatch.homeTeamId || p.teamId === activeMatch.awayTeamId,
      )
    : [];

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !activeMatch) return;
    const player = players.find((p) => p.id === evPlayerId) ?? matchPlayers[0];
    if (!player) return;
    setEvBusy(true);
    const id = makeId('ev');
    const path = `leagues/${league.id}/matches/${activeMatch.id}/events/${id}`;
    try {
      const payload = {
        id,
        minute: Math.max(0, Math.min(100, Number(evMinute) || 0)),
        half: evHalf,
        type: evType,
        teamId: player.teamId || activeMatch.homeTeamId,
        playerId: player.id,
        playerName: `${player.firstName} ${player.lastName}`.trim(),
        secondaryPlayerId: '',
        secondaryPlayerName: '',
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'leagues', league.id, 'matches', activeMatch.id, 'events', id), payload);
      setEvents((prev) => [...prev, { ...payload, createdAt: new Date().toISOString() }]);
      playSoundCue(evType === 'goal' ? 'goal' : evType === 'yellow' || evType === 'red' ? 'card' : 'notify', prefs.soundEffects);
      await pushSmartNotification({
        leagueId: league.id,
        user,
        category: evType === 'injury' ? 'injury' : evType === 'yellow' || evType === 'red' ? 'cards' : 'goal_assist',
        title: `${LIVE_EVENT_OPTIONS.find((x) => x.type === evType)?.label || evType} · ${activeMatch.homeTeamName}-${activeMatch.awayTeamName}`,
        body: `${payload.playerName} al ${payload.minute}'`,
        targetView: 'livecenter',
      });
      setFeedback('Evento registrato e notificato alla lega!');
      window.setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setEvBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch || !commentText.trim()) return;
    const text = commentText.trim();
    setCommentText('');
    await addEntityComment({
      leagueId: league.id,
      targetType: 'match',
      targetId: activeMatch.id,
      user,
      text,
    });
    const refreshed = await loadEntityComments(league.id, 'match', activeMatch.id);
    setComments(refreshed);
  };

  return (
    <div className="space-y-5 anim-slide-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[var(--ff-link)] mb-1">
            <Radio className="w-3.5 h-3.5 anim-live-pulse" />
            Live Center & Match Report
          </div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Centro Partite Live</h2>
          <p className="text-xs text-[var(--ff-text-muted)]">
            Risultati, eventi in tempo reale, tabellini, classifica live e report automatici di giornata.
          </p>
        </div>

        {matchdays.length > 0 && (
          <select
            value={selectedMd}
            onChange={(e) => setSelectedMd(Number(e.target.value))}
            className="rounded-xl border border-[var(--ff-border)] px-3.5 py-2 text-xs font-semibold"
          >
            {matchdays.map((md) => (
              <option key={md} value={md}>Giornata {md}</option>
            ))}
          </select>
        )}
      </div>

      {feedback && (
        <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Report Automatico di Giornata */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B2D6E] to-[#081A3B] border border-[#6554D9]/25 p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#9388F0] uppercase">
              <FileText className="w-3.5 h-3.5" />
              Matchday Report automatico
            </div>
            <h3 className="font-display font-bold text-lg mt-0.5">{mdReport.headline}</h3>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-white/10">
              <span className="text-[#9388F0] block text-[10px]">Top FP</span>
              <span className="font-bold">{mdReport.bestTeam ? `${mdReport.bestTeam.name} (${mdReport.bestTeam.fp})` : '—'}</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/10">
              <span className="text-[#9388F0] block text-[10px]">Peggior FP</span>
              <span className="font-bold">{mdReport.worstTeam ? `${mdReport.worstTeam.name} (${mdReport.worstTeam.fp})` : '—'}</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/10">
              <span className="text-[#9388F0] block text-[10px]">Scarto max</span>
              <span className="font-bold">{mdReport.biggestWin}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Partite della giornata */}
      {mdMatches.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
          Nessuna partita presente per questa giornata. Genera il calendario nella sezione Campionato.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {mdMatches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMatchId(m.id)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                activeMatch?.id === m.id
                  ? 'bg-[#123D8A] border-[#6554D9] text-white shadow-md'
                  : 'bg-white border-[var(--ff-border)] hover:border-[#6554D9] text-[var(--ff-text)]'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono opacity-80 mb-2">
                <span>G{m.matchday} · {m.status === 'played' ? 'Conclusa' : m.postponed ? 'Rinviata' : 'In programma'}</span>
                {m.isDerby && <Flame className="w-3.5 h-3.5 text-amber-400" />}
              </div>
              <div className="flex items-center justify-between gap-2 font-display font-bold text-sm">
                <span className="truncate">{m.homeTeamName}</span>
                <span className="font-mono text-base tabular-nums shrink-0">{m.homeGoals} - {m.awayGoals}</span>
                <span className="truncate text-right">{m.awayTeamName}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono opacity-80 mt-1">
                <span>{m.homeFantasyPoints} FP</span>
                <span>{m.awayFantasyPoints} FP</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {activeMatch && (
        <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4">
          {/* Dettaglio Match Center */}
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-lg text-[var(--ff-text)]">
                    {activeMatch.homeTeamName} vs {activeMatch.awayTeamName}
                  </h3>
                  <p className="text-xs text-[var(--ff-text-muted)]">
                    {matchReport?.summary || 'Anteprima sfida e statistiche live.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenMatchPitch(activeMatch.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#302B68] hover:bg-[#6554D9] text-white text-xs font-semibold cursor-pointer"
                >
                  Apri campo 5vs5
                </button>
              </div>

              {loadingDetail ? (
                <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">Caricamento dettagli gara...</p>
              ) : (
                <>
                  {/* Giocatori decisivi & Report */}
                  {matchReport && matchReport.decisivePlayers.length > 0 && (
                    <div className="grid sm:grid-cols-3 gap-2">
                      {matchReport.decisivePlayers.map((dp, i) => (
                        <div key={i} className="p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs">
                          <div className="flex items-center gap-1 text-[var(--ff-link)] font-bold">
                            <Award className="w-3.5 h-3.5" />
                            <span>{dp.name}</span>
                          </div>
                          <div className="text-[11px] text-[var(--ff-text-muted)]">{dp.reason}</div>
                          <div className="font-mono font-bold text-[var(--ff-text)] mt-0.5">{dp.fp} FP</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cronologia Eventi */}
                  <div>
                    <h4 className="font-display font-bold text-sm text-[var(--ff-text)] mb-2 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[var(--ff-link)]" />
                      Cronologia eventi ({events.length})
                    </h4>
                    {events.length === 0 ? (
                      <p className="text-xs text-[var(--ff-text-muted)] py-3">Nessun evento live registrato per questa partita.</p>
                    ) : (
                      <div className="divide-y divide-[var(--ff-border)] text-xs">
                        {events.map((ev) => (
                          <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-[var(--ff-link)] w-9">{ev.minute}&apos;</span>
                              <span className="font-semibold text-[var(--ff-text)]">{ev.playerName}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                                {LIVE_EVENT_OPTIONS.find((x) => x.type === ev.type)?.label || ev.type}
                              </span>
                            </div>
                            <span className="text-[10px] text-[var(--ff-text-muted)]">{ev.half}°T</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Form aggiunta evento admin */}
                  {isAdmin && matchPlayers.length > 0 && (
                    <form onSubmit={handleAddEvent} className="pt-3 border-t border-[var(--ff-border)] space-y-2">
                      <div className="text-xs font-bold text-[var(--ff-text)] flex items-center gap-1.5">
                        <Plus className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                        Registra evento in tempo reale
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <select value={evType} onChange={(e) => setEvType(e.target.value as MatchEvent['type'])} className="rounded-lg border border-[var(--ff-border)] px-2 py-1.5 text-xs">
                          {LIVE_EVENT_OPTIONS.map((o) => (
                            <option key={o.type} value={o.type}>{o.label}</option>
                          ))}
                        </select>
                        <select value={evPlayerId || matchPlayers[0]?.id || ''} onChange={(e) => setEvPlayerId(e.target.value)} className="rounded-lg border border-[var(--ff-border)] px-2 py-1.5 text-xs">
                          {matchPlayers.map((p) => (
                            <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>
                          ))}
                        </select>
                        <div className="flex gap-1">
                          <input type="number" min={0} max={100} value={evMinute} onChange={(e) => setEvMinute(Number(e.target.value))} className="w-16 rounded-lg border border-[var(--ff-border)] px-2 py-1.5 text-xs font-mono" />
                          <select value={evHalf} onChange={(e) => setEvHalf(Number(e.target.value) as 1 | 2)} className="rounded-lg border border-[var(--ff-border)] px-1.5 py-1.5 text-xs">
                            <option value={1}>1°T</option>
                            <option value={2}>2°T</option>
                          </select>
                        </div>
                        <button type="submit" disabled={evBusy} className="rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold px-3 py-1.5 cursor-pointer">
                          {evBusy ? 'Salvo...' : 'Aggiungi'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Commenti partita */}
                  <div className="pt-3 border-t border-[var(--ff-border)] space-y-2">
                    <div className="text-xs font-bold text-[var(--ff-text)]">Commenti alla partita ({comments.length})</div>
                    <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                      {comments.map((c) => (
                        <div key={c.id} className="p-2 rounded-lg bg-[var(--ff-surface-2)] text-xs">
                          <span className="font-bold text-[var(--ff-text)]">{c.authorName}: </span>
                          <span className="text-[var(--ff-text-muted)]">{c.text}</span>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleAddComment} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Commenta questa sfida..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="flex-1 rounded-xl border border-[var(--ff-border)] px-3 py-2 text-xs"
                      />
                      <button type="submit" className="px-3.5 py-2 rounded-xl bg-[#6554D9] text-white text-xs font-semibold cursor-pointer">
                        Invia
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Classifica live laterale */}
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs">
              <h4 className="font-display font-bold text-sm text-[var(--ff-text)] mb-3 flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4 text-[var(--ff-link)]" />
                Classifica Live
              </h4>
              <div className="divide-y divide-[var(--ff-border)] text-xs">
                {liveStandings.map((row, idx) => (
                  <div key={row.team.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-[var(--ff-text-muted)] w-4">{idx + 1}</span>
                      <span className="font-semibold text-[var(--ff-text)] truncate">{row.team.name}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono shrink-0">
                      <span className="font-bold text-[var(--ff-link)]">{row.points} pt</span>
                      <span className="text-[10px] text-[var(--ff-text-muted)]">{row.fantasyPoints} FP</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[var(--ff-border)] p-4 shadow-xs text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-display font-bold text-sm text-[var(--ff-text)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Stato partita
              </div>
              <div className="flex items-center gap-2 text-[var(--ff-text-muted)]">
                <Clock className="w-3.5 h-3.5" />
                <span>{activeMatch.status === 'played' ? 'Risultato omologato' : activeMatch.postponed ? `Rinviata: ${activeMatch.postponedReason || 'da definire'}` : 'In attesa di esito finale'}</span>
              </div>
              {matchReport?.highlights.map((h, i) => (
                <div key={i} className="p-2 rounded-lg bg-[var(--ff-surface-2)] text-[var(--ff-text)]">{h}</div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
