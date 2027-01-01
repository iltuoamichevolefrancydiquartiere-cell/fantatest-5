import { useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartPulse,
  Pencil,
  Plus,
  Search,
  Shirt,
  Stethoscope,
} from 'lucide-react';
import {
  AppView,
  COMMON_INJURY_TYPES,
  COMMON_RETURN_WINDOWS,
  FUTSAL_ROLE_COLORS,
  INJURY_SEVERITY_LABELS,
  INJURY_STATUS_LABELS,
  InjurySeverity,
  InjuryStatus,
  isCustomLeague,
  League,
  Player,
  Team,
} from '../../types/futsal';
import { setPlayerInjury } from '../../lib/futsalService';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { TeamCrest } from '../ui/TeamCrest';
import { Modal } from '../ui/Modal';

interface InfermeriaViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  isAdmin: boolean;
  onNavigate: (view: AppView) => void;
}

const STATUS_BADGE_CLASSES: Record<InjuryStatus, string> = {
  infortunato: 'bg-red-100 text-red-700 border-red-200',
  in_dubbio: 'bg-amber-100 text-amber-800 border-amber-200',
  recupero: 'bg-[var(--ff-surface-2)] text-[var(--ff-link)] border-[var(--ff-border)]',
};

const SEVERITY_DOT_CLASSES: Record<InjurySeverity, string> = {
  lieve: 'bg-emerald-500',
  media: 'bg-amber-500',
  grave: 'bg-red-600',
};

export function InfermeriaView({
  user,
  league,
  teams,
  players,
  isAdmin,
  onNavigate,
}: InfermeriaViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InjuryStatus>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'MINE'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    playerId: '',
    status: 'infortunato' as InjuryStatus,
    severity: 'media' as InjurySeverity,
    type: 'Distorsione caviglia',
    expectedReturn: '2 giornate',
    notes: '',
  });

  const customMode = isCustomLeague(league);

  const myTeamIds = useMemo(
    () =>
      new Set(
        teams
          .filter((t) => t.ownerId === user.uid || (t.coCoachUids ?? []).includes(user.uid))
          .map((t) => t.id),
      ),
    [teams, user.uid],
  );

  const scopedPool = useMemo(
    () => (customMode ? players.filter((p) => myTeamIds.has(p.teamId)) : players),
    [customMode, players, myTeamIds],
  );

  const canReportForPlayer = (_p: Player) => isAdmin;

  const editablePlayers = useMemo(
    () =>
      (isAdmin ? players : [])
        .slice()
        .sort((a, b) => {
          const aMine = myTeamIds.has(a.teamId) ? 0 : 1;
          const bMine = myTeamIds.has(b.teamId) ? 0 : 1;
          if (aMine !== bMine) return aMine - bMine;
          return `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
        }),
    [players, myTeamIds, isAdmin],
  );

  const injuredPlayers = useMemo(
    () =>
      scopedPool
        .filter((p) => Boolean(p.injury))
        .sort((a, b) => {
          const order: Record<InjuryStatus, number> = { infortunato: 0, in_dubbio: 1, recupero: 2 };
          const sDiff = order[a.injury!.status] - order[b.injury!.status];
          if (sDiff !== 0) return sDiff;
          return (b.injury!.reportedAt || '').localeCompare(a.injury!.reportedAt || '');
        }),
    [scopedPool],
  );

  const injuredStartersInMyTeams = useMemo(() => {
    return teams
      .filter((t) => t.ownerId === user.uid || (customMode && (t.coCoachUids ?? []).includes(user.uid)))
      .flatMap((t) =>
        (t.starterIds || [])
          .filter(Boolean)
          .map((pid) => players.find((p) => p.id === pid))
          .filter((p): p is Player => Boolean(p && p.injury && p.injury.status !== 'recupero'))
          .map((player) => ({ team: t, player })),
      );
  }, [teams, players, user.uid, customMode]);

  const counts = useMemo(() => {
    let infortunati = 0;
    let inDubbio = 0;
    let recupero = 0;
    for (const p of injuredPlayers) {
      if (p.injury?.status === 'infortunato') infortunati++;
      else if (p.injury?.status === 'in_dubbio') inDubbio++;
      else if (p.injury?.status === 'recupero') recupero++;
    }
    return {
      infortunati,
      inDubbio,
      recupero,
      disponibili: Math.max(0, scopedPool.length - injuredPlayers.length),
    };
  }, [injuredPlayers, scopedPool.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return injuredPlayers.filter((p) => {
      if (statusFilter !== 'ALL' && p.injury?.status !== statusFilter) return false;
      if (scopeFilter === 'MINE' && !myTeamIds.has(p.teamId)) return false;
      if (!q) return true;
      const teamName = teams.find((t) => t.id === p.teamId)?.name || '';
      return `${p.firstName} ${p.lastName} ${teamName} ${p.injury?.type || ''} ${p.injury?.notes || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [injuredPlayers, statusFilter, scopeFilter, myTeamIds, search, teams]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per monitorare l’infermeria della squadra.
      </div>
    );
  }

  const openReportModal = (target?: Player) => {
    setError('');
    if (target && target.injury) {
      setEditingPlayer(target);
      setForm({
        playerId: target.id,
        status: target.injury.status,
        severity: target.injury.severity,
        type: target.injury.type,
        expectedReturn: target.injury.expectedReturn,
        notes: target.injury.notes,
      });
    } else {
      setEditingPlayer(target ?? null);
      const defaultPlayer = target ?? editablePlayers.find((p) => !p.injury) ?? editablePlayers[0];
      setForm({
        playerId: defaultPlayer?.id || '',
        status: 'infortunato',
        severity: 'media',
        type: 'Distorsione caviglia',
        expectedReturn: '2 giornate',
        notes: '',
      });
    }
    setModalOpen(true);
  };

  const handleSaveInjury = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.playerId) {
      setError('Seleziona un calciatore.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await setPlayerInjury(
        league.id,
        form.playerId,
        {
          status: form.status,
          severity: form.severity,
          type: form.type,
          expectedReturn: form.expectedReturn,
          notes: form.notes,
          reportedAt: new Date().toISOString().slice(0, 10),
        },
        user.uid,
      );
      setModalOpen(false);
      setFeedback(editingPlayer ? 'Bollettino medico aggiornato.' : 'Infortunio registrato in infermeria.');
      setTimeout(() => setFeedback(''), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRecovered = async (p: Player) => {
    setSaving(true);
    setError('');
    try {
      await setPlayerInjury(league.id, p.id, null, user.uid);
      setFeedback(`${p.firstName} ${p.lastName} è di nuovo disponibile!`);
      setTimeout(() => setFeedback(''), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile aggiornare lo stato del giocatore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[var(--ff-link)] mb-1">
            <HeartPulse className="w-3.5 h-3.5 text-red-500" />
            Centro Medico Futsal
          </div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)] flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <HeartPulse className="w-5 h-5 text-red-500" />
            </span>
            Infermeria
          </h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-0.5">
            {customMode
              ? 'Visualizza esclusivamente i giocatori della tua rosa con stato medico e rientro previsto.'
              : 'Tieni sotto controllo gli infortuni, i giocatori in dubbio e i tempi di rientro di tutta la lega.'}
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            disabled={editablePlayers.length === 0}
            onClick={() => openReportModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-50 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Segnala infortunio
          </button>
        ) : (
          <span className="px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-medium text-[var(--ff-text-muted)]">
            Sola lettura · Gestita dal creatore
          </span>
        )}
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* Starter Injury Alert Banner */}
      {injuredStartersInMyTeams.length > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <div className="text-sm font-display font-bold text-red-800">
                Attenzione: {injuredStartersInMyTeams.length}{' '}
                {injuredStartersInMyTeams.length === 1 ? 'titolare indisponibile' : 'titolari indisponibili'} nella formazione
              </div>
              <div className="text-xs text-red-700 mt-0.5">
                {injuredStartersInMyTeams
                  .map(({ player, team }) => `${player.lastName} (${team.shortName} · ${player.injury?.type})`)
                  .join(' · ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teams')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5" />
            Sostituisci in campo
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Infortunati',
            value: counts.infortunati,
            icon: HeartPulse,
            tone: 'text-red-600',
            bg: 'bg-red-50 border-red-200',
          },
          {
            label: 'In dubbio',
            value: counts.inDubbio,
            icon: AlertTriangle,
            tone: 'text-amber-600',
            bg: 'bg-amber-50 border-amber-200',
          },
          {
            label: 'In recupero',
            value: counts.recupero,
            icon: Activity,
            tone: 'text-[var(--ff-link)]',
            bg: 'bg-[var(--ff-surface-2)] border-[var(--ff-border)]',
          },
          {
            label: 'Disponibili',
            value: counts.disponibili,
            icon: CheckCircle2,
            tone: 'text-emerald-600',
            bg: 'bg-emerald-50 border-emerald-200',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`rounded-xl border p-4 bg-white shadow-xs`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-[var(--ff-text-muted)]">{kpi.label}</span>
                <span className={`w-7 h-7 rounded-lg border flex items-center justify-center ${kpi.bg}`}>
                  <Icon className={`w-4 h-4 ${kpi.tone}`} />
                </span>
              </div>
              <div className={`font-display font-extrabold text-2xl tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-[var(--ff-border)] rounded-xl p-4 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca giocatore, squadra o tipo infortunio..."
            className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg pl-9 pr-3 py-2 text-sm text-[var(--ff-text)] placeholder:text-[#7894BF] focus:outline-none focus:border-[#6554D9] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg overflow-x-auto">
          {([
            ['ALL', 'Tutti'],
            ['infortunato', 'Infortunati'],
            ['in_dubbio', 'In dubbio'],
            ['recupero', 'In recupero'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === key ? 'bg-[#6554D9] text-white shadow-xs' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {!customMode && myTeamIds.size > 0 && (
          <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg">
            <button
              type="button"
              onClick={() => setScopeFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                scopeFilter === 'ALL' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              Tutta la lega
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter('MINE')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                scopeFilter === 'MINE' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              La mia rosa
            </button>
          </div>
        )}
      </div>

      {/* Injured Players List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[var(--ff-border)] rounded-xl p-10 text-center shadow-xs">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <Stethoscope className="w-7 h-7 text-emerald-600" />
          </div>
          <h3 className="font-display font-bold text-[var(--ff-text)] text-base mb-1">
            {injuredPlayers.length === 0 ? 'Infermeria vuota' : 'Nessun risultato'}
          </h3>
          <p className="text-sm text-[var(--ff-text-muted)] max-w-md mx-auto mb-5">
            {injuredPlayers.length === 0
              ? 'Ottime notizie! Tutti i calciatori della lega risultano al momento abili e disponibili per scendere in campo.'
              : 'Nessun giocatore infortunato corrisponde ai filtri selezionati.'}
          </p>
          {injuredPlayers.length === 0 && editablePlayers.length > 0 && (
            <button
              type="button"
              onClick={() => openReportModal()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registra un infortunio
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const injury = p.injury!;
            const team = teams.find((t) => t.id === p.teamId);
            const isStarter = Boolean(team?.starterIds?.includes(p.id));
            const editable = canReportForPlayer(p);
            return (
              <div
                key={p.id}
                className="bg-white border border-[var(--ff-border)] rounded-xl p-4 shadow-xs flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      firstName={p.firstName}
                      lastName={p.lastName}
                      shirtNumber={p.shirtNumber}
                      role={p.role}
                      photoUrl={p.photoUrl}
                      accentColor={p.avatarAccent}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-[var(--ff-text)] text-base truncate">
                          {p.firstName} {p.lastName}
                        </h3>
                        <span
                          className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold text-white shrink-0"
                          style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                        >
                          {p.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-[var(--ff-text-muted)]">
                        {team ? (
                          <>
                            <TeamCrest
                              crestKey={team.crestKey}
                              primaryColor={team.primaryColor}
                              secondaryColor={team.secondaryColor}
                              label={team.shortName}
                              size="xs"
                            />
                            <span className="truncate font-medium text-[var(--ff-text-muted)]">{team.name}</span>
                            {isStarter && (
                              <span className="px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-semibold text-red-700">
                                Titolare
                              </span>
                            )}
                          </>
                        ) : (
                          <span>Svincolato</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap shrink-0 ${STATUS_BADGE_CLASSES[injury.status]}`}
                  >
                    {INJURY_STATUS_LABELS[injury.status]}
                  </span>
                </div>

                <div className="rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--ff-text)] flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${SEVERITY_DOT_CLASSES[injury.severity]}`} />
                      {injury.type}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ff-text-muted)]">
                      Gravità: <strong className="text-[var(--ff-text)]">{INJURY_SEVERITY_LABELS[injury.severity]}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--ff-text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                      Rientro previsto: <strong className="text-[var(--ff-text)]">{injury.expectedReturn}</strong>
                    </span>
                    {injury.reportedAt && (
                      <span>Segnalato: {injury.reportedAt}</span>
                    )}
                  </div>
                  {injury.notes && (
                    <p className="text-xs text-[var(--ff-text-muted)] leading-relaxed pt-1 border-t border-[var(--ff-border)]/70">
                      {injury.notes}
                    </p>
                  )}
                </div>

                {editable && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openReportModal(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-link)] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Aggiorna
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleMarkRecovered(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Segna recuperato
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Report / Update Injury Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlayer?.injury ? 'Aggiorna bollettino medico' : 'Segnala infortunio'}
        subtitle="Avvisa subito gli altri allenatori e aggiorna lo stato fisico del calciatore."
        size="md"
      >
        <form onSubmit={handleSaveInjury} className="space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Calciatore *</label>
            <select
              required
              disabled={Boolean(editingPlayer?.injury)}
              value={form.playerId}
              onChange={(e) => setForm({ ...form, playerId: e.target.value })}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] disabled:opacity-70 focus:outline-none focus:border-[#6554D9]"
            >
              {editablePlayers.map((p) => {
                const t = teams.find((tm) => tm.id === p.teamId);
                return (
                  <option key={p.id} value={p.id}>
                    {p.lastName} {p.firstName} ({p.role}) — {t ? t.name : 'Svincolato'}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Stato *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InjuryStatus })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                <option value="infortunato">Infortunato (out)</option>
                <option value="in_dubbio">In dubbio</option>
                <option value="recupero">In recupero</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Gravità *</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value as InjurySeverity })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
              >
                <option value="lieve">Lieve</option>
                <option value="media">Media</option>
                <option value="grave">Grave</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Tipo di infortunio *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              placeholder="Es. Distorsione caviglia"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {COMMON_INJURY_TYPES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setForm({ ...form, type: preset })}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                    form.type === preset
                      ? 'bg-[#6554D9] border-[#6554D9] text-white'
                      : 'bg-white border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:border-[#6554D9] hover:text-[var(--ff-text)]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Rientro previsto</label>
            <input
              type="text"
              maxLength={40}
              value={form.expectedReturn}
              onChange={(e) => setForm({ ...form, expectedReturn: e.target.value })}
              placeholder="Es. 2 giornate o 15 gen"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {COMMON_RETURN_WINDOWS.map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setForm({ ...form, expectedReturn: win })}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                    form.expectedReturn === win
                      ? 'bg-[#6554D9] border-[#6554D9] text-white'
                      : 'bg-white border-[var(--ff-border)] text-[var(--ff-text-muted)] hover:border-[#6554D9] hover:text-[var(--ff-text)]'
                  }`}
                >
                  {win}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Note mediche (opzionale)</label>
            <textarea
              rows={2}
              maxLength={200}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Dettagli sul recupero o allenamenti differenziati..."
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Salvataggio...' : editingPlayer?.injury ? 'Aggiorna' : 'Salva in infermeria'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
