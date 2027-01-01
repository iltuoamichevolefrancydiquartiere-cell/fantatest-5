import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Bot,
  Send,
  Sparkles,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { League, Match, Player, Team } from '../../types/futsal';
import {
  buildLeagueAssistantContext,
  computeAdvancedPlayerStats,
  PerformanceWithMatch,
} from '../../lib/advancedAnalytics';
import { loadLeagueMatchPerformances } from '../../lib/advancedService';
import { askFantafutsalAssistant } from '../../lib/assistantClient';

interface AssistantViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
}

interface AssistantEntry {
  id: string;
  question: string;
  answer?: string;
  error?: string;
  actionType: string;
  at: string;
}

const QUICK_ACTIONS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'analyze_roster',
    label: 'Analizza rosa',
    prompt: 'Analizza la mia rosa attuale evidenziando punti di forza, equilibrio per ruolo e rendimento reale.',
  },
  {
    id: 'weaknesses',
    label: 'Punti deboli',
    prompt: 'Individua i principali punti deboli della mia squadra basandoti solo sulle statistiche reali disponibili.',
  },
  {
    id: 'compare_players',
    label: 'Confronta giocatori',
    prompt: 'Confronta i miei migliori giocatori di movimento in base a gol, assist, fantamedia e forma recente.',
  },
  {
    id: 'suggest_market',
    label: 'Suggerisci acquisti / scambi',
    prompt: 'Suggerisci quali ruoli rinforzare e quali svincolati presenti nel database valutare.',
  },
  {
    id: 'captain',
    label: 'Consiglia capitano',
    prompt: 'Chi mi consigli come capitano per la prossima giornata considerando solo fantamedia e forma recente reale?',
  },
  {
    id: 'team_report',
    label: 'Report squadra',
    prompt: 'Prepara un report sintetico della mia stagione con classifica, gol fatti/subiti e trend.',
  },
  {
    id: 'matchday_summary',
    label: 'Riassumi giornata',
    prompt: 'Riassumi l’ultima giornata disputata con i risultati principali e i trend emersi.',
  },
  {
    id: 'study_opponent',
    label: 'Studia avversario',
    prompt: 'Analizza la prossima avversaria o la capolista della lega sulla base dei risultati registrati.',
  },
];

export function AssistantView({
  user,
  league,
  teams,
  players,
  matches,
}: AssistantViewProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<AssistantEntry[]>([]);
  const [performances, setPerformances] = useState<PerformanceWithMatch[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const myTeam = useMemo(
    () => teams.find((t) => t.ownerId === user.uid) ?? null,
    [teams, user.uid],
  );

  useEffect(() => {
    if (!league) {
      setPerformances([]);
      return;
    }
    let cancelled = false;
    setLoadingData(true);
    loadLeagueMatchPerformances(league.id, matches, 25)
      .then((res) => {
        if (!cancelled) setPerformances(res);
      })
      .catch(() => {
        if (!cancelled) setPerformances([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [league?.id, matches.length]);

  const playerStats = useMemo(() => {
    if (!league) return [];
    return computeAdvancedPlayerStats(
      players,
      teams,
      league.scoringRules,
      performances,
      league.halfDurationMinutes || 40,
    );
  }, [league, players, teams, performances]);

  const leagueContext = useMemo(() => {
    if (!league) return '';
    return buildLeagueAssistantContext({
      league,
      teams,
      players,
      matches,
      myTeam,
      playerStats,
    });
  }, [league, teams, players, matches, myTeam, playerStats]);

  if (!league) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-2 shadow-xs">
        <Bot className="w-9 h-9 text-[var(--ff-link)] mx-auto" />
        <h2 className="font-display font-bold text-lg text-[var(--ff-text)]">
          Seleziona o crea una lega
        </h2>
        <p className="text-sm text-[var(--ff-text-muted)]">
          L’assistente analizza esclusivamente i dati reali della lega attiva.
        </p>
      </div>
    );
  }

  const runQuery = async (promptText: string, actionType: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const entryId = `ai_${Date.now()}`;
    const timestamp = new Date().toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });

    setEntries((prev) => [
      { id: entryId, question: clean, actionType, at: timestamp },
      ...prev.slice(0, 14),
    ]);
    setQuestion('');
    setLoading(true);

    try {
      const answer = await askFantafutsalAssistant({
        question: clean,
        leagueContext,
        actionType,
      });
      setEntries((prev) =>
        prev.map((item) => (item.id === entryId ? { ...item, answer } : item)),
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossibile ottenere una risposta dall’assistente al momento.';
      setEntries((prev) =>
        prev.map((item) => (item.id === entryId ? { ...item, error: msg } : item)),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="desktop-hero-stripes rounded-2xl p-5 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-400/20 border border-[#6554D9]/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#9388F0]" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl">Fantafutsal Assistant</h2>
              <p className="text-xs sm:text-sm text-[#AAA5B8]/90 mt-1 max-w-2xl">
                Analisi tattiche e consigli basati esclusivamente sulle statistiche reali di{' '}
                <strong>{league.name}</strong>
                {myTeam ? ` · Squadra: ${myTeam.name}` : ''}.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs bg-white/10 border border-white/15 rounded-xl px-3 py-2 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Sola lettura · Nessuna modifica al database</span>
          </div>
        </div>

        {/* Context Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-white/15 text-xs">
          <div>
            <div className="text-[#9388F0]/80">Squadre</div>
            <div className="font-mono font-bold text-base tabular-nums">{teams.length}</div>
          </div>
          <div>
            <div className="text-[#9388F0]/80">Calciatori</div>
            <div className="font-mono font-bold text-base tabular-nums">{players.length}</div>
          </div>
          <div>
            <div className="text-[#9388F0]/80">Partite giocate</div>
            <div className="font-mono font-bold text-base tabular-nums">
              {matches.filter((m) => m.status === 'played').length}
            </div>
          </div>
          <div>
            <div className="text-[#9388F0]/80">Pagelle caricate</div>
            <div className="font-mono font-bold text-base tabular-nums">
              {loadingData ? '...' : performances.length}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
            Analisi rapide
          </h3>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setEntries([])}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ff-text-muted)] hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Svuota cronologia
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={loading}
              onClick={() => void runQuery(act.prompt, act.id)}
              className="px-3.5 py-2 rounded-xl bg-[var(--ff-surface-2)] hover:bg-[#6554D9] hover:text-white border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-link)] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {act.label}
            </button>
          ))}
        </div>

        {/* Custom Question Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runQuery(question, 'custom');
          }}
          className="flex flex-col sm:flex-row gap-2.5 pt-2"
        >
          <input
            type="text"
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Fai una domanda sulla tua lega, rosa, calendario o svincolati..."
            className="flex-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-4 py-3 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Chiedi
          </button>
        </form>
      </div>

      {/* Responses */}
      {entries.length === 0 ? (
        <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-8 text-center space-y-2 shadow-xs">
          <Bot className="w-8 h-8 text-[var(--ff-link)] mx-auto opacity-80" />
          <p className="text-sm font-semibold text-[var(--ff-text)]">
            Nessuna analisi avviata in questa sessione
          </p>
          <p className="text-xs text-[var(--ff-text-muted)] max-w-md mx-auto">
            Seleziona una delle analisi rapide o scrivi una domanda. Se nel database non ci sono
            ancora dati sufficienti, l’assistente te lo segnalerà esplicitamente senza inventare numeri.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="bg-white border border-[var(--ff-border)] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-bold text-[var(--ff-text)]">{entry.question}</div>
                <span className="text-[11px] font-mono text-[var(--ff-text-muted)] shrink-0">
                  {entry.at}
                </span>
              </div>

              {!entry.answer && !entry.error && (
                <div className="flex items-center gap-2 text-xs text-[var(--ff-text-muted)] py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--ff-link)]" />
                  Analisi dei dati reali in corso...
                </div>
              )}

              {entry.error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>{entry.error}</div>
                </div>
              )}

              {entry.answer && (
                <div className="p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-sm text-[var(--ff-text)] leading-relaxed whitespace-pre-wrap">
                  {entry.answer}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
