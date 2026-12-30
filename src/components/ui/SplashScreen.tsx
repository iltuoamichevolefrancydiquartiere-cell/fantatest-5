import { useEffect, useMemo, useState } from 'react';
import { TeamCrest } from './TeamCrest';

export interface SplashLastMatch {
  matchday: number;
  homeTeamName: string;
  awayTeamName: string;
  homeGoals: number;
  awayGoals: number;
  homeFantasyPoints: number;
  awayFantasyPoints: number;
  homeCrestKey: string;
  homePrimaryColor: string;
  homeSecondaryColor: string;
  awayCrestKey: string;
  awayPrimaryColor: string;
  awaySecondaryColor: string;
  leagueName?: string;
}

interface SplashScreenProps {
  active: boolean;
  ready: boolean;
  lastMatch?: SplashLastMatch | null;
}

const LOADING_MESSAGES = [
  'Riscaldamento in campo...',
  'Preparazione del quintetto...',
  'Caricamento leghe e classifiche...',
];

export function SplashScreen({ active, ready, lastMatch }: SplashScreenProps) {
  const [rendered, setRendered] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);

  // Rotate friendly Italian loading text while waiting
  useEffect(() => {
    if (!active || ready) return;
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, [active, ready]);

  // Smooth exit fade-out and unmount once splash finishes
  useEffect(() => {
    if (active) {
      setRendered(true);
      setExiting(false);
      return;
    }
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [active]);

  const particles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, idx) => ({
        id: idx,
        left: `${6 + ((idx * 19) % 88)}%`,
        top: `${14 + ((idx * 23) % 72)}%`,
        size: idx % 4 === 0 ? 5 : idx % 2 === 0 ? 3.5 : 2.5,
        delay: `${((idx * 13) % 16) * 0.22}s`,
        dur: `${3.2 + (idx % 4) * 0.75}s`,
        dx: `${((idx * 17) % 34) - 17}px`,
      })),
    [],
  );

  if (!rendered) return null;

  const statusText =
    ready && !exiting
      ? 'Tutto pronto!'
      : ready
      ? 'Buon divertimento!'
      : LOADING_MESSAGES[msgIndex];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Avvio di Leghe Fantafutsal"
      className={`fixed inset-0 z-[120] overflow-hidden bg-[#010A26] text-white flex flex-col items-center justify-center px-6 select-none transition-all duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 scale-[1.04] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient dark stadium gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(18,86,201,0.42)_0%,rgba(11,59,140,0.22)_38%,rgba(1,10,38,1)_78%)]"
      />

      {/* Sweeping diagonal stadium spotlight beams & court geometry */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-16 left-[12%] w-32 h-[115vh] bg-gradient-to-b from-sky-300/30 via-blue-400/12 to-transparent blur-md origin-top anim-beam-left" />
        <div className="absolute -top-16 right-[12%] w-32 h-[115vh] bg-gradient-to-b from-white/25 via-sky-300/12 to-transparent blur-md origin-top anim-beam-right" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full bg-sky-500/18 blur-[90px] anim-orb-a" />
        <div className="absolute bottom-[16%] left-[26%] w-64 h-64 rounded-full bg-blue-600/20 blur-[80px] anim-orb-b" />

        {/* Subtle geometric center circle echoing a futsal pitch */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] rounded-full border border-sky-300/10" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-sky-300/10 to-transparent" />

        {/* Floating bokeh particles */}
        {particles.map((pt) => (
          <span
            key={pt.id}
            className="absolute rounded-full bg-sky-200/80 anim-particle"
            style={
              {
                left: pt.left,
                top: pt.top,
                width: `${pt.size}px`,
                height: `${pt.size}px`,
                '--pt-delay': pt.delay,
                '--pt-dur': pt.dur,
                '--pt-dx': pt.dx,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Main Centered Content: White FANTAFUTSAL Logo + Latest Match Card + Progress */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* New Fantafutsal™ transparent logo */}
        <div className="anim-splash-wordmark flex flex-col items-center mb-6">
          <img
            src="/assets/aistudio/Logo_sportivo_Fantafutsal_trasparente_0fe05991.png"
            alt="Fantafutsal™"
            className="block h-14 sm:h-16 w-auto max-w-[300px] sm:max-w-[360px] object-contain select-none drop-shadow-[0_6px_22px_rgba(14,165,233,0.4)]"
            draggable={false}
          />

          {/* Italian tricolor swoosh underline */}
          <div
            aria-hidden="true"
            className="mt-3 mx-auto h-1 w-36 rounded-full overflow-hidden flex origin-center anim-splash-swoosh ring-1 ring-white/20 shadow-[0_0_12px_rgba(14,165,233,0.3)]"
          >
            <span className="flex-1 bg-emerald-500" />
            <span className="flex-1 bg-white flag-white-stripe" />
            <span className="flex-1 bg-red-500" />
          </div>
        </div>

        {/* Latest Played Match Showcase (replaces the old square logo emblem) */}
        {lastMatch ? (
          <div className="w-full max-w-[340px] sm:max-w-[380px] anim-splash-logo">
            <div className="relative overflow-hidden rounded-2xl bg-[#0D1B36]/95 border border-sky-400/25 shadow-[0_24px_60px_rgba(2,132,199,0.28)] px-4 sm:px-5 py-4">
              {/* Subtle moving light sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/15 to-transparent anim-splash-sheen"
              />

              <div className="relative z-10">
                <div className="flex items-center justify-center gap-2 mb-3.5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-200">
                    Ultima partita · Giornata {lastMatch.matchday}
                  </span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                  {/* Home */}
                  <div className="flex flex-col items-center min-w-0">
                    <div className="p-0.5 rounded-full bg-white/10 ring-1 ring-white/20">
                      <TeamCrest
                        crestKey={lastMatch.homeCrestKey}
                        primaryColor={lastMatch.homePrimaryColor}
                        secondaryColor={lastMatch.homeSecondaryColor}
                        label={lastMatch.homeTeamName}
                        size="md"
                      />
                    </div>
                    <span className="mt-2 font-display font-bold text-xs text-white truncate max-w-full">
                      {lastMatch.homeTeamName}
                    </span>
                  </div>

                  {/* Score */}
                  <div className="flex flex-col items-center justify-center shrink-0">
                    <div className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#1256C9] to-[#0B3B8C] text-white font-display font-extrabold text-2xl tabular-nums tracking-wider shadow-md leading-none">
                      {lastMatch.homeGoals} - {lastMatch.awayGoals}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] font-semibold text-sky-200/80 tabular-nums">
                      <span>{lastMatch.homeFantasyPoints}</span>
                      <span className="opacity-50">pt</span>
                      <span>{lastMatch.awayFantasyPoints}</span>
                    </div>
                  </div>

                  {/* Away */}
                  <div className="flex flex-col items-center min-w-0">
                    <div className="p-0.5 rounded-full bg-white/10 ring-1 ring-white/20">
                      <TeamCrest
                        crestKey={lastMatch.awayCrestKey}
                        primaryColor={lastMatch.awayPrimaryColor}
                        secondaryColor={lastMatch.awaySecondaryColor}
                        label={lastMatch.awayTeamName}
                        size="md"
                      />
                    </div>
                    <span className="mt-2 font-display font-bold text-xs text-white truncate max-w-full">
                      {lastMatch.awayTeamName}
                    </span>
                  </div>
                </div>

                {lastMatch.leagueName && (
                  <p className="mt-3 pt-2.5 border-t border-white/10 text-[10px] font-mono uppercase tracking-[0.14em] text-sky-200/70 truncate">
                    {lastMatch.leagueName}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.26em] text-sky-200/85">
            Fantacalcio Futsal
          </p>
        )}

        {/* Progress Bar with glossy shimmer */}
        <div className="mt-8 w-56 sm:w-64 anim-splash-bar-wrap">
          <div className="relative h-2 rounded-full bg-white/12 border border-white/15 overflow-hidden shadow-inner">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300 transition-all duration-500 ease-out relative overflow-hidden ${
                ready ? 'w-full' : 'anim-splash-bar-fill'
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/65 to-transparent anim-splash-bar-shimmer"
              />
            </div>
          </div>

          {/* Animated status caption + bouncing dots */}
          <div className="mt-3.5 flex items-center justify-center gap-2 text-xs text-sky-100/85 font-medium min-h-[20px]">
            <span key={statusText} className="anim-pop-in">
              {statusText}
            </span>
            {!ready && (
              <span aria-hidden="true" className="inline-flex items-center gap-1 ml-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-300 anim-splash-dot" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-sky-300 anim-splash-dot"
                  style={{ animationDelay: '0.16s' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-sky-300 anim-splash-dot"
                  style={{ animationDelay: '0.32s' }}
                />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
