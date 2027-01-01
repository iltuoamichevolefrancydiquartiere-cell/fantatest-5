import { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Copy, Check, Plus, Trash2, KeyRound, Settings2, Users, Sparkles } from 'lucide-react';
import {
  COLOR_SWATCHES,
  CREST_PRESETS,
  DEFAULT_CUSTOM_SCORING_RULES,
  DEFAULT_CUSTOM_SETTINGS,
  FUTSAL_CUSTOM_MAX_PARTICIPANTS,
  isCustomLeague,
  League,
  LeagueMember,
} from '../../types/futsal';
import {
  deleteLeague,
  updateLeagueSettings,
  updateMemberRole,
} from '../../lib/futsalService';
import { TeamCrest } from '../ui/TeamCrest';
import { Modal } from '../ui/Modal';

interface LeaguesViewProps {
  user: FirebaseUser;
  leagues: League[];
  activeLeague: League | null;
  members: LeagueMember[];
  isAdmin: boolean;
  onSelectLeague: (leagueId: string) => void;
  onOpenNewLeague: () => void;
  onOpenJoinLeague: () => void;
}

export function LeaguesView({
  user,
  leagues,
  activeLeague,
  members,
  isAdmin,
  onSelectLeague,
  onOpenNewLeague,
  onOpenJoinLeague,
}: LeaguesViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    primaryColor: '#6554D9',
    secondaryColor: '#FFFFFF',
    logoKey: 'shield',
    maxParticipants: 8,
    initialCredits: 500,
    benchSize: 5,
    halfDurationMinutes: 60,
    doubleRoundRobin: true,
  });

  const openEdit = () => {
    if (!activeLeague) return;
    setForm({
      name: activeLeague.name,
      description: activeLeague.description,
      primaryColor: activeLeague.primaryColor,
      secondaryColor: activeLeague.secondaryColor,
      logoKey: activeLeague.logoKey,
      maxParticipants: activeLeague.maxParticipants,
      initialCredits: activeLeague.initialCredits,
      benchSize: activeLeague.benchSize,
      halfDurationMinutes: activeLeague.halfDurationMinutes,
      doubleRoundRobin: activeLeague.doubleRoundRobin,
    });
    setError('');
    setEditOpen(true);
  };

  const handleCopyInvite = async () => {
    if (!activeLeague) return;
    try {
      await navigator.clipboard.writeText(activeLeague.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setFeedback(`Codice invito: ${activeLeague.inviteCode}`);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLeague) return;
    setSaving(true);
    setError('');
    try {
      await updateLeagueSettings(activeLeague, form);
      setEditOpen(false);
      setFeedback('Impostazioni della lega aggiornate.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeLeague) return;
    setSaving(true);
    try {
      await deleteLeague(activeLeague.id, activeLeague.inviteCode);
      setConfirmDeleteOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante l’eliminazione.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleToggle = async (member: LeagueMember) => {
    if (!activeLeague || !isAdmin || member.uid === activeLeague.ownerId) return;
    const nextRole = member.role === 'admin' ? 'manager' : 'admin';
    try {
      await updateMemberRole(activeLeague.id, member.uid, nextRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nell’aggiornamento del ruolo.');
    }
  };

  const handleEnableCustomMode = async () => {
    if (!activeLeague || !isAdmin) return;
    setSaving(true);
    setError('');
    try {
      await updateLeagueSettings(activeLeague, {
        mode: 'custom',
        dataSource: activeLeague.dataSource ?? 'manual',
        customSettings: activeLeague.customSettings ?? DEFAULT_CUSTOM_SETTINGS,
        scoringRules: {
          ...DEFAULT_CUSTOM_SCORING_RULES,
          ...activeLeague.scoringRules,
          baseVote: activeLeague.scoringRules.baseVote ?? 6,
        },
        maxParticipants: Math.min(
          Math.max(activeLeague.maxParticipants, activeLeague.memberUids.length),
          Math.max(FUTSAL_CUSTOM_MAX_PARTICIPANTS, activeLeague.memberUids.length),
        ),
      });
      setFeedback('Modalità CUSTOM attivata per questa lega! Tutte le nuove funzionalità sono ora disponibili.');
      setTimeout(() => setFeedback(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nell’attivazione della modalità CUSTOM.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Le tue leghe private</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            Crea competizioni di Calcio a 5 personalizzate o unisciti a quelle dei tuoi amici.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenJoinLeague}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-sm font-semibold transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-[var(--ff-link)]" />
            Unisciti con codice
          </button>
          <button
            type="button"
            onClick={onOpenNewLeague}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crea lega
          </button>
        </div>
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

      {leagues.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center shadow-xs">
          <p className="text-sm text-[var(--ff-text-muted)] mb-5">
            Non fai ancora parte di nessuna lega di Calcio a 5.
          </p>
          <button
            type="button"
            onClick={onOpenNewLeague}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crea la tua prima lega
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5">
          {leagues.map((l) => {
            const selected = activeLeague?.id === l.id;
            const custom = isCustomLeague(l);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLeague(l.id)}
                className={`group text-left p-4 sm:p-5 rounded-xl border transition-colors duration-150 cursor-pointer ${
                  selected
                    ? 'bg-[#302B68] border-[#D9F45B]/75'
                    : 'bg-[var(--ff-surface)] border-[var(--ff-border)] hover:border-[#6554D9]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`shrink-0 rounded-xl p-1 ${
                      selected ? 'bg-[#D9F45B]/15 ring-1 ring-[#D9F45B]/45' : 'bg-[var(--ff-surface-2)] ring-1 ring-[var(--ff-border)]'
                    }`}
                  >
                    <TeamCrest
                      crestKey={l.logoKey}
                      primaryColor={l.primaryColor}
                      secondaryColor={l.secondaryColor}
                      label={l.name}
                      size="md"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="font-display font-bold text-[15px] text-white truncate">
                        {l.name}
                      </div>
                      {selected && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#D9F45B] text-[#19172D] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                          Attiva
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5 flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#9388F0]">
                        {custom ? 'CUSTOM' : 'STANDARD'}
                      </span>
                      <span className="text-white/25">·</span>
                      <span>{l.halfDurationMinutes} min · Panch. {l.benchSize}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#6554D9]/12 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#081327] py-1.5 px-1">
                    <div className="text-[10px] text-[#7B95B8]">Iscritti</div>
                    <div className="font-mono font-bold text-xs text-white tabular-nums mt-0.5">
                      {l.memberUids.length}/{l.maxParticipants}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#081327] py-1.5 px-1">
                    <div className="text-[10px] text-[#7B95B8]">Budget</div>
                    <div className="font-mono font-bold text-xs text-white tabular-nums mt-0.5">
                      {l.initialCredits} cr
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#081327] py-1.5 px-1">
                    <div className="text-[10px] text-[#7B95B8]">Codice</div>
                    <div className="font-mono font-bold text-xs text-[var(--ff-link)] truncate mt-0.5">
                      {l.inviteCode}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeLeague && (
        <div className="grid xl:grid-cols-12 gap-6">
          <section className="xl:col-span-7 bg-white border border-[var(--ff-border)] rounded-xl p-6 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <TeamCrest
                  crestKey={activeLeague.logoKey}
                  primaryColor={activeLeague.primaryColor}
                  secondaryColor={activeLeague.secondaryColor}
                  label={activeLeague.name}
                  size="lg"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-bold text-xl text-[var(--ff-text)]">{activeLeague.name}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isCustomLeague(activeLeague)
                          ? 'bg-[var(--ff-surface-2)] text-[var(--ff-link)] border border-[#6554D9]'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {isCustomLeague(activeLeague) ? 'CUSTOM' : 'STANDARD'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-1">
                    {activeLeague.description || 'Nessuna descrizione inserita.'}
                  </p>
                </div>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2 flex-wrap">
                  {!isCustomLeague(activeLeague) && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleEnableCustomMode}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#6554D9] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Attiva modalità CUSTOM
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openEdit}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-xs font-semibold cursor-pointer"
                  >
                  <Settings2 className="w-3.5 h-3.5" />
                  Modifica lega
                </button>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--ff-border)] text-sm">
              <div>
                <div className="text-xs text-[var(--ff-text-muted)]">Codice invito privato</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono font-bold text-lg text-[var(--ff-link)] tracking-wide">
                    {activeLeague.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs text-[var(--ff-link)] cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? 'Copiato' : 'Copia'}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--ff-text-muted)]">Formula campionato</div>
                <div className="font-semibold text-[var(--ff-text)] mt-1">
                  {activeLeague.doubleRoundRobin ? 'Andata e ritorno' : 'Solo andata'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--ff-text-muted)]">Durata partita Futsal</div>
                <div className="font-semibold text-[var(--ff-text)] mt-1 tabular-nums">
                  Tempo unico da {activeLeague.halfDurationMinutes} min (senza pause)
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--ff-text-muted)]">Budget iniziale e panchina</div>
                <div className="font-semibold text-[var(--ff-text)] mt-1 tabular-nums">
                  {activeLeague.initialCredits} crediti · max {activeLeague.benchSize} riserve
                </div>
              </div>
            </div>

            {activeLeague.ownerId === user.uid && (
              <div className="pt-4 border-t border-[var(--ff-border)] flex justify-end">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 border border-red-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Elimina questa lega
                </button>
              </div>
            )}
          </section>

          <section className="xl:col-span-5 bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-[var(--ff-border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--ff-link)]" />
                <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Partecipanti</h3>
              </div>
              <span className="font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">
                {members.length}/{activeLeague.maxParticipants}
              </span>
            </div>
            <div className="divide-y divide-[var(--ff-border)]">
              {members.map((m) => (
                <div key={m.uid} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)] truncate">
                      {m.displayName} {m.uid === user.uid ? '(Tu)' : ''}
                    </div>
                    <div className="text-xs text-[var(--ff-text-muted)]">
                      {m.uid === activeLeague.ownerId
                        ? 'Creatore della lega'
                        : 'Partecipante'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Modifica impostazioni lega" size="lg">
        <form onSubmit={handleSaveEdit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Nome lega</label>
              <input
                type="text"
                required
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Descrizione</label>
              <textarea
                rows={2}
                maxLength={400}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">
                Max partecipanti (2–{Math.max(10, activeLeague?.memberUids.length ?? 2)})
              </label>
              <input
                type="number"
                min={Math.max(2, activeLeague?.memberUids.length ?? 2)}
                max={Math.max(10, activeLeague?.memberUids.length ?? 2)}
                value={form.maxParticipants}
                onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Crediti iniziali</label>
              <input
                type="number"
                min={50}
                max={10000}
                value={form.initialCredits}
                onChange={(e) => setForm({ ...form, initialCredits: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Dimensione panchina (1–10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.benchSize}
                onChange={(e) => setForm({ ...form, benchSize: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Durata partita (tempo unico, min)</label>
              <input
                type="number"
                min={10}
                max={120}
                value={form.halfDurationMinutes}
                onChange={(e) => setForm({ ...form, halfDurationMinutes: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Stemma lega o URL immagine</label>
              <select
                value={CREST_PRESETS.some((p) => p.key === form.logoKey) ? form.logoKey : 'custom'}
                onChange={(e) => setForm({ ...form, logoKey: e.target.value === 'custom' ? '' : e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                {CREST_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
                <option value="custom">URL immagine personalizzata</option>
              </select>
              {!CREST_PRESETS.some((p) => p.key === form.logoKey) && (
                <input
                  type="url"
                  placeholder="https://..."
                  value={form.logoKey}
                  onChange={(e) => setForm({ ...form, logoKey: e.target.value })}
                  className="mt-2 w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2 text-xs text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Formula torneo</label>
              <label className="flex items-center gap-2.5 mt-2.5 text-sm text-[var(--ff-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.doubleRoundRobin}
                  onChange={(e) => setForm({ ...form, doubleRoundRobin: e.target.checked })}
                  className="accent-[#D9F45B]"
                />
                Partite di andata e ritorno
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Colore primario</label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, primaryColor: c })}
                    className={`w-7 h-7 rounded-md border-2 cursor-pointer ${form.primaryColor === c ? 'border-[#6554D9] ring-2 ring-sky-400 scale-110' : 'border-[var(--ff-border)]'}`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Colore secondario</label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, secondaryColor: c })}
                    className={`w-7 h-7 rounded-md border-2 cursor-pointer ${form.secondaryColor === c ? 'border-[#6554D9] ring-2 ring-sky-400 scale-110' : 'border-[var(--ff-border)]'}`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Salvataggio...' : 'Salva modifiche'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} title="Elimina lega" size="sm">
        <p className="text-sm text-[var(--ff-text-muted)] mb-6">
          Sei sicuro di voler eliminare <strong className="text-[var(--ff-text)]">{activeLeague?.name}</strong>? L&apos;operazione rimuoverà l&apos;accesso alla lega e il codice invito.
        </p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleDelete}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
          >
            Elimina definitivamente
          </button>
        </div>
      </Modal>
    </div>
  );
}
