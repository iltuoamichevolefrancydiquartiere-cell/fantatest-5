import { useEffect, useState } from 'react';
import { GENERATED_IMAGES } from '../../types/futsal';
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

  useEffect(() => {
    if (!active || ready) return;
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, [active, ready]);

  useEffect(() => {
    if (active) {
      setRendered(true);
      setExiting(false);
      return;
    }
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [active]);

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
      aria-label="Avvio di Fantafutsal"
      className={`fixed inset-0 z-[120] overflow-hidden bg-[#19172D] text-[#F5F4FC] flex flex-col items-center justify-center px-6 select-none transition-all duration-240 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Mascot + Wordmark */}
        <div className="anim-splash-wordmark flex flex-col items-center mb-7">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#090421] border border-[#393451] mb-4">
            <img
              src={GENERATED_IMAGES.mascot}
              alt="Mascotte Fantafutsal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
          <img
            src={GENERATED_IMAGES.wordmark}
            alt="Fantafutsal™"
            referrerPolicy="no-referrer"
            className="h-9 sm:h-10 w-auto max-w-[280px] object-contain"
            draggable={false}
          />
          <p className="text-xs text-[#AAA5B8] mt-2 font-medium">
            Calcio a 5 Fantasy
          </p>
        </div>

        {/* Latest Played Match Showcase */}
        {lastMatch && (
          <div className="w-full max-w-[340px] sm:max-w-[380px] anim-splash-logo">
            <div className="relative overflow-hidden rounded-xl bg-[#252344] border border-[#393451] px-4 sm:px-5 py-4">
              <div className="flex items-center justify-center mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#9388F0]">
                  Ultima partita · Giornata {lastMatch.matchday}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                <div className="flex flex-col items-center min-w-0">
                  <div className="p-0.5 rounded-full bg-[#302C43] ring-1 ring-[#393451]">
                    <TeamCrest
                      crestKey={lastMatch.homeCrestKey}
                      primaryColor={lastMatch.homePrimaryColor}
                      secondaryColor={lastMatch.homeSecondaryColor}
                      label={lastMatch.homeTeamName}
                      size="md"
                    />
                  </div>
                  <span className="mt-2 font-display font-bold text-xs text-[#F5F4FC] truncate max-w-full">
                    {lastMatch.homeTeamName}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center shrink-0">
                  <div className="px-3.5 py-1.5 rounded-xl bg-[#D9F45B] text-[#19172D] font-display font-extrabold text-2xl tabular-nums leading-none">
                    {lastMatch.homeGoals} - {lastMatch.awayGoals}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] font-semibold text-[#AAA5B8] tabular-nums">
                    <span>{lastMatch.homeFantasyPoints}</span>
                    <span className="opacity-60">pt</span>
                    <span>{lastMatch.awayFantasyPoints}</span>
                  </div>
                </div>

                <div className="flex flex-col items-center min-w-0">
                  <div className="p-0.5 rounded-full bg-[#302C43] ring-1 ring-[#393451]">
                    <TeamCrest
                      crestKey={lastMatch.awayCrestKey}
                      primaryColor={lastMatch.awayPrimaryColor}
                      secondaryColor={lastMatch.awaySecondaryColor}
                      label={lastMatch.awayTeamName}
                      size="md"
                    />
                  </div>
                  <span className="mt-2 font-display font-bold text-xs text-[#F5F4FC] truncate max-w-full">
                    {lastMatch.awayTeamName}
                  </span>
                </div>
              </div>

              {lastMatch.leagueName && (
                <p className="mt-3 pt-2.5 border-t border-[#393451] text-[11px] text-[#AAA5B8] truncate">
                  {lastMatch.leagueName}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mt-7 w-56 sm:w-64 anim-splash-bar-wrap">
          <div className="relative h-1.5 rounded-full bg-[#252344] border border-[#393451] overflow-hidden">
            <div
              className={`h-full rounded-full bg-[#D9F45B] transition-all duration-200 ease-out ${
                ready ? 'w-full' : 'anim-splash-bar-fill'
              }`}
            />
          </div>

          <div className="mt-3 flex items-center justify-center gap-2 text-xs text-[#AAA5B8] font-medium min-h-[20px]">
            <span key={statusText} className="anim-pop-in">
              {statusText}
            </span>
            {!ready && (
              <span aria-hidden="true" className="inline-flex items-center gap-1 ml-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D9F45B] anim-splash-dot" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#D9F45B] anim-splash-dot"
                  style={{ animationDelay: '0.16s' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#D9F45B] anim-splash-dot"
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
