import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'mobile-icon';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    setShowGuide(true);
  };

  const handleBrowserInstall = async () => {
    const accepted = await install();
    if (accepted) {
      setShowGuide(false);
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--ff-surface-2)]0/20 hover:bg-[var(--ff-surface-2)]0/30 border border-[#6554D9]/45 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#9388F0]" />
          Installa app
        </button>
      ) : variant === 'mobile-icon' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Installa app"
          title="Aggiungi alla schermata Home dal browser"
          className="w-9 h-9 flex items-center justify-center rounded-full text-white hover:bg-white/15 cursor-pointer"
        >
          <Download className="w-5 h-5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ff-surface-2)] hover:bg-[var(--ff-surface-2)] border border-[#6554D9] text-[var(--ff-link)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[var(--ff-link)]" />
          <span className="hidden sm:inline">Installa app</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {showGuide && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-[#19172D]/65 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-md border border-[var(--ff-border)] text-[var(--ff-text)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] flex items-center justify-center text-[var(--ff-link)]">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[var(--ff-text)]">
                  Installa dal browser
                </h3>
                <p className="text-[11px] text-[var(--ff-text-muted)]">
                  Puoi aggiungerla alla schermata Home o installarla tramite il browser.
                </p>
              </div>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => void handleBrowserInstall()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#6554D9] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Installa ora dal browser
              </button>
            )}

            <div className="space-y-3 text-xs text-[var(--ff-text-muted)] leading-relaxed">
              {isIOS ? (
                <>
                  <div className="rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] p-3 space-y-1.5">
                    <div className="font-semibold text-[var(--ff-text)]">iPhone / iPad (Safari)</div>
                    <ol className="space-y-1 list-decimal pl-4">
                      <li>Apri questa pagina in <strong>Safari</strong>.</li>
                      <li>Tocca <strong>Condividi</strong> nella barra in basso.</li>
                      <li>Seleziona <strong>Aggiungi alla schermata Home</strong>.</li>
                    </ol>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <div className="font-semibold text-[var(--ff-text)]">Android (Chrome)</div>
                    <ol className="space-y-1 list-decimal pl-4">
                      <li>Tocca il menu <strong>⋮</strong> in alto a destra.</li>
                      <li>Premi <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</li>
                    </ol>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-[var(--ff-surface-2)] border border-[var(--ff-border)] p-3 space-y-1.5">
                    <div className="font-semibold text-[var(--ff-text)]">Android (Chrome)</div>
                    <ol className="space-y-1 list-decimal pl-4">
                      <li>Apri il sito in <strong>Google Chrome</strong>.</li>
                      <li>Tocca il menu <strong>⋮</strong> in alto a destra.</li>
                      <li>Premi <strong>Installa app</strong> oppure <strong>Aggiungi a schermata Home</strong>.</li>
                    </ol>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <div className="font-semibold text-[var(--ff-text)]">iPhone / iPad (Safari)</div>
                    <ol className="space-y-1 list-decimal pl-4">
                      <li>Apri questa pagina in <strong>Safari</strong>.</li>
                      <li>Tocca <strong>Condividi</strong> nella barra in basso.</li>
                      <li>Seleziona <strong>Aggiungi alla schermata Home</strong>.</li>
                    </ol>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <div className="font-semibold text-[var(--ff-text)]">Computer (Chrome / Edge)</div>
                    <ol className="space-y-1 list-decimal pl-4">
                      <li>Clicca l’icona di installazione nella barra degli indirizzi oppure apri il menu del browser.</li>
                      <li>Seleziona <strong>Installa app</strong>.</li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#6554D9] hover:bg-[#302B68] text-white text-xs font-semibold cursor-pointer"
            >
              Ho capito
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Modalità offline — Dati in cache</span>
    </div>
  );
}
