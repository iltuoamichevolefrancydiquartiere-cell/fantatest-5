import { useEffect, useState } from 'react';
import { Save, RotateCcw, Sparkles, Database, Flame, ShieldCheck, Lock } from 'lucide-react';
import {
  calculateCustomPerformancePoints,
  calculatePerformancePoints,
  CustomLeagueSettings,
  DATA_SOURCE_LABELS,
  DEFAULT_CUSTOM_SCORING_RULES,
  DEFAULT_CUSTOM_SETTINGS,
  DEFAULT_SCORING_RULES,
  FutsalRole,
  getProgressiveGoalSequence,
  isCustomLeague,
  League,
  LeagueDataSource,
  resolveCustomSettings,
  ScoringRules,
} from '../../types/futsal';
import { updateLeagueSettings } from '../../lib/futsalService';

interface ScoringViewProps {
  league: League | null;
  isAdmin: boolean;
}

export function ScoringView({ league, isAdmin }: ScoringViewProps) {
  const customMode = isCustomLeague(league);

  const [rules, setRules] = useState<ScoringRules>({ ...DEFAULT_SCORING_RULES });
  const [customSettings, setCustomSettings] = useState<CustomLeagueSettings>({ ...DEFAULT_CUSTOM_SETTINGS });
  const [dataSource, setDataSource] = useState<LeagueDataSource>('manual');
  const [halfDuration, setHalfDuration] = useState(60);
  const [benchSize, setBenchSize] = useState(5);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [sim, setSim] = useState({
    role: FutsalRole.PIV,
    goals: 2,
    assists: 1,
    saves: 0,
    penaltiesSaved: 0,
    penaltyMissed: 0,
    cleanSheet: false,
    goalsConceded: 0,
    yellowCards: 1,
    doubleYellowRed: false,
    redCards: 0,
    ownGoals: 0,
    foulsNormal: 0,
    foulsNoCard: 0,
    foulsFreeKick: 0,
    isMvp: true,
    isCaptain: false,
    isWinningGoal: false,
    isDrawGoal: false,
    isDerby: false,
  });

  useEffect(() => {
    if (!league) return;
    setRules(
      customMode
        ? { ...DEFAULT_CUSTOM_SCORING_RULES, ...league.scoringRules }
        : { ...league.scoringRules },
    );
    setCustomSettings(resolveCustomSettings(league));
    setDataSource(league.dataSource ?? 'manual');
    setHalfDuration(league.halfDurationMinutes);
    setBenchSize(league.benchSize);
  }, [league?.id, league?.updatedAt, customMode]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per configurare il sistema di punteggi.
      </div>
    );
  }

  const simulatedStandardTotal = calculatePerformancePoints(
    {
      playerId: 'sim',
      playerName: 'Simulazione',
      teamId: 'sim',
      role: sim.role,
      started: true,
      subbedIn: false,
      subbedOut: false,
      minutesPlayed: halfDuration,
      goals: sim.goals,
      assists: sim.assists,
      saves: sim.saves,
      penaltiesSaved: sim.penaltiesSaved,
      cleanSheet: sim.cleanSheet,
      goalsConceded: sim.goalsConceded,
      yellowCards: sim.yellowCards,
      doubleYellowRed: sim.doubleYellowRed,
      redCards: sim.redCards,
      ownGoals: sim.ownGoals,
      isMvp: sim.isMvp,
      isCaptain: sim.isCaptain,
    },
    rules,
    sim.cleanSheet,
  );

  const simulatedCustom = calculateCustomPerformancePoints(
    {
      playerId: 'sim',
      playerName: 'Simulazione',
      teamId: 'sim',
      role: sim.role,
      started: true,
      subbedIn: false,
      subbedOut: false,
      minutesPlayed: halfDuration,
      goals: sim.goals,
      assists: sim.assists,
      saves: sim.saves,
      penaltiesSaved: sim.penaltiesSaved,
      penaltyMissed: sim.penaltyMissed,
      cleanSheet: sim.cleanSheet,
      goalsConceded: sim.goalsConceded,
      yellowCards: sim.yellowCards,
      doubleYellowRed: sim.doubleYellowRed,
      redCards: sim.redCards,
      ownGoals: sim.ownGoals,
      foulsNormal: sim.foulsNormal,
      foulsNoCard: sim.foulsNoCard,
      foulsFreeKick: sim.foulsFreeKick,
      isMvp: sim.isMvp,
      isCaptain: sim.isCaptain,
      isWinningGoal: sim.isWinningGoal,
      isDrawGoal: sim.isDrawGoal,
      baseVote: rules.baseVote ?? 6,
    },
    rules,
    customSettings,
    { isHomeTeam: true, isDerby: sim.isDerby },
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setError('');
    try {
      await updateLeagueSettings(league, {
        scoringRules: rules,
        halfDurationMinutes: halfDuration,
        benchSize,
        ...(customMode ? { customSettings, dataSource } : {}),
      });
      setFeedback('Regolamento punteggi salvato.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  // Standard bonus/malus (UNTOUCHED)
  const bonusFields: Array<[keyof ScoringRules, string, string]> = [
    ['goal', 'Gol segnato', 'Per ogni rete realizzata'],
    ['assist', 'Assist decisivo', 'Per ogni passaggio vincente'],
    ['cleanSheetGK', 'Clean sheet portiere', 'Porta inviolata (ruolo POR)'],
    ['save', 'Parata effettuata', 'Bonus per singola parata del POR'],
    ['penaltySaved', 'Rigore parato', 'Calcio di rigore / tiro libero'],
    ['mvpBonus', 'MVP della partita', 'Migliore in campo assegnato'],
    ['captainMultiplier', 'Moltiplicatore capitano', 'Da 1x a 3x sui punti totali'],
  ];

  const malusFields: Array<[keyof ScoringRules, string, string]> = [
    ['yellowCard', 'Ammonizione', 'Cartellino giallo'],
    ['doubleYellowRed', 'Doppia ammonizione', 'Espulsione per somma di gialli'],
    ['redCard', 'Espulsione diretta', 'Cartellino rosso diretto'],
    ['ownGoal', 'Autogol', 'Rete nella propria porta'],
    ['goalConcededGK', 'Gol subito portiere', 'Per ogni rete incassata dal POR'],
  ];

  const progSeq = getProgressiveGoalSequence(6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">
            Regolamento e punteggi {customMode && <span className="text-[var(--ff-link)] text-base font-mono">· CUSTOM</span>}
          </h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            {customMode
              ? 'Configura voto base 6, quota gol progressiva, falli, parate, derby, capitano/vicecapitano, MVP e fonte dati.'
              : 'Personalizza bonus, malus, moltiplicatore capitano e parametri di gara del Calcio a 5.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setRules(customMode ? { ...DEFAULT_CUSTOM_SCORING_RULES } : { ...DEFAULT_SCORING_RULES });
              if (customMode) setCustomSettings({ ...DEFAULT_CUSTOM_SETTINGS });
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--ff-link)]" />
            Ripristina valori {customMode ? 'custom' : 'standard'}
          </button>
        )}
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-medium text-[var(--ff-link)]">
          <Lock className="w-4 h-4 text-[var(--ff-link)] shrink-0" />
          <span>
            Modalità sola lettura: tutti possono consultare bonus, malus e calcolatore, ma solo l&apos;amministratore della lega può modificarli.
          </span>
        </div>
      )}

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 anim-pop-in">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="xl:col-span-8 space-y-6">
          {/* CUSTOM: Toggles & Feature Switches */}
          {customMode && (
            <div className="bg-white border border-[var(--ff-border)] rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--ff-link)]" />
                <h3 className="font-display font-bold text-[var(--ff-text)] text-base">
                  Funzionalità modalità CUSTOM
                </h3>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                {([
                  ['useBaseVoteSix', 'Voto base obbligatorio (6)', 'Tutti i bonus e malus si sommano al voto base 6'],
                  ['enableProgressiveGoals', 'Quota gol progressiva', '1° gol: 30 · 2°: 36 · 3°: 42 · +6 ad ogni gol'],
                  ['enableSavesBonus', 'Bonus parate portiere', 'Attiva o disattiva i punti per le parate del POR'],
                  ['enableCaptain', 'Capitano', 'Applica moltiplicatore capitano'],
                  ['enableViceCaptain', 'Vicecapitano', 'Consente di selezionare un vicecapitano'],
                  ['enableMvp', 'MVP della partita', 'Bonus separato personalizzabile per il migliore'],
                  ['enableWinningGoal', 'Bonus gol vittoria', 'Attiva bonus separato per gol vittoria'],
                  ['enableDrawGoal', 'Bonus gol pareggio', 'Attiva bonus separato per gol pareggio'],
                  ['enableDerby', 'Derby (+0.5 squadra casa)', 'Seleziona i derby nel calendario per dare +0.5 in casa'],
                  ['enableFouls', 'Malus falli commessi', 'Fallo normale, senza cartellino e tiro libero'],
                ] as const).map(([key, label, hint]) => (
                  <label
                    key={key}
                    className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-[var(--ff-text)]">{label}</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5">{hint}</div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={customSettings[key]}
                      onChange={(e) =>
                        setCustomSettings({ ...customSettings, [key]: e.target.checked })
                      }
                      className="mt-1 accent-[#D9F45B] w-4 h-4 shrink-0"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOM: Quota Gol Progressiva Preview */}
          {customMode && customSettings.enableProgressiveGoals && (
            <div className="bg-gradient-to-r from-[#302B68] to-[#6554D9] rounded-xl p-5 text-white shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <h3 className="font-display font-bold text-sm">
                  Quota gol progressiva attiva (+6 punti per ogni gol successivo)
                </h3>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-3">
                {progSeq.map((item) => (
                  <div
                    key={item.goalNumber}
                    className="rounded-lg bg-white/15 border border-white/25 py-2 text-center"
                  >
                    <div className="text-[10px] font-mono text-[#AAA5B8]">{item.goalNumber}° gol</div>
                    <div className="font-display font-black text-lg tabular-nums">{item.quota}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bonus */}
          <div className="bg-white border border-[var(--ff-border)] rounded-xl p-6 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-4">Bonus</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {customMode && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[#6554D9]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">Voto base obbligatorio</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">Base di partenza accanto ai bonus/malus</div>
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    disabled={!isAdmin}
                    min={0}
                    max={10}
                    value={rules.baseVote ?? 6}
                    onChange={(e) => setRules({ ...rules, baseVote: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-[#6554D9] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-[var(--ff-link)] tabular-nums disabled:opacity-60"
                  />
                </div>
              )}

              {bonusFields.map(([key, label, hint]) => {
                if (customMode && key === 'save' && !customSettings.enableSavesBonus) return null;
                if (customMode && key === 'mvpBonus' && !customSettings.enableMvp) return null;
                if (customMode && key === 'captainMultiplier' && !customSettings.enableCaptain) return null;
                return (
                  <div key={key} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ff-text)]">{label}</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)]">{hint}</div>
                    </div>
                    <input
                      type="number"
                      step="0.25"
                      disabled={!isAdmin}
                      min={key === 'captainMultiplier' ? 1 : -20}
                      max={key === 'captainMultiplier' ? 3 : 20}
                      value={rules[key] ?? 0}
                      onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
                      className="w-20 shrink-0 bg-white border border-[var(--ff-border)] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700 tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#6554D9]"
                    />
                  </div>
                );
              })}

              {customMode && customSettings.enableWinningGoal && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">Gol vittoria</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">Bonus rete decisiva per i 3 punti</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={0}
                    max={10}
                    value={rules.winningGoal ?? 1}
                    onChange={(e) => setRules({ ...rules, winningGoal: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-[var(--ff-border)] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700 tabular-nums disabled:opacity-60"
                  />
                </div>
              )}

              {customMode && customSettings.enableDrawGoal && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">Gol pareggio</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">Bonus rete che fissa il pareggio</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={0}
                    max={10}
                    value={rules.drawGoal ?? 0.5}
                    onChange={(e) => setRules({ ...rules, drawGoal: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-[var(--ff-border)] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700 tabular-nums disabled:opacity-60"
                  />
                </div>
              )}

              {customMode && customSettings.enableDerby && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-amber-900 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-600" /> Bonus Derby casa
                    </div>
                    <div className="text-[11px] text-amber-700">Default +0.5 alla squadra di casa</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={0}
                    max={5}
                    value={rules.derbyHomeBonus ?? 0.5}
                    onChange={(e) => setRules({ ...rules, derbyHomeBonus: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-amber-800 tabular-nums disabled:opacity-60"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Malus */}
          <div className="bg-white border border-[var(--ff-border)] rounded-xl p-6 shadow-xs space-y-4">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Malus</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {malusFields.map(([key, label, hint]) => (
                <div key={key} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">{label}</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">{hint}</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={-20}
                    max={20}
                    value={rules[key] ?? 0}
                    onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-[var(--ff-border)] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#6554D9]"
                  />
                </div>
              ))}

              {customMode && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">Rigore sbagliato</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">Malus per rigore / tiro libero fallito</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={-20}
                    max={0}
                    value={rules.penaltyMissed ?? -3}
                    onChange={(e) => setRules({ ...rules, penaltyMissed: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-[var(--ff-border)] rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60"
                  />
                </div>
              )}

              {customMode && customSettings.enableFouls && (
                <>
                  <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-rose-50/70 border border-rose-200">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ff-text)]">Fallo normale</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)]">Consigliato tra -0,15 e -0,25</div>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      disabled={!isAdmin}
                      min={-0.25}
                      max={-0.15}
                      value={rules.foulNormal ?? -0.2}
                      onChange={(e) => setRules({ ...rules, foulNormal: Number(e.target.value) })}
                      className="w-20 shrink-0 bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-rose-50/70 border border-rose-200">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ff-text)]">Fallo senza cartellino</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)]">Malus leggero separato</div>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      disabled={!isAdmin}
                      min={-5}
                      max={0}
                      value={rules.foulNoCard ?? -0.1}
                      onChange={(e) => setRules({ ...rules, foulNoCard: Number(e.target.value) })}
                      className="w-20 shrink-0 bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-rose-50/70 border border-rose-200 sm:col-span-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ff-text)]">Fallo che provoca tiro libero</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)]">Sanzione separata per 6° fallo o tiro libero diretto</div>
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      disabled={!isAdmin}
                      min={-5}
                      max={0}
                      value={rules.foulFreeKick ?? -0.5}
                      onChange={(e) => setRules({ ...rules, foulFreeKick: Number(e.target.value) })}
                      className="w-20 shrink-0 bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* CUSTOM: Data Source Selector */}
          {customMode && (
            <div className="bg-white border border-[var(--ff-border)] rounded-xl p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--ff-link)]" />
                <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Fonte voti e dati live</h3>
              </div>
              <p className="text-xs text-[var(--ff-text-muted)]">
                Al momento non esiste un feed API pubblico gratuito certificato per i voti live della Serie A Calcio a 5:
                i punteggi non vengono mai inventati o simulati.
              </p>
              <div className="grid sm:grid-cols-3 gap-3">
                {(Object.keys(DATA_SOURCE_LABELS) as LeagueDataSource[]).map((key) => {
                  const active = dataSource === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => setDataSource(key)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-70 ${
                        active
                          ? 'bg-[var(--ff-surface-2)] border-[#6554D9] ring-2 ring-[#6554D9]/30'
                          : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] hover:border-[#6554D9]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--ff-text)]">{DATA_SOURCE_LABELS[key].label}</div>
                      <div className="text-[11px] text-[var(--ff-text-muted)] mt-1 leading-snug">
                        {DATA_SOURCE_LABELS[key].description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Match Format */}
          <div className="bg-white border border-[var(--ff-border)] rounded-xl p-6 shadow-xs">
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-4">Formato gara Calcio a 5</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1.5">Durata partita (min)</label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  disabled={!isAdmin}
                  value={halfDuration}
                  onChange={(e) => setHalfDuration(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ff-text-muted)] mb-1.5">Numero massimo riserve in panchina</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  disabled={!isAdmin}
                  value={benchSize}
                  onChange={(e) => setBenchSize(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] tabular-nums focus:outline-none focus:border-[#6554D9]"
                />
              </div>
            </div>

            {isAdmin ? (
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Salvataggio...' : 'Salva regolamento'}
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[var(--ff-text-muted)]">
                Solo il creatore della lega può modificare il regolamento e la fonte dati.
              </p>
            )}
          </div>
        </form>

        {/* Quick Simulator */}
        <aside className="xl:col-span-4 bg-white border border-[var(--ff-border)] rounded-xl p-6 space-y-4 sticky top-24 shadow-xs">
          <div>
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Calcolatore rapido</h3>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
              Prova come il tuo regolamento valuta una prestazione Futsal.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-r from-[#302B68] to-[#6554D9] text-center">
            <div className="text-xs text-[#AAA5B8]">
              {customMode ? `Base ${simulatedCustom.baseVote} + Bonus/Malus ${simulatedCustom.bonusTotal >= 0 ? `+${simulatedCustom.bonusTotal}` : simulatedCustom.bonusTotal}` : 'Totale stimato'}
            </div>
            <div className="font-display font-extrabold text-4xl text-white mt-1 tabular-nums">
              {customMode
                ? simulatedCustom.total
                : simulatedStandardTotal > 0
                ? `+${simulatedStandardTotal}`
                : simulatedStandardTotal}
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--ff-text-muted)]">Ruolo</span>
              <select
                value={sim.role}
                onChange={(e) => setSim({ ...sim, role: e.target.value as FutsalRole })}
                className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1 text-[var(--ff-text)]"
              >
                {Object.values(FutsalRole).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            {([
              ['goals', 'Gol'],
              ['assists', 'Assist'],
              ['saves', 'Parate'],
              ['goalsConceded', 'Gol subiti'],
              ['yellowCards', 'Ammonizioni'],
              ['redCards', 'Espulsioni'],
              ...(customMode
                ? ([
                    ['penaltyMissed', 'Rigori sbagliati'],
                    ['foulsNormal', 'Falli normali'],
                    ['foulsNoCard', 'Falli senza cartellino'],
                    ['foulsFreeKick', 'Falli tiro libero'],
                  ] as const)
                : []),
            ] as const).map(([field, label]) => (
              <div key={field} className="flex items-center justify-between">
                <span className="text-[var(--ff-text-muted)]">{label}</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={sim[field]}
                  onChange={(e) => setSim({ ...sim, [field]: Number(e.target.value) })}
                  className="w-16 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded px-2 py-1 text-right font-mono text-[var(--ff-text)] tabular-nums"
                />
              </div>
            ))}
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-[var(--ff-text-muted)]">Clean sheet (solo POR)</span>
              <input type="checkbox" checked={sim.cleanSheet} onChange={(e) => setSim({ ...sim, cleanSheet: e.target.checked })} className="accent-[#D9F45B]" />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[var(--ff-text-muted)]">MVP partita</span>
              <input type="checkbox" checked={sim.isMvp} onChange={(e) => setSim({ ...sim, isMvp: e.target.checked })} className="accent-[#D9F45B]" />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[var(--ff-text-muted)]">Capitano ({rules.captainMultiplier}x)</span>
              <input type="checkbox" checked={sim.isCaptain} onChange={(e) => setSim({ ...sim, isCaptain: e.target.checked })} className="accent-[#D9F45B]" />
            </label>
            {customMode && (
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[var(--ff-text-muted)]">Derby in casa (+{rules.derbyHomeBonus ?? 0.5})</span>
                <input type="checkbox" checked={sim.isDerby} onChange={(e) => setSim({ ...sim, isDerby: e.target.checked })} className="accent-[#D9F45B]" />
              </label>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
