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
    }, 320);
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
      className={`fixed inset-0 z-[120] overflow-hidden bg-[#19172D] text-[#F5F4FC] flex flex-col items-center justify-center px-6 select-none transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 -translate-y-1.5 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      {/* Stadium Atmosphere Layer */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Top arena roof darkness vignette */}
        <div
          className="absolute inset-x-0 top-0 h-44"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,12,28,0.85) 0%, rgba(25,23,45,0) 100%)',
          }}
        />

        {/* Left & Right floodlight beams sweeping onto center stage */}
        <div
          className="anim-stadium-beam-left absolute -top-28 -left-16 sm:left-[6%] w-52 sm:w-72 h-[125vh] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(245,244,252,0.22) 0%, rgba(147,136,240,0.16) 24%, rgba(101,84,217,0.08) 56%, rgba(25,23,45,0) 88%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="anim-stadium-beam-right absolute -top-28 -right-16 sm:right-[6%] w-52 sm:w-72 h-[125vh] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(245,244,252,0.22) 0%, rgba(147,136,240,0.16) 24%, rgba(101,84,217,0.08) 56%, rgba(25,23,45,0) 88%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />

        {/* Subtle Electric Lime pitch-edge accent beam at horizon */}
        <div
          className="anim-stadium-fixture absolute top-[48%] left-1/2 -translate-x-1/2 w-[560px] max-w-[110vw] h-px"
          style={{
            background:
              'linear-gradient(90deg, rgba(217,244,91,0) 0%, rgba(147,136,240,0.32) 35%, rgba(217,244,91,0.38) 50%, rgba(147,136,240,0.32) 65%, rgba(217,244,91,0) 100%)',
          }}
        />

        {/* Top arena floodlight fixture banks */}
        <div className="anim-stadium-fixture absolute top-5 left-5 sm:left-[12%] flex items-center gap-1.5 opacity-90">
          <span className="w-2.5 h-1.5 rounded-sm bg-[#F5F4FC]" />
          <span className="w-2.5 h-1.5 rounded-sm bg-[#E9E6FA]" />
          <span className="w-2.5 h-1.5 rounded-sm bg-[#D9F45B]" />
        </div>
        <div className="anim-stadium-fixture absolute top-5 right-5 sm:right-[12%] flex items-center gap-1.5 opacity-90">
          <span className="w-2.5 h-1.5 rounded-sm bg-[#D9F45B]" />
          <span className="w-2.5 h-1.5 rounded-sm bg-[#E9E6FA]" />
          <span className="w-2.5 h-1.5 rounded-sm bg-[#F5F4FC]" />
        </div>

        {/* Subtle grandstand camera flashes */}
        {[
          { left: '12%', top: '34%', delay: '0.35s', dur: '2.8s' },
          { left: '24%', top: '42%', delay: '1.15s', dur: '3.2s' },
          { left: '34%', top: '28%', delay: '0.8s', dur: '2.6s' },
          { left: '68%', top: '31%', delay: '0.55s', dur: '3.1s' },
          { left: '79%', top: '44%', delay: '1.4s', dur: '2.9s' },
          { left: '88%', top: '33%', delay: '0.2s', dur: '3.4s' },
        ].map((flash, i) => (
          <span
            key={i}
            className="anim-stadium-flash absolute w-1.5 h-1.5 rounded-full bg-[#F5F4FC]"
            style={{
              left: flash.left,
              top: flash.top,
              animationDelay: flash.delay,
              animationDuration: flash.dur,
            }}
          />
        ))}

        {/* Kickoff center ring pulse */}
        <div className="anim-stadium-ring absolute top-[32%] sm:top-[30%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border border-[#D9F45B]/55" />

        {/* Perspective Futsal Court Floor Lines */}
        <div className="anim-stadium-court absolute -bottom-16 left-1/2 -translate-x-1/2 w-[920px] max-w-[160vw] h-[340px]">
          <svg
            viewBox="0 0 800 320"
            className="w-full h-full"
            fill="none"
            preserveAspectRatio="xMidYMax slice"
          >
            {/* Outer floor tint */}
            <rect x="0" y="0" width="800" height="320" fill="rgba(48,43,104,0.22)" />
            {/* Touchlines */}
            <rect x="60" y="16" width="680" height="296" stroke="rgba(147,136,240,0.22)" strokeWidth="2" />
            {/* Halfway line */}
            <line x1="60" y1="128" x2="740" y2="128" stroke="rgba(217,244,91,0.24)" strokeWidth="2" />
            {/* Center circle */}
            <circle cx="400" cy="128" r="68" stroke="rgba(147,136,240,0.26)" strokeWidth="2" />
            <circle cx="400" cy="128" r="4" fill="rgba(217,244,91,0.45)" />
            {/* Bottom penalty arc */}
            <path d="M 270 312 A 130 96 0 0 1 530 312" stroke="rgba(147,136,240,0.2)" strokeWidth="2" />
            {/* Top subtle goal arc */}
            <path d="M 310 16 A 90 54 0 0 0 490 16" stroke="rgba(147,136,240,0.16)" strokeWidth="2" />
            {/* Subtle vertical court planks */}
            {[160, 240, 320, 400, 480, 560, 640].map((x) => (
              <line key={x} x1={x} y1="16" x2={x} y2="312" stroke="rgba(147,136,240,0.05)" strokeWidth="1" />
            ))}
          </svg>
        </div>

        {/* Bottom fade into Midnight Purple */}
        <div
          className="absolute inset-x-0 bottom-0 h-28"
          style={{
            background:
              'linear-gradient(0deg, rgba(25,23,45,0.92) 0%, rgba(25,23,45,0) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Mascot + Wordmark ("la scritta") */}
        <div className="flex flex-col items-center">
          <div className="anim-splash-mascot w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#090421] border border-[#393451] mb-4">
            <img
              src={GENERATED_IMAGES.mascot}
              alt="Mascotte Fantafutsal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>

          <div className="anim-splash-wordmark flex flex-col items-center">
            <img
              src={GENERATED_IMAGES.wordmark}
              alt="Fantafutsal™"
              referrerPolicy="no-referrer"
              className="h-9 sm:h-10 w-auto max-w-[280px] object-contain"
              draggable={false}
            />
            <p className="text-xs sm:text-sm text-[#F5F4FC]/90 mt-2 font-display font-semibold tracking-wide">
              Il tuo gioco, le tue regole.
            </p>
          </div>

          {/* Crisp accent divider under wordmark */}
          <div
            aria-hidden="true"
            className="anim-splash-line mt-4 mb-5 h-px w-40 bg-[#6554D9]"
          />
        </div>

        {/* Last Match Result positioned directly below the wordmark */}
        {lastMatch ? (
          <div className="w-full max-w-[348px] sm:max-w-[384px] anim-splash-match">
            <div className="rounded-xl bg-[#252344] border border-[#393451] px-4 sm:px-5 py-4">
              <div className="flex items-center justify-center gap-2 mb-3">
                <span className="text-[11px] font-mono font-semibold text-[#9388F0] uppercase tracking-wider">
                  Ultima partita · Giornata {lastMatch.matchday}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="anim-splash-team-left flex flex-col items-center min-w-0">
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

                <div className="anim-splash-score flex flex-col items-center justify-center shrink-0">
                  <div className="px-3.5 py-1.5 rounded-lg bg-[#D9F45B] text-[#19172D] font-display font-extrabold text-2xl tabular-nums leading-none">
                    {lastMatch.homeGoals} - {lastMatch.awayGoals}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] font-semibold text-[#AAA5B8] tabular-nums">
                    <span>{lastMatch.homeFantasyPoints}</span>
                    <span className="opacity-60">pt</span>
                    <span>{lastMatch.awayFantasyPoints}</span>
                  </div>
                </div>

                <div className="anim-splash-team-right flex flex-col items-center min-w-0">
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
        ) : (
          <p className="anim-splash-match text-xs text-[#AAA5B8] mt-1">
            Nessun risultato recente registrato
          </p>
        )}

        {/* Compositor-only Progress Bar */}
        <div className="mt-6 w-56 sm:w-64 anim-splash-bar-wrap">
          <div className="relative h-1 rounded-full bg-[#252344] overflow-hidden">
            <div
              className={`h-full w-full rounded-full bg-[#D9F45B] transition-transform duration-300 ease-out origin-left ${
                ready ? 'scale-x-100' : 'anim-splash-bar-fill'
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
