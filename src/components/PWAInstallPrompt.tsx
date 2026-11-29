import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Maximize2,
  Minimize2,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { triggerHaptic } from '../utils/haptics';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'drawer';
  containerClassName?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  containerClassName,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isFullscreen,
    isInIframe,
    install,
    toggleFullscreen,
  } = usePWAInstall();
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

  async function handleFullscreenClick() {
    triggerHaptic('light');
    const result = await toggleFullscreen();
    if (result === 'unsupported') {
      setShowGuide(true);
    }
  }

  const fullscreenLabel = isFullscreen
    ? variant === 'drawer'
      ? 'Esci da schermo intero'
      : 'Esci'
    : variant === 'drawer'
      ? 'Usa a schermo intero'
      : 'Schermo intero';

  const FullscreenIcon = isFullscreen ? Minimize2 : Maximize2;

  const guideModal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          >
            <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up">
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {isIOS
                        ? 'Rimuovi la barra Safari su iPhone'
                        : isAndroid
                          ? 'Rimuovi la barra del browser su Android'
                          : 'Schermo intero bloccato dal browser'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isIOS
                        ? 'Apple non permette ai siti web di nascondere la barra Safari con un tasto: usa la schermata Home.'
                        : isInIframe
                          ? 'Apri il sito in una scheda diretta del browser o installalo come app.'
                          : 'Apri My Home a schermo intero come un’app nativa'}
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

              {isIOS ? (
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
                      , poi aprila dalla nuova icona senza nessuna barra.
                    </div>
                  </div>
                </div>
              ) : isAndroid ? (
                <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  {isInstallable && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowGuide(false);
                        void install();
                      }}
                      className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:text-slate-950 transition-colors"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Installa subito come App</span>
                    </button>
                  )}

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
                      del browser (Chrome, Samsung Internet o Edge).
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div className="min-w-0">
                      Seleziona{' '}
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                        <PlusSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 inline" />
                        Aggiungi a schermata Home
                      </span>{' '}
                      (o <strong className="text-slate-900 dark:text-white">Installa app</strong>) per rimuovere la barra di ricerca.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  Il riquadro attuale impedisce lo schermo intero automatico. Apri la pagina in una scheda diretta del browser oppure premi{' '}
                  <strong className="text-slate-900 dark:text-white">F11</strong> (o{' '}
                  <strong className="text-slate-900 dark:text-white">⌘ + Ctrl + F</strong> su Mac).
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isIOS ? (
                  <>
                    Suggerimento rapido dentro Safari: tocca{' '}
                    <strong className="text-slate-700 dark:text-slate-300">aA / ••• → Nascondi barra strumenti</strong> per ridurre subito la barra senza installare nulla.
                  </>
                ) : isAndroid ? (
                  <>
                    Suggerimento rapido: se stai aprendo il link da WhatsApp/Telegram, tocca <strong className="text-slate-700 dark:text-slate-300">Apri nel browser</strong> (Chrome) per attivare lo schermo intero.
                  </>
                ) : null}
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Ho capito
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return wrap(
    <div
      className={
        variant === 'drawer'
          ? 'space-y-2'
          : 'inline-flex items-center gap-1.5'
      }
    >
      {isInstallable && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            void install();
          }}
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
      )}

      <button
        type="button"
        onClick={() => void handleFullscreenClick()}
        aria-pressed={isFullscreen}
        aria-label={
          isFullscreen
            ? 'Esci dallo schermo intero'
            : isAndroid
              ? 'Apri a schermo intero su Android senza barra del browser'
              : isIOS
                ? 'Apri a schermo intero su iPhone senza barra Safari'
                : 'Attiva schermo intero'
        }
        className={
          variant === 'drawer'
            ? 'w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-brand-300 dark:border-brand-500/40 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 transition-colors'
            : `min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                isFullscreen
                  ? 'border-brand-300 dark:border-brand-500/40 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`
        }
      >
        <FullscreenIcon className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
        <span>{fullscreenLabel}</span>
      </button>

      {guideModal}
    </div>
  );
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
