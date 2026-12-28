import { useEffect, useMemo, useState } from 'react';
import { GENERATED_IMAGES } from '../../types/futsal';

interface SplashScreenProps {
  active: boolean;
  ready: boolean;
}

const LOADING_MESSAGES = [
  'Riscaldamento in campo...',
  'Preparazione del quintetto...',
  'Caricamento leghe e classifiche...',
];

export function SplashScreen({ active, ready }: SplashScreenProps) {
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
      Array.from({ length: 16 }, (_, idx) => ({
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

  const statusText = ready && !exiting ? 'Tutto pronto!' : ready ? 'Buon divertimento!' : LOADING_MESSAGES[msgIndex];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Avvio di Leghe FF"
      className={`fixed inset-0 z-[120] overflow-hidden bg-[#010A26] text-white flex flex-col items-center justify-center px-6 select-none transition-all duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 scale-[1.04] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient midnight stadium gradient + subtle court lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(18,86,201,0.42)_0%,rgba(11,59,140,0.22)_38%,rgba(1,10,38,1)_78%)]"
      />

      {/* Sweeping diagonal stadium spotlight beams */}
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

      {/* Main Centered Emblem + Brand + Progress */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Emblem with concentric pulsing stadium energy rings */}
        <div className="relative flex items-center justify-center mb-6">
          <div
            aria-hidden="true"
            className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full border border-sky-400/45 anim-splash-ring"
          />
          <div
            aria-hidden="true"
            className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full border border-sky-300/35 anim-splash-ring-delay"
          />
          <div
            aria-hidden="true"
            className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-sky-400/25 blur-2xl anim-splash-glow"
          />

          <div className="relative anim-splash-logo">
            <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-3xl p-1.5 bg-gradient-to-br from-sky-300/60 via-blue-500/35 to-white/20 shadow-[0_24px_60px_rgba(2,132,199,0.42)]">
              <div className="w-full h-full rounded-[20px] overflow-hidden bg-[#010A26] relative">
                <img
                  src={GENERATED_IMAGES.emblem}
                  alt="Leghe FF"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {/* Soft moving light reflection over the emblem */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/25 to-transparent anim-splash-sheen"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Brand Wordmark */}
        <div className="anim-splash-wordmark">
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight leading-none text-white drop-shadow-[0_6px_22px_rgba(14,165,233,0.45)]">
            Leghe{' '}
            <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-sky-400 bg-clip-text text-transparent">
              FF
            </span>
          </h1>

          {/* Italian tricolor swoosh underline matching the logo artwork */}
          <div
            aria-hidden="true"
            className="mt-3 mx-auto h-1 w-36 rounded-full overflow-hidden flex origin-center anim-splash-swoosh shadow-[0_0_14px_rgba(56,189,248,0.45)]"
          >
            <span className="flex-1 bg-emerald-500" />
            <span className="flex-1 bg-white flag-white-stripe" />
            <span className="flex-1 bg-red-500" />
          </div>

          <p className="mt-3 font-mono text-[11px] sm:text-xs uppercase tracking-[0.26em] text-sky-200/85">
            Fantacalcio Futsal
          </p>
        </div>

        {/* Progress Bar with glossy shimmer */}
        <div className="mt-9 w-56 sm:w-64 anim-splash-bar-wrap">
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
