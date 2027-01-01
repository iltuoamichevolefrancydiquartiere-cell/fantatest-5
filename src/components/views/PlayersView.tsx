import { useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Sparkles,
  LayoutGrid,
  List,
  Upload,
  X,
  RotateCcw,
  Building2,
} from 'lucide-react';
import {
  EMPTY_PLAYER_STATS,
  FUTSAL_ROLE_COLORS,
  FUTSAL_ROLE_LABELS,
  FutsalRole,
  isCustomLeague,
  League,
  Player,
  PlayerAttributes,
  SECONDARY_ROLE_LABELS,
  SecondaryRole,
  Team,
} from '../../types/futsal';
import {
  createInventedPlayersBatch,
  createPlayer,
  deletePlayer,
  updatePlayer,
} from '../../lib/futsalService';
import {
  exportCroppedPortraitDataUrl,
  loadPlayerPortraitFile,
  PortraitCropOptions,
} from '../../lib/imageUtils';
import { usePlayerAvatars } from '../../context/CrestContext';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { PlayerCard } from '../ui/PlayerCard';
import { RgbColorPicker } from '../ui/RgbColorPicker';
import { Modal } from '../ui/Modal';

interface PlayersViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  isAdmin: boolean;
}

const DEFAULT_ATTRS: PlayerAttributes = {
  pace: 74,
  shooting: 72,
  passing: 73,
  dribbling: 75,
  defending: 64,
  stamina: 78,
};

const DEFAULT_CROP: PortraitCropOptions = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

export function PlayersView({ user, league, teams, players, isAdmin }: PlayersViewProps) {
  const playerAvatars = usePlayerAvatars();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | FutsalRole>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'goals' | 'assists' | 'saves'>('name');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'clubs'>('cards');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Player | null>(null);
  const [selected, setSelected] = useState<Player | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Portrait import & framing state
  const [portraitMode, setPortraitMode] = useState<'initials' | 'upload' | 'url'>('initials');
  const [rawUploadUrl, setRawUploadUrl] = useState('');
  const [rawHasAlpha, setRawHasAlpha] = useState(false);
  const [rawSize, setRawSize] = useState<{ width: number; height: number } | null>(null);
  const [cropDirty, setCropDirty] = useState(false);
  const [crop, setCrop] = useState<PortraitCropOptions>({ ...DEFAULT_CROP });
  const [uploadError, setUploadError] = useState('');
  const [loadingImage, setLoadingImage] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    age: 24,
    role: FutsalRole.LAT,
    secondaryRole: '' as SecondaryRole,
    nationality: 'Italia',
    clubName: 'Svincolato',
    teamId: '',
    value: 20,
    overall: 76,
    shirtNumber: 10,
    photoUrl: '',
    avatarAccent: '#6554D9',
    attributes: { ...DEFAULT_ATTRS },
  });

  const customMode = isCustomLeague(league);

  const uniqueClubs = useMemo(
    () =>
      Array.from(new Set(players.map((p) => (p.clubName || 'Svincolato').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [players],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => {
        if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
        if (teamFilter === 'FREE' && p.teamId !== '') return false;
        if (teamFilter !== 'ALL' && teamFilter !== 'FREE' && p.teamId !== teamFilter) return false;
        if (customMode && clubFilter !== 'ALL' && (p.clubName || 'Svincolato').trim() !== clubFilter) return false;
        if (!q) return true;
        return `${p.firstName} ${p.lastName} ${p.clubName} ${p.nationality}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'goals') return b.stats.goals - a.stats.goals;
        if (sortBy === 'assists') return b.stats.assists - a.stats.assists;
        if (sortBy === 'saves') return b.stats.saves - a.stats.saves;
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'it');
      });
  }, [players, search, roleFilter, teamFilter, clubFilter, customMode, sortBy]);

  const groupedByClub = useMemo(() => {
    const map = new Map<string, Player[]>();
    for (const p of filtered) {
      const club = (p.clubName || 'Svincolato').trim() || 'Svincolato';
      const arr = map.get(club);
      if (arr) arr.push(p);
      else map.set(club, [p]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] shadow-xs text-center text-sm text-[var(--ff-text-muted)]">
        Seleziona o crea una lega per gestire i calciatori di Calcio a 5.
      </div>
    );
  }

  const resetPortraitState = () => {
    setRawUploadUrl('');
    setRawHasAlpha(false);
    setRawSize(null);
    setCropDirty(false);
    setCrop({ ...DEFAULT_CROP });
    setUploadError('');
  };

  const openCreate = () => {
    setEditing(null);
    setPortraitMode('initials');
    resetPortraitState();
    setForm({
      firstName: '',
      lastName: '',
      age: 24,
      role: FutsalRole.LAT,
      secondaryRole: '' as SecondaryRole,
      nationality: 'Italia',
      clubName: '',
      teamId: '',
      value: 1,
      overall: 75,
      shirtNumber: 10,
      photoUrl: '',
      avatarAccent: '#6554D9',
      attributes: { ...DEFAULT_ATTRS },
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (player: Player) => {
    setEditing(player);
    resetPortraitState();
    if (player.photoUrl.startsWith('upload:')) {
      setPortraitMode('upload');
      const existing = playerAvatars[player.id] || '';
      setRawUploadUrl(existing);
      setRawHasAlpha(existing.startsWith('data:image/png;base64,'));
      if (existing) {
        const probe = new Image();
        probe.onload = () => setRawSize({ width: probe.naturalWidth || probe.width, height: probe.naturalHeight || probe.height });
        probe.src = existing;
      }
    } else if (player.photoUrl) {
      setPortraitMode('url');
    } else {
      setPortraitMode('initials');
    }
    setForm({
      firstName: player.firstName,
      lastName: player.lastName,
      age: player.age,
      role: player.role,
      secondaryRole: (player.secondaryRole || '') as SecondaryRole,
      nationality: player.nationality,
      clubName: player.clubName,
      teamId: player.teamId,
      value: player.value,
      overall: player.overall,
      shirtNumber: player.shirtNumber,
      photoUrl: player.photoUrl,
      avatarAccent: player.avatarAccent,
      attributes: { ...player.attributes },
    });
    setError('');
    setModalOpen(true);
  };

  const handlePortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLoadingImage(true);
    setUploadError('');
    try {
      const { dataUrl, hasAlpha, width, height } = await loadPlayerPortraitFile(file);
      setRawUploadUrl(dataUrl);
      setRawHasAlpha(hasAlpha);
      setRawSize({ width, height });
      setCrop({ ...DEFAULT_CROP });
      setCropDirty(true);
      setPortraitMode('upload');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Impossibile caricare il volto.');
    } finally {
      setLoadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setUploadError('');
    try {
      let uploadedAvatarDataUrl: string | null | undefined;
      let removeUploadedAvatar = false;
      let nextPhotoUrl = form.photoUrl;

      if (portraitMode === 'upload') {
        if (rawUploadUrl && (cropDirty || !editing?.photoUrl.startsWith('upload:'))) {
          uploadedAvatarDataUrl = await exportCroppedPortraitDataUrl(rawUploadUrl, rawHasAlpha, crop);
          nextPhotoUrl = editing ? `upload:${editing.id}` : '';
        } else if (!rawUploadUrl) {
          nextPhotoUrl = '';
          if (editing?.photoUrl.startsWith('upload:')) {
            removeUploadedAvatar = true;
          }
        }
      } else if (portraitMode === 'url') {
        if (editing?.photoUrl.startsWith('upload:')) {
          removeUploadedAvatar = true;
        }
        if (nextPhotoUrl.startsWith('upload:')) {
          nextPhotoUrl = '';
        }
      } else {
        nextPhotoUrl = '';
        if (editing?.photoUrl.startsWith('upload:')) {
          removeUploadedAvatar = true;
        }
      }

      const payload = {
        ...form,
        photoUrl: nextPhotoUrl,
        clubName: form.clubName.trim() || 'Svincolato',
        stats: editing ? editing.stats : EMPTY_PLAYER_STATS,
        uploadedAvatarDataUrl,
        removeUploadedAvatar,
        updatedBy: user.uid,
      };
      if (editing) {
        await updatePlayer(league.id, editing.id, payload, isAdmin);
        setFeedback('Calciatore aggiornato.');
      } else {
        await createPlayer(league.id, user.uid, payload);
        setFeedback('Nuovo calciatore creato.');
      }
      setModalOpen(false);
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Player) => {
    const ownerTeam = teams.find((t) => t.id === p.teamId);
    try {
      await deletePlayer(league.id, p, ownerTeam);
      if (selected?.id === p.id) setSelected(null);
      setFeedback('Calciatore eliminato.');
      setTimeout(() => setFeedback(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile eliminare questo calciatore.');
    }
  };

  const handleAddInventedPack = async () => {
    setSaving(true);
    setError('');
    try {
      const count = await createInventedPlayersBatch(league.id, user.uid);
      setFeedback(`Aggiunti ${count} calciatori di fantasia inventati (modificabili o eliminabili liberamente).`);
      setTimeout(() => setFeedback(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la creazione.');
    } finally {
      setSaving(false);
    }
  };

  const previewTeam = editing ? teams.find((t) => t.id === editing.teamId) ?? null : null;
  const previewPhotoUrl =
    portraitMode === 'url' ? form.photoUrl : portraitMode === 'upload' ? form.photoUrl : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Archivio calciatori</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-1">
            Crea card personalizzate con volto importato e ruoli esclusivi del Calcio a 5.
          </p>
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleAddInventedPack}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-[var(--ff-text)] text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[var(--ff-link)]" />
              Aggiungi 8 giocatori di prova inventati
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuovo calciatore
            </button>
          </div>
        ) : (
          <span className="px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-medium text-[var(--ff-text-muted)]">
            Sola lettura · Modifiche riservate al creatore della lega
          </span>
        )}
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 font-medium">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-[var(--ff-border)] rounded-xl p-4 shadow-xs">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-[var(--ff-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca per nome, club o nazionalità..."
            className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg pl-9 pr-3 py-2 text-sm text-[var(--ff-text)] placeholder:text-[#7894BF] focus:outline-none focus:border-[#6554D9] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg overflow-x-auto">
          {(['ALL', FutsalRole.POR, FutsalRole.ULT, FutsalRole.LAT, FutsalRole.PIV, FutsalRole.UNI] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                roleFilter === r ? 'bg-[#6554D9] text-white shadow-xs' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              {r === 'ALL' ? 'Tutti' : r}
            </button>
          ))}
        </div>

        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs text-[var(--ff-text)] font-medium focus:outline-none focus:border-[#6554D9] focus:bg-white"
        >
          <option value="ALL">Tutte le squadre</option>
          <option value="FREE">Solo svincolati</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>

        {customMode && (
          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs text-[var(--ff-text)] font-medium focus:outline-none focus:border-[#6554D9] focus:bg-white"
          >
            <option value="ALL">Tutti i club ({uniqueClubs.length})</option>
            {uniqueClubs.map((club) => (
              <option key={club} value={club}>{club}</option>
            ))}
          </select>
        )}

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-xs text-[var(--ff-text)] font-medium focus:outline-none focus:border-[#6554D9] focus:bg-white"
        >
          <option value="name">Ordina: Nome (A–Z)</option>
          <option value="goals">Ordina: Gol</option>
          <option value="assists">Ordina: Assist</option>
          <option value="saves">Ordina: Parate</option>
        </select>

        {/* View Toggle: Collectible Cards vs Table vs Clubs (CUSTOM) */}
        <div className="flex items-center gap-1 p-1 bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            aria-label="Vista card"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'cards' ? 'bg-[#6554D9] text-white shadow-xs' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Card
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-label="Vista tabella"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'table' ? 'bg-[#6554D9] text-white shadow-xs' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Tabella
          </button>
          {customMode && (
            <button
              type="button"
              onClick={() => setViewMode('clubs')}
              aria-label="Listone per club"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'clubs' ? 'bg-[#6554D9] text-white shadow-xs' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Per club
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[var(--ff-border)] rounded-xl p-10 text-center shadow-xs">
          <p className="text-sm text-[var(--ff-text-muted)] mb-4">
            {players.length === 0
              ? 'Nessun calciatore ancora creato in questa lega. Aggiungili manualmente oppure usa il pacchetto opzionale di giocatori inventati.'
              : 'Nessun calciatore corrisponde ai filtri selezionati.'}
          </p>
          {players.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Crea primo calciatore
            </button>
          )}
        </div>
      ) : viewMode === 'cards' ? (
        /* Collectible Shield Cards Showcase */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-5">
          {filtered.map((p) => {
            const fantasyTeam = teams.find((t) => t.id === p.teamId) ?? null;
            const canEdit = isAdmin;
            return (
              <div
                key={p.id}
                className="relative flex flex-col items-center p-3 rounded-2xl bg-white border border-[var(--ff-border)] hover:border-[#6554D9] shadow-xs hover:shadow-md transition-all"
              >
                <PlayerCard
                  firstName={p.firstName}
                  lastName={p.lastName}
                  role={p.role}
                  secondaryRole={customMode ? p.secondaryRole : undefined}
                  overall={p.overall}
                  shirtNumber={p.shirtNumber}
                  value={p.value}
                  photoUrl={p.photoUrl}
                  accentColor={p.avatarAccent}
                  team={fantasyTeam}
                  size="sm"
                  onClick={() => setSelected(p)}
                />
                <div className="w-full mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--ff-text-muted)] font-medium truncate">
                    {fantasyTeam ? fantasyTeam.name : 'Svincolato'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-mono font-semibold text-[var(--ff-text)] tabular-nums" title="Gol">
                      {p.stats.goals}G
                    </span>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Modifica ${p.firstName} ${p.lastName}`}
                          className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--ff-text-muted)] hover:text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label={`Elimina ${p.firstName} ${p.lastName}`}
                          className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--ff-text-muted)] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : customMode && viewMode === 'clubs' ? (
        /* CUSTOM Listone Grouped Strictly by Club Name */
        <div className="space-y-5">
          {groupedByClub.map(([clubName, clubPlayers]) => (
            <section
              key={clubName}
              className="bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden shadow-xs"
            >
              <div className="px-5 py-3.5 bg-[var(--ff-surface-2)] border-b border-[var(--ff-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[var(--ff-link)]" />
                  <h3 className="font-display font-bold text-base text-[var(--ff-text)]">{clubName}</h3>
                </div>
                <span className="font-mono text-xs font-semibold text-[var(--ff-text-muted)] tabular-nums">
                  {clubPlayers.length} gioc.
                </span>
              </div>
              <div className="divide-y divide-[var(--ff-border)]">
                {clubPlayers.map((p) => {
                  const fantasyTeam = teams.find((t) => t.id === p.teamId);
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelected(p)}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[var(--ff-surface-2)] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          firstName={p.firstName}
                          lastName={p.lastName}
                          shirtNumber={p.shirtNumber}
                          role={p.role}
                          photoUrl={p.photoUrl}
                          accentColor={p.avatarAccent}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--ff-text)] truncate">
                            {p.firstName} {p.lastName}
                          </div>
                          <div className="text-[11px] text-[var(--ff-text-muted)] flex items-center gap-1.5 flex-wrap">
                            <span
                              className="inline-flex px-1.5 py-0.5 rounded font-mono text-[10px] font-bold text-white"
                              style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                            >
                              {p.role}
                              {p.secondaryRole ? `/${p.secondaryRole}` : ''}
                            </span>
                            <span>{fantasyTeam ? fantasyTeam.name : 'Svincolato'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 text-right">
                        <div className="text-[11px] text-[var(--ff-text-muted)] font-mono tabular-nums">
                          {p.stats.goals}G · {p.stats.assists}A · {p.stats.saves}P
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white border border-[var(--ff-border)] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)] bg-[var(--ff-surface-2)] border-b border-[var(--ff-border)]">
                  <th className="py-3 pl-5 pr-2 text-left">Calciatore</th>
                  <th className="py-3 px-2 text-left">Ruolo</th>
                  <th className="py-3 px-2 text-left">Squadra Lega</th>
                  <th className="py-3 px-2 text-right">Gol</th>
                  <th className="py-3 px-2 text-right">Ass.</th>
                  <th className="py-3 px-2 text-right">Par.</th>
                  <th className="py-3 pl-2 pr-5 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ff-border)]">
                {filtered.map((p) => {
                  const fantasyTeam = teams.find((t) => t.id === p.teamId);
                  const canEdit = isAdmin;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSelected(p)}
                      className="hover:bg-[var(--ff-surface-2)] transition-colors cursor-pointer"
                    >
                      <td className="py-3 pl-5 pr-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            firstName={p.firstName}
                            lastName={p.lastName}
                            shirtNumber={p.shirtNumber}
                            role={p.role}
                            photoUrl={p.photoUrl}
                            accentColor={p.avatarAccent}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--ff-text)] truncate">
                              {p.firstName} {p.lastName}
                            </div>
                            <div className="text-xs text-[var(--ff-text-muted)] truncate">
                              {p.age} anni · {p.nationality} · {p.clubName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className="inline-flex px-2 py-0.5 rounded font-mono text-[11px] font-bold text-white"
                          style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                        >
                          {p.role}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-xs text-[var(--ff-text-muted)] font-medium">
                        {fantasyTeam ? fantasyTeam.name : 'Svincolato'}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs font-semibold text-[var(--ff-text)] tabular-nums">
                        {p.stats.goals}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs text-[var(--ff-text-muted)] tabular-nums">
                        {p.stats.assists}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs font-semibold text-amber-600 tabular-nums">
                        {p.stats.saves}
                      </td>
                      <td
                        className="py-3 pl-2 pr-5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canEdit && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              aria-label="Modifica calciatore"
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ff-text-muted)] hover:text-[var(--ff-link)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              aria-label="Elimina calciatore"
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ff-text-muted)] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Player Detail Modal with Collectible Shield Card */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.firstName} ${selected.lastName}` : ''}
        subtitle={
          selected
            ? `${FUTSAL_ROLE_LABELS[selected.role]} · #${selected.shirtNumber} · ${selected.nationality} · ${selected.age} anni`
            : ''
        }
        size="lg"
      >
        {selected && (
          <div className="grid md:grid-cols-[240px_1fr] gap-6 items-start">
            <div className="flex flex-col items-center">
              <PlayerCard
                firstName={selected.firstName}
                lastName={selected.lastName}
                role={selected.role}
                overall={selected.overall}
                shirtNumber={selected.shirtNumber}
                value={selected.value}
                photoUrl={selected.photoUrl}
                accentColor={selected.avatarAccent}
                team={teams.find((t) => t.id === selected.teamId) ?? null}
                size="md"
              />
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    openEdit(target);
                  }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[var(--ff-border)] text-xs font-semibold text-[var(--ff-text)] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Modifica card e volto
                </button>
              )}
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="text-[11px] text-[var(--ff-text-muted)]">FantaPunti</div>
                  <div className="font-display font-bold text-xl text-emerald-700 tabular-nums">{selected.stats.fantasyPoints}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--ff-surface-2)] border border-[var(--ff-border)]">
                  <div className="text-[11px] text-[var(--ff-text-muted)]">Base d&apos;asta</div>
                  <div className="font-display font-bold text-xl text-[var(--ff-link)] tabular-nums">1 cr</div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--ff-border)] grid grid-cols-4 gap-3 text-center text-xs">
                <div><div className="text-[var(--ff-text-muted)]">Presenze</div><div className="font-mono font-bold text-[var(--ff-text)] text-base tabular-nums">{selected.stats.matches}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Gol</div><div className="font-mono font-bold text-[var(--ff-text)] text-base tabular-nums">{selected.stats.goals}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Assist</div><div className="font-mono font-bold text-[var(--ff-text)] text-base tabular-nums">{selected.stats.assists}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Parate</div><div className="font-mono font-bold text-amber-600 text-base tabular-nums">{selected.stats.saves}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Clean Sheet</div><div className="font-mono font-bold text-emerald-700 text-base tabular-nums">{selected.stats.cleanSheets}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Gialli</div><div className="font-mono font-bold text-amber-700 text-base tabular-nums">{selected.stats.yellowCards}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">Rossi</div><div className="font-mono font-bold text-red-600 text-base tabular-nums">{selected.stats.redCards}</div></div>
                <div><div className="text-[var(--ff-text-muted)]">MVP</div><div className="font-mono font-bold text-[var(--ff-link)] text-base tabular-nums">{selected.stats.mvps}</div></div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Player Modal with Live Shield Card & Face Importer */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifica calciatore' : 'Nuovo calciatore Futsal'}
        subtitle="Importa il volto in PNG, JPG o WebP, inquadralo nella card e scegli il colore RGB."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Live Collectible Card Preview + Portrait Importer */}
          <div className="grid md:grid-cols-[240px_1fr] gap-6 p-4 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] items-center">
            <div className="flex justify-center">
              <PlayerCard
                firstName={form.firstName}
                lastName={form.lastName}
                role={form.role}
                secondaryRole={customMode ? form.secondaryRole || undefined : undefined}
                overall={form.overall}
                shirtNumber={form.shirtNumber}
                value={form.value}
                photoUrl={previewPhotoUrl}
                accentColor={form.avatarAccent}
                team={previewTeam}
                size="md"
                previewDataUrl={portraitMode === 'upload' && rawUploadUrl ? rawUploadUrl : undefined}
                previewCrop={portraitMode === 'upload' && rawUploadUrl ? crop : undefined}
                previewNaturalSize={portraitMode === 'upload' ? rawSize : null}
                showCropGuide={portraitMode === 'upload' && Boolean(rawUploadUrl)}
                onPreviewCropChange={(next) => {
                  setCrop(next);
                  setCropDirty(true);
                }}
              />
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-[var(--ff-text)] mb-2">Immagine volto nella card</div>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white border border-[var(--ff-border)] rounded-lg">
                  {([
                    { key: 'initials' as const, label: 'Iniziali' },
                    { key: 'upload' as const, label: 'Carica volto' },
                    { key: 'url' as const, label: 'URL' },
                  ]).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setPortraitMode(tab.key);
                        setUploadError('');
                      }}
                      className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        portraitMode === tab.key
                          ? 'bg-[#6554D9] text-white shadow-xs'
                          : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {portraitMode === 'upload' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      {loadingImage ? 'Caricamento...' : rawUploadUrl ? 'Cambia foto volto' : 'Seleziona PNG / JPG / WebP'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                        onChange={handlePortraitFile}
                        className="sr-only"
                      />
                    </label>
                    {rawUploadUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawUploadUrl('');
                          setCropDirty(false);
                          setCrop({ ...DEFAULT_CROP });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-red-50 border border-[var(--ff-border)] hover:border-red-200 text-xs text-[var(--ff-text-muted)] hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Rimuovi
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-[var(--ff-text-muted)] leading-relaxed">
                    Suggerimento: usa un primo piano o un PNG scontornato del volto. Viene ridimensionato e salvato online automaticamente per tutta la lega.
                  </p>

                  {uploadError && (
                    <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {uploadError}
                    </div>
                  )}

                  {rawUploadUrl && (
                    <div className="space-y-2.5 pt-2 border-t border-[var(--ff-border)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--ff-text)]">
                          Inquadratura (trascina il volto o usa X / Y)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCrop({ ...DEFAULT_CROP });
                            setCropDirty(true);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--ff-link)] hover:text-[var(--ff-link)] font-semibold cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Centra
                        </button>
                      </div>

                      <div>
                        <div className="flex justify-between items-center text-[11px] mb-1">
                          <span className="text-[var(--ff-text-muted)]">Zoom</span>
                          <div className="flex items-center gap-2">
                            {crop.zoom <= 1.01 && rawSize && Math.abs(rawSize.width - rawSize.height) / Math.max(rawSize.width, rawSize.height) < 0.08 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCrop({ ...crop, zoom: 1.35 });
                                  setCropDirty(true);
                                }}
                                className="text-[10px] text-[var(--ff-link)] hover:text-[var(--ff-link)] underline font-medium cursor-pointer"
                              >
                                Sblocca X/Y (1.35×)
                              </button>
                            )}
                            <span className="font-mono font-semibold text-[var(--ff-text)] tabular-nums">{crop.zoom.toFixed(2)}×</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={3}
                          step={0.05}
                          value={crop.zoom}
                          onChange={(e) => {
                            setCrop({ ...crop, zoom: Number(e.target.value) });
                            setCropDirty(true);
                          }}
                          className="w-full accent-[#D9F45B]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[var(--ff-text-muted)]">Sposta X (sx ↔ dx)</span>
                            <span className="font-mono font-semibold text-[var(--ff-text)] tabular-nums">
                              {crop.offsetX > 0 ? `+${crop.offsetX}` : crop.offsetX}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={crop.offsetX}
                            onChange={(e) => {
                              setCrop({ ...crop, offsetX: Number(e.target.value) });
                              setCropDirty(true);
                            }}
                            className="w-full accent-[#D9F45B]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[var(--ff-text-muted)]">Sposta Y (su ↔ giù)</span>
                            <span className="font-mono font-semibold text-[var(--ff-text)] tabular-nums">
                              {crop.offsetY > 0 ? `+${crop.offsetY}` : crop.offsetY}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            step={1}
                            value={crop.offsetY}
                            onChange={(e) => {
                              setCrop({ ...crop, offsetY: Number(e.target.value) });
                              setCropDirty(true);
                            }}
                            className="w-full accent-[#D9F45B]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {portraitMode === 'url' && (
                <div>
                  <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">URL immagine esterna</label>
                  <input
                    type="url"
                    maxLength={300}
                    placeholder="https://..."
                    value={form.photoUrl.startsWith('upload:') ? '' : form.photoUrl}
                    onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
                    className="w-full bg-white border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9]"
                  />
                </div>
              )}

              {portraitMode === 'initials' && (
                <p className="text-xs text-[var(--ff-text-muted)] leading-relaxed">
                  Verrà mostrato un ritratto stilizzato con le iniziali e il numero di maglia sul fondo raggiato della card. Passa a <span className="text-[var(--ff-text)] font-semibold">Carica volto</span> per importare una foto reale o una caricatura PNG/JPG.
                </p>
              )}

              <RgbColorPicker
                label="Colore card (RGB)"
                value={form.avatarAccent}
                onChange={(hex) => setForm({ ...form, avatarAccent: hex })}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Nome *</label>
              <input
                type="text"
                required
                maxLength={50}
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Cognome *</label>
              <input
                type="text"
                required
                maxLength={50}
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Ruolo Calcio a 5 *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as FutsalRole })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] focus:bg-white"
              >
                {Object.values(FutsalRole).map((r) => (
                  <option key={r} value={r}>{r} — {FUTSAL_ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            {customMode && (
              <div>
                <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Secondo ruolo (opzionale)</label>
                <select
                  value={form.secondaryRole}
                  onChange={(e) => setForm({ ...form, secondaryRole: e.target.value as SecondaryRole })}
                  className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] focus:bg-white"
                >
                  <option value="">Nessuno</option>
                  {(['CEN', FutsalRole.LAT, FutsalRole.ULT, FutsalRole.PIV, FutsalRole.UNI, FutsalRole.POR] as const).map((sr) => (
                    <option key={sr} value={sr}>
                      {sr} — {SECONDARY_ROLE_LABELS[sr]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Età (14–60)</label>
              <input
                type="number"
                min={14}
                max={60}
                value={form.age}
                onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Nazionalità</label>
              <input
                type="text"
                required
                maxLength={50}
                value={form.nationality}
                onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Club di origine (inventato)</label>
              <input
                type="text"
                maxLength={60}
                placeholder="Es. Atletico Arena"
                value={form.clubName}
                onChange={(e) => setForm({ ...form, clubName: e.target.value })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] placeholder:text-[#7894BF] focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ff-text-muted)] mb-1.5">Numero maglia (1–99)</label>
              <input
                type="number"
                min={1}
                max={99}
                value={form.shirtNumber}
                onChange={(e) => setForm({ ...form, shirtNumber: Number(e.target.value) })}
                className="w-full bg-[var(--ff-surface-2)] border border-[var(--ff-border)] rounded-lg px-3 py-2 text-sm text-[var(--ff-text)] font-mono tabular-nums focus:outline-none focus:border-[#6554D9] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ff-border)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] hover:bg-[var(--ff-surface-2)] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving || loadingImage}
              className="px-5 py-2 rounded-lg bg-[#6554D9] hover:bg-[#302B68] disabled:opacity-60 text-white text-sm font-semibold shadow-xs cursor-pointer"
            >
              {saving ? 'Salvataggio...' : editing ? 'Salva modifiche' : 'Crea calciatore'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
