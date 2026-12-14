import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCheck2,
  FolderCheck,
  Landmark,
  ReceiptText,
} from 'lucide-react';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';

const ENEA_CPID = '496426-2026E-TOJVHWDJJRRICMHZ';
const CHECKLIST_STORAGE_KEY = 'myhome:tende-sole-ecobonus-todo:v1';

interface TaxTodoItem {
  id: string;
  label: string;
  detail: string;
}

const TAX_TODO_ITEMS: TaxTodoItem[] = [
  {
    id: 'enea-sign',
    label: 'Stampare e far firmare la scheda ENEA',
    detail: 'Far firmare alla tua ragazza la dichiarazione/scheda ENEA chiusa il 14/09/2026.',
  },
  {
    id: 'abano-docs',
    label: 'Ritirare documentazione ad Abano Terme',
    detail: 'Avvisare prima e ritirare il manuale di uso e manutenzione e i documenti cartacei.',
  },
  {
    id: 'cassetto-fiscale',
    label: 'Controllo Cassetto Fiscale (precompilata)',
    detail:
      'Accedere con SPID/CIE della tua ragazza e verificare in "Dati per la dichiarazione precompilata" che i bonifici parlanti siano caricati a suo nome.',
  },
  {
    id: 'vetrate-contabile-iva10',
    label: 'Archiviare contabile ING #3 (con TRN) e IVA 10% vetrate',
    detail:
      'Per le vetrate del 10/12/2026: conservare la contabile definitiva ING con TRN e CF insieme alla fattura VH FAT 2026_152 e alla dichiarazione IVA 10% firmata.',
  },
];

export function isTendeDaSoleProduct(title?: string | null): boolean {
  if (!title) return false;
  return /\btend[ae]\s*(?:da\s*)?sole\b|\bvetrat[ae]\b/i.test(title);
}

function readTodoState(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

interface TendeDaSoleTaxCardProps {
  /**
   * 'card' -> compact summary bar in desktop/tablet cards, expandable inline
   * 'sheet' -> full editorial dossier inside the mobile detail sheet
   * 'teaser' -> subtle 1-line indicator inside mobile list cards
   */
  variant: 'card' | 'sheet' | 'teaser';
  isList?: boolean;
}

export const TendeDaSoleTaxCard: React.FC<TendeDaSoleTaxCardProps> = ({
  variant,
  isList = false,
}) => {
  const [expanded, setExpanded] = useState(variant === 'sheet');
  const [copiedCpid, setCopiedCpid] = useState(false);
  const [todoDone, setTodoDone] = useState<Record<string, boolean>>(
    () => getAppSettings().tendeSoleTodoDone
  );
  const todoDoneRef = useRef(todoDone);
  todoDoneRef.current = todoDone;

  useEffect(() => {
    const syncFromStorage = () => {
      setTodoDone(readTodoState());
    };
    const unsubscribe = subscribeAppSettings((next) => {
      const prevMap = todoDoneRef.current;
      const nextMap = next.tendeSoleTodoDone;
      const prevKeys = Object.keys(prevMap).filter((k) => prevMap[k]);
      const nextKeys = Object.keys(nextMap).filter((k) => nextMap[k]);
      if (prevKeys.length !== nextKeys.length || nextKeys.some((k) => !prevMap[k])) {
        setTodoDone(nextMap);
      }
    });
    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('tende-sole-todo-sync', syncFromStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('tende-sole-todo-sync', syncFromStorage);
    };
  }, []);

  const completedCount = TAX_TODO_ITEMS.filter((t) => Boolean(todoDone[t.id])).length;
  const totalTodos = TAX_TODO_ITEMS.length;

  const toggleTodo = (id: string) => {
    setTodoDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) {
        delete next[id];
      }
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event('tende-sole-todo-sync'));
      } catch {
        // Ignore storage quota errors
      }
      updateAppSettings({ tendeSoleTodoDone: next });
      return next;
    });
  };

  const handleCopyCpid = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(ENEA_CPID);
      setCopiedCpid(true);
      window.setTimeout(() => setCopiedCpid(false), 1800);
    } catch {
      // Clipboard blocked or unavailable
    }
  };

  if (variant === 'teaser') {
    return (
      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400 truncate">
          <Landmark className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Ecobonus 50% · 730/2027 · ENEA chiusa</span>
        </span>
        <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {completedCount}/{totalTodos} da fare
        </span>
      </div>
    );
  }

  const isSheet = variant === 'sheet';

  return (
    <section
      aria-label="Detrazioni fiscali Ecobonus 50%"
      onClick={(e) => e.stopPropagation()}
      className={
        isSheet
          ? 'pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-4'
          : 'pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5'
      }
    >
      {/* Header / Summary Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-emerald-700 dark:text-emerald-400">
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span>Detrazioni fiscali · Ecobonus 50%</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug tabular-nums">
            Tende da sole &amp; vetrate · 3 bonifici · 10 quote annuali · Mod. 730/2027 · NoiPA
          </p>
        </div>

        {!isSheet && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs sm:text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0"
          >
            <span>{expanded ? 'Chiudi dossier' : `Dossier (${completedCount}/${totalTodos})`}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {expanded && (
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border-t border-slate-200/80 dark:border-slate-800/80">
          {/* 1. Quadro generale e rimborso IRPEF */}
          <div className="py-3 space-y-2">
            <h5 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <ReceiptText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Quadro generale e rimborso IRPEF</span>
            </h5>

            <dl
              className={
                isList && !isSheet
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-xs'
                  : 'space-y-2 text-xs'
              }
            >
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Intestataria e beneficiaria
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  La tua ragazza — comproprietaria dell&apos;immobile, docente di ruolo delle
                  medie con stipendio/cedolino <span className="font-semibold">NoiPA</span> e ampia
                  capienza IRPEF.
                </dd>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-0.5">
                <div className="space-y-0.5">
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Detrazione
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    50% in 10 quote annuali
                  </dd>
                  <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                    di pari importo
                  </dd>
                </div>

                <div className="space-y-0.5">
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Anno e dichiarazione
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    Spese 2026 → 730/2027
                  </dd>
                  <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                    prima rata estate 2027
                  </dd>
                </div>
              </div>

              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Come avviene il rimborso
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  Non arriva sul conto corrente in automatico dopo il bonifico, ma viene accreditato
                  direttamente in più sullo <span className="font-medium">statino/cedolino paga</span>{' '}
                  (indicando <span className="font-semibold">NoiPA</span> come sostituto d&apos;imposta),
                  con la prima rata nell&apos;estate 2027 (tipicamente luglio/agosto).
                </dd>
              </div>

              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Controllo sul portale
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  Verificare nel <span className="font-medium">Cassetto Fiscale</span> (con SPID/CIE
                  della tua ragazza) alla voce{' '}
                  <span className="italic">Dati per la dichiarazione precompilata</span> che i
                  bonifici parlanti risultino caricati a suo nome.
                </dd>
              </div>
            </dl>
          </div>

          {/* 2. Bonifico ING, Pratica ENEA & Metratura catastale */}
          <div className="py-3 space-y-2.5">
            <h5 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <FileCheck2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Bonifico ING, Pratica ENEA e Catasto</span>
            </h5>

            <dl
              className={
                isList && !isSheet
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs'
                  : 'space-y-2.5 text-xs'
              }
            >
              <div className="space-y-0.5">
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Bonifico parlante · Valuta 15/06/2026
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  Contabile ufficiale ING già disponibile: riporta esecuzione, codice TRN, dati
                  beneficiario/fattura e codice fiscale della tua ragazza.
                </dd>
                <dd className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Nota ING: subito dopo il bonifico genera un semplice riepilogo; dopo un paio di
                  giorni rilascia invece la ricevuta contabile ufficiale completa (con CF, valuta di
                  addebito e codice di riferimento TRN).
                </dd>
              </div>

              <div className="space-y-1.5">
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Pratica ENEA · Inviata e chiusa il 14/09/2026
                  </dt>
                  <dd className="text-slate-700 dark:text-slate-300">
                    Chiusa entro i 90 giorni · Superficie catastale impostata a{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      116 mq
                    </span>{' '}
                    da visura (senza aree scoperte) anziché 100 mq.
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-1.5 border-y border-slate-100 dark:border-slate-800/80">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Codice CPID ENEA
                    </span>
                    <code className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-all">
                      {ENEA_CPID}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCpid}
                    className="min-h-[38px] sm:min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0"
                  >
                    {copiedCpid ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copia</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </dl>
          </div>

          {/* 3. Cosa conservare ora (3 bonifici = 3 contabili) */}
          <div className="py-3 space-y-2.5">
            <h5 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <FolderCheck className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Cosa devi conservare ora (3 bonifici = 3 contabili)</span>
            </h5>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Assicurati soltanto di avere nel tuo archivio tutte e tre le contabili ufficiali ING
              (con il codice TRN e il Codice Fiscale della tua ragazza su ciascuna):
            </p>

            <ul className="space-y-2 text-xs">
              <li className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2 space-y-0.5">
                <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                  Contabile ING #1 · Acconto tende da sole
                </span>
                <span className="text-slate-700 dark:text-slate-300 leading-relaxed block">
                  Contabile ufficiale ING (TRN + CF) + relativa fattura di acconto.
                </span>
              </li>

              <li className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2 space-y-0.5">
                <span className="font-semibold text-slate-900 dark:text-slate-100 block tabular-nums">
                  Contabile ING #2 · Saldo tende da sole (15/06/2026)
                </span>
                <span className="text-slate-700 dark:text-slate-300 leading-relaxed block">
                  Contabile ufficiale ING (TRN + CF) + relativa fattura di saldo + ricevuta ENEA
                  firmata.
                </span>
              </li>

              <li className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2 space-y-0.5">
                <span className="font-semibold text-slate-900 dark:text-slate-100 block tabular-nums">
                  Contabile ING #3 · Vetrate (10/12/2026)
                </span>
                <span className="text-slate-700 dark:text-slate-300 leading-relaxed block">
                  Appena sarà pronta la contabile definitiva con TRN e CF + fattura{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    VH FAT 2026_152
                  </span>{' '}
                  + dichiarazione IVA 10% firmata.
                </span>
              </li>
            </ul>

            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              Nel <span className="font-semibold">Modello 730/2027</span> (a fine aprile 2027) li
              troverai caricati separatamente (o sommati per tipologia di intervento) e confluiranno
              tutti nello stesso rimborso del <span className="font-semibold">50% in 10 rate</span>{' '}
              sul cedolino <span className="font-semibold">NoiPA</span> della tua ragazza.
            </p>
          </div>

          {/* 4. Da fare (Checklist interattiva persistita in localStorage) */}
          <div className="pt-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Da fare</h5>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {completedCount}/{totalTodos} completati
              </span>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {TAX_TODO_ITEMS.map((todo) => {
                const isDone = Boolean(todoDone[todo.id]);
                return (
                  <li key={todo.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isDone}
                      onClick={() => toggleTodo(todo.id)}
                      className="w-full min-h-[44px] py-2 flex items-start gap-2.5 text-left transition-opacity hover:opacity-90"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 transition-colors ${
                          isDone
                            ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-slate-950'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {isDone && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span
                          className={`block text-xs font-medium leading-snug ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {todo.label}
                        </span>
                        <span
                          className={`block text-[11px] leading-snug ${
                            isDone
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {todo.detail}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
