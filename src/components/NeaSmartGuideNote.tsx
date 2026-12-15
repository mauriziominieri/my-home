import React, { useState } from 'react';
import { ChevronDown, Clock, DoorOpen, Home, Info } from 'lucide-react';

interface NeaSmartGuideNoteProps {
  compact?: boolean;
  defaultOpen?: boolean;
  className?: string;
}

export function NeaSmartGuideNote({
  compact = false,
  defaultOpen = false,
  className = '',
}: NeaSmartGuideNoteProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={`rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/85 dark:bg-slate-950/60 overflow-hidden ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-900/60 ${
          compact ? 'min-h-[38px] px-3 py-2' : 'min-h-[44px] px-4 py-2.5'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span
            className={`font-semibold text-slate-800 dark:text-slate-100 truncate ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            Guida app NeaSmart: stanze, omini Assenza/Presenza e orologio
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 text-slate-600 dark:text-slate-300 leading-relaxed ${
            compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'
          }`}
        >
          <p>
            Nella schermata <strong className="text-slate-900 dark:text-slate-100">Home</strong>{' '}
            dell&apos;app NeaSmart compare l&apos;elenco delle stanze con a destra la temperatura
            attualmente impostata. Toccando una stanza compaiono{' '}
            <strong className="text-slate-900 dark:text-slate-100">3 simboli</strong>:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <DoorOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Omino fuori casa</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                <strong className="text-slate-800 dark:text-slate-200">Modalità Assenza</strong>:
                toccalo per vedere o impostare la temperatura della modalità Assenza.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Omino dentro casa</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                <strong className="text-slate-800 dark:text-slate-200">Modalità Presenza</strong>:
                toccalo per vedere o impostare la temperatura della modalità Presenza.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 space-y-1">
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Orologio</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Attiva il passaggio automatico tra Assenza e Presenza secondo la fascia oraria
                impostata nella tabbar con l&apos;icona dell&apos;orologio.
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
            <div>
              <strong className="text-slate-900 dark:text-slate-100">
                Presenza + Orologio illuminati:
              </strong>{' '}
              esempio con fascia oraria{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                10:00–16:00
              </span>
              , significa che la stanza è in modalità Presenza perché siamo dentro la fascia
              oraria; scattate le{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                16:01
              </span>
              , appena usciti dalla fascia, passerà automaticamente alla modalità Assenza.
            </div>
            <div>
              <strong className="text-slate-900 dark:text-slate-100">
                Solo Orologio illuminato
              </strong>{' '}
              (toccando l&apos;orologio nella schermata della stanza, con Assenza e Presenza spenti):
              quella temperatura manuale resterà impostata per la stanza fino alla prossima
              attivazione o disattivazione della modalità Presenza/Assenza.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
