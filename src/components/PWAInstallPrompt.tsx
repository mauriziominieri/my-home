import React, { useEffect, useState } from 'react';
import {
  Download,
  Maximize2,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'drawer';
  containerClassName?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  containerClassName,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const wrap = (node: React.ReactNode) =>
    containerClassName ? <div className={containerClassName}>{node}</div> : <>{node}</>;

  if (isInstallable) {
    return wrap(
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Installa My Home come app a schermo intero"
        className={
          variant === 'drawer'
            ? 'w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:text-slate-950 transition-colors'
            : 'min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-brand-300 dark:border-brand-500/40 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-500/25 transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Installa App</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    return wrap(
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          aria-label={
            isAndroid
              ? 'Apri a schermo intero su Android senza barra del browser'
              : 'Apri a schermo intero su iPhone senza barra Safari'
          }
          className={
            variant === 'drawer'
              ? 'w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-brand-300 dark:border-brand-500/40 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 transition-colors'
              : 'min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap'
          }
        >
          <Maximize2 className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
          <span>{variant === 'drawer' ? 'Usa a schermo intero' : 'Schermo intero'}</span>
        </button>

        {showGuide && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4"
          >
            <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4">
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {isAndroid
                        ? 'Rimuovi la barra del browser su Android'
                        : 'Rimuovi la barra Safari su iPhone'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Apri My Home a schermo intero come un’app nativa
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Chiudi guida schermo intero"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isAndroid ? (
                <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div className="min-w-0">
                      Tocca il menu{' '}
                      <span className="inline-flex items-center gap-0.5 font-semibold text-slate-900 dark:text-white">
                        <MoreVertical className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 inline" />
                        ⋮
                      </span>{' '}
                      accanto alla barra degli indirizzi del browser (Chrome, Samsung Internet o Edge).
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div className="min-w-0">
                      Tocca{' '}
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                        <PlusSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 inline" />
                        Aggiungi a schermata Home
                      </span>{' '}
                      (o <strong className="text-slate-900 dark:text-white">Installa app</strong>) e poi aprila dall’icona creata.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div className="min-w-0">
                      Tocca il tasto{' '}
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                        <Share className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 inline" />
                        Condividi
                      </span>{' '}
                      nella barra in basso di Safari (o sul menu{' '}
                      <span className="font-semibold">•••</span>).
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div className="min-w-0">
                      Scorri e seleziona{' '}
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                        <PlusSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 inline" />
                        Aggiungi alla schermata Home
                      </span>
                      , poi apri l’app dalla nuova icona.
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isAndroid ? (
                  <>
                    Suggerimento rapido: anche dentro Chrome la barra indirizzi si nasconde automaticamente mentre scorri verso il basso.
                  </>
                ) : (
                  <>
                    Suggerimento rapido: anche dentro Safari puoi ridurre la barra toccando{' '}
                    <strong className="text-slate-700 dark:text-slate-300">aA / ••• → Nascondi barra strumenti</strong> oppure scorrendo verso il basso.
                  </>
                )}
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Ho capito
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-[calc(3.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline — dati in cache</span>
    </div>
  );
};
