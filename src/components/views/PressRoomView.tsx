import { useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  HeartPulse,
  Newspaper,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  DATA_SOURCE_LABELS,
  FUTSAL_ROLE_COLORS,
  INJURY_STATUS_LABELS,
  League,
  LeagueNotification,
  Match,
  Player,
  Team,
} from '../../types/futsal';
import { PlayerAvatar } from '../ui/PlayerAvatar';

interface PressRoomViewProps {
  user: FirebaseUser;
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
  notifications: LeagueNotification[];
}

export function PressRoomView({
  user,
  league,
  teams,
  players,
  matches,
  notifications,
}: PressRoomViewProps) {
  const [scope, setScope] = useState<'MINE' | 'ALL'>('MINE');

  const myTeamIds = useMemo(
    () =>
      new Set(
        teams
          .filter((t) => t.ownerId === user.uid || (t.coCoachUids ?? []).includes(user.uid))
          .map((t) => t.id),
      ),
    [teams, user.uid],
  );

  const visiblePlayers = useMemo(() => {
    if (scope === 'MINE' && myTeamIds.size > 0) {
      return players.filter((p) => myTeamIds.has(p.teamId));
    }
    return players;
  }, [players, scope, myTeamIds]);

  const goalLeaders = useMemo(
    () =>
      [...visiblePlayers]
        .sort((a, b) => b.stats.goals - a.stats.goals || b.overall - a.overall)
        .slice(0, 6),
    [visiblePlayers],
  );

  const assistLeaders = useMemo(
    () =>
      [...visiblePlayers]
        .sort((a, b) => b.stats.assists - a.stats.assists || b.overall - a.overall)
        .slice(0, 6),
    [visiblePlayers],
  );

  const injuryBulletins = useMemo(
    () => visiblePlayers.filter((p) => Boolean(p.injury)),
    [visiblePlayers],
  );

  const recentMatches = useMemo(
    () =>
      [...matches]
        .filter((m) => m.status === 'played')
        .sort((a, b) => b.matchday - a.matchday)
        .slice(0, 5),
    [matches],
  );

  const sourceMeta = DATA_SOURCE_LABELS[league?.dataSource ?? 'manual'];

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-[var(--ff-border)] text-center text-sm text-[var(--ff-text-muted)]">
        Seleziona o crea una lega CUSTOM per accedere alla Sala Stampa.
      </div>
    );
  }

  return (
    <div className="space-y-6 anim-slide-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[var(--ff-link)] mb-1">
            <Newspaper className="w-3.5 h-3.5" />
            Sala Stampa Futsal · CUSTOM
          </div>
          <h2 className="font-display font-bold text-2xl text-[var(--ff-text)]">Sala Stampa</h2>
          <p className="text-sm text-[var(--ff-text-muted)] mt-0.5">
            Analisi reali di gol, assist, prestazioni e bollettini medici basate sui dati della lega.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[var(--ff-border)] rounded-xl shadow-xs">
          <button
            type="button"
            onClick={() => setScope('MINE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              scope === 'MINE' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
            }`}
          >
            I miei giocatori
          </button>
          <button
            type="button"
            onClick={() => setScope('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              scope === 'ALL' ? 'bg-[#6554D9] text-white' : 'text-[var(--ff-text-muted)] hover:text-[var(--ff-text)]'
            }`}
          >
            Tutta la lega
          </button>
        </div>
      </div>

      {/* Transparent Data Source Info */}
      <div className="rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] px-4 py-3 text-xs text-[var(--ff-text-muted)] flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--ff-link)] shrink-0" />
          <span>
            <strong>Fonte dati attiva:</strong> {sourceMeta.label} — nessun dato esterno inventato.
          </span>
        </span>
        <span className="text-[var(--ff-text-muted)]">
          Giocatori analizzati: <strong className="text-[var(--ff-text)]">{visiblePlayers.length}</strong>
        </span>
      </div>

      {/* Injury Bulletins Highlight */}
      {injuryBulletins.length > 0 && (
        <section className="rounded-2xl bg-red-50/70 border border-red-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-red-600" />
            <h3 className="font-display font-bold text-red-900 text-base">
              Bollettino infermeria ({injuryBulletins.length})
            </h3>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {injuryBulletins.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-red-200 rounded-xl p-3 flex items-start gap-3"
              >
                <PlayerAvatar
                  firstName={p.firstName}
                  lastName={p.lastName}
                  shirtNumber={p.shirtNumber}
                  role={p.role}
                  photoUrl={p.photoUrl}
                  accentColor={p.avatarAccent}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[var(--ff-text)] truncate">
                    {p.firstName} {p.lastName}
                  </div>
                  <div className="text-[11px] font-semibold text-red-600">
                    {INJURY_STATUS_LABELS[p.injury!.status]} · {p.injury!.type}
                  </div>
                  <div className="text-[11px] text-[var(--ff-text-muted)] mt-0.5">
                    Rientro: {p.injury!.expectedReturn}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Goal & Assist Analysis */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[var(--ff-link)]" />
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Analisi gol</h3>
          </div>
          {goalLeaders.length === 0 ? (
            <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">
              {scope === 'MINE' && myTeamIds.size === 0
                ? 'Crea la tua squadra o acquista giocatori per vedere le analisi personalizzate.'
                : 'Nessun giocatore presente per questa vista.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--ff-border)]">
              {goalLeaders.map((p) => {
                const gpg = p.stats.matches > 0 ? (p.stats.goals / p.stats.matches).toFixed(2) : '0.00';
                return (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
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
                        <div className="text-sm font-bold text-[var(--ff-text)] truncate">
                          {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[11px] text-[var(--ff-text-muted)] flex items-center gap-1.5">
                          <span
                            className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold text-white"
                            style={{ backgroundColor: FUTSAL_ROLE_COLORS[p.role] }}
                          >
                            {p.role}
                          </span>
                          <span>{p.clubName}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display font-extrabold text-base text-[var(--ff-link)] tabular-nums">
                        {p.stats.goals} gol
                      </div>
                      <div className="text-[10px] font-mono text-[var(--ff-text-muted)]">
                        {gpg}/gara ({p.stats.matches} pg)
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--ff-link)]" />
            <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Analisi assist & prestazioni</h3>
          </div>
          {assistLeaders.length === 0 ? (
            <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">
              Nessun assist registrato per questa selezione.
            </p>
          ) : (
            <div className="divide-y divide-[var(--ff-border)]">
              {assistLeaders.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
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
                      <div className="text-sm font-bold text-[var(--ff-text)] truncate">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="text-[11px] text-[var(--ff-text-muted)]">
                        Fantapunti: <strong className="text-emerald-700">{p.stats.fantasyPoints}</strong> · MVP: {p.stats.mvps}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-base text-[var(--ff-link)] tabular-nums">
                      {p.stats.assists} ast
                    </div>
                    <div className="text-[10px] font-mono text-[var(--ff-text-muted)]">
                      {p.role}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Live Updates Feed */}
      <section className="rounded-2xl bg-white border border-[var(--ff-border)] p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[var(--ff-link)]" />
          <h3 className="font-display font-bold text-[var(--ff-text)] text-base">Ultime notizie & eventi lega</h3>
        </div>
        {notifications.length === 0 && recentMatches.length === 0 ? (
          <p className="text-xs text-[var(--ff-text-muted)] py-6 text-center">
            Nessun evento live ancora registrato. Appena il creatore invierà gol, assist, cartellini o infortuni appariranno qui in tempo reale.
          </p>
        ) : (
          <div className="space-y-2.5">
            {notifications.slice(0, 10).map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--ff-text)]">{n.title}</div>
                  <div className="text-xs text-[var(--ff-text-muted)] mt-0.5">{n.body}</div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[var(--ff-link)] shrink-0">
                  {n.minute > 0 ? `${n.minute}'` : 'LIVE'}
                </span>
              </div>
            ))}
            {recentMatches.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[var(--ff-border)]"
              >
                <div className="text-xs text-[var(--ff-text-muted)]">
                  <span className="font-mono text-[10px] text-[var(--ff-text-muted)] mr-2">Giornata {m.matchday}</span>
                  <strong>{m.homeTeamName}</strong> {m.homeGoals} – {m.awayGoals} <strong>{m.awayTeamName}</strong>
                  {m.isDerby && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      DERBY
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-[var(--ff-link)]">
                  {m.homeFantasyPoints} / {m.awayFantasyPoints} pt
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
