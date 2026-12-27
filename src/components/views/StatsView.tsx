import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Award, Shield, Target } from 'lucide-react';
import { computeStandings, League, Match, Player, Team } from '../../types/futsal';
import { PlayerAvatar } from '../ui/PlayerAvatar';

interface StatsViewProps {
  league: League | null;
  teams: Team[];
  players: Player[];
  matches: Match[];
}

export function StatsView({ league, teams, players, matches }: StatsViewProps) {
  const standings = useMemo(() => computeStandings(teams, matches), [teams, matches]);

  const chartData = useMemo(
    () =>
      standings.map((r) => ({
        name: r.team.shortName,
        Punti: r.points,
        Gol: r.goalsFor,
        Subiti: r.goalsAgainst,
      })),
    [standings],
  );

  const topScorers = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.goals > 0)
        .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)
        .slice(0, 8),
    [players],
  );

  const topAssists = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.assists > 0)
        .sort((a, b) => b.stats.assists - a.stats.assists || b.stats.goals - a.stats.goals)
        .slice(0, 8),
    [players],
  );

  const topFantasy = useMemo(
    () =>
      [...players]
        .filter((p) => p.stats.fantasyPoints > 0 || p.stats.matches > 0)
        .sort((a, b) => b.stats.fantasyPoints - a.stats.fantasyPoints)
        .slice(0, 8),
    [players],
  );

  if (!league) {
    return (
      <div className="p-10 rounded-xl bg-white border border-sky-200 text-center text-sm text-[#5574A6]">
        Seleziona o crea una lega per consultare le statistiche.
      </div>
    );
  }

  return (
    <div className="space-y-6 anim-slide-up">
      <div>
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#0284C7] mb-1">
          <BarChart3 className="w-3.5 h-3.5 anim-float" />
          Analisi Lega
        </div>
        <h2 className="font-display font-bold text-2xl text-[#0B2F6B]">Statistiche</h2>
        <p className="text-sm text-[#5574A6] mt-0.5">
          Grafici delle squadre, gol segnati, assist e rendimenti individuali della lega {league.name}.
        </p>
      </div>

      {/* Main Team Comparison Chart */}
      <div className="rounded-2xl bg-white border border-sky-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">
              Confronto squadre
            </h3>
            <p className="text-xs text-[#5574A6]">Punti in classifica, gol fatti e gol subiti</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-[#5574A6]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0B3B8C]" /> Punti
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0EA5E9]" /> Gol fatti
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8]" /> Subiti
            </span>
          </div>
        </div>
        {chartData.length > 0 ? (
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#E0EEFF" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#5574A6', fontSize: 11 }}
                  axisLine={{ stroke: '#CFE4FF' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5574A6', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #BAE6FD',
                    borderRadius: '10px',
                    color: '#0B2F6B',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Punti" fill="#0B3B8C" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Gol" fill="#0EA5E9" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Subiti" fill="#94A3B8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[220px] flex items-center justify-center text-sm text-[#5574A6]">
            Aggiungi squadre e registra partite per visualizzare i grafici.
          </div>
        )}
      </div>

      {/* Individual Leaderboards */}
      <div className="grid md:grid-cols-3 gap-5">
        <div className="rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Target className="w-4 h-4 text-[#0EA5E9]" />
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">Top Marcatori</h3>
          </div>
          {topScorers.length === 0 ? (
            <p className="text-xs text-[#5574A6] py-6 text-center">Nessun gol registrato.</p>
          ) : (
            <div className="divide-y divide-sky-100">
              {topScorers.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      firstName={p.firstName}
                      lastName={p.lastName}
                      shirtNumber={p.shirtNumber}
                      role={p.role}
                      photoUrl={p.photoUrl}
                      accentColor={p.avatarAccent}
                      size="xs"
                    />
                    <span className="text-xs font-semibold text-[#0B2F6B] truncate">
                      {p.lastName}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-[#0284C7] tabular-nums">
                    {p.stats.goals} gol
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-[#1256C9]" />
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">Top Assist</h3>
          </div>
          {topAssists.length === 0 ? (
            <p className="text-xs text-[#5574A6] py-6 text-center">Nessun assist registrato.</p>
          ) : (
            <div className="divide-y divide-sky-100">
              {topAssists.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      firstName={p.firstName}
                      lastName={p.lastName}
                      shirtNumber={p.shirtNumber}
                      role={p.role}
                      photoUrl={p.photoUrl}
                      accentColor={p.avatarAccent}
                      size="xs"
                    />
                    <span className="text-xs font-semibold text-[#0B2F6B] truncate">
                      {p.lastName}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-[#1256C9] tabular-nums">
                    {p.stats.assists} ass
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-sky-200 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-amber-500" />
            <h3 className="font-display font-bold text-[#0B2F6B] text-base">Top Fantapunti</h3>
          </div>
          {topFantasy.length === 0 ? (
            <p className="text-xs text-[#5574A6] py-6 text-center">Nessuna prestazione registrata.</p>
          ) : (
            <div className="divide-y divide-sky-100">
              {topFantasy.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      firstName={p.firstName}
                      lastName={p.lastName}
                      shirtNumber={p.shirtNumber}
                      role={p.role}
                      photoUrl={p.photoUrl}
                      accentColor={p.avatarAccent}
                      size="xs"
                    />
                    <span className="text-xs font-semibold text-[#0B2F6B] truncate">
                      {p.lastName}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-emerald-700 tabular-nums">
                    {p.stats.fantasyPoints} pt
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
