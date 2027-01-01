import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  Archive,
  Download,
  History,
  RotateCcw,
  Shield,
  Sliders,
  Trophy,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import {
  adminUpdateMatchOverride,
  adminUpdateTeamCredits,
  archiveCurrentSeason,
  createCompetition,
  pushSmartNotification,
  revertAuditAction,
  transferTeamOwnership,
  updateCompetitionMatch,
  updateLeagueAdvancedConfig,
  updateMemberRoleAndPermissions,
} from '../../lib/advancedService';
import { computeAdvancedPlayerStats } from '../../lib/advancedAnalytics';
import {
  exportLeagueBackupJson,
  exportRostersCsv,
  exportStandingsCsv,
  exportStatsCsv,
  LeagueBackupPayload,
  parseAndValidateBackupJson,
} from '../../lib/exportUtils';
import {
  AuditLogEntry,
  Competition,
  CompetitionType,
  DEFAULT_ADVANCED_CONFIG,
  LeagueAdvancedConfig,
} from '../../types/advanced';
import {
  computeStandings,
  FutsalRole,
  League,
  LeagueMember,
  LeagueMemberRole,
  Match,
  MemberPermissions,
  Player,
  Team,
} from '../../types/futsal';

interface AdminCenterViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  members: LeagueMember[];
  isAdmin: boolean;
}

type AdminTab = 'roles' | 'config' | 'overrides' | 'competitions' | 'archive' | 'audit';

const PERM_LABELS: Array<{ key: keyof MemberPermissions; label: string }> = [
  { key: 'canEditScores', label: 'Modifica risultati' },
  { key: 'canManageMarket', label: 'Gestione mercato' },
  { key: 'canApproveTrades', label: 'Approva scambi' },
  { key: 'canManageCompetitions', label: 'Competizioni' },
  { key: 'canManageMembers', label: 'Ruoli e membri' },
  { key: 'canPostNotices', label: 'Avvisi ufficiali' },
];

export function AdminCenterView({
  user,
  league,
  teams,
  players,
  matches,
  members,
  isAdmin,
}: AdminCenterViewProps) {
  const [tab, setTab] = useState<AdminTab>('roles');
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Config state
  const currentConfig: LeagueAdvancedConfig = useMemo(
    () => ({ ...DEFAULT_ADVANCED_CONFIG, ...(league?.advancedConfig ?? {}) }),
    [league?.advancedConfig],
  );
  const [cfgDraft, setCfgDraft] = useState<LeagueAdvancedConfig>(currentConfig);
  useEffect(() => {
    setCfgDraft(currentConfig);
  }, [currentConfig]);

  // Override credits
  const [creditTeamId, setCreditTeamId] = useState('');
  const [creditVal, setCreditVal] = useState(0);
  const [faabVal, setFaabVal] = useState(100);
  const [creditReason, setCreditReason] = useState('');

  // Override match
  const [ovMatchId, setOvMatchId] = useState('');
  const [ovHomeGoals, setOvHomeGoals] = useState(0);
  const [ovAwayGoals, setOvAwayGoals] = useState(0);
  const [ovHomeFp, setOvHomeFp] = useState(0);
  const [ovAwayFp, setOvAwayFp] = useState(0);
  const [ovPostponed, setOvPostponed] = useState(false);
  const [ovReason, setOvReason] = useState('');

  // Transfer ownership
  const [transferTeamId, setTransferTeamId] = useState('');
  const [transferNewOwnerUid, setTransferNewOwnerUid] = useState('');

  // Notice broadcast
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');

  // New competition
  const [compName, setCompName] = useState('');
  const [compType, setCompType] = useState<CompetitionType>('coppa');
  const [compTeamIds, setCompTeamIds] = useState<string[]>([]);
  const [compNotes, setCompNotes] = useState('');

  // Season archive & backup import preview
  const [seasonLabel, setSeasonLabel] = useState(
    `${new Date().getFullYear()}/${String(new Date().getFullYear() + 1).slice(-2)}`,
  );
  const [seasonNotes, setSeasonNotes] = useState('');
  const [backupPreview, setBackupPreview] = useState<LeagueBackupPayload | null>(null);

  useEffect(() => {
    if (!league || !isAdmin) return;
    const unsubComp = onSnapshot(
      query(collection(db, 'leagues', league.id, 'competitions'), limit(25)),
      (snap) => setCompetitions(snap.docs.map((d) => d.data() as Competition)),
      () => setCompetitions([]),
    );
    const unsubAudit = onSnapshot(
      query(collection(db, 'leagues', league.id, 'auditLogs'), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AuditLogEntry)
          .sort((a, b) => {
            const at = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
            const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
            return bt - at;
          });
        setAuditLogs(list);
      },
      () => setAuditLogs([]),
    );
    return () => {
      unsubComp();
      unsubAudit();
    };
  }, [league?.id, isAdmin]);

  useEffect(() => {
    if (!ovMatchId && matches.length > 0) {
      const m = matches[0];
      setOvMatchId(m.id);
      setOvHomeGoals(m.homeGoals);
      setOvAwayGoals(m.awayGoals);
      setOvHomeFp(m.homeFantasyPoints);
      setOvAwayFp(m.awayFantasyPoints);
      setOvPostponed(Boolean(m.postponed));
    }
  }, [matches, ovMatchId]);

  if (!league) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-2 shadow-xs">
        <Shield className="w-9 h-9 text-[var(--ff-link)] mx-auto" />
        <h2 className="font-display font-bold text-lg text-[var(--ff-text)]">
          Seleziona o crea una lega
        </h2>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-[var(--ff-border)] text-center space-y-2 shadow-xs">
        <Shield className="w-9 h-9 text-amber-500 mx-auto" />
        <h2 className="font-display font-bold text-lg text-[var(--ff-text)]">
          Accesso riservato agli amministratori
        </h2>
        <p className="text-sm text-[var(--ff-text-muted)]">
          Solo il Presidente o un co-amministratore di questa lega può aprire il Centro Admin.
        </p>
      </div>
    );
  }

  const ok = (text: string) => {
    setErr('');
    setMsg(text);
    window.setTimeout(() => setMsg((p) => (p === text ? '' : p)), 4500);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateLeagueAdvancedConfig(league.id, cfgDraft, currentConfig, user);
      ok('Configurazione avanzata salvata e registrata nell’audit log.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Errore salvataggio configurazione.');
    }
  };

  const handleArchiveSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    const standings = computeStandings(teams, matches);
    const champ = standings[0];
    const runner = standings[1];
    const topScorer = [...players].sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const bestGk = [...players]
      .filter((p) => p.role === FutsalRole.POR)
      .sort((a, b) => b.stats.fantasyPoints - a.stats.fantasyPoints)[0];
    const mvp = [...players].sort((a, b) => b.stats.fantasyPoints - a.stats.fantasyPoints)[0];
    try {
      await archiveCurrentSeason({
        league,
        seasonLabel,
        championTeamId: champ?.team.id || '',
        championTeamName: champ?.team.name || 'N/D',
        runnerUpTeamName: runner?.team.name || '',
        topScorerName: topScorer ? `${topScorer.firstName} ${topScorer.lastName}` : '',
        topScorerGoals: topScorer?.stats.goals || 0,
        bestGoalkeeperName: bestGk ? `${bestGk.firstName} ${bestGk.lastName}` : '',
        mvpName: mvp ? `${mvp.firstName} ${mvp.lastName}` : '',
        standings: standings.map((s) => ({
          teamId: s.team.id,
          teamName: s.team.name,
          played: s.played,
          wins: s.wins,
          draws: s.draws,
          losses: s.losses,
          goalsFor: s.goalsFor,
          goalsAgainst: s.goalsAgainst,
          points: s.points,
          fantasyPoints: s.fantasyPoints,
        })),
        teams,
        notes: seasonNotes,
        user,
      });
      setSeasonNotes('');
      ok(`Stagione ${seasonLabel} archiviata nell’Albo d’Oro!`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Errore archiviazione stagione.');
    }
  };

  const handleBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupJson(text);
      setBackupPreview(parsed);
      ok('File backup validato correttamente.');
    } catch (e2) {
      setBackupPreview(null);
      setErr(e2 instanceof Error ? e2.message : 'Backup non valido.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#252344] border border-[#6554D9]/18 rounded-2xl overflow-x-auto">
        {(
          [
            { id: 'roles', label: 'Ruoli & Squadre', icon: Users },
            { id: 'config', label: 'Configurazione', icon: Sliders },
            { id: 'overrides', label: 'Risultati & Crediti', icon: Wallet },
            { id: 'competitions', label: 'Competizioni', icon: Trophy },
            { id: 'archive', label: 'Stagioni & Backup', icon: Archive },
            { id: 'audit', label: `Audit Log (${auditLogs.length})`, icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#D9F45B] text-[#19172D] font-bold'
                  : 'text-[var(--ff-text-muted)] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      {/* TAB: ROLES & OWNERSHIP */}
      {tab === 'roles' && (
        <div className="space-y-5">
          <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-4">
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Ruoli e autorizzazioni membri
            </h3>
            <div className="space-y-3">
              {members.map((m) => {
                const isOwner = m.uid === league.ownerId;
                const perms: MemberPermissions = m.permissions || {};
                return (
                  <div
                    key={m.uid}
                    className="p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[var(--ff-text)]">
                          {m.displayName || 'Allenatore'} {isOwner ? '(Creatore lega)' : ''}
                        </div>
                        <div className="text-[11px] text-[var(--ff-text-muted)] font-mono">{m.uid}</div>
                      </div>
                      <select
                        disabled={isOwner}
                        value={m.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as LeagueMemberRole;
                          void updateMemberRoleAndPermissions({
                            leagueId: league.id,
                            memberUid: m.uid,
                            memberName: m.displayName || 'Allenatore',
                            role: nextRole,
                            permissions: perms,
                            user,
                          })
                            .then(() => ok(`Ruolo aggiornato a ${nextRole}.`))
                            .catch((e2) =>
                              setErr(e2 instanceof Error ? e2.message : 'Errore ruolo.'),
                            );
                        }}
                        className="bg-white border border-[var(--ff-border)] rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--ff-text)] disabled:opacity-60"
                      >
                        <option value="president">Presidente</option>
                        <option value="admin">Amministratore</option>
                        <option value="manager">Allenatore</option>
                      </select>
                    </div>
                    {!isOwner && (
                      <div className="flex flex-wrap gap-3 text-xs text-[var(--ff-text-muted)]">
                        {PERM_LABELS.map(({ key, label }) => (
                          <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(perms[key])}
                              onChange={(e) => {
                                const nextPerms = { ...perms, [key]: e.target.checked };
                                void updateMemberRoleAndPermissions({
                                  leagueId: league.id,
                                  memberUid: m.uid,
                                  memberName: m.displayName || 'Allenatore',
                                  role: m.role,
                                  permissions: nextPerms,
                                  user,
                                })
                                  .then(() => ok(`Permessi aggiornati per ${m.displayName}.`))
                                  .catch((e2) =>
                                    setErr(e2 instanceof Error ? e2.message : 'Errore permessi.'),
                                  );
                              }}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const team = teams.find((t) => t.id === transferTeamId);
              const member = members.find((m) => m.uid === transferNewOwnerUid);
              if (!team || !member) return;
              try {
                await transferTeamOwnership({
                  leagueId: league.id,
                  team,
                  newOwnerUid: member.uid,
                  newOwnerName: member.displayName || 'Allenatore',
                  adminUser: user,
                });
                ok(`Proprietà di ${team.name} trasferita a ${member.displayName}.`);
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : 'Errore trasferimento.');
              }
            }}
            className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Trasferimento proprietà squadra
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={transferTeamId}
                onChange={(e) => setTransferTeamId(e.target.value)}
                className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
              >
                <option value="">Seleziona squadra...</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={transferNewOwnerUid}
                onChange={(e) => setTransferNewOwnerUid(e.target.value)}
                className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
              >
                <option value="">Nuovo proprietario...</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName || 'Allenatore'}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
              >
                Trasferisci proprietà
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB: CONFIG */}
      {tab === 'config' && (
        <form
          onSubmit={handleSaveConfig}
          className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-4"
        >
          <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
            Regole avanzate mercato, Dynasty & community
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ff-text)] block">Modalità Lega</span>
              <select
                value={cfgDraft.keeperMode}
                onChange={(e) =>
                  setCfgDraft((p) => ({
                    ...p,
                    keeperMode: e.target.value as LeagueAdvancedConfig['keeperMode'],
                  }))
                }
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-[var(--ff-text)]"
              >
                <option value="none">Standard (reset ogni stagione)</option>
                <option value="keeper">Keeper (conserva parte della rosa)</option>
                <option value="dynasty">Dynasty (rosa continua)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ff-text)] block">Max Keeper per squadra</span>
              <input
                type="number"
                min={0}
                max={10}
                value={cfgDraft.maxKeepers}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, maxKeepers: Number(e.target.value) }))
                }
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-[var(--ff-text)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--ff-text)] block">Budget FAAB iniziale</span>
              <input
                type="number"
                min={0}
                max={10000}
                value={cfgDraft.faabBudget}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, faabBudget: Number(e.target.value) }))
                }
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-[var(--ff-text)]"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-5 pt-2 text-xs text-[var(--ff-text-muted)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgDraft.faabEnabled}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, faabEnabled: e.target.checked }))
                }
              />
              Attiva acquisti segreti FAAB
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgDraft.requireTradeApproval}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, requireTradeApproval: e.target.checked }))
                }
              />
              Richiedi approvazione admin sugli scambi
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgDraft.transferWindowOpen}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, transferWindowOpen: e.target.checked }))
                }
              />
              Finestra di mercato aperta
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgDraft.banterEnabled}
                onChange={(e) =>
                  setCfgDraft((p) => ({ ...p, banterEnabled: e.target.checked }))
                }
              />
              Consenti sfottò automatici nella lega
            </label>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
          >
            Salva configurazione
          </button>
        </form>
      )}

      {/* TAB: OVERRIDES */}
      {tab === 'overrides' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Credits Override */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const t = teams.find((x) => x.id === creditTeamId);
              if (!t) return;
              try {
                await adminUpdateTeamCredits({
                  leagueId: league.id,
                  team: t,
                  newCredits: creditVal,
                  newFaabCredits: faabVal,
                  reason: creditReason,
                  user,
                });
                setCreditReason('');
                ok(`Crediti di ${t.name} aggiornati.`);
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : 'Errore crediti.');
              }
            }}
            className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Modifica crediti e FAAB squadra
            </h3>
            <select
              required
              value={creditTeamId}
              onChange={(e) => {
                setCreditTeamId(e.target.value);
                const t = teams.find((x) => x.id === e.target.value);
                if (t) {
                  setCreditVal(t.credits);
                  setFaabVal(t.faabCredits ?? currentConfig.faabBudget);
                }
              }}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
            >
              <option value="">Seleziona squadra...</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.credits} cr)
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span className="text-[var(--ff-text-muted)]">Crediti mercato</span>
                <input
                  type="number"
                  min={0}
                  value={creditVal}
                  onChange={(e) => setCreditVal(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 font-mono text-[var(--ff-text)]"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="text-[var(--ff-text-muted)]">Budget FAAB</span>
                <input
                  type="number"
                  min={0}
                  value={faabVal}
                  onChange={(e) => setFaabVal(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 font-mono text-[var(--ff-text)]"
                />
              </label>
            </div>
            <input
              type="text"
              maxLength={120}
              value={creditReason}
              onChange={(e) => setCreditReason(e.target.value)}
              placeholder="Motivo (salvato nell’audit log)"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 text-xs text-[var(--ff-text)]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Aggiorna crediti
            </button>
          </form>

          {/* Match Score Override */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const m = matches.find((x) => x.id === ovMatchId);
              if (!m) return;
              try {
                await adminUpdateMatchOverride({
                  leagueId: league.id,
                  match: m,
                  patch: {
                    homeGoals: ovHomeGoals,
                    awayGoals: ovAwayGoals,
                    homeFantasyPoints: ovHomeFp,
                    awayFantasyPoints: ovAwayFp,
                    postponed: ovPostponed,
                    postponedReason: ovPostponed ? ovReason : '',
                  },
                  reason: ovReason || 'correzione punteggio',
                  user,
                });
                setOvReason('');
                ok('Risultato partita aggiornato (reversibile da Audit Log).');
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : 'Errore risultato.');
              }
            }}
            className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Correzione punteggio / rinvio partita
            </h3>
            <select
              value={ovMatchId}
              onChange={(e) => {
                setOvMatchId(e.target.value);
                const m = matches.find((x) => x.id === e.target.value);
                if (m) {
                  setOvHomeGoals(m.homeGoals);
                  setOvAwayGoals(m.awayGoals);
                  setOvHomeFp(m.homeFantasyPoints);
                  setOvAwayFp(m.awayFantasyPoints);
                  setOvPostponed(Boolean(m.postponed));
                }
              }}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
            >
              {matches.map((m) => (
                <option key={m.id} value={m.id}>
                  G{m.matchday}: {m.homeTeamName} - {m.awayTeamName}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[var(--ff-text-muted)]">Gol Casa</span>
                <input
                  type="number"
                  min={0}
                  value={ovHomeGoals}
                  onChange={(e) => setOvHomeGoals(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-2 py-1.5 font-mono text-[var(--ff-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--ff-text-muted)]">Gol Trasf.</span>
                <input
                  type="number"
                  min={0}
                  value={ovAwayGoals}
                  onChange={(e) => setOvAwayGoals(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-2 py-1.5 font-mono text-[var(--ff-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--ff-text-muted)]">FP Casa</span>
                <input
                  type="number"
                  step="0.5"
                  value={ovHomeFp}
                  onChange={(e) => setOvHomeFp(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-2 py-1.5 font-mono text-[var(--ff-text)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--ff-text-muted)]">FP Trasf.</span>
                <input
                  type="number"
                  step="0.5"
                  value={ovAwayFp}
                  onChange={(e) => setOvAwayFp(Number(e.target.value))}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-2 py-1.5 font-mono text-[var(--ff-text)]"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ff-text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={ovPostponed}
                onChange={(e) => setOvPostponed(e.target.checked)}
              />
              Segna gara come rinviata
            </label>
            <input
              type="text"
              maxLength={140}
              value={ovReason}
              onChange={(e) => setOvReason(e.target.value)}
              placeholder="Motivo modifica o rinvio"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 text-xs text-[var(--ff-text)]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Applica modifica partita
            </button>
          </form>

          {/* Broadcast Smart Notification */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!noticeTitle.trim()) return;
              try {
                await pushSmartNotification({
                  leagueId: league.id,
                  user,
                  category: 'admin_notice',
                  title: noticeTitle.trim(),
                  body: noticeBody.trim() || 'Comunicazione ufficiale dello staff di lega.',
                  targetView: 'dashboard',
                });
                setNoticeTitle('');
                setNoticeBody('');
                ok('Avviso inviato a tutta la lega!');
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : 'Errore invio avviso.');
              }
            }}
            className="lg:col-span-2 bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Invia avviso amministratore / decisione disputa
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                maxLength={100}
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="Titolo avviso..."
                className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
              />
              <input
                type="text"
                maxLength={240}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                placeholder="Testo breve..."
                className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#D9F45B] hover:bg-sky-400 text-[#19172D] text-xs font-bold cursor-pointer"
              >
                Invia a tutta la lega
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB: COMPETITIONS */}
      {tab === 'competitions' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const chosen = teams.filter((t) => compTeamIds.includes(t.id));
              if (chosen.length < 2) {
                setErr('Seleziona almeno 2 squadre per la competizione.');
                return;
              }
              try {
                await createCompetition({
                  leagueId: league.id,
                  name: compName.trim(),
                  type: compType,
                  teams: chosen,
                  user,
                  notes: compNotes,
                });
                setCompName('');
                setCompNotes('');
                setCompTeamIds([]);
                ok('Competizione parallela creata!');
              } catch (e2) {
                setErr(e2 instanceof Error ? e2.message : 'Errore creazione competizione.');
              }
            }}
            className="lg:col-span-2 bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3 h-fit"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Nuova competizione (Playoff / Coppa / Supercoppa)
            </h3>
            <input
              type="text"
              required
              maxLength={80}
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Es. Coppa di Lega 2026"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
            />
            <select
              value={compType}
              onChange={(e) => setCompType(e.target.value as CompetitionType)}
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-xs text-[var(--ff-text)]"
            >
              <option value="coppa">Coppa</option>
              <option value="playoff">Playoff</option>
              <option value="playout">Playout</option>
              <option value="supercoppa">Supercoppa</option>
              <option value="torneo">Torneo parallelo</option>
            </select>
            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-[var(--ff-text-muted)]">Squadre partecipanti:</div>
              <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto">
                {teams.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 cursor-pointer text-[var(--ff-text-muted)]">
                    <input
                      type="checkbox"
                      checked={compTeamIds.includes(t.id)}
                      onChange={(e) =>
                        setCompTeamIds((prev) =>
                          e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                        )
                      }
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Crea tabellone
            </button>
          </form>

          <div className="lg:col-span-3 space-y-3">
            {competitions.length === 0 ? (
              <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-8 text-center text-sm text-[var(--ff-text-muted)]">
                Nessuna competizione parallela ancora creata.
              </div>
            ) : (
              competitions.map((comp) => (
                <div
                  key={comp.id}
                  className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-sm text-[var(--ff-text)]">
                        {comp.name}
                      </div>
                      <div className="text-[11px] text-[var(--ff-text-muted)] uppercase">
                        {comp.type} · {comp.status === 'completed' ? 'Conclusa' : 'Attiva'}
                        {comp.winnerTeamName ? ` · Vincitore: ${comp.winnerTeamName}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {comp.matches.map((cm) => (
                      <div
                        key={cm.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs"
                      >
                        <span className="font-semibold text-[var(--ff-text)]">
                          {cm.stage}: {cm.homeTeamName} vs {cm.awayTeamName}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            defaultValue={cm.homeGoals}
                            id={`cg-h-${cm.id}`}
                            className="w-12 bg-white border border-[var(--ff-border)] rounded px-1.5 py-1 text-center font-mono text-[var(--ff-text)]"
                          />
                          <span>-</span>
                          <input
                            type="number"
                            min={0}
                            defaultValue={cm.awayGoals}
                            id={`cg-a-${cm.id}`}
                            className="w-12 bg-white border border-[var(--ff-border)] rounded px-1.5 py-1 text-center font-mono text-[var(--ff-text)]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const h = Number(
                                (document.getElementById(`cg-h-${cm.id}`) as HTMLInputElement)?.value || 0,
                              );
                              const a = Number(
                                (document.getElementById(`cg-a-${cm.id}`) as HTMLInputElement)?.value || 0,
                              );
                              void updateCompetitionMatch(league.id, comp, cm.id, h, a)
                                .then(() => ok('Risultato competizione aggiornato.'))
                                .catch((e2) =>
                                  setErr(e2 instanceof Error ? e2.message : 'Errore gara.'),
                                );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#6554D9] text-white font-semibold cursor-pointer"
                          >
                            Salva
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: ARCHIVE & BACKUP */}
      {tab === 'archive' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleArchiveSeason}
            className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Archivia stagione nell’Albo d’Oro
            </h3>
            <p className="text-xs text-[var(--ff-text-muted)]">
              Salva una fotografia definitiva della classifica attuale, campione, capocannoniere,
              miglior portiere e keeper selezionati senza cancellare i dati attivi.
            </p>
            <input
              type="text"
              required
              maxLength={60}
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              placeholder="Es. 2025/26"
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ff-text)]"
            />
            <textarea
              maxLength={240}
              rows={2}
              value={seasonNotes}
              onChange={(e) => setSeasonNotes(e.target.value)}
              placeholder="Note storiche opzionali..."
              className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-xl px-3 py-2 text-xs text-[var(--ff-text)]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Archivia stagione corrente
            </button>
          </form>

          <div className="bg-white border border-[var(--ff-border)] rounded-2xl p-5 shadow-xs space-y-4">
            <h3 className="font-display font-bold text-sm text-[var(--ff-text)]">
              Esportazioni CSV e Backup JSON
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => exportStandingsCsv(league, teams, matches)}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Classifica CSV
              </button>
              <button
                type="button"
                onClick={() => exportRostersCsv(league, teams, players)}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Rose CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportStatsCsv(
                    league,
                    computeAdvancedPlayerStats(players, teams, league.scoringRules),
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Statistiche CSV
              </button>
              <button
                type="button"
                onClick={() => exportLeagueBackupJson(league, teams, players, matches)}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#6554D9] text-white text-xs font-semibold hover:bg-[#302B68] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Backup JSON completo
              </button>
            </div>

            <div className="pt-3 border-t border-[var(--ff-border)] space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ff-text)] cursor-pointer">
                <Upload className="w-4 h-4 text-[var(--ff-link)]" />
                Verifica file di backup JSON (sola lettura)
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleBackupFile}
                  className="hidden"
                />
              </label>
              {backupPreview && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
                  <div>
                    <strong>Backup valido:</strong> {backupPreview.league.name} (
                    {backupPreview.exportedAt.slice(0, 10)})
                  </div>
                  <div>
                    {backupPreview.teams.length} squadre · {backupPreview.players.length} calciatori ·{' '}
                    {backupPreview.matches.length} partite.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="bg-white border border-[var(--ff-border)] rounded-2xl overflow-hidden shadow-xs">
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
              Nessuna modifica amministrativa registrata finora.
            </div>
          ) : (
            <div className="divide-y divide-[var(--ff-border)]">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-semibold text-[var(--ff-text)]">{log.action}</div>
                    <div className="text-[11px] text-[var(--ff-text-muted)]">
                      {log.actorName} · Categoria: <span className="uppercase">{log.category}</span>
                      {log.reverted ? ' · ANNULLATO (ROLLBACK)' : ''}
                    </div>
                  </div>
                  {log.reversible && !log.reverted && (
                    <button
                      type="button"
                      onClick={() =>
                        void revertAuditAction(league.id, log, user)
                          .then(() => ok('Rollback completato con successo.'))
                          .catch((e2) =>
                            setErr(e2 instanceof Error ? e2.message : 'Rollback non riuscito.'),
                          )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs font-semibold text-amber-800 cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Annulla
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
