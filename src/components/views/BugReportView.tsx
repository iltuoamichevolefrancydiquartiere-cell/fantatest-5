import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { League } from '../../types/futsal';
import {
  BUG_CATEGORY_LABELS,
  BUG_REPORT_LIMITS,
  BUG_SEVERITY_LABELS,
  BUG_STATUS_LABELS,
  BugCategory,
  BugReport,
  BugSeverity,
  BugStatus,
  createBugReport,
  deleteBugReport,
  detectDeviceSummary,
  isAppCreator,
  subscribeBugReports,
  updateBugReportStatus,
} from '../../lib/bugReportService';

interface BugReportViewProps {
  user: FirebaseUser;
  league: League | null;
}

const CATEGORIES: BugCategory[] = ['ui', 'formazione', 'mercato', 'partite', 'statistiche', 'altro'];
const SEVERITIES: BugSeverity[] = ['bassa', 'media', 'alta', 'critica'];
const STATUSES: BugStatus[] = ['aperto', 'in_corso', 'risolto', 'chiuso'];

const SEVERITY_STYLES: Record<BugSeverity, string> = {
  bassa: 'bg-[var(--ff-surface-2)]0/15 text-[#9388F0] border-[#6554D9]/30',
  media: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  alta: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  critica: 'bg-red-500/18 text-red-300 border-red-400/40',
};

const STATUS_STYLES: Record<BugStatus, string> = {
  aperto: 'bg-red-500/15 text-red-300 border-red-400/30',
  in_corso: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  risolto: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  chiuso: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
};

function formatDateIt(ms: number): string {
  try {
    return new Intl.DateTimeFormat('it-IT', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function BugReportView({ user, league }: BugReportViewProps) {
  const isCreator = useMemo(() => isAppCreator(user), [user]);
  const [reports, setReports] = useState<BugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BugCategory>('ui');
  const [severity, setSeverity] = useState<BugSeverity>('media');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // List filter & creator management state
  const [statusFilter, setStatusFilter] = useState<'all' | BugStatus>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftStatus, setDraftStatus] = useState<BugStatus>('aperto');
  const [savingId, setSavingId] = useState<string | null>(null);

  const deviceSummary = useMemo(() => detectDeviceSummary(), []);
  const pageContext = league ? `Lega: ${league.name}` : 'Nessuna lega selezionata';

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsub = subscribeBugReports(
      user,
      (list) => {
        setReports(list);
        setLoading(false);
      },
      () => {
        setLoadError('Impossibile caricare le segnalazioni in questo momento.');
        setLoading(false);
      },
    );
    return () => unsub();
  }, [user.uid, user.email]);

  const filteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  const counts = useMemo(() => {
    const open = reports.filter((r) => r.status === 'aperto').length;
    const inProgress = reports.filter((r) => r.status === 'in_corso').length;
    const resolved = reports.filter((r) => r.status === 'risolto').length;
    return { open, inProgress, resolved, total: reports.length };
  }, [reports]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      await createBugReport({
        user,
        title,
        description,
        category,
        severity,
        pageContext,
        deviceInfo: deviceSummary,
      });
      setTitle('');
      setDescription('');
      setCategory('ui');
      setSeverity('media');
      setFeedback({
        type: 'ok',
        text: 'Segnalazione inviata con successo! Grazie per aiutarci a migliorare Fantafutsal.',
      });
      window.setTimeout(() => setFeedback(null), 5000);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Errore durante l’invio della segnalazione.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openCreatorEditor = (report: BugReport) => {
    setEditingNoteId(report.id);
    setDraftStatus(report.status);
    setDraftNote(report.creatorNote);
  };

  const handleSaveCreatorUpdate = async (reportId: string) => {
    setSavingId(reportId);
    try {
      await updateBugReportStatus({
        reportId,
        status: draftStatus,
        creatorNote: draftNote,
      });
      setEditingNoteId(null);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Impossibile aggiornare lo stato della segnalazione.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (reportId: string) => {
    setSavingId(reportId);
    try {
      await deleteBugReport(reportId);
      if (editingNoteId === reportId) setEditingNoteId(null);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Impossibile eliminare la segnalazione.',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-red-500/15 border border-red-400/30 flex items-center justify-center shrink-0">
            <Bug className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-white leading-tight">
              Segnala un Bug
            </h2>
            <p className="text-sm text-[var(--ff-text-muted)] mt-1">
              Hai notato un errore grafico, un problema nella formazione o un comportamento strano? Segnalalo qui.
            </p>
          </div>
        </div>
        {isCreator && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--ff-surface-2)]0/15 border border-[#6554D9]/30 text-xs font-semibold text-[#9388F0]">
            <ShieldCheck className="w-4 h-4 text-[var(--ff-link)]" />
            <span>Gestione Creatore · {counts.open} aperti</span>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-sm anim-pop-in ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-red-500/15 border-red-400/35 text-red-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Report Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#252344] border border-[#6554D9]/18 p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-white">Nuova segnalazione</h3>
          <span className="text-[11px] font-mono text-[var(--ff-text-muted)]">
            {pageContext} · {deviceSummary}
          </span>
        </div>

        <div>
          <label htmlFor="bug-title" className="block text-xs font-semibold text-[#AAA5B8] mb-1.5">
            Titolo del problema *
          </label>
          <input
            id="bug-title"
            type="text"
            required
            minLength={BUG_REPORT_LIMITS.titleMin}
            maxLength={BUG_REPORT_LIMITS.titleMax}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Es. Il campo della formazione è tagliato su smartphone"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#081327] border border-[#6554D9]/22 text-white placeholder:text-[#6D88AD] focus:outline-none focus:border-[#9388F0]"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bug-category" className="block text-xs font-semibold text-[#AAA5B8] mb-1.5">
              Area interessata
            </label>
            <select
              id="bug-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as BugCategory)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#081327] border border-[#6554D9]/22 text-white focus:outline-none focus:border-[#9388F0]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {BUG_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bug-severity" className="block text-xs font-semibold text-[#AAA5B8] mb-1.5">
              Gravità
            </label>
            <select
              id="bug-severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as BugSeverity)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#081327] border border-[#6554D9]/22 text-white focus:outline-none focus:border-[#9388F0]"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {BUG_SEVERITY_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="bug-description" className="block text-xs font-semibold text-[#AAA5B8] mb-1.5">
            Descrizione dettagliata *
          </label>
          <textarea
            id="bug-description"
            required
            rows={4}
            minLength={BUG_REPORT_LIMITS.descriptionMin}
            maxLength={BUG_REPORT_LIMITS.descriptionMax}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Spiega cosa stavi facendo, cosa ti aspettavi succedesse e cosa è successo invece..."
            className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#081327] border border-[#6554D9]/22 text-white placeholder:text-[#6D88AD] focus:outline-none focus:border-[#9388F0] resize-y"
          />
          <div className="mt-1 text-right text-[11px] font-mono text-[#7B95B8] tabular-nums">
            {description.length}/{BUG_REPORT_LIMITS.descriptionMax}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D9F45B] hover:bg-[#c8e448] disabled:opacity-60 text-[#19172D] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Invio in corso...' : 'Invia segnalazione'}</span>
          </button>
        </div>
      </form>

      {/* Reports List */}
      <section className="rounded-2xl bg-[#252344] border border-[#6554D9]/18 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-[#6554D9]/12 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-white">
              {isCreator ? 'Tutte le segnalazioni ricevute' : 'Le tue segnalazioni'}
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)] mt-0.5 tabular-nums">
              {counts.total} totali · {counts.open} aperti · {counts.inProgress} in corso · {counts.resolved} risolti
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...STATUSES] as Array<'all' | BugStatus>).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#6554D9] text-white'
                    : 'bg-[#081327] text-[var(--ff-text-muted)] hover:text-white border border-[#6554D9]/15'
                }`}
              >
                {st === 'all' ? 'Tutte' : BUG_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="px-5 py-4 text-sm text-red-300">{loadError}</div>
        )}

        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">Caricamento segnalazioni...</div>
        ) : filteredReports.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bug className="w-8 h-8 text-[var(--ff-text-muted)] mx-auto" />
            <p className="text-sm text-[var(--ff-text-muted)]">
              {statusFilter === 'all'
                ? 'Nessun bug segnalato al momento.'
                : 'Nessuna segnalazione con questo stato.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-sky-400/10">
            {filteredReports.map((report) => {
              const isEditing = editingNoteId === report.id;
              const isBusy = savingId === report.id;
              const canDelete = isCreator || report.reporterUid === user.uid;
              return (
                <div key={report.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display font-bold text-sm text-white">
                          {report.title}
                        </h4>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_STYLES[report.status]}`}
                        >
                          {BUG_STATUS_LABELS[report.status]}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${SEVERITY_STYLES[report.severity]}`}
                        >
                          {BUG_SEVERITY_LABELS[report.severity]}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-medium text-[#9388F0]">
                          {BUG_CATEGORY_LABELS[report.category]}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--ff-text-muted)]">
                        <span>{report.reporterName}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDateIt(report.createdAtMs)}
                        </span>
                        {report.deviceInfo && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{report.deviceInfo}</span>
                          </>
                        )}
                        {report.pageContext && (
                          <>
                            <span>·</span>
                            <span>{report.pageContext}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCreator && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => (isEditing ? setEditingNoteId(null) : openCreatorEditor(report))}
                          className="px-3 py-1.5 rounded-lg bg-[#6554D9]/25 hover:bg-[#6554D9]/45 border border-[#6554D9]/25 text-xs font-semibold text-[#9388F0] cursor-pointer"
                        >
                          {isEditing ? 'Chiudi' : 'Gestisci'}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(report.id)}
                          aria-label="Elimina segnalazione"
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ff-text-muted)] hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#DCE7F7] whitespace-pre-wrap leading-relaxed">
                    {report.description}
                  </p>

                  {report.creatorNote && !isEditing && (
                    <div className="rounded-xl bg-[#081327] border border-[#6554D9]/20 px-3.5 py-2.5 text-xs text-[#AAA5B8]">
                      <div className="font-bold text-[var(--ff-link)] mb-0.5">Risposta del creatore</div>
                      <p className="whitespace-pre-wrap leading-relaxed">{report.creatorNote}</p>
                    </div>
                  )}

                  {isCreator && isEditing && (
                    <div className="rounded-xl bg-[#081327] border border-[#6554D9]/25 p-3.5 space-y-3">
                      <div className="grid sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#9388F0] mb-1">
                            Stato
                          </label>
                          <select
                            value={draftStatus}
                            onChange={(e) => setDraftStatus(e.target.value as BugStatus)}
                            className="w-full rounded-lg px-3 py-2 text-xs bg-[#252344] border border-[#6554D9]/22 text-white focus:outline-none focus:border-[#9388F0]"
                          >
                            {STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {BUG_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[#9388F0] mb-1">
                            Nota di risoluzione (visibile al segnalante)
                          </label>
                          <input
                            type="text"
                            maxLength={BUG_REPORT_LIMITS.creatorNoteMax}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Es. Risolto nell’ultimo aggiornamento."
                            className="w-full rounded-lg px-3 py-2 text-xs bg-[#252344] border border-[#6554D9]/22 text-white placeholder:text-[#6D88AD] focus:outline-none focus:border-[#9388F0]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs text-[var(--ff-text-muted)] hover:text-white cursor-pointer"
                        >
                          Annulla
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSaveCreatorUpdate(report.id)}
                          className="px-4 py-1.5 rounded-lg bg-[#D9F45B] hover:bg-[#c8e448] disabled:opacity-60 text-[#19172D] text-xs font-bold cursor-pointer"
                        >
                          {isBusy ? 'Salvataggio...' : 'Salva aggiornamento'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
