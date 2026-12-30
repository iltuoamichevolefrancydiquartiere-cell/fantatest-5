import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Award, Crown, Medal, Trophy, CalendarClock } from 'lucide-react';
import { db } from '../../lib/firebase';
import { computeHallOfFameRecords } from '../../lib/advancedAnalytics';
import { SeasonArchive } from '../../types/advanced';
import { League, Match, Player, Team } from '../../types/futsal';

interface HallOfFameViewProps {
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
}

export function HallOfFameView({
  league,
  teams,
  players,
  matches,
}: HallOfFameViewProps) {
  const [seasons, setSeasons] = useState<SeasonArchive[]>([]);

  useEffect(() => {
    if (!league) {
      setSeasons([]);
      return;
    }
    const q = query(collection(db, 'leagues', league.id, 'seasons'), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SeasonArchive)
          .sort((a, b) => b.seasonLabel.localeCompare(a.seasonLabel));
        setSeasons(list);
      },
      () => setSeasons([]),
    );
    return () => unsub();
  }, [league?.id]);

  const { awards, medalsByTeam } = useMemo(
    () => computeHallOfFameRecords(teams, players, matches),
    [teams, players, matches],
  );

  if (!league) {
    return (
      <div className="p-10 rounded-2xl bg-white border border-sky-200 text-center space-y-2 shadow-xs">
        <Trophy className="w-9 h-9 text-[#0EA5E9] mx-auto" />
        <h2 className="font-display font-bold text-lg text-[#0B2F6B]">
          Seleziona o crea una lega
        </h2>
        <p className="text-sm text-[#5574A6]">
          La Hall of Fame raccoglie record reali, trofei e albo d’oro della lega attiva.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="desktop-hero-stripes rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl">Hall of Fame & Trofei</h2>
            <p className="text-xs sm:text-sm text-sky-100/90 mt-0.5">
              Albo d’oro, record stagionali, serie e medaglie virtuali calcolati solo da risultati reali.
            </p>
          </div>
        </div>
        <div className="text-xs font-mono bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 shrink-0">
          {awards.length} premi attivi · {seasons.length} stagioni archiviate
        </div>
      </div>

      {/* Automatic Awards Grid */}
      <section className="space-y-3">
        <h3 className="font-display font-bold text-base text-[#0B2F6B] flex items-center gap-2">
          <Award className="w-4 h-4 text-[#0EA5E9]" />
          Trofei e record della stagione in corso
        </h3>
        {awards.length === 0 ? (
          <div className="bg-white border border-sky-200 rounded-2xl p-8 text-center text-sm text-[#5574A6]">
            Disputa almeno una partita per sbloccare automaticamente record e trofei di lega.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {awards.map((aw) => (
              <div
                key={aw.id}
                className="bg-white border border-sky-200 rounded-2xl p-5 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#5574A6]">{aw.category}</span>
                  <Medal
                    className={`w-5 h-5 ${
                      aw.medal === 'gold'
                        ? 'text-amber-400'
                        : aw.medal === 'silver'
                        ? 'text-slate-400'
                        : aw.medal === 'bronze'
                        ? 'text-orange-400'
                        : 'text-[#0EA5E9]'
                    }`}
                  />
                </div>
                <div>
                  <div className="font-display font-bold text-sm text-[#0B2F6B]">{aw.title}</div>
                  <div className="text-base font-bold text-[#1256C9] mt-0.5">{aw.holderName}</div>
                  <div className="text-xs text-[#5574A6]">{aw.teamName}</div>
                </div>
                <div className="pt-2 border-t border-sky-100 flex items-center justify-between text-xs">
                  <span className="text-[#5574A6]">{aw.detail}</span>
                  <span className="font-mono font-bold text-[#0B3B8C] tabular-nums">
                    {aw.valueLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Medals by Team */}
      {medalsByTeam.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-bold text-base text-[#0B2F6B] flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-500" />
            Medagliere virtuale per squadra
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {medalsByTeam.map((entry) => (
              <div
                key={entry.teamId}
                className="bg-white border border-sky-200 rounded-xl p-4 shadow-xs space-y-2"
              >
                <div className="font-display font-bold text-sm text-[#0B2F6B]">
                  {entry.teamName}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entry.medals.map((label) => (
                    <span
                      key={label}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Archived Seasons (Albo d'Oro) */}
      <section className="space-y-3">
        <h3 className="font-display font-bold text-base text-[#0B2F6B] flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[#0EA5E9]" />
          Albo d’oro e archivio stagioni
        </h3>
        {seasons.length === 0 ? (
          <div className="bg-white border border-sky-200 rounded-2xl p-8 text-center text-sm text-[#5574A6]">
            Nessuna stagione archiviata finora. Un amministratore può archiviare la stagione dal
            Centro Admin al termine del campionato.
          </div>
        ) : (
          <div className="space-y-3">
            {seasons.map((sea) => (
              <div
                key={sea.id}
                className="bg-white border border-sky-200 rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base text-[#0B2F6B]">
                      Stagione {sea.seasonLabel}
                    </div>
                    <div className="text-xs text-[#5574A6]">
                      Campione: <strong className="text-[#1256C9]">{sea.championTeamName}</strong>
                      {sea.runnerUpTeamName ? ` · 2° ${sea.runnerUpTeamName}` : ''}
                    </div>
                  </div>
                  <div className="text-xs text-[#5574A6] space-x-3">
                    {sea.topScorerName && (
                      <span>
                        Capocannoniere: <strong>{sea.topScorerName}</strong> ({sea.topScorerGoals})
                      </span>
                    )}
                    {sea.bestGoalkeeperName && (
                      <span>
                        Miglior POR: <strong>{sea.bestGoalkeeperName}</strong>
                      </span>
                    )}
                  </div>
                </div>
                {sea.notes && <p className="text-xs text-[#5574A6]">{sea.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
