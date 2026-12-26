import { useState } from 'react';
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
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const showAndroidManualOption = !isInstallable && !isIOS;

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/45 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-sky-200" />
          Installa app
        </button>
      ) : variant === 'mobile-icon' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Installa app"
          title="Installa su Android"
          className="w-9 h-9 flex items-center justify-center rounded-full text-white hover:bg-white/15 cursor-pointer"
        >
          <Download className="w-5 h-5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF6FF] hover:bg-sky-100 border border-sky-300 text-[#0B3B8C] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#0EA5E9]" />
          <span className="hidden sm:inline">Installa app</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#082452]/65 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-sky-200 text-[#0B2A5B] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEF6FF] border border-sky-200 flex items-center justify-center text-[#0B3B8C]">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[#0B2F6B]">
                  {isIOS ? 'Installa su iPhone / iPad' : 'Installa su Android'}
                </h3>
                <p className="text-[11px] text-[#5574A6]">
                  Usa LEGHE FANTAFUTSAL™ a schermo intero
                </p>
              </div>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#2D4A7C] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Apri questa pagina in <strong>Safari</strong>.
                </li>
                <li>
                  Tocca il pulsante <strong>Condividi</strong> nella barra in basso.
                </li>
                <li>
                  Seleziona <strong>Aggiungi alla schermata Home</strong>.
                </li>
              </ol>
            ) : showAndroidManualOption ? (
              <div className="space-y-3 text-xs text-[#2D4A7C] leading-relaxed">
                <ol className="space-y-1.5 list-decimal pl-4">
                  <li>
                    Apri l’app in <strong>Google Chrome</strong> su Android.
                  </li>
                  <li>
                    Tocca il menu <strong>⋮</strong> in alto a destra.
                  </li>
                  <li>
                    Premi <strong>Installa app</strong> oppure <strong>Aggiungi a schermata Home</strong>.
                  </li>
                </ol>
                <div className="p-2.5 rounded-lg bg-[#F4F9FF] border border-sky-200 text-[11px] text-[#4A6797]">
                  Per generare un file <strong>.APK</strong> firmabile, pubblica l’app e inserisci il link pubblico su{' '}
                  <strong>PWABuilder.com</strong>.
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#1256C9] hover:bg-[#0B3B8C] text-white text-xs font-semibold cursor-pointer"
            >
              Ho capito
            </button>
          </div>
        </div>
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
