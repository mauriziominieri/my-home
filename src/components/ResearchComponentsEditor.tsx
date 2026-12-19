import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  CircuitBoard,
  Cpu,
  ExternalLink,
  Fan,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  MemoryStick,
  Monitor,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type { ProductComponentRole, ProductResearchComponent } from '../types/home';
import {
  computeProductComponentsTotal,
  getProductComponentRoleLabel,
  PRODUCT_COMPONENT_ROLES,
} from '../utils/researchHelpers';

function formatEur(val: number): string {
  return val.toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function parsePriceDraft(raw: string): number | undefined {
  const clean = raw.trim().replace(/\s+/g, '').replace('€', '').replace(',', '.');
  if (!clean) return undefined;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.min(1000000, Math.round(num * 100) / 100);
}

function normalizeComponentUrl(raw: string): { valid?: string; error?: string } {
  const trimmed = raw.trim().slice(0, 1000);
  if (!trimmed) return {};
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#]|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  if (!/^https?:\/\/\S+\.\S+/i.test(withScheme)) {
    return { error: 'Inserisci un link valido (es. https://www.amazon.it/...)' };
  }
  return { valid: withScheme.slice(0, 1000) };
}

function formatComponentSaveError(err: unknown): string {
  const raw = err instanceof Error ? err.message.trim() : String(err || '').trim();
  if (!raw) return 'Salvataggio del componente non riuscito.';
  const lower = raw.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    let email = '';
    try {
      const parsed = JSON.parse(raw) as { authInfo?: { email?: string } };
      email = String(parsed?.authInfo?.email || '').trim().toLowerCase();
    } catch {
      email = '';
    }
    if (email && email !== 'mauminieri@gmail.com' && email !== 'dellangeloroberta@gmail.com') {
      return `Permessi insufficienti per salvare con l'account ${email}. Accedi con un account autorizzato della casa oppure attiva la modalità Test.`;
    }
    return 'Permessi Firestore insufficienti per salvare la foto o i componenti desiderati: le nuove regole Firestore devono essere pubblicate sul database attivo.';
  }
  return raw;
}

function getRolePlaceholderIcon(role: ProductComponentRole) {
  switch (role) {
    case 'cpu':
      return Cpu;
    case 'motherboard':
      return CircuitBoard;
    case 'ram':
      return MemoryStick;
    case 'gpu':
      return Monitor;
    case 'storage':
      return HardDrive;
    case 'psu':
      return Zap;
    case 'cooler':
    case 'fan':
      return Fan;
    case 'case':
      return Box;
    default:
      return Package;
  }
}

export interface InspectedComponentInfo {
  imageUrl?: string;
  store?: string;
  priceEur?: number;
}

interface ResearchComponentsEditorProps {
  components: ProductResearchComponent[];
  onChange: (next: ProductResearchComponent[]) => void;
  onApplyTotalToPrice?: (totalEur: number) => void;
  onApplyTotalToPaid?: (totalEur: number) => void;
  showApplyToPaid?: boolean;
  onInspectComponentUrl?: (url: string) => Promise<InspectedComponentInfo>;
}

export const ResearchComponentsEditor: React.FC<ResearchComponentsEditorProps> = ({
  components,
  onChange,
  onApplyTotalToPrice,
  onApplyTotalToPaid,
  showApplyToPaid = false,
  onInspectComponentUrl,
}) => {
  const [expanded, setExpanded] = useState(components.length > 0);
  const [draftRole, setDraftRole] = useState<ProductComponentRole>('cpu');
  const [draftName, setDraftName] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftStore, setDraftStore] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftPurchased, setDraftPurchased] = useState(false);
  const [fetchingDraftPhoto, setFetchingDraftPhoto] = useState(false);
  const [fetchingItemIds, setFetchingItemIds] = useState<Record<string, true>>({});
  const draftTimerRef = useRef<number | null>(null);
  const draftSeqRef = useRef(0);
  const lastDraftFetchedRef = useRef('');
  const itemTimersRef = useRef<Record<string, number>>({});
  const itemSeqRef = useRef<Record<string, number>>({});
  const lastItemFetchedRef = useRef<Record<string, string>>({});
  const componentsRef = useRef(components);
  componentsRef.current = components;

  useEffect(() => {
    return () => {
      if (draftTimerRef.current !== null) window.clearTimeout(draftTimerRef.current);
      for (const timer of Object.values(itemTimersRef.current)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const totalEur = computeProductComponentsTotal(components);
  const purchasedCount = components.filter((c) => c.purchased).length;

  const inspectDraftUrl = async (rawUrl: string, force = false) => {
    if (!onInspectComponentUrl) return;
    const validUrl = normalizeComponentUrl(rawUrl).valid;
    if (!validUrl) return;
    if (!force && lastDraftFetchedRef.current === validUrl) return;
    lastDraftFetchedRef.current = validUrl;
    const seq = ++draftSeqRef.current;
    setFetchingDraftPhoto(true);
    try {
      const info = await onInspectComponentUrl(validUrl);
      if (draftSeqRef.current !== seq) return;
      if (info.imageUrl) {
        setDraftImageUrl(info.imageUrl);
      }
      if (info.store) {
        setDraftStore((prev) => prev.trim() || info.store!.slice(0, 60));
      }
      if (typeof info.priceEur === 'number' && info.priceEur > 0) {
        setDraftPrice((prev) => prev.trim() || String(info.priceEur));
      }
    } catch {
      if (draftSeqRef.current === seq) {
        lastDraftFetchedRef.current = '';
      }
    } finally {
      if (draftSeqRef.current === seq) {
        setFetchingDraftPhoto(false);
      }
    }
  };

  const scheduleDraftInspect = (rawUrl: string, immediate = false) => {
    if (!onInspectComponentUrl) return;
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    const validUrl = normalizeComponentUrl(rawUrl).valid;
    if (!validUrl) return;
    if (immediate) {
      void inspectDraftUrl(validUrl);
    } else {
      draftTimerRef.current = window.setTimeout(() => {
        draftTimerRef.current = null;
        void inspectDraftUrl(validUrl);
      }, 550);
    }
  };

  const inspectExistingItemUrl = async (id: string, rawUrl: string, force = false) => {
    if (!onInspectComponentUrl) return;
    const validUrl = normalizeComponentUrl(rawUrl).valid;
    if (!validUrl) return;
    if (!force && lastItemFetchedRef.current[id] === validUrl) return;
    lastItemFetchedRef.current[id] = validUrl;
    const seq = (itemSeqRef.current[id] || 0) + 1;
    itemSeqRef.current[id] = seq;
    setFetchingItemIds((prev) => ({ ...prev, [id]: true }));
    try {
      const info = await onInspectComponentUrl(validUrl);
      if (itemSeqRef.current[id] !== seq) return;
      const latest = componentsRef.current.find((c) => c.id === id);
      if (!latest) return;
      const patch: Partial<ProductResearchComponent> = {};
      if (info.imageUrl) patch.imageUrl = info.imageUrl;
      if (!latest.store && info.store) patch.store = info.store.slice(0, 60);
      if (
        typeof latest.priceEur !== 'number' &&
        typeof info.priceEur === 'number' &&
        info.priceEur > 0
      ) {
        patch.priceEur = info.priceEur;
      }
      if (Object.keys(patch).length > 0) {
        onChange(
          componentsRef.current.map((c) => (c.id === id ? { ...c, ...patch } : c))
        );
      }
    } catch {
      if (itemSeqRef.current[id] === seq) {
        delete lastItemFetchedRef.current[id];
      }
    } finally {
      if (itemSeqRef.current[id] === seq) {
        setFetchingItemIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }
  };

  const scheduleExistingItemInspect = (id: string, rawUrl: string, immediate = false) => {
    if (!onInspectComponentUrl) return;
    if (itemTimersRef.current[id] !== undefined) {
      window.clearTimeout(itemTimersRef.current[id]);
      delete itemTimersRef.current[id];
    }
    const validUrl = normalizeComponentUrl(rawUrl).valid;
    if (!validUrl) return;
    if (immediate) {
      void inspectExistingItemUrl(id, validUrl);
    } else {
      itemTimersRef.current[id] = window.setTimeout(() => {
        delete itemTimersRef.current[id];
        void inspectExistingItemUrl(id, validUrl);
      }, 550);
    }
  };

  const handleAdd = () => {
    const cleanName = draftName.trim().slice(0, 120);
    if (!cleanName) return;
    if (components.length >= 24) return;
    const price = parsePriceDraft(draftPrice);
    const validUrl = normalizeComponentUrl(draftUrl).valid;
    const validImageUrl = normalizeComponentUrl(draftImageUrl).valid;
    const cleanStore = draftStore.trim().slice(0, 60) || undefined;
    const cleanNotes = draftNotes.trim().slice(0, 200) || undefined;
    const nextItem: ProductResearchComponent = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: draftRole,
      name: cleanName,
      ...(typeof price === 'number' ? { priceEur: price } : {}),
      ...(cleanStore ? { store: cleanStore } : {}),
      ...(validUrl ? { url: validUrl } : {}),
      ...(validImageUrl ? { imageUrl: validImageUrl } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(draftPurchased ? { purchased: true } : {}),
    };
    onChange([...components, nextItem]);
    setDraftName('');
    setDraftPrice('');
    setDraftStore('');
    setDraftUrl('');
    setDraftImageUrl('');
    setDraftNotes('');
    setDraftPurchased(false);
    lastDraftFetchedRef.current = '';
    draftSeqRef.current += 1;
    setFetchingDraftPhoto(false);
    const idx = PRODUCT_COMPONENT_ROLES.findIndex((r) => r.id === draftRole);
    if (idx >= 0 && idx < PRODUCT_COMPONENT_ROLES.length - 1) {
      setDraftRole(PRODUCT_COMPONENT_ROLES[idx + 1].id);
    }
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<ProductResearchComponent>
  ) => {
    onChange(
      components.map((c) => {
        if (c.id !== id) return c;
        const merged: ProductResearchComponent = { ...c, ...patch };
        if (merged.priceEur === undefined) delete merged.priceEur;
        if (!merged.url) delete merged.url;
        if (!merged.imageUrl) delete merged.imageUrl;
        if (!merged.store) delete merged.store;
        if (!merged.notes) delete merged.notes;
        if (!merged.purchased) delete merged.purchased;
        return merged;
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    onChange(components.filter((c) => c.id !== id));
  };

  return (
    <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/45 dark:bg-indigo-950/20 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-indigo-50/80 dark:hover:bg-indigo-950/35 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
            Componenti configurazione
          </span>
          {components.length > 0 && (
            <span className="text-[11px] font-mono font-semibold tabular-nums text-indigo-700 dark:text-indigo-300 shrink-0">
              {purchasedCount}/{components.length} · {formatEur(totalEur)}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-indigo-200/60 dark:border-indigo-500/20">
          {components.length > 0 && (
            <div className="space-y-1.5">
              {components.map((cmp) => (
                <div
                  key={cmp.id}
                  className="p-2 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                    <select
                      value={cmp.role}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          role: e.target.value as ProductComponentRole,
                        })
                      }
                      aria-label="Tipo componente"
                      className="h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100 shrink-0"
                    >
                      {PRODUCT_COMPONENT_ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      maxLength={120}
                      value={cmp.name}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, { name: e.target.value })
                      }
                      placeholder="Es. AMD Ryzen 7 7800X3D"
                      className="flex-1 min-w-[140px] h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={
                          typeof cmp.priceEur === 'number' ? String(cmp.priceEur) : ''
                        }
                        onBlur={(e) =>
                          handleUpdateItem(cmp.id, {
                            priceEur: parsePriceDraft(e.target.value),
                          })
                        }
                        placeholder="€"
                        aria-label="Prezzo componente"
                        className="w-20 sm:w-16 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateItem(cmp.id, { purchased: !cmp.purchased })
                        }
                        title={
                          cmp.purchased
                            ? 'Segnato come acquistato'
                            : 'Segna come acquistato'
                        }
                        className={`w-9 h-9 sm:w-7 sm:h-7 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
                          cmp.purchased
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-400 hover:text-emerald-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(cmp.id)}
                        title="Rimuovi componente"
                        className="w-9 h-9 sm:w-7 sm:h-7 rounded-md border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center shrink-0 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <div className="relative flex items-center">
                      <input
                        type="url"
                        maxLength={1000}
                        value={cmp.url || ''}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          handleUpdateItem(cmp.id, {
                            url: nextVal || undefined,
                          });
                          scheduleExistingItemInspect(cmp.id, nextVal, false);
                        }}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData('text');
                          if (pasted && normalizeComponentUrl(pasted).valid) {
                            scheduleExistingItemInspect(cmp.id, pasted, true);
                          }
                        }}
                        onBlur={(e) => {
                          const res = normalizeComponentUrl(e.target.value);
                          const normalizedVal =
                            res.valid ||
                            (e.target.value.trim() ? e.target.value.trim() : undefined);
                          handleUpdateItem(cmp.id, {
                            url: normalizedVal,
                          });
                          if (res.valid && !cmp.imageUrl) {
                            scheduleExistingItemInspect(cmp.id, res.valid, true);
                          }
                        }}
                        placeholder="Link prodotto (foto automatica)"
                        className="w-full h-9 sm:h-6.5 px-2 pr-7 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                      />
                      {fetchingItemIds[cmp.id] && (
                        <Loader2 className="w-3 h-3 animate-spin text-indigo-500 absolute right-2 pointer-events-none" />
                      )}
                    </div>
                    <input
                      type="url"
                      maxLength={1000}
                      value={cmp.imageUrl || ''}
                      onChange={(e) => {
                        handleUpdateItem(cmp.id, {
                          imageUrl: e.target.value || undefined,
                        });
                      }}
                      onBlur={(e) => {
                        const res = normalizeComponentUrl(e.target.value);
                        handleUpdateItem(cmp.id, {
                          imageUrl:
                            res.valid ||
                            (e.target.value.trim() ? e.target.value.trim() : undefined),
                        });
                      }}
                      placeholder="Link immagine (https://...)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      maxLength={60}
                      value={cmp.store || ''}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          store: e.target.value.slice(0, 60) || undefined,
                        })
                      }
                      placeholder="Negozio (es. Amazon)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      maxLength={200}
                      value={cmp.notes || ''}
                      onChange={(e) =>
                        handleUpdateItem(cmp.id, {
                          notes: e.target.value.slice(0, 200) || undefined,
                        })
                      }
                      placeholder="Nota breve (es. 2x16GB CL30)"
                      className="h-9 sm:h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 px-1">
                <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
                  Totale componenti:{' '}
                  <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                    {formatEur(totalEur)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onApplyTotalToPrice && totalEur > 0 && (
                    <button
                      type="button"
                      onClick={() => onApplyTotalToPrice(totalEur)}
                      className="h-7 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      Usa come prezzo
                    </button>
                  )}
                  {onApplyTotalToPaid && showApplyToPaid && totalEur > 0 && (
                    <button
                      type="button"
                      onClick={() => onApplyTotalToPaid(totalEur)}
                      className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      Usa come pagato
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {components.length < 24 && (
            <div className="p-2.5 rounded-lg border border-dashed border-indigo-300 dark:border-indigo-500/40 bg-white/80 dark:bg-slate-900/60 space-y-2">
              <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                Aggiungi componente ({components.length}/24)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <select
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value as ProductComponentRole)}
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100"
                >
                  {PRODUCT_COMPONENT_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                  placeholder="Nome modello (es. RTX 4070 Super)"
                  className="sm:col-span-6 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  placeholder="Prezzo €"
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <div className="relative flex items-center">
                  <input
                    type="url"
                    maxLength={1000}
                    value={draftUrl}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setDraftUrl(nextVal);
                      scheduleDraftInspect(nextVal, false);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted && normalizeComponentUrl(pasted).valid) {
                        scheduleDraftInspect(pasted, true);
                      }
                    }}
                    onBlur={(e) => {
                      const res = normalizeComponentUrl(e.target.value);
                      if (res.valid && !draftImageUrl.trim()) {
                        scheduleDraftInspect(res.valid, true);
                      }
                    }}
                    placeholder="Link prodotto (foto automatica)"
                    className="w-full h-9 sm:h-7 px-2 pr-7 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  {fetchingDraftPhoto && (
                    <Loader2 className="w-3 h-3 animate-spin text-indigo-500 absolute right-2 pointer-events-none" />
                  )}
                </div>
                <input
                  type="url"
                  maxLength={1000}
                  value={draftImageUrl}
                  onChange={(e) => setDraftImageUrl(e.target.value)}
                  placeholder="Link immagine (opzionale, https://...)"
                  className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="text"
                  maxLength={60}
                  value={draftStore}
                  onChange={(e) => setDraftStore(e.target.value)}
                  placeholder="Negozio (opzionale)"
                  className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Note (opzionale)"
                  className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draftPurchased}
                    onChange={(e) => setDraftPurchased(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>Già acquistato</span>
                </label>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!draftName.trim()}
                  className="min-h-[38px] sm:min-h-0 h-8 sm:h-7 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Aggiungi</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

type ListTarget = 'current' | 'desired';

interface ResearchComponentsListProps {
  components: ProductResearchComponent[];
  desiredComponents?: ProductResearchComponent[];
  compact?: boolean;
  readOnly?: boolean;
  onUpdateComponent?: (
    componentId: string,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onDeleteComponent?: (componentId: string) => Promise<void> | void;
  onAddDesiredComponent?: (nextComponent: ProductResearchComponent) => Promise<void> | void;
  onUpdateDesiredComponent?: (
    componentId: string,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onDeleteDesiredComponent?: (componentId: string) => Promise<void> | void;
  onPromoteDesiredComponent?: (componentId: string) => Promise<void> | void;
  onInspectComponentUrl?: (url: string) => Promise<InspectedComponentInfo>;
}

export const ResearchComponentsList: React.FC<ResearchComponentsListProps> = ({
  components,
  desiredComponents = [],
  compact = false,
  readOnly = true,
  onUpdateComponent,
  onDeleteComponent,
  onAddDesiredComponent,
  onUpdateDesiredComponent,
  onDeleteDesiredComponent,
  onPromoteDesiredComponent,
  onInspectComponentUrl,
}) => {
  const [showAllCurrent, setShowAllCurrent] = useState(false);
  const [showAllDesired, setShowAllDesired] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({});

  // Inline editor state (shared between current & desired grids)
  const [editingTarget, setEditingTarget] = useState<ListTarget | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<ProductComponentRole>('gpu');
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editStore, setEditStore] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editPhotoStatus, setEditPhotoStatus] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [fetchingPhoto, setFetchingPhoto] = useState(false);
  const editFetchTimerRef = useRef<number | null>(null);
  const editFetchSeqRef = useRef(0);
  const lastAutoFetchedEditUrlRef = useRef('');

  // Quick-add form state for desired components
  const [addingDesired, setAddingDesired] = useState(false);
  const [addRole, setAddRole] = useState<ProductComponentRole>('gpu');
  const [addName, setAddName] = useState('');
  const [addUrl, setAddUrl] = useState('');
  const [addImageUrl, setAddImageUrl] = useState('');
  const [addStore, setAddStore] = useState('');
  const [addPrice, setAddPrice] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [addPhotoStatus, setAddPhotoStatus] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);
  const [fetchingAddPhoto, setFetchingAddPhoto] = useState(false);
  const addFetchTimerRef = useRef<number | null>(null);
  const addFetchSeqRef = useRef(0);
  const lastAutoFetchedAddUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (editFetchTimerRef.current !== null) window.clearTimeout(editFetchTimerRef.current);
      if (addFetchTimerRef.current !== null) window.clearTimeout(addFetchTimerRef.current);
    };
  }, []);

  const hasCurrent = Boolean(components && components.length > 0);
  const hasDesired = Boolean(desiredComponents && desiredComponents.length > 0);
  const canEditCurrent = !readOnly && Boolean(onUpdateComponent);
  const canAddDesired = !readOnly && Boolean(onAddDesiredComponent);
  const canEditDesired = !readOnly && Boolean(onUpdateDesiredComponent);

  if (!hasCurrent && !hasDesired) return null;

  const currentTotalEur = computeProductComponentsTotal(components);
  const desiredTotalEur = computeProductComponentsTotal(desiredComponents);
  const visibleCurrent =
    showAllCurrent || !compact || components.length <= 5
      ? components
      : components.slice(0, 5);
  const visibleDesired =
    showAllDesired || !compact || desiredComponents.length <= 5
      ? desiredComponents
      : desiredComponents.slice(0, 5);

  const openEditor = (target: ListTarget, cmp: ProductResearchComponent) => {
    const allowed = target === 'current' ? canEditCurrent : canEditDesired;
    if (!allowed) return;
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    editFetchSeqRef.current += 1;
    setFetchingPhoto(false);
    setAddingDesired(false);
    setEditingTarget(target);
    setEditingId(cmp.id);
    setEditRole(cmp.role);
    setEditName(cmp.name);
    setEditUrl(cmp.url || '');
    setEditImageUrl(cmp.imageUrl || '');
    setEditStore(cmp.store || '');
    setEditPrice(typeof cmp.priceEur === 'number' ? String(cmp.priceEur) : '');
    setEditNotes(cmp.notes || '');
    setEditError(null);
    setEditPhotoStatus(null);
    lastAutoFetchedEditUrlRef.current =
      cmp.url && cmp.imageUrl ? normalizeComponentUrl(cmp.url).valid || '' : '';
  };

  const closeEditor = () => {
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    editFetchSeqRef.current += 1;
    setFetchingPhoto(false);
    setEditingTarget(null);
    setEditingId(null);
    setEditError(null);
    setEditPhotoStatus(null);
    lastAutoFetchedEditUrlRef.current = '';
  };

  const openAddDesired = () => {
    if (!canAddDesired) return;
    closeEditor();
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    addFetchSeqRef.current += 1;
    setFetchingAddPhoto(false);
    setAddError(null);
    setAddPhotoStatus(null);
    lastAutoFetchedAddUrlRef.current = '';
    setAddingDesired(true);
  };

  const resetAddDesired = () => {
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    addFetchSeqRef.current += 1;
    setFetchingAddPhoto(false);
    setAddName('');
    setAddUrl('');
    setAddImageUrl('');
    setAddStore('');
    setAddPrice('');
    setAddNotes('');
    setAddError(null);
    setAddPhotoStatus(null);
    lastAutoFetchedAddUrlRef.current = '';
    setAddingDesired(false);
  };

  const runFetchPhotoForEdit = async (
    rawUrl: string,
    options?: { force?: boolean; silentIfMissing?: boolean }
  ): Promise<InspectedComponentInfo | null> => {
    if (!onInspectComponentUrl) return null;
    const urlRes = normalizeComponentUrl(rawUrl);
    if (!urlRes.valid) {
      if (!options?.silentIfMissing) {
        setEditError(urlRes.error || 'Inserisci prima il link del componente.');
      }
      return null;
    }
    if (!options?.force && lastAutoFetchedEditUrlRef.current === urlRes.valid) {
      return null;
    }
    lastAutoFetchedEditUrlRef.current = urlRes.valid;
    const seq = ++editFetchSeqRef.current;
    setFetchingPhoto(true);
    setEditError(null);
    setEditPhotoStatus('Recupero automatico foto...');
    try {
      const info = await onInspectComponentUrl(urlRes.valid);
      if (editFetchSeqRef.current !== seq) return null;
      setEditUrl(urlRes.valid);
      if (info.imageUrl) {
        setEditImageUrl(info.imageUrl);
        setEditPhotoStatus('Foto recuperata automaticamente.');
      } else {
        setEditPhotoStatus(null);
        setEditError('Nessuna foto trovata dal link. Puoi incollare il link immagine qui sotto.');
      }
      if (info.store) {
        setEditStore((prev) => prev.trim() || info.store!.slice(0, 60));
      }
      if (typeof info.priceEur === 'number' && info.priceEur > 0) {
        setEditPrice((prev) => prev.trim() || String(info.priceEur));
      }
      return info;
    } catch {
      if (editFetchSeqRef.current === seq) {
        lastAutoFetchedEditUrlRef.current = '';
        setEditPhotoStatus(null);
        setEditError('Impossibile recuperare la foto automaticamente dal link.');
      }
      return null;
    } finally {
      if (editFetchSeqRef.current === seq) {
        setFetchingPhoto(false);
      }
    }
  };

  const scheduleAutoFetchForEdit = (rawUrl: string, immediate = false) => {
    if (!onInspectComponentUrl) return;
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    const urlRes = normalizeComponentUrl(rawUrl);
    if (!urlRes.valid) return;
    if (immediate) {
      void runFetchPhotoForEdit(urlRes.valid, { silentIfMissing: true });
    } else {
      editFetchTimerRef.current = window.setTimeout(() => {
        editFetchTimerRef.current = null;
        void runFetchPhotoForEdit(urlRes.valid!, { silentIfMissing: true });
      }, 550);
    }
  };

  const runFetchPhotoForAdd = async (
    rawUrl: string,
    options?: { force?: boolean; silentIfMissing?: boolean }
  ): Promise<InspectedComponentInfo | null> => {
    if (!onInspectComponentUrl) return null;
    const urlRes = normalizeComponentUrl(rawUrl);
    if (!urlRes.valid) {
      if (!options?.silentIfMissing) {
        setAddError(urlRes.error || 'Inserisci prima il link del componente.');
      }
      return null;
    }
    if (!options?.force && lastAutoFetchedAddUrlRef.current === urlRes.valid) {
      return null;
    }
    lastAutoFetchedAddUrlRef.current = urlRes.valid;
    const seq = ++addFetchSeqRef.current;
    setFetchingAddPhoto(true);
    setAddError(null);
    setAddPhotoStatus('Recupero automatico foto...');
    try {
      const info = await onInspectComponentUrl(urlRes.valid);
      if (addFetchSeqRef.current !== seq) return null;
      setAddUrl(urlRes.valid);
      if (info.imageUrl) {
        setAddImageUrl(info.imageUrl);
        setAddPhotoStatus('Foto recuperata automaticamente.');
      } else {
        setAddPhotoStatus(null);
        setAddError('Nessuna foto trovata dal link. Puoi incollare il link immagine qui sotto.');
      }
      if (info.store) {
        setAddStore((prev) => prev.trim() || info.store!.slice(0, 60));
      }
      if (typeof info.priceEur === 'number' && info.priceEur > 0) {
        setAddPrice((prev) => prev.trim() || String(info.priceEur));
      }
      return info;
    } catch {
      if (addFetchSeqRef.current === seq) {
        lastAutoFetchedAddUrlRef.current = '';
        setAddPhotoStatus(null);
        setAddError('Impossibile recuperare la foto automaticamente dal link.');
      }
      return null;
    } finally {
      if (addFetchSeqRef.current === seq) {
        setFetchingAddPhoto(false);
      }
    }
  };

  const scheduleAutoFetchForAdd = (rawUrl: string, immediate = false) => {
    if (!onInspectComponentUrl) return;
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    const urlRes = normalizeComponentUrl(rawUrl);
    if (!urlRes.valid) return;
    if (immediate) {
      void runFetchPhotoForAdd(urlRes.valid, { silentIfMissing: true });
    } else {
      addFetchTimerRef.current = window.setTimeout(() => {
        addFetchTimerRef.current = null;
        void runFetchPhotoForAdd(urlRes.valid!, { silentIfMissing: true });
      }, 550);
    }
  };

  const clearBrokenIfValid = (imgUrl?: string) => {
    if (imgUrl && brokenImages[imgUrl]) {
      setBrokenImages((prev) => {
        const next = { ...prev };
        delete next[imgUrl];
        return next;
      });
    }
  };

  const handleSaveEdit = async (target: ListTarget, cmp: ProductResearchComponent) => {
    const updater = target === 'current' ? onUpdateComponent : onUpdateDesiredComponent;
    if (!updater || savingEdit) return;
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    const cleanName = editName.trim().slice(0, 120);
    if (!cleanName) {
      setEditError('Inserisci il nome del componente.');
      return;
    }
    const urlRes = normalizeComponentUrl(editUrl);
    if (urlRes.error) {
      setEditError(urlRes.error);
      return;
    }
    const imgRes = normalizeComponentUrl(editImageUrl);
    if (imgRes.error) {
      setEditError('Link immagine non valido (deve iniziare con http:// o https://).');
      return;
    }
    let resolvedImageUrl = imgRes.valid;
    let resolvedStore = editStore.trim().slice(0, 60) || undefined;
    let resolvedPrice = parsePriceDraft(editPrice);
    if (
      onInspectComponentUrl &&
      urlRes.valid &&
      !resolvedImageUrl &&
      lastAutoFetchedEditUrlRef.current !== urlRes.valid
    ) {
      const autoInfo = await runFetchPhotoForEdit(urlRes.valid, { silentIfMissing: true });
      if (autoInfo?.imageUrl) resolvedImageUrl = autoInfo.imageUrl;
      if (!resolvedStore && autoInfo?.store) resolvedStore = autoInfo.store.slice(0, 60);
      if (resolvedPrice === undefined && typeof autoInfo?.priceEur === 'number' && autoInfo.priceEur > 0) {
        resolvedPrice = autoInfo.priceEur;
      }
    }
    const cleanNotes = editNotes.trim().slice(0, 200) || undefined;
    const nextComponent: ProductResearchComponent = {
      id: cmp.id,
      role: editRole,
      name: cleanName,
      ...(typeof resolvedPrice === 'number' ? { priceEur: resolvedPrice } : {}),
      ...(urlRes.valid ? { url: urlRes.valid } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      ...(resolvedStore ? { store: resolvedStore } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(target === 'current' ? { purchased: true } : {}),
    };
    setSavingEdit(true);
    setEditError(null);
    try {
      await updater(cmp.id, nextComponent);
      clearBrokenIfValid(resolvedImageUrl);
      closeEditor();
    } catch (err) {
      setEditError(formatComponentSaveError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (target: ListTarget, cmpId: string) => {
    const deleter = target === 'current' ? onDeleteComponent : onDeleteDesiredComponent;
    if (!deleter || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      await deleter(cmpId);
      closeEditor();
    } catch (err) {
      setEditError(formatComponentSaveError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCreateDesired = async () => {
    if (!onAddDesiredComponent || savingAdd) return;
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    if (desiredComponents.length >= 24) {
      setAddError('Hai raggiunto il limite massimo di 24 componenti desiderati.');
      return;
    }
    const cleanName = addName.trim().slice(0, 120);
    if (!cleanName) {
      setAddError('Inserisci il nome del componente desiderato.');
      return;
    }
    const urlRes = normalizeComponentUrl(addUrl);
    if (urlRes.error) {
      setAddError(urlRes.error);
      return;
    }
    const imgRes = normalizeComponentUrl(addImageUrl);
    if (imgRes.error) {
      setAddError('Link immagine non valido (deve iniziare con http:// o https://).');
      return;
    }
    let resolvedImageUrl = imgRes.valid;
    let resolvedStore = addStore.trim().slice(0, 60) || undefined;
    let resolvedPrice = parsePriceDraft(addPrice);
    if (
      onInspectComponentUrl &&
      urlRes.valid &&
      !resolvedImageUrl &&
      lastAutoFetchedAddUrlRef.current !== urlRes.valid
    ) {
      const autoInfo = await runFetchPhotoForAdd(urlRes.valid, { silentIfMissing: true });
      if (autoInfo?.imageUrl) resolvedImageUrl = autoInfo.imageUrl;
      if (!resolvedStore && autoInfo?.store) resolvedStore = autoInfo.store.slice(0, 60);
      if (resolvedPrice === undefined && typeof autoInfo?.priceEur === 'number' && autoInfo.priceEur > 0) {
        resolvedPrice = autoInfo.priceEur;
      }
    }
    const cleanNotes = addNotes.trim().slice(0, 200) || undefined;
    const nextComponent: ProductResearchComponent = {
      id: `des_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: addRole,
      name: cleanName,
      ...(typeof resolvedPrice === 'number' ? { priceEur: resolvedPrice } : {}),
      ...(urlRes.valid ? { url: urlRes.valid } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      ...(resolvedStore ? { store: resolvedStore } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
    };
    setSavingAdd(true);
    setAddError(null);
    try {
      await onAddDesiredComponent(nextComponent);
      clearBrokenIfValid(resolvedImageUrl);
      resetAddDesired();
    } catch (err) {
      setAddError(formatComponentSaveError(err));
    } finally {
      setSavingAdd(false);
    }
  };

  const renderInlineEditor = (target: ListTarget, cmp: ProductResearchComponent) => {
    const canDeleteThis =
      target === 'current' ? Boolean(onDeleteComponent) : Boolean(onDeleteDesiredComponent);
    const isDesired = target === 'desired';

    return (
      <div
        key={cmp.id}
        className={`col-span-full p-2.5 rounded-lg border bg-white dark:bg-slate-900/95 space-y-2 ${
          isDesired
            ? 'border-amber-300 dark:border-amber-500/45'
            : 'border-indigo-300 dark:border-indigo-500/40'
        }`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeEditor();
          }
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
          <select
            value={editRole}
            onChange={(e) => setEditRole(e.target.value as ProductComponentRole)}
            aria-label="Tipo componente"
            className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {PRODUCT_COMPONENT_ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={120}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Nome componente"
            aria-label="Nome componente"
            className="sm:col-span-6 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            inputMode="decimal"
            value={editPrice}
            onChange={(e) => setEditPrice(e.target.value)}
            placeholder="Prezzo €"
            aria-label="Prezzo componente"
            className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              maxLength={1000}
              value={editUrl}
              autoFocus
              onChange={(e) => {
                const nextVal = e.target.value;
                setEditUrl(nextVal);
                if (editError) setEditError(null);
                setEditPhotoStatus(null);
                scheduleAutoFetchForEdit(nextVal, false);
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (pasted && normalizeComponentUrl(pasted).valid) {
                  e.preventDefault();
                  setEditUrl(pasted.trim().slice(0, 1000));
                  if (editError) setEditError(null);
                  setEditPhotoStatus(null);
                  scheduleAutoFetchForEdit(pasted, true);
                }
              }}
              onBlur={(e) => {
                const res = normalizeComponentUrl(e.target.value);
                if (res.valid && !editImageUrl.trim()) {
                  scheduleAutoFetchForEdit(res.valid, true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveEdit(target, cmp);
                }
              }}
              placeholder="Link specifico del componente (foto automatica)"
              aria-label="Link specifico componente"
              className="w-full h-9 sm:h-7 pl-7 pr-7 rounded-md border border-indigo-300 dark:border-indigo-500/50 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            {fetchingPhoto && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
          </div>
          {onInspectComponentUrl && editUrl.trim() && !fetchingPhoto && (
            <button
              type="button"
              onClick={() => void runFetchPhotoForEdit(editUrl, { force: true })}
              title="Aggiorna foto dal link"
              aria-label="Aggiorna foto dal link"
              className="w-9 h-9 sm:w-7 sm:h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-500 hover:text-indigo-600 dark:text-stone-400 dark:hover:text-indigo-300 inline-flex items-center justify-center shrink-0 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {editPhotoStatus && !editError && (
          <p className="text-[10.5px] font-medium text-indigo-600 dark:text-indigo-300">
            {editPhotoStatus}
          </p>
        )}

        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              maxLength={1000}
              value={editImageUrl}
              onChange={(e) => {
                setEditImageUrl(e.target.value);
                if (editError) setEditError(null);
              }}
              placeholder="Link diretto immagine (opzionale, https://...)"
              aria-label="Link immagine componente"
              className="w-full h-9 sm:h-7 pl-7 pr-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>
          {editImageUrl.trim() && /^https?:\/\/.+/i.test(editImageUrl.trim()) && (
            <img
              src={editImageUrl.trim()}
              alt="Anteprima"
              className="w-8 h-8 rounded border border-slate-200 dark:border-slate-700 bg-white object-contain p-0.5 shrink-0"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <input
            type="text"
            maxLength={60}
            value={editStore}
            onChange={(e) => setEditStore(e.target.value)}
            placeholder="Negozio (opzionale)"
            aria-label="Negozio componente"
            className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            maxLength={200}
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Note (opzionale)"
            aria-label="Note componente"
            className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {editError && (
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {editError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div>
            {canDeleteThis && (
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleDelete(target, cmp.id)}
                className="h-7 px-2 rounded-md border border-rose-200 dark:border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/30 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                <span>Rimuovi</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={savingEdit}
              onClick={closeEditor}
              className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => void handleSaveEdit(target, cmp)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold text-white disabled:opacity-50 ${
                isDesired
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {savingEdit ? 'Salvataggio...' : 'Salva'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCard = (target: ListTarget, cmp: ProductResearchComponent) => {
    const isDesired = target === 'desired';
    const isEditingThis = editingTarget === target && editingId === cmp.id;
    if (isEditingThis) return renderInlineEditor(target, cmp);

    const canEditThis = target === 'current' ? canEditCurrent : canEditDesired;
    const RoleIcon = getRolePlaceholderIcon(cmp.role);
    const hasValidImg = Boolean(cmp.imageUrl && !brokenImages[cmp.imageUrl]);
    const mediaContent = hasValidImg ? (
      <img
        src={cmp.imageUrl}
        alt={cmp.name}
        loading="lazy"
        onError={() => {
          if (cmp.imageUrl) {
            setBrokenImages((prev) => ({ ...prev, [cmp.imageUrl!]: true }));
          }
        }}
        className="w-full h-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.04]"
      />
    ) : (
      <div
        className={`flex flex-col items-center justify-center ${
          isDesired
            ? 'text-amber-500/75 dark:text-amber-300/60'
            : 'text-indigo-400/75 dark:text-indigo-300/60'
        }`}
      >
        <RoleIcon className="w-6 h-6 stroke-[1.5]" />
      </div>
    );

    const metaTooltip = [cmp.name, cmp.store, cmp.notes].filter(Boolean).join(' · ');

    return (
      <div
        key={cmp.id}
        title={metaTooltip}
        className={`group relative flex flex-col rounded-lg border overflow-hidden transition-all hover:shadow-sm ${
          isDesired
            ? 'border-amber-200/90 dark:border-amber-500/25 bg-white dark:bg-slate-900/90'
            : 'border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900/90'
        }`}
      >
        <div className="relative aspect-square w-full bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-100 dark:border-white/5 flex items-center justify-center overflow-hidden">
          {cmp.url ? (
            <a
              href={cmp.url}
              target="_blank"
              rel="noreferrer"
              title={`Apri ${cmp.name}`}
              className="w-full h-full flex items-center justify-center"
            >
              {mediaContent}
            </a>
          ) : (
            mediaContent
          )}

          <span
            className={`absolute top-1 left-1 px-1 py-0.5 rounded text-[8.5px] leading-none font-bold uppercase tracking-wide bg-white/90 dark:bg-slate-900/90 border shadow-sm pointer-events-none ${
              isDesired
                ? 'border-amber-300/80 dark:border-amber-500/35 text-amber-700 dark:text-amber-300'
                : 'border-indigo-200/80 dark:border-indigo-500/35 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            {getProductComponentRoleLabel(cmp.role, true)}
          </span>

          <div className="absolute top-1 right-1 flex items-center gap-0.5">
            {isDesired && !readOnly && onPromoteDesiredComponent && (
              <button
                type="button"
                onClick={() => void onPromoteDesiredComponent(cmp.id)}
                title="Installato nel PC · sposta in Configurazione attuale"
                aria-label={`Sposta ${cmp.name} nella configurazione attuale`}
                className="w-[18px] h-[18px] rounded border border-emerald-300 dark:border-emerald-500/45 bg-white/95 dark:bg-slate-900/90 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white inline-flex items-center justify-center shadow-sm transition-colors"
              >
                <ArrowUp className="w-2.5 h-2.5" />
              </button>
            )}

            {canEditThis && (
              <button
                type="button"
                onClick={() => openEditor(target, cmp)}
                aria-label={`Modifica ${cmp.name}`}
                title={
                  cmp.url || cmp.imageUrl
                    ? 'Modifica componente, link o foto'
                    : 'Aggiungi link o foto al componente'
                }
                className={`w-[18px] h-[18px] rounded border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-500 dark:text-stone-400 inline-flex items-center justify-center shadow-sm transition-colors ${
                  isDesired
                    ? 'hover:text-amber-600 dark:hover:text-amber-300 hover:border-amber-300 dark:hover:border-amber-500/50'
                    : 'hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-500/50'
                }`}
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>

        <div className="p-1.5 flex flex-col gap-0.5 min-w-0 flex-1">
          {cmp.url ? (
            <a
              href={cmp.url}
              target="_blank"
              rel="noreferrer"
              className={`text-[10px] leading-tight font-semibold text-slate-900 dark:text-stone-100 line-clamp-2 inline-flex items-start gap-0.5 ${
                isDesired
                  ? 'hover:text-amber-700 dark:hover:text-amber-300'
                  : 'hover:text-indigo-600 dark:hover:text-indigo-300'
              }`}
            >
              <span className="min-w-0">{cmp.name}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-55 shrink-0 mt-[1px]" />
            </a>
          ) : (
            <div className="text-[10px] leading-tight font-semibold text-slate-900 dark:text-stone-100 line-clamp-2">
              {cmp.name}
            </div>
          )}
          {typeof cmp.priceEur === 'number' && (
            <div
              className={`mt-auto pt-0.5 text-[10px] font-mono font-bold tabular-nums leading-none ${
                isDesired
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-indigo-700 dark:text-indigo-300'
              }`}
            >
              {formatEur(cmp.priceEur)}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {hasCurrent && (
        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/15 overflow-hidden">
          <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-indigo-200/60 dark:border-indigo-500/20">
            <div className="flex items-center gap-1.5 min-w-0">
              <Cpu className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                Configurazione attuale ({components.length})
              </span>
            </div>
            {currentTotalEur > 0 && (
              <span className="text-[11px] font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300 shrink-0">
                {formatEur(currentTotalEur)}
              </span>
            )}
          </div>

          <div className="p-2 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1.5">
            {visibleCurrent.map((cmp) => renderCard('current', cmp))}
          </div>

          {compact && components.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAllCurrent((v) => !v)}
              className="w-full py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/60 dark:hover:bg-indigo-900/30 border-t border-indigo-200/60 dark:border-indigo-500/20 transition-colors"
            >
              {showAllCurrent
                ? 'Mostra meno componenti'
                : `Vedi tutti i ${components.length} componenti`}
            </button>
          )}
        </div>
      )}

      {(hasDesired || canAddDesired) && (
        <div className="rounded-xl border border-amber-200/85 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/15 overflow-hidden">
          <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-amber-200/60 dark:border-amber-500/20">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                Configurazione desiderata
                {hasDesired ? ` (${desiredComponents.length})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {desiredTotalEur > 0 && (
                <span className="text-[11px] font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                  {formatEur(desiredTotalEur)}
                </span>
              )}
              {canAddDesired && !addingDesired && desiredComponents.length < 24 && (
                <button
                  type="button"
                  onClick={openAddDesired}
                  className="h-6 px-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aggiungi</span>
                </button>
              )}
            </div>
          </div>

          {addingDesired && (
            <div
              className="p-2.5 bg-white/95 dark:bg-slate-900/95 border-b border-amber-200/60 dark:border-amber-500/20 space-y-2"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  resetAddDesired();
                }
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <select
                  value={addRole}
                  onChange={(e) => setAddRole(e.target.value as ProductComponentRole)}
                  aria-label="Tipo componente desiderato"
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {PRODUCT_COMPONENT_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={addName}
                  autoFocus
                  onChange={(e) => {
                    setAddName(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleCreateDesired();
                    }
                  }}
                  placeholder="Es. RTX 5070 Ti o 32GB DDR5 CL30"
                  aria-label="Nome componente desiderato"
                  className="sm:col-span-6 h-9 sm:h-7 px-2 rounded-md border border-amber-300 dark:border-amber-500/45 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={addPrice}
                  onChange={(e) => setAddPrice(e.target.value)}
                  placeholder="Prezzo €"
                  aria-label="Prezzo componente desiderato"
                  className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    maxLength={1000}
                    value={addUrl}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setAddUrl(nextVal);
                      if (addError) setAddError(null);
                      setAddPhotoStatus(null);
                      scheduleAutoFetchForAdd(nextVal, false);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted && normalizeComponentUrl(pasted).valid) {
                        e.preventDefault();
                        setAddUrl(pasted.trim().slice(0, 1000));
                        if (addError) setAddError(null);
                        setAddPhotoStatus(null);
                        scheduleAutoFetchForAdd(pasted, true);
                      }
                    }}
                    onBlur={(e) => {
                      const res = normalizeComponentUrl(e.target.value);
                      if (res.valid && !addImageUrl.trim()) {
                        scheduleAutoFetchForAdd(res.valid, true);
                      }
                    }}
                    placeholder="Link del prodotto (foto automatica)"
                    aria-label="Link componente desiderato"
                    className="w-full h-9 sm:h-7 pl-7 pr-7 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  {fetchingAddPhoto && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                </div>
                {onInspectComponentUrl && addUrl.trim() && !fetchingAddPhoto && (
                  <button
                    type="button"
                    onClick={() => void runFetchPhotoForAdd(addUrl, { force: true })}
                    title="Aggiorna foto dal link"
                    aria-label="Aggiorna foto dal link"
                    className="w-9 h-9 sm:w-7 sm:h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-500 hover:text-amber-600 dark:text-stone-400 dark:hover:text-amber-300 inline-flex items-center justify-center shrink-0 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {addPhotoStatus && !addError && (
                <p className="text-[10.5px] font-medium text-amber-700 dark:text-amber-300">
                  {addPhotoStatus}
                </p>
              )}

              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    maxLength={1000}
                    value={addImageUrl}
                    onChange={(e) => {
                      setAddImageUrl(e.target.value);
                      if (addError) setAddError(null);
                    }}
                    placeholder="Link diretto immagine (opzionale, https://...)"
                    aria-label="Link immagine componente desiderato"
                    className="w-full h-9 sm:h-7 pl-7 pr-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                {addImageUrl.trim() && /^https?:\/\/.+/i.test(addImageUrl.trim()) && (
                  <img
                    src={addImageUrl.trim()}
                    alt="Anteprima"
                    className="w-8 h-8 rounded border border-slate-200 dark:border-slate-700 bg-white object-contain p-0.5 shrink-0"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="text"
                  maxLength={60}
                  value={addStore}
                  onChange={(e) => setAddStore(e.target.value)}
                  placeholder="Negozio (opzionale)"
                  className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={addNotes}
                  onChange={(e) => setAddNotes(e.target.value)}
                  placeholder="Note (opzionale)"
                  className="h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              {addError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  {addError}
                </p>
              )}

              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={savingAdd}
                  onClick={resetAddDesired}
                  className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={savingAdd}
                  onClick={() => void handleCreateDesired()}
                  className="h-7 px-2.5 rounded-md bg-amber-600 hover:bg-amber-700 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  {savingAdd ? 'Salvataggio...' : 'Salva desiderato'}
                </button>
              </div>
            </div>
          )}

          {hasDesired ? (
            <>
              <div className="p-2 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1.5">
                {visibleDesired.map((cmp) => renderCard('desired', cmp))}
              </div>
              {compact && desiredComponents.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllDesired((v) => !v)}
                  className="w-full py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-900/30 border-t border-amber-200/60 dark:border-amber-500/20 transition-colors"
                >
                  {showAllDesired
                    ? 'Mostra meno desiderati'
                    : `Vedi tutti i ${desiredComponents.length} desiderati`}
                </button>
              )}
            </>
          ) : (
            !addingDesired && (
              <div className="px-3 py-2 text-[11px] text-amber-900/70 dark:text-amber-200/70">
                Nessun upgrade salvato: aggiungi i componenti che vorresti mettere nel PC.
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};
