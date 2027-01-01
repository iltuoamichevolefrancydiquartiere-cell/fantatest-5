import { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Plus, Pencil, Trash2, Crown, Save, Upload, X, Shirt, UserPlus, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  alignStartersToFormation,
  canPlayerFillSlot,
  createDefaultTeamKit,
  CREST_PRESETS,
  FORMATION_ORDER,
  FORMATION_TEMPLATES,
  FutsalFormation,
  FUTSAL_ROLE_COLORS,
  getFormationSlotAllowedRoles,
  getRoleGroupCounts,
  isCustomLeague,
  League,
  Player,
  resolveCustomSettings,
  resolveTeamKit,
  ROLE_GROUP_LIMITS,
  ROLE_GROUP_ORDER,
  Team,
  TeamKit,
} from '../../types/futsal';
import { createTeam, deleteTeam, updateTeam } from '../../lib/futsalService';
import { processTeamImageFile } from '../../lib/imageUtils';
import { useUploadedCrests } from '../../context/CrestContext';
import { TeamCrest } from '../ui/TeamCrest';
import { TeamJersey } from '../ui/TeamJersey';
import { TeamKitEditor } from '../ui/TeamKitEditor';
import { FutsalCourt } from '../ui/FutsalCourt';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { RgbColorPicker } from '../ui/RgbColorPicker';
import { Modal } from '../ui/Modal';

interface TeamsViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  isAdmin: boolean;
}

export function TeamsView({ user, league, teams, players, isAdmin }: TeamsViewProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Draft tactics state for selected team
  const [draftFormation, setDraftFormation] = useState<FutsalFormation>('1-2-1');
  const [draftStarters, setDraftStarters] = useState<string[]>([]);
  const [draftBench, setDraftBench] = useState<string[]>([]);
  const [draftCaptain, setDraftCaptain] = useState<string>('');
  const [draftViceCaptain, setDraftViceCaptain] = useState<string>('');
  const [draftSlotX, setDraftSlotX] = useState<number[]>([...FORMATION_TEMPLATES['1-2-1'].slotX]);
  const [draftSlotY, setDraftSlotY] = useState<number[]>([...FORMATION_TEMPLATES['1-2-1'].slotY]);
  const [tacticsDirty, setTacticsDirty] = useState(false);
  const [coCoachEmailInput, setCoCoachEmailInput] = useState('');
  const [savingCoCoach, setSavingCoCoach] = useState(false);
  const [roleWarning, setRoleWarning] = useState('');

  const uploadedCrests = useUploadedCrests();
  const [crestMode, setCrestMode] = useState<'preset' | 'upload' | 'url'>('preset');
  const [uploadedPreview, setUploadedPreview] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [modalTab, setModalTab] = useState<'identity' | 'kit'>('identity');
  const [form, setForm] = useState({
    name: '',
    shortName: '',
    crestKey: 'shield',
    primaryColor: '#6554D9',
    secondaryColor: '#FFFFFF',
    credits: 500,
    formation: '1-2-1' as FutsalFormation,
  });
  const [kitForm, setKitForm] = useState<TeamKit>(() => createDefaultTeamKit('#6554D9', '#FFFFFF'));

  const userEmailLower = (user.email || '').trim().toLowerCase();
  const isCustomLeagueActive = isCustomLeague(league);

  useEffect(() => {
    setSelectedTeamId('');
  }, [league?.id, user.uid]);

  const activeTeam = useMemo(() => {
    if (selectedTeamId) {
      const found = teams.find((t) => t.id === selectedTeamId);
      if (found) return found;
    }
    const owned = teams.find((t) => t.ownerId === user.uid);
    if (owned) return owned;
    if (isCustomLeagueActive) {
      const coCoached = teams.find(
        (t) =>
          (t.coCoachUids ?? []).includes(user.uid) ||
          (Boolean(userEmailLower) &&
            (t.coCoachEmails ?? []).map((e) => e.toLowerCase()).includes(userEmailLower)),
      );
      if (coCoached) return coCoached;
    }
    return null;
  }, [teams, selectedTeamId, user.uid, userEmailLower, isCustomLeagueActive]);

  useEffect(() => {
    if (!activeTeam) return;
    const teamRoster = players.filter((p) => p.teamId === activeTeam.id);
    const alignedStarters = alignStartersToFormation(
      activeTeam.formation,
      activeTeam.starterIds,
      teamRoster,
    );
    setDraftFormation(activeTeam.formation);
    setDraftStarters(alignedStarters);
    setDraftBench([...activeTeam.benchIds]);
    setDraftCaptain(activeTeam.captainId);
    setDraftViceCaptain(activeTeam.viceCaptainId || '');
    setDraftSlotX(activeTeam.slotX.length === 5 ? [...activeTeam.slotX] : [...FORMATION_TEMPLATES['1-2-1'].slotX]);
    setDraftSlotY(activeTeam.slotY.length === 5 ? [...activeTeam.slotY] : [...FORMATION_TEMPLATES['1-2-1'].slotY]);
    setSelectedSlot(null);
    setTacticsDirty(false);
    setRoleWarning('');
  }, [activeTeam?.id, activeTeam?.updatedAt]);

  const rosterPlayers = useMemo(
    () => (activeTeam ? players.filter((p) => p.teamId === activeTeam.id) : []),
    [players, activeTeam],
  );

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)] shadow-xs">
        Seleziona o crea una lega per gestire squadre e formazioni 5 vs 5.
      </div>
    );
  }

  const customMode = isCustomLeague(league);
  const customSettings = resolveCustomSettings(league);
  const isOwner = Boolean(activeTeam && activeTeam.ownerId === user.uid);
  const isCoCoach = Boolean(
    customMode &&
      activeTeam &&
      ((activeTeam.coCoachUids ?? []).includes(user.uid) ||
        (userEmailLower && (activeTeam.coCoachEmails ?? []).map((e) => e.toLowerCase()).includes(userEmailLower))),
  );
  const canManageTeam = Boolean(activeTeam && isOwner);
  const canEditLineup = Boolean(activeTeam && (isOwner || (customMode && isCoCoach)));
  const userOwnedTeamsCount = teams.filter((t) => t.ownerId === user.uid).length;
  const canCreateTeam = userOwnedTeamsCount < 1;

  const openCreate = () => {
    if (userOwnedTeamsCount >= 1) {
      setError('Puoi creare al massimo una squadra in questa lega.');
      setTimeout(() => setError(''), 4000);
      return;
    }
    setEditingTeam(null);
    setModalTab('identity');
    setCrestMode('preset');
    setUploadedPreview('');
    setUploadError('');
    setForm({
      name: '',
      shortName: '',
      crestKey: 'shield',
      primaryColor: '#6554D9',
      secondaryColor: '#FFFFFF',
      credits: league.initialCredits,
      formation: '1-2-1',
    });
    setKitForm(createDefaultTeamKit('#6554D9', '#FFFFFF'));
    setError('');
    setModalOpen(true);
  };

  const openEdit = (t: Team, initialTab: 'identity' | 'kit' = 'identity') => {
    if (t.ownerId !== user.uid) {
      setError('Puoi modificare soltanto la tua squadra.');
      setTimeout(() => setError(''), 4000);
      return;
    }
    setEditingTeam(t);
    setModalTab(initialTab);
    setUploadError('');
    if (t.crestKey.startsWith('upload:')) {
      setCrestMode('upload');
      setUploadedPreview(uploadedCrests[t.id] || '');
    } else if (CREST_PRESETS.some((p) => p.key === t.crestKey)) {
      setCrestMode('preset');
      setUploadedPreview('');
    } else {
      setCrestMode('url');
      setUploadedPreview('');
    }
    setForm({
      name: t.name,
      shortName: t.shortName,
      crestKey: t.crestKey,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
      credits: t.credits,
      formation: t.formation,
    });
    setKitForm(resolveTeamKit(t));
    setError('');
    setModalOpen(true);
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const dataUrl = await processTeamImageFile(file);
      setUploadedPreview(dataUrl);
      setCrestMode('upload');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Errore durante il caricamento dell’immagine.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveTeamForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const hasNewUpload = crestMode === 'upload' && Boolean(uploadedPreview);
      const nextCrestKey =
        crestMode === 'preset'
          ? (CREST_PRESETS.some((p) => p.key === form.crestKey) ? form.crestKey : 'shield')
          : crestMode === 'url'
          ? form.crestKey.trim()
          : (editingTeam ? editingTeam.crestKey : 'shield');

      if (editingTeam) {
        if (editingTeam.ownerId !== user.uid) {
          throw new Error('Puoi modificare soltanto la tua squadra.');
        }
        await updateTeam(league.id, editingTeam.id, {
          name: form.name,
          shortName: form.shortName || form.name.slice(0, 3),
          crestKey: nextCrestKey,
          primaryColor: form.primaryColor,
          secondaryColor: form.secondaryColor,
          kit: kitForm,
          ...(hasNewUpload ? { uploadedCrestDataUrl: uploadedPreview, updatedBy: user.uid } : {}),
        });
        setFeedback('Squadra aggiornata.');
      } else {
        if (userOwnedTeamsCount >= 1) {
          throw new Error('Puoi creare al massimo una squadra in questa lega.');
        }
        const id = await createTeam(league, {
          ...form,
          crestKey: nextCrestKey,
          shortName: form.shortName || form.name.slice(0, 3),
          ownerId: user.uid,
          credits: league.initialCredits,
          kit: kitForm,
          uploadedCrestDataUrl: hasNewUpload ? uploadedPreview : undefined,
        });
        setSelectedTeamId(id);
        setFeedback('Nuova squadra creata.');
      }
      setModalOpen(false);
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTeam = async (t: Team) => {
    if (t.ownerId !== user.uid) {
      setError('Puoi eliminare soltanto la tua squadra.');
      setTimeout(() => setError(''), 4000);
      return;
    }
    const owned = players.filter((p) => p.teamId === t.id);
    try {
      await deleteTeam(
        league.id,
        t.id,
        owned,
        t.crestKey.startsWith('upload:') || Boolean(uploadedCrests[t.id]),
        t.ownerId,
      );
      setFeedback('Squadra eliminata e giocatori svincolati.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante l’eliminazione.');
    }
  };

  const handleFormationChange = (f: FutsalFormation) => {
    if (!canEditLineup) return;
    setDraftFormation(f);
    if (f !== 'custom') {
      const tpl = FORMATION_TEMPLATES[f];
      setDraftSlotX([...tpl.slotX]);
      setDraftSlotY([...tpl.slotY]);
      setDraftStarters((prev) => alignStartersToFormation(f, prev, rosterPlayers));
    }
    setRoleWarning('');
    setTacticsDirty(true);
  };

  const handleMoveSlot = (slotIdx: number, x: number, y: number) => {
    if (!canEditLineup) return;
    if (draftFormation !== 'custom' && slotIdx === 0) {
      setRoleWarning('Nelle formazioni predefinite il portiere resta fisso in porta. Passa a "Custom" per spostarlo liberamente.');
      setTimeout(() => setRoleWarning(''), 3500);
      return;
    }
    const nextX = [...draftSlotX];
    const nextY = [...draftSlotY];
    nextX[slotIdx] = x;
    nextY[slotIdx] = y;
    setDraftSlotX(nextX);
    setDraftSlotY(nextY);
    setDraftFormation('custom');
    setTacticsDirty(true);
  };

  const handleAssignToStarter = (playerId: string) => {
    if (!canEditLineup) return;
    const player = rosterPlayers.find((p) => p.id === playerId);
    const nextStarters = [...draftStarters];
    const nextBench = draftBench.filter((id) => id !== playerId);

    const existingIdx = nextStarters.indexOf(playerId);
    if (selectedSlot !== null) {
      if (player && draftFormation !== 'custom' && !canPlayerFillSlot(player, draftFormation, selectedSlot)) {
        const allowed = getFormationSlotAllowedRoles(draftFormation, selectedSlot) ?? [];
        setRoleWarning(
          `In ${draftFormation}, lo slot ${selectedSlot + 1} (${FORMATION_TEMPLATES[draftFormation].slotLabels[selectedSlot]}) richiede ${allowed.join(' / ')} — ${player.firstName} ${player.lastName} è ${player.role}. Usa il modulo Custom per posizionamento libero.`,
        );
        setTimeout(() => setRoleWarning(''), 4500);
        return;
      }
      const displaced = nextStarters[selectedSlot] ?? '';
      if (existingIdx !== -1) {
        if (displaced) {
          const displacedObj = rosterPlayers.find((p) => p.id === displaced);
          if (displacedObj && draftFormation !== 'custom' && !canPlayerFillSlot(displacedObj, draftFormation, existingIdx)) {
            setRoleWarning(
              `Impossibile scambiare: ${displacedObj.firstName} ${displacedObj.lastName} (${displacedObj.role}) non può occupare lo slot ${FORMATION_TEMPLATES[draftFormation].slotLabels[existingIdx]}.`,
            );
            setTimeout(() => setRoleWarning(''), 4500);
            return;
          }
        }
        nextStarters[existingIdx] = displaced;
      } else if (displaced) {
        if (nextBench.length < league.benchSize) nextBench.push(displaced);
      }
      while (nextStarters.length <= selectedSlot) nextStarters.push('');
      nextStarters[selectedSlot] = playerId;
      while (nextStarters.length < 5) nextStarters.push('');
      setDraftStarters(nextStarters.slice(0, 5));
      setDraftBench(nextBench);
      setSelectedSlot(null);
      setRoleWarning('');
      setTacticsDirty(true);
      return;
    }

    if (existingIdx !== -1) return;
    if (player && draftFormation !== 'custom') {
      let compatIdx = -1;
      for (let i = 0; i < 5; i += 1) {
        if (!nextStarters[i] && canPlayerFillSlot(player, draftFormation, i)) {
          compatIdx = i;
          break;
        }
      }
      if (compatIdx !== -1) {
        while (nextStarters.length <= compatIdx) nextStarters.push('');
        nextStarters[compatIdx] = playerId;
        while (nextStarters.length < 5) nextStarters.push('');
        setDraftStarters(nextStarters.slice(0, 5));
        setDraftBench(nextBench);
        setRoleWarning('');
        setTacticsDirty(true);
        return;
      }
      setRoleWarning(
        `Nessuno slot libero compatibile con il ruolo ${player.role} in ${draftFormation} (portieri in porta, laterali ai lati). Scegli un altro modulo o Custom per posizionamento libero.`,
      );
      setTimeout(() => setRoleWarning(''), 4500);
      return;
    }
    const emptyIdx = nextStarters.findIndex((id) => !id);
    if (emptyIdx !== -1) {
      nextStarters[emptyIdx] = playerId;
    } else if (nextStarters.length < 5) {
      nextStarters.push(playerId);
    } else {
      setError('Hai già 5 titolari in campo! Seleziona prima uno slot sul campo da sostituire.');
      setTimeout(() => setError(''), 3500);
      return;
    }
    while (nextStarters.length < 5) nextStarters.push('');
    setDraftStarters(nextStarters.slice(0, 5));
    setDraftBench(nextBench);
    setTacticsDirty(true);
  };

  const handleToggleBench = (playerId: string) => {
    if (!canEditLineup) return;
    const inBench = draftBench.includes(playerId);
    if (inBench) {
      setDraftBench(draftBench.filter((id) => id !== playerId));
      setTacticsDirty(true);
      return;
    }
    if (draftBench.length >= league.benchSize) {
      setError(`Panchina piena (max ${league.benchSize} giocatori secondo il regolamento della lega).`);
      setTimeout(() => setError(''), 3500);
      return;
    }
    // Preserve slot positions (do NOT shift outfielders into GK slot!)
    setDraftStarters((prev) => {
      const next = prev.slice(0, 5);
      while (next.length < 5) next.push('');
      return next.map((id) => (id === playerId ? '' : id));
    });
    setDraftBench([...draftBench, playerId]);
    if (draftCaptain === playerId) setDraftCaptain('');
    if (draftViceCaptain === playerId) setDraftViceCaptain('');
    setTacticsDirty(true);
  };

  const handleAddCoCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !canManageTeam) return;
    const normalized = coCoachEmailInput.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('Inserisci un indirizzo e-mail valido per il secondo allenatore.');
      return;
    }
    const existing = (activeTeam.coCoachEmails ?? []).map((x) => x.toLowerCase());
    if (existing.includes(normalized)) {
      setError('Questa e-mail è già presente tra i secondi allenatori.');
      return;
    }
    if (existing.length >= 3) {
      setError('Puoi invitare al massimo 3 secondi allenatori per squadra.');
      return;
    }
    setSavingCoCoach(true);
    setError('');
    try {
      await updateTeam(league.id, activeTeam.id, {
        coCoachEmails: [...existing, normalized],
      });
      setCoCoachEmailInput('');
      setFeedback(`Secondo allenatore invitato (${normalized}). Appena accede con questa email potrà gestire la formazione.`);
      setTimeout(() => setFeedback(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nell’invito del secondo allenatore.');
    } finally {
      setSavingCoCoach(false);
    }
  };

  const handleRemoveCoCoach = async (email: string) => {
    if (!activeTeam || !canManageTeam) return;
    setSavingCoCoach(true);
    try {
      const nextEmails = (activeTeam.coCoachEmails ?? []).filter((e) => e.toLowerCase() !== email.toLowerCase());
      await updateTeam(league.id, activeTeam.id, { coCoachEmails: nextEmails });
      setFeedback('Secondo allenatore rimosso.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nella rimozione.');
    } finally {
      setSavingCoCoach(false);
    }
  };

  const handleSaveTactics = async () => {
    if (!activeTeam || !canEditLineup) return;
    setSaving(true);
    setError('');
    try {
      const normalizedStarters = alignStartersToFormation(
        draftFormation,
        draftStarters,
        rosterPlayers,
      );
      const cleanStarters = normalizedStarters.filter(Boolean);
      await updateTeam(league.id, activeTeam.id, {
        formation: draftFormation,
        starterIds: normalizedStarters,
        benchIds: draftBench.slice(0, league.benchSize),
        captainId: cleanStarters.includes(draftCaptain) ? draftCaptain : '',
        ...(customMode
          ? {
              viceCaptainId:
                cleanStarters.includes(draftViceCaptain) && draftViceCaptain !== draftCaptain
                  ? draftViceCaptain
                  : '',
            }
          : {}),
        slotX: draftSlotX,
        slotY: draftSlotY,
      });
      setDraftStarters(normalizedStarters);
      setTacticsDirty(false);
      setFeedback('Formazione e tattica 5 vs 5 salvate.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio della formazione.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Squadre e tattica 5 vs 5</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            Personalizza nome, stemma, colori RGB, modulo Futsal, 5 titolari, panchina e capitano.
          </p>
        </div>
        {canCreateTeam ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold cursor-pointer card-interactive"
          >
            <Plus className="w-4 h-4" />
            Nuova squadra
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-medium text-[var(--ff-link)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--ff-link)]" />
            Max 1 squadra per utente
          </span>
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

      {teams.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center shadow-xs">
          <p className="text-sm text-[var(--ff-text-muted)] mb-4">Nessuna squadra creata in questa lega.</p>
          {canCreateTeam && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Crea la tua squadra
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Team selector column */}
          <div className="xl:col-span-3 space-y-2.5">
            {teams
              .slice()
              .sort((a, b) => (a.ownerId === user.uid ? -1 : b.ownerId === user.uid ? 1 : 0))
              .map((t) => {
              const selected = activeTeam?.id === t.id;
              const isMine = t.ownerId === user.uid;
              const count = players.filter((p) => p.teamId === t.id).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTeamId(t.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 shadow-xs ${
                    selected
                      ? 'bg-[var(--ff-surface-2)] border-[#6554D9] ring-1 ring-[#6554D9]'
                      : isMine
                      ? 'bg-white border-[#6554D9] hover:border-[#6554D9]'
                      : 'bg-white/85 border-slate-200 hover:border-[#6554D9]'
                  }`}
                >
                  <TeamCrest
                    crestKey={t.crestKey}
                    primaryColor={t.primaryColor}
                    secondaryColor={t.secondaryColor}
                    label={t.shortName}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-[var(--ff-text)] truncate">{t.name}</div>
                    <div className="text-xs text-[var(--ff-text-muted)] tabular-nums">
                      {count} gioc. · {t.credits} cr · {isMine ? 'La tua' : 'Sola lettura'}
                    </div>
                  </div>
                  <TeamJersey
                    kit={resolveTeamKit(t)}
                    size="xs"
                    view="front"
                    clubLabel={t.shortName}
                    crestDataUrl={t.crestKey.startsWith('upload:') ? uploadedCrests[t.id] : undefined}
                  />
                </button>
              );
            })}
          </div>

          {!activeTeam && (
            <div className="xl:col-span-9 p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center shadow-xs space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] flex items-center justify-center text-[var(--ff-link)]">
                <Shirt className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-[var(--ff-text)]">
                  Non hai ancora creato la tua squadra
                </h3>
                <p className="text-sm text-[var(--ff-text-muted)] mt-1 max-w-md mx-auto">
                  Crea la tua squadra personale per gestire maglia, formazione e rosa. Puoi selezionare una squadra a sinistra solo in visualizzazione.
                </p>
              </div>
              {canCreateTeam && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Crea la tua squadra
                </button>
              )}
            </div>
          )}

          {/* Interactive Futsal Court */}
          {activeTeam && (
            <div className="xl:col-span-5 bg-white border border-[var(--ff-border)] rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamCrest
                    crestKey={activeTeam.crestKey}
                    primaryColor={activeTeam.primaryColor}
                    secondaryColor={activeTeam.secondaryColor}
                    label={activeTeam.shortName}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-lg text-[var(--ff-text)] truncate">{activeTeam.name}</h3>
                    <p className="text-xs text-[var(--ff-text-muted)] tabular-nums">
                      Budget: <strong className="text-[var(--ff-link)]">{activeTeam.credits} cr</strong> · Titolari: {draftStarters.filter(Boolean).length}/5 · Panchina: {draftBench.length}/{league.benchSize}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {canManageTeam ? (
                    <button
                      type="button"
                      onClick={() => openEdit(activeTeam, 'kit')}
                      title="Personalizza maglia"
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-link)] text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      <TeamJersey
                        kit={resolveTeamKit(activeTeam)}
                        size="xs"
                        view="front"
                        clubLabel={activeTeam.shortName}
                        crestDataUrl={activeTeam.crestKey.startsWith('upload:') ? uploadedCrests[activeTeam.id] : undefined}
                      />
                      <span className="hidden sm:inline">Maglia</span>
                    </button>
                  ) : (
                    <TeamJersey
                      kit={resolveTeamKit(activeTeam)}
                      size="xs"
                      view="front"
                      clubLabel={activeTeam.shortName}
                      crestDataUrl={activeTeam.crestKey.startsWith('upload:') ? uploadedCrests[activeTeam.id] : undefined}
                    />
                  )}
                  {canManageTeam && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(activeTeam, 'identity')}
                        aria-label="Modifica squadra"
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(activeTeam)}
                        aria-label="Elimina squadra"
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ff-text-muted)] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {FORMATION_ORDER.map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={!canEditLineup}
                    onClick={() => handleFormationChange(f)}
                    className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
                      draftFormation === f
                        ? 'bg-[#D9F45B] text-[#19172D] shadow-xs'
                        : 'bg-[#081327] border border-[#6554D9]/18 text-[#9388F0] hover:border-[#6554D9]/40'
                    }`}
                  >
                    {f === 'custom' ? 'Custom' : f}
                  </button>
                ))}
              </div>

              {!canEditLineup && (
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  {customMode
                    ? 'Sola visualizzazione: solo il proprietario o il secondo allenatore possono modificare questa squadra.'
                    : 'Sola visualizzazione: puoi creare e modificare solo la tua squadra.'}
                </div>
              )}

              {roleWarning && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 anim-pop-in">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{roleWarning}</span>
                </div>
              )}

              {selectedSlot !== null && canEditLineup && (
                <div className="px-3 py-2 rounded-lg bg-[var(--ff-surface-2)] border border-[#6554D9] text-xs text-[var(--ff-link)]">
                  Slot {selectedSlot + 1} selezionato
                  {customMode && draftFormation !== 'custom' && (
                    <> ({FORMATION_TEMPLATES[draftFormation].slotLabels[selectedSlot]})</>
                  )}
                  : clicca un punto sul campo per spostarlo o scegli un giocatore compatibile dalla rosa.
                </div>
              )}

              <div className="w-full flex justify-center">
                <FutsalCourt
                  formation={draftFormation}
                  slotX={draftSlotX}
                  slotY={draftSlotY}
                  starterIds={draftStarters}
                  players={rosterPlayers}
                  captainId={draftCaptain}
                  viceCaptainId={customMode && customSettings.enableViceCaptain ? draftViceCaptain : undefined}
                  primaryColor={activeTeam.primaryColor}
                  selectedSlot={selectedSlot}
                  interactive={canEditLineup}
                  onSelectSlot={(idx) => setSelectedSlot(selectedSlot === idx ? null : idx)}
                  onMoveSlot={handleMoveSlot}
                />
              </div>

              {canEditLineup && (
                <div className="w-full max-w-[440px] mx-auto">
                  <button
                    type="button"
                    disabled={saving || !tacticsDirty}
                    onClick={handleSaveTactics}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:bg-[var(--ff-surface-2)] disabled:text-[var(--ff-text-muted)] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Salvataggio...' : tacticsDirty ? 'Salva formazione 5 vs 5' : 'Formazione salvata'}
                  </button>
                </div>
              )}

              {customMode && (
                <div className="pt-3 border-t border-[var(--ff-border)] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ff-text)]">
                    <UserPlus className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                    <span>Secondo allenatore (Co-allenatore)</span>
                  </div>
                  {(activeTeam.coCoachEmails ?? []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {(activeTeam.coCoachEmails ?? []).map((email) => (
                        <span
                          key={email}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[11px] font-medium text-[var(--ff-link)]"
                        >
                          <span>{email}</span>
                          {canManageTeam && (
                            <button
                              type="button"
                              disabled={savingCoCoach}
                              onClick={() => handleRemoveCoCoach(email)}
                              aria-label={`Rimuovi ${email}`}
                              className="text-[var(--ff-text-muted)] hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--ff-text-muted)]">
                      Nessun secondo allenatore invitato. Puoi aggiungerne fino a 3 tramite e-mail.
                    </p>
                  )}
                  {canManageTeam && (
                    <form onSubmit={handleAddCoCoach} className="flex items-center gap-2">
                      <input
                        type="email"
                        required
                        value={coCoachEmailInput}
                        onChange={(e) => setCoCoachEmailInput(e.target.value)}
                        placeholder="email.allenatore@esempio.it"
                        className="flex-1 min-w-0 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                      />
                      <button
                        type="submit"
                        disabled={savingCoCoach}
                        className="px-3 py-1.5 rounded-lg bg-[#6554D9] hover:bg-[#6554D9] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Invita
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Roster Management Column */}
          {activeTeam && (
            <div className="xl:col-span-4 bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-[var(--ff-border)] space-y-2.5">
                <div>
                  <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Rosa ({rosterPlayers.length}/12)</h3>
                  <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                    Assegna i 5 titolari, la panchina (ordine per cambio automatico di ruolo) e il capitano.
                  </p>
                </div>
                {(() => {
                  const counts = getRoleGroupCounts(rosterPlayers);
                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ROLE_GROUP_ORDER.map((gk) => {
                        const cfg = ROLE_GROUP_LIMITS[gk];
                        const cur = counts[gk];
                        const full = cur >= cfg.max;
                        return (
                          <span
                            key={gk}
                            title={`${cfg.label}: ${cur} su ${cfg.max}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-bold tabular-nums ${
                              full
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : 'bg-[var(--ff-surface-2)] border-[var(--ff-border)] text-[var(--ff-link)]'
                            }`}
                          >
                            <span>{cfg.shortLabel}</span>
                            <span>{cur}/{cfg.max}</span>
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
              {rosterPlayers.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--ff-text-muted)] leading-relaxed">
                  Questa squadra non ha ancora calciatori. Vai nella sezione <strong className="text-[var(--ff-text)]">Mercato</strong> per acquistare giocatori svincolati o trasferirli qui.
                </div>
              ) : (
                <div className="p-2.5 sm:p-0 sm:divide-y sm:divide-sky-400/10 space-y-2 sm:space-y-0 max-h-[580px] overflow-y-auto">
                  {rosterPlayers.map((p) => {
                    const isStarter = draftStarters.includes(p.id);
                    const isBench = draftBench.includes(p.id);
                    const isCap = draftCaptain === p.id;
                    const isVice = draftViceCaptain === p.id;
                    const roleColor = FUTSAL_ROLE_COLORS[p.role];
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl sm:rounded-none border sm:border-0 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center gap-3 transition-colors ${
                          isStarter
                            ? 'bg-[#102850]/80 border-[#6554D9]/35 sm:bg-[var(--ff-surface-2)]0/[0.08]'
                            : isBench
                            ? 'bg-[#092230]/70 border-emerald-400/25 sm:bg-emerald-500/[0.05]'
                            : 'bg-[#081327]/70 border-[#6554D9]/12 sm:bg-transparent'
                        }`}
                      >
                        <PlayerAvatar
                          firstName={p.firstName}
                          lastName={p.lastName}
                          shirtNumber={p.shirtNumber}
                          role={p.role}
                          photoUrl={p.photoUrl}
                          accentColor={p.avatarAccent}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] sm:text-xs font-bold text-white truncate">
                            {p.firstName} {p.lastName}
                          </div>
                          <div className="flex items-center flex-wrap gap-1.5 mt-1">
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold text-white leading-none"
                              style={{ backgroundColor: roleColor }}
                            >
                              {p.role}
                              {p.secondaryRole ? `/${p.secondaryRole}` : ''}
                            </span>
                            <span className="text-[11px] text-[var(--ff-text-muted)] leading-none">
                              {isStarter ? 'Titolare' : isBench ? 'Panchina' : 'Fuori lista'}
                            </span>
                            {(p.stats.goals > 0 || p.stats.assists > 0) && (
                              <span className="text-[10px] font-mono text-[#9388F0] tabular-nums leading-none">
                                · {p.stats.goals}G {p.stats.assists}A
                              </span>
                            )}
                          </div>
                        </div>
                        {canEditLineup && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAssignToStarter(p.id)}
                              title="Titolare (5v5)"
                              className={`min-w-[34px] h-[34px] sm:min-w-[28px] sm:h-[28px] px-2 rounded-lg text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                                isStarter
                                  ? 'bg-[#D9F45B] text-[#19172D] shadow-xs'
                                  : 'bg-[#0D2144] text-[#9388F0] border border-[#6554D9]/20 hover:border-[#6554D9]/45'
                              }`}
                            >
                              5
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBench(p.id)}
                              title="Panchina"
                              className={`min-w-[34px] h-[34px] sm:min-w-[28px] sm:h-[28px] px-2 rounded-lg text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                                isBench
                                  ? 'bg-emerald-500 text-[#19172D]'
                                  : 'bg-[#0D2144] text-[#9388F0] border border-[#6554D9]/20 hover:border-emerald-400/45'
                              }`}
                            >
                              P
                            </button>
                            {(!customMode || customSettings.enableCaptain) && (
                              <button
                                type="button"
                                title="Nomina capitano"
                                onClick={() => {
                                  if (!isStarter) {
                                    setError('Il capitano deve essere uno dei 5 titolari in campo.');
                                    setTimeout(() => setError(''), 3000);
                                    return;
                                  }
                                  setDraftCaptain(isCap ? '' : p.id);
                                  if (draftViceCaptain === p.id && !isCap) setDraftViceCaptain('');
                                  setTacticsDirty(true);
                                }}
                                className={`w-[34px] h-[34px] sm:w-7 sm:h-7 flex items-center justify-center rounded-lg transition-all active:scale-95 cursor-pointer ${
                                  isCap
                                    ? 'bg-amber-400 text-[#19172D]'
                                    : 'bg-[#0D2144] border border-[#6554D9]/20 text-[var(--ff-text-muted)] hover:text-amber-300'
                                }`}
                              >
                                <Crown className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {customMode && customSettings.enableViceCaptain && (
                              <button
                                type="button"
                                title="Nomina vicecapitano"
                                onClick={() => {
                                  if (!isStarter) {
                                    setError('Il vicecapitano deve essere uno dei 5 titolari in campo.');
                                    setTimeout(() => setError(''), 3000);
                                    return;
                                  }
                                  if (isCap) {
                                    setError('Il capitano non può essere anche vicecapitano.');
                                    setTimeout(() => setError(''), 3000);
                                    return;
                                  }
                                  setDraftViceCaptain(isVice ? '' : p.id);
                                  setTacticsDirty(true);
                                }}
                                className={`w-[34px] h-[34px] sm:w-7 sm:h-7 flex items-center justify-center rounded-lg font-mono text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                                  isVice
                                    ? 'bg-[var(--ff-surface-2)]0 text-white'
                                    : 'bg-[#0D2144] border border-[#6554D9]/20 text-[var(--ff-text-muted)] hover:text-[#9388F0]'
                                }`}
                              >
                                V
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Team Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTeam ? 'Modifica club e maglietta' : 'Nuovo club di Calcio a 5'}
        subtitle="Personalizza stemma, colori RGB e scegli una maglietta storica o su misura."
        size="xl"
      >
        <form onSubmit={handleSaveTeamForm} className="space-y-5">
          {/* Live Club Identity + Jersey Header Preview */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
            <div className="flex items-center gap-4 min-w-0">
              <TeamCrest
                crestKey={crestMode === 'preset' ? form.crestKey : crestMode === 'url' ? form.crestKey : 'shield'}
                primaryColor={form.primaryColor}
                secondaryColor={form.secondaryColor}
                label={form.shortName || form.name || 'FC'}
                size="lg"
                previewDataUrl={crestMode === 'upload' ? uploadedPreview : undefined}
              />
              <div className="min-w-0">
                <div className="text-base font-display font-bold text-[var(--ff-text)] truncate">
                  {form.name || 'Anteprima club'}
                </div>
                <div className="text-xs text-[var(--ff-text-muted)] font-mono mt-0.5">
                  Club: {form.primaryColor} · {form.secondaryColor}
                </div>
                <div className="text-[11px] text-[var(--ff-link)] font-semibold mt-1">
                  Maglia: {kitForm.templateId === 'custom' ? 'Personalizzata RGB' : kitForm.templateId.toUpperCase()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModalTab(modalTab === 'identity' ? 'kit' : 'identity')}
              title="Passa alla modifica della maglietta"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white border border-[var(--ff-border)] hover:border-[#6554D9] shadow-xs cursor-pointer transition-colors"
            >
              <TeamJersey
                kit={kitForm}
                size="sm"
                view="front"
                clubLabel={form.shortName || form.name || 'FC'}
                crestDataUrl={crestMode === 'upload' ? uploadedPreview : undefined}
              />
              <div className="text-left hidden sm:block">
                <div className="text-[11px] font-bold text-[var(--ff-text)]">
                  {modalTab === 'kit' ? 'Modifica stemma' : 'Modifica maglia'}
                </div>
                <div className="text-[10px] text-[var(--ff-text-muted)]">
                  Template storici & RGB
                </div>
              </div>
            </button>
          </div>

          {/* Modal Section Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setModalTab('identity')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                modalTab === 'identity'
                  ? 'bg-[#6554D9] text-white shadow-xs'
                  : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Identità, Stemma e Colori
            </button>
            <button
              type="button"
              onClick={() => setModalTab('kit')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                modalTab === 'kit'
                  ? 'bg-[#6554D9] text-white shadow-xs'
                  : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              <Shirt className="w-3.5 h-3.5" />
              Maglietta (Storiche & RGB)
            </button>
          </div>

          {modalTab === 'identity' ? (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Nome squadra *</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Es. Blue Sharks C5"
                    className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Sigla (2–5)</label>
                  <input
                    type="text"
                    maxLength={5}
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value.toUpperCase() })}
                    placeholder="BSH"
                    className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm font-mono text-[var(--ff-text)] uppercase focus:outline-none focus:border-[#6554D9]"
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[var(--ff-text)]">Stemma o immagine squadra</label>
                  <div className="flex items-center gap-1 p-1 bg-white border border-[var(--ff-border)] rounded-lg">
                    {([
                      ['preset', 'Stemma SVG'],
                      ['upload', 'Carica PNG/JPG'],
                      ['url', 'URL'],
                    ] as const).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setCrestMode(m);
                          setUploadError('');
                          if (m === 'preset' && !CREST_PRESETS.some((p) => p.key === form.crestKey)) {
                            setForm({ ...form, crestKey: 'shield' });
                          }
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          crestMode === m ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {crestMode === 'preset' && (
                  <select
                    value={CREST_PRESETS.some((p) => p.key === form.crestKey) ? form.crestKey : 'shield'}
                    onChange={(e) => setForm({ ...form, crestKey: e.target.value })}
                    className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                  >
                    {CREST_PRESETS.map((p) => (
                      <option key={p.key} value={p.key}>{p.label}</option>
                    ))}
                  </select>
                )}

                {crestMode === 'upload' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? 'Elaborazione...' : uploadedPreview ? 'Cambia immagine' : 'Scegli PNG o JPG'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                          onChange={handleImageSelect}
                          className="sr-only"
                        />
                      </label>
                      {uploadedPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setUploadedPreview('');
                            setCrestMode('preset');
                            setForm({ ...form, crestKey: 'shield' });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--ff-border)] bg-white text-xs text-[var(--ff-text-muted)] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Rimuovi
                        </button>
                      )}
                      <span className="text-[11px] text-[var(--ff-text-muted)]">
                        Ridimensionata e salvata online per tutti i membri della lega.
                      </span>
                    </div>
                    {uploadError && (
                      <p className="text-xs text-red-600">{uploadError}</p>
                    )}
                  </div>
                )}

                {crestMode === 'url' && (
                  <input
                    type="url"
                    placeholder="https://esempio.it/stemma.png"
                    value={form.crestKey.startsWith('upload:') || CREST_PRESETS.some((p) => p.key === form.crestKey) ? '' : form.crestKey}
                    onChange={(e) => setForm({ ...form, crestKey: e.target.value })}
                    className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-xs text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                  />
                )}
              </div>

              {!editingTeam && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--ff-text)] mb-1.5">Modulo iniziale</label>
                  <select
                    value={form.formation}
                    onChange={(e) => setForm({ ...form, formation: e.target.value as FutsalFormation })}
                    className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3.5 py-2.5 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                  >
                    {FORMATION_ORDER.map((key) => {
                      const label = key === 'custom' ? 'Personalizzato (Custom)' : FORMATION_TEMPLATES[key].label;
                      return (
                        <option key={key} value={key}>{label}</option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <RgbColorPicker
                  label="Colore primario (RGB)"
                  value={form.primaryColor}
                  onChange={(hex) => setForm({ ...form, primaryColor: hex })}
                />
                <RgbColorPicker
                  label="Colore secondario (RGB)"
                  value={form.secondaryColor}
                  onChange={(hex) => setForm({ ...form, secondaryColor: hex })}
                />
              </div>
            </div>
          ) : (
            <TeamKitEditor
              kit={kitForm}
              onChange={setKitForm}
              clubName={form.shortName || form.name || 'CLUB'}
              clubPrimaryColor={form.primaryColor}
              clubSecondaryColor={form.secondaryColor}
              crestDataUrl={crestMode === 'upload' ? uploadedPreview : undefined}
            />
          )}

          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--ff-border)]">
            <div>
              {modalTab === 'identity' && (
                <button
                  type="button"
                  onClick={() => setModalTab('kit')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ff-link)] hover:text-[var(--ff-link)] cursor-pointer"
                >
                  <Shirt className="w-3.5 h-3.5" />
                  Scegli o crea la maglietta →
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Salvataggio...' : editingTeam ? 'Salva modifiche' : 'Crea squadra'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
