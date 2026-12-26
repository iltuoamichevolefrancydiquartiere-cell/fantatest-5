import { useEffect, useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import {
  calculatePerformancePoints,
  DEFAULT_SCORING_RULES,
  FutsalRole,
  League,
  ScoringRules,
} from '../../types/futsal';
import { updateLeagueSettings } from '../../lib/futsalService';

interface ScoringViewProps {
  league: League | null;
  isAdmin: boolean;
}

export function ScoringView({ league, isAdmin }: ScoringViewProps) {
  const [rules, setRules] = useState<ScoringRules>({ ...DEFAULT_SCORING_RULES });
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
    cleanSheet: false,
    goalsConceded: 0,
    yellowCards: 1,
    doubleYellowRed: false,
    redCards: 0,
    ownGoals: 0,
    isMvp: true,
    isCaptain: false,
  });

  useEffect(() => {
    if (!league) return;
    setRules({ ...league.scoringRules });
    setHalfDuration(league.halfDurationMinutes);
    setBenchSize(league.benchSize);
  }, [league?.id, league?.updatedAt]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-sky-200 text-center text-sm text-[#4A6797] shadow-xs">
        Seleziona o crea una lega per configurare il sistema di punteggi.
      </div>
    );
  }

  const simulatedTotal = calculatePerformancePoints(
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
      });
      setFeedback('Regolamento punteggi salvato.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[#0B2F6B]">Regolamento e punteggi</h2>
          <p className="text-sm text-[#4A6797] mt-1">
            Personalizza bonus, malus, moltiplicatore capitano e parametri di gara del Calcio a 5.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setRules({ ...DEFAULT_SCORING_RULES })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-[#0B3B8C] text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#0EA5E9]" />
            Ripristina valori standard
          </button>
        )}
      </div>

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

      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="xl:col-span-8 space-y-6">
          <div className="bg-white border border-sky-200 rounded-xl p-6 shadow-xs">
            <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-4">Bonus</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {bonusFields.map(([key, label, hint]) => (
                <div key={key} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#F4F9FF] border border-sky-200">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B2F6B]">{label}</div>
                    <div className="text-[11px] text-[#5574A6]">{hint}</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={key === 'captainMultiplier' ? 1 : -20}
                    max={key === 'captainMultiplier' ? 3 : 20}
                    value={rules[key]}
                    onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700 tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-sky-200 rounded-xl p-6 shadow-xs">
            <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-4">Malus</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {malusFields.map(([key, label, hint]) => (
                <div key={key} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#F4F9FF] border border-sky-200">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B2F6B]">{label}</div>
                    <div className="text-[11px] text-[#5574A6]">{hint}</div>
                  </div>
                  <input
                    type="number"
                    step="0.25"
                    disabled={!isAdmin}
                    min={-20}
                    max={20}
                    value={rules[key]}
                    onChange={(e) => setRules({ ...rules, [key]: Number(e.target.value) })}
                    className="w-20 shrink-0 bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 text-right font-mono font-bold text-red-600 tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-sky-200 rounded-xl p-6 shadow-xs">
            <h3 className="font-display font-bold text-[#0B2F6B] text-base mb-4">Formato gara Calcio a 5</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#5574A6] mb-1.5">Durata partita (tempo unico senza pause, min)</label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  disabled={!isAdmin}
                  value={halfDuration}
                  onChange={(e) => setHalfDuration(Number(e.target.value))}
                  className="w-full bg-[#F4F9FF] border border-sky-200 rounded-lg px-3.5 py-2.5 text-sm font-mono text-[#0B2A5B] tabular-nums focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5574A6] mb-1.5">Numero massimo riserve in panchina</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  disabled={!isAdmin}
                  value={benchSize}
                  onChange={(e) => setBenchSize(Number(e.target.value))}
                  className="w-full bg-[#F4F9FF] border border-sky-200 rounded-lg px-3.5 py-2.5 text-sm font-mono text-[#0B2A5B] tabular-nums focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>

            {isAdmin ? (
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Salvataggio...' : 'Salva regolamento'}
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#5574A6]">
                Solo gli amministratori della lega possono modificare il regolamento.
              </p>
            )}
          </div>
        </form>

        <aside className="xl:col-span-4 bg-white border border-sky-200 rounded-xl p-6 space-y-4 sticky top-24 shadow-xs">
          <div>
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">Calcolatore rapido</h3>
            <p className="text-xs text-[#5574A6] mt-0.5">
              Prova come il tuo regolamento valuta una prestazione Futsal.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-r from-[#0B3B8C] to-[#0EA5E9] text-center">
            <div className="text-xs text-sky-100">Totale stimato</div>
            <div className="font-display font-extrabold text-4xl text-white mt-1 tabular-nums">
              {simulatedTotal > 0 ? `+${simulatedTotal}` : simulatedTotal}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#2D4A7C]">Ruolo</span>
              <select
                value={sim.role}
                onChange={(e) => setSim({ ...sim, role: e.target.value as FutsalRole })}
                className="bg-[#F4F9FF] border border-sky-200 rounded px-2 py-1 text-[#0B2A5B]"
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
            ] as const).map(([field, label]) => (
              <div key={field} className="flex items-center justify-between">
                <span className="text-[#2D4A7C]">{label}</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={sim[field]}
                  onChange={(e) => setSim({ ...sim, [field]: Number(e.target.value) })}
                  className="w-16 bg-[#F4F9FF] border border-sky-200 rounded px-2 py-1 text-right font-mono text-[#0B2A5B] tabular-nums"
                />
              </div>
            ))}
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-[#2D4A7C]">Clean sheet (solo POR)</span>
              <input type="checkbox" checked={sim.cleanSheet} onChange={(e) => setSim({ ...sim, cleanSheet: e.target.checked })} className="accent-[#0EA5E9]" />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[#2D4A7C]">MVP partita</span>
              <input type="checkbox" checked={sim.isMvp} onChange={(e) => setSim({ ...sim, isMvp: e.target.checked })} className="accent-[#0EA5E9]" />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[#2D4A7C]">Capitano ({rules.captainMultiplier}x)</span>
              <input type="checkbox" checked={sim.isCaptain} onChange={(e) => setSim({ ...sim, isCaptain: e.target.checked })} className="accent-[#0EA5E9]" />
            </label>
          </div>
        </aside>
      </div>
    </div>
  );
}
