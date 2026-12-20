import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowUp,
  Box,
  Cable,
  Check,
  ChevronDown,
  ChevronUp,
  CircuitBoard,
  Cpu,
  ExternalLink,
  Fan,
  Gamepad2,
  HardDrive,
  Headphones,
  Image as ImageIcon,
  Keyboard,
  Link2,
  Loader2,
  MemoryStick,
  Mic,
  Monitor,
  Mouse,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Unlink,
  Video,
  Zap,
} from 'lucide-react';
import type {
  ProductComponentRole,
  ProductPeripheralRole,
  ProductResearchComponent,
  ProductResearchPeripheral,
  ProductResearchRecord,
} from '../types/home';
import {
  computeProductComponentsTotal,
  getProductComponentRoleLabel,
  getProductPeripheralRoleLabel,
  PRODUCT_COMPONENT_ROLES,
  PRODUCT_PERIPHERAL_ROLES,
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
  const trimmed = raw.replace(/[\r\n\t]+/g, '').trim().slice(0, 1000);
  if (!trimmed) return {};
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed.replace(/^https?:\/\//i, (m) => m.toLowerCase())
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#]|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  if (!/^https?:\/\/\S+\.\S+$/i.test(withScheme)) {
    return { error: 'Inserisci un link valido (es. https://www.amazon.it/...)' };
  }
  const finalUrl = withScheme.slice(0, 1000);
  if (finalUrl.length < 8 || !/^https?:\/\/[^\r\n]+$/.test(finalUrl)) {
    return { error: 'Inserisci un link valido (es. https://www.amazon.it/...)' };
  }
  return { valid: finalUrl };
}

function formatComponentSaveError(err: unknown): string {
  const raw = err instanceof Error ? err.message.trim() : String(err || '').trim();
  if (!raw) return 'Salvataggio del componente non riuscito.';
  const lower = raw.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    let userId = '';
    let email = '';
    let emailVerified: boolean | undefined;
    let path = '';
    let writeKeys: string[] = [];
    let ruleIssues: string[] = [];
    try {
      const parsed = JSON.parse(raw) as {
        authInfo?: { userId?: string; email?: string; emailVerified?: boolean };
        path?: string;
        writeKeys?: string[];
        ruleIssues?: string[];
      };
      userId = typeof parsed?.authInfo?.userId === 'string' ? parsed.authInfo.userId : '';
      email = String(parsed?.authInfo?.email || '').trim().toLowerCase();
      emailVerified =
        typeof parsed?.authInfo?.emailVerified === 'boolean'
          ? parsed.authInfo.emailVerified
          : undefined;
      path = typeof parsed?.path === 'string' ? parsed.path : '';
      writeKeys = Array.isArray(parsed?.writeKeys)
        ? parsed.writeKeys.filter((x) => typeof x === 'string')
        : [];
      ruleIssues = Array.isArray(parsed?.ruleIssues)
        ? parsed.ruleIssues.filter((x) => typeof x === 'string')
        : [];
    } catch {
      email = '';
    }
    if (email && email !== 'mauminieri@gmail.com' && email !== 'dellangeloroberta@gmail.com') {
      return `Permessi insufficienti per salvare con l'account ${email}. Accedi con un account autorizzato della casa oppure attiva la modalità Test.`;
    }
    if (emailVerified === false) {
      return `Email Google non verificata (${email || 'account corrente'}). Verifica l'account oppure attiva la modalità Test.`;
    }
    if (ruleIssues.length > 0) {
      return `Scrittura bloccata dalle regole Firestore (${ruleIssues.slice(0, 3).join('; ')}).`;
    }
    const pathOwnerUid = path.startsWith('users/') ? path.split('/')[1] || '' : '';
    const details = [
      email ? `account: ${email}` : '',
      userId && pathOwnerUid && userId !== pathOwnerUid ? `uid: ${userId}` : '',
      path ? `doc: ${path}` : '',
      writeKeys.length > 0 ? `campi: ${writeKeys.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    return details
      ? `Permessi Firestore insufficienti (${details}). Controlla il log della console del browser o le regole pubblicate (pulsante Pubblica).`
      : 'Permessi Firestore insufficienti per salvare: verifica account autorizzato e regole sul database attivo.';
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

function getPeripheralRoleIcon(role: ProductPeripheralRole) {
  switch (role) {
    case 'monitor':
      return Monitor;
    case 'controller':
      return Gamepad2;
    case 'keyboard':
      return Keyboard;
    case 'mouse':
      return Mouse;
    case 'audio':
      return Headphones;
    case 'webcam':
      return Video;
    case 'mic':
      return Mic;
    case 'dock':
      return Cable;
    case 'desk_mat':
      return Box;
    default:
      return Package;
  }
}

export interface InspectedComponentInfo {
  title?: string;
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

interface DeleteComponentConfirmDialogProps {
  component: ProductResearchComponent | ProductResearchPeripheral | null;
  roleLabel?: string;
  listLabel?: string;
  isPeripheral?: boolean;
  isDeleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const DeleteComponentConfirmDialog: React.FC<DeleteComponentConfirmDialogProps> = ({
  component,
  roleLabel,
  listLabel = 'componente',
  isPeripheral = false,
  isDeleting = false,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!component) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [component, isDeleting, onCancel]);

  if (!component || typeof document === 'undefined') return null;

  const resolvedRoleLabel =
    roleLabel ||
    (isPeripheral
      ? getProductPeripheralRoleLabel(component.role as ProductPeripheralRole)
      : getProductComponentRoleLabel(component.role as ProductComponentRole));
  const displayName = component.name.trim() || resolvedRoleLabel;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation();
        if (!isDeleting) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-component-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3
              id="delete-component-dialog-title"
              className="text-sm font-bold text-slate-900 dark:text-stone-100"
            >
              Eliminare {isPeripheral ? 'questa' : 'questo'} {listLabel}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed break-words">
              Stai per rimuovere{' '}
              <span className="font-semibold text-slate-900 dark:text-stone-100">
                {displayName}
              </span>{' '}
              ({resolvedRoleLabel}). L&apos;operazione non può essere annullata.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            {isDeleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span>{isDeleting ? 'Eliminazione...' : 'Sì, elimina'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const ResearchComponentsEditor: React.FC<ResearchComponentsEditorProps> = ({
  components,
  onChange,
  onApplyTotalToPrice,
  onApplyTotalToPaid,
  showApplyToPaid = false,
  onInspectComponentUrl,
}) => {
  const [expanded, setExpanded] = useState(components.length > 0);
  const [pendingRemove, setPendingRemove] = useState<ProductResearchComponent | null>(null);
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
                        onClick={() => setPendingRemove(cmp)}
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
      <DeleteComponentConfirmDialog
        component={pendingRemove}
        listLabel="componente"
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) {
            handleRemoveItem(pendingRemove.id);
          }
          setPendingRemove(null);
        }}
      />
    </div>
  );
};

type ListTarget = 'current' | 'desired' | 'peripheral';
type AnySubItem = ProductResearchComponent | ProductResearchPeripheral;

interface ResearchComponentsListProps {
  components: ProductResearchComponent[];
  desiredComponents?: ProductResearchComponent[];
  peripherals?: ProductResearchPeripheral[];
  linkedPeripherals?: ProductResearchRecord[];
  linkablePeripheralCandidates?: ProductResearchRecord[];
  compact?: boolean;
  readOnly?: boolean;
  showStationTotalFooter?: boolean;
  onAddComponent?: (nextComponent: ProductResearchComponent) => Promise<void> | void;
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
  onAddPeripheral?: (nextPeripheral: ProductResearchPeripheral) => Promise<void> | void;
  onUpdatePeripheral?: (
    peripheralId: string,
    nextPeripheral: ProductResearchPeripheral
  ) => Promise<void> | void;
  onDeletePeripheral?: (peripheralId: string) => Promise<void> | void;
  onLinkPeripheralProduct?: (productId: string) => Promise<void> | void;
  onUnlinkPeripheralProduct?: (productId: string) => Promise<void> | void;
  onJumpToProduct?: (productId: string) => void;
  onInspectComponentUrl?: (url: string) => Promise<InspectedComponentInfo>;
}

export const ResearchComponentsList: React.FC<ResearchComponentsListProps> = ({
  components,
  desiredComponents = [],
  peripherals = [],
  linkedPeripherals = [],
  linkablePeripheralCandidates = [],
  compact = false,
  readOnly = true,
  showStationTotalFooter = true,
  onAddComponent,
  onUpdateComponent,
  onDeleteComponent,
  onAddDesiredComponent,
  onUpdateDesiredComponent,
  onDeleteDesiredComponent,
  onPromoteDesiredComponent,
  onAddPeripheral,
  onUpdatePeripheral,
  onDeletePeripheral,
  onLinkPeripheralProduct,
  onUnlinkPeripheralProduct,
  onJumpToProduct,
  onInspectComponentUrl,
}) => {
  const [showAllCurrent, setShowAllCurrent] = useState(false);
  const [showAllDesired, setShowAllDesired] = useState(false);
  const [showAllPeripherals, setShowAllPeripherals] = useState(false);
  const [linkingOpen, setLinkingOpen] = useState(false);
  const [linkQuery, setLinkQuery] = useState('');
  const [linkBusyId, setLinkBusyId] = useState<string | null>(null);
  const [pendingUnlinkProduct, setPendingUnlinkProduct] =
    useState<ProductResearchRecord | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({});

  // Inline editor state (shared between current, desired & peripherals grids)
  const [editingTarget, setEditingTarget] = useState<ListTarget | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    target: ListTarget;
    component: AnySubItem;
  } | null>(null);
  const [pendingPromote, setPendingPromote] = useState<AnySubItem | null>(null);
  const [editRole, setEditRole] = useState<string>('gpu');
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
  const editFetchInFlightRef = useRef<{
    url: string;
    promise: Promise<InspectedComponentInfo | null>;
  } | null>(null);

  // Quick-add form state (shared between current, desired components and peripherals)
  const [addingTarget, setAddingTarget] = useState<'current' | 'desired' | 'peripheral' | null>(null);
  const [addRole, setAddRole] = useState<string>('gpu');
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
  const addFetchInFlightRef = useRef<{
    url: string;
    promise: Promise<InspectedComponentInfo | null>;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (editFetchTimerRef.current !== null) window.clearTimeout(editFetchTimerRef.current);
      if (addFetchTimerRef.current !== null) window.clearTimeout(addFetchTimerRef.current);
    };
  }, []);

  const hasCurrent = Boolean(components && components.length > 0);
  const hasDesired = Boolean(desiredComponents && desiredComponents.length > 0);
  const hasManualPeripherals = Boolean(peripherals && peripherals.length > 0);
  const hasLinkedPeripherals = Boolean(linkedPeripherals && linkedPeripherals.length > 0);
  const totalPeripheralsCount = peripherals.length + linkedPeripherals.length;
  const hasPeripherals = hasManualPeripherals || hasLinkedPeripherals;
  const canAddCurrent = !readOnly && Boolean(onAddComponent);
  const canEditCurrent = !readOnly && Boolean(onUpdateComponent);
  const canAddDesired = !readOnly && Boolean(onAddDesiredComponent);
  const canEditDesired = !readOnly && Boolean(onUpdateDesiredComponent);
  const canAddPeripheral = !readOnly && Boolean(onAddPeripheral);
  const canEditPeripheral = !readOnly && Boolean(onUpdatePeripheral);
  const canLinkPeripheral =
    !readOnly && Boolean(onLinkPeripheralProduct) && linkablePeripheralCandidates.length > 0;
  const canUnlinkPeripheral = !readOnly && Boolean(onUnlinkPeripheralProduct);

  if (!hasCurrent && !hasDesired && !hasPeripherals) return null;

  const currentTotalEur = computeProductComponentsTotal(components);
  const desiredTotalEur = computeProductComponentsTotal(desiredComponents);
  const manualPeripheralsTotalEur = computeProductComponentsTotal(peripherals);
  const linkedPeripheralsTotalEur = linkedPeripherals.reduce((acc, rec) => {
    const val =
      typeof rec.paidPriceEur === 'number' && Number.isFinite(rec.paidPriceEur)
        ? rec.paidPriceEur
        : typeof rec.priceEur === 'number' && Number.isFinite(rec.priceEur)
          ? rec.priceEur
          : 0;
    return acc + val;
  }, 0);
  const peripheralsTotalEur =
    Math.round((manualPeripheralsTotalEur + linkedPeripheralsTotalEur) * 100) / 100;
  const visibleCurrent =
    showAllCurrent || !compact || components.length <= 5
      ? components
      : components.slice(0, 5);
  const visibleDesired =
    showAllDesired || !compact || desiredComponents.length <= 5
      ? desiredComponents
      : desiredComponents.slice(0, 5);
  const visiblePeripherals =
    showAllPeripherals || !compact || peripherals.length <= 5
      ? peripherals
      : peripherals.slice(0, 5);
  const visibleLinkedPeripherals =
    showAllPeripherals || !compact || linkedPeripherals.length <= 5
      ? linkedPeripherals
      : linkedPeripherals.slice(0, 5);
  const filteredLinkCandidates = linkablePeripheralCandidates.filter((cand) => {
    const q = linkQuery.trim().toLowerCase();
    if (!q) return true;
    return `${cand.title} ${cand.store || ''} ${cand.brand || ''}`.toLowerCase().includes(q);
  });

  const openEditor = (target: ListTarget, cmp: AnySubItem) => {
    const allowed =
      target === 'current'
        ? canEditCurrent
        : target === 'desired'
          ? canEditDesired
          : canEditPeripheral;
    if (!allowed) return;
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    editFetchSeqRef.current += 1;
    setFetchingPhoto(false);
    setAddingTarget(null);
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
    setPendingDelete(null);
    lastAutoFetchedEditUrlRef.current = '';
    editFetchInFlightRef.current = null;
  };

  const openAddForm = (target: 'current' | 'desired' | 'peripheral') => {
    if (
      target === 'current'
        ? !canAddCurrent
        : target === 'desired'
          ? !canAddDesired
          : !canAddPeripheral
    ) {
      return;
    }
    closeEditor();
    setLinkingOpen(false);
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    addFetchSeqRef.current += 1;
    addFetchInFlightRef.current = null;
    setFetchingAddPhoto(false);
    setAddRole(target === 'peripheral' ? 'monitor' : 'gpu');
    setAddName('');
    setAddUrl('');
    setAddImageUrl('');
    setAddStore('');
    setAddPrice('');
    setAddNotes('');
    setAddError(null);
    setAddPhotoStatus(null);
    lastAutoFetchedAddUrlRef.current = '';
    setAddingTarget(target);
  };

  const resetAddForm = () => {
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    addFetchSeqRef.current += 1;
    addFetchInFlightRef.current = null;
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
    setAddingTarget(null);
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
    const validUrl = urlRes.valid;
    if (!options?.force && lastAutoFetchedEditUrlRef.current === validUrl) {
      if (editFetchInFlightRef.current?.url === validUrl) {
        return editFetchInFlightRef.current.promise;
      }
      return null;
    }
    lastAutoFetchedEditUrlRef.current = validUrl;
    const seq = ++editFetchSeqRef.current;
    setFetchingPhoto(true);
    setEditError(null);
    setEditPhotoStatus('Recupero automatico foto...');
    const promise = (async (): Promise<InspectedComponentInfo | null> => {
      try {
        const info = await onInspectComponentUrl(validUrl);
        if (editFetchSeqRef.current !== seq) return null;
        setEditUrl(validUrl);
        const cleanTitle = info.title ? info.title.trim().slice(0, 120) : '';
        if (cleanTitle) {
          setEditName((prev) => prev.trim() || cleanTitle);
        }
        const hasPrice = typeof info.priceEur === 'number' && info.priceEur > 0;
        const foundParts = [
          cleanTitle ? 'titolo' : '',
          hasPrice ? 'prezzo' : '',
          info.imageUrl ? 'foto' : '',
        ].filter(Boolean);
        if (info.imageUrl) {
          setEditImageUrl(info.imageUrl);
        }
        if (foundParts.length > 0) {
          const summary =
            foundParts.length === 1
              ? foundParts[0]
              : `${foundParts.slice(0, -1).join(', ')} e ${foundParts[foundParts.length - 1]}`;
          const cap = summary.charAt(0).toUpperCase() + summary.slice(1);
          setEditPhotoStatus(
            info.imageUrl
              ? `${cap} recuperat${foundParts.length === 1 && foundParts[0] === 'foto' ? 'a' : foundParts.length === 1 ? 'o' : 'i'} automaticamente.`
              : `${cap} recuperat${foundParts.length === 1 ? 'o' : 'i'} automaticamente (nessuna foto trovata).`
          );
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
          editFetchInFlightRef.current = null;
          setFetchingPhoto(false);
        }
      }
    })();
    editFetchInFlightRef.current = { url: validUrl, promise };
    return promise;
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
    const validUrl = urlRes.valid;
    if (!options?.force && lastAutoFetchedAddUrlRef.current === validUrl) {
      if (addFetchInFlightRef.current?.url === validUrl) {
        return addFetchInFlightRef.current.promise;
      }
      return null;
    }
    lastAutoFetchedAddUrlRef.current = validUrl;
    const seq = ++addFetchSeqRef.current;
    setFetchingAddPhoto(true);
    setAddError(null);
    setAddPhotoStatus('Recupero automatico foto...');
    const promise = (async (): Promise<InspectedComponentInfo | null> => {
      try {
        const info = await onInspectComponentUrl(validUrl);
        if (addFetchSeqRef.current !== seq) return null;
        setAddUrl(validUrl);
        const cleanTitle = info.title ? info.title.trim().slice(0, 120) : '';
        if (cleanTitle) {
          setAddName((prev) => prev.trim() || cleanTitle);
        }
        const hasPrice = typeof info.priceEur === 'number' && info.priceEur > 0;
        const foundParts = [
          cleanTitle ? 'titolo' : '',
          hasPrice ? 'prezzo' : '',
          info.imageUrl ? 'foto' : '',
        ].filter(Boolean);
        if (info.imageUrl) {
          setAddImageUrl(info.imageUrl);
        }
        if (foundParts.length > 0) {
          const summary =
            foundParts.length === 1
              ? foundParts[0]
              : `${foundParts.slice(0, -1).join(', ')} e ${foundParts[foundParts.length - 1]}`;
          const cap = summary.charAt(0).toUpperCase() + summary.slice(1);
          setAddPhotoStatus(
            info.imageUrl
              ? `${cap} recuperat${foundParts.length === 1 && foundParts[0] === 'foto' ? 'a' : foundParts.length === 1 ? 'o' : 'i'} automaticamente.`
              : `${cap} recuperat${foundParts.length === 1 ? 'o' : 'i'} automaticamente (nessuna foto trovata).`
          );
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
          addFetchInFlightRef.current = null;
          setFetchingAddPhoto(false);
        }
      }
    })();
    addFetchInFlightRef.current = { url: validUrl, promise };
    return promise;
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

  const handleSaveEdit = async (target: ListTarget, cmp: AnySubItem) => {
    const updater =
      target === 'current'
        ? onUpdateComponent
        : target === 'desired'
          ? onUpdateDesiredComponent
          : onUpdatePeripheral;
    if (!updater || savingEdit) return;
    if (editFetchTimerRef.current !== null) {
      window.clearTimeout(editFetchTimerRef.current);
      editFetchTimerRef.current = null;
    }
    const cleanName = editName.trim().slice(0, 120);
    if (!cleanName) {
      setEditError(
        target === 'peripheral'
          ? 'Inserisci il nome della periferica.'
          : 'Inserisci il nome del componente.'
      );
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
      (lastAutoFetchedEditUrlRef.current !== urlRes.valid ||
        editFetchInFlightRef.current?.url === urlRes.valid)
    ) {
      setSavingEdit(true);
      setEditError(null);
      const autoInfo = await runFetchPhotoForEdit(urlRes.valid, { silentIfMissing: true });
      if (autoInfo?.imageUrl) {
        const autoImgRes = normalizeComponentUrl(autoInfo.imageUrl);
        if (autoImgRes.valid) resolvedImageUrl = autoImgRes.valid;
      }
      if (!resolvedStore && autoInfo?.store) resolvedStore = autoInfo.store.slice(0, 60);
      if (resolvedPrice === undefined && typeof autoInfo?.priceEur === 'number' && autoInfo.priceEur > 0) {
        resolvedPrice = autoInfo.priceEur;
      }
    }
    const cleanNotes = editNotes.trim().slice(0, 200) || undefined;
    const baseFields = {
      id: cmp.id,
      name: cleanName,
      ...(typeof resolvedPrice === 'number' ? { priceEur: resolvedPrice } : {}),
      ...(urlRes.valid ? { url: urlRes.valid } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      ...(resolvedStore ? { store: resolvedStore } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(target === 'current' || target === 'peripheral' ? { purchased: true } : {}),
    };
    setSavingEdit(true);
    setEditError(null);
    try {
      if (target === 'peripheral') {
        const nextPeripheral: ProductResearchPeripheral = {
          ...baseFields,
          role: editRole as ProductPeripheralRole,
        };
        await (onUpdatePeripheral!(cmp.id, nextPeripheral));
      } else {
        const nextComponent: ProductResearchComponent = {
          ...baseFields,
          role: editRole as ProductComponentRole,
        };
        await (
          target === 'current'
            ? onUpdateComponent!(cmp.id, nextComponent)
            : onUpdateDesiredComponent!(cmp.id, nextComponent)
        );
      }
      clearBrokenIfValid(resolvedImageUrl);
      closeEditor();
    } catch (err) {
      setEditError(formatComponentSaveError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (target: ListTarget, cmpId: string) => {
    const deleter =
      target === 'current'
        ? onDeleteComponent
        : target === 'desired'
          ? onDeleteDesiredComponent
          : onDeletePeripheral;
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

  const handleCreateItem = async (target: 'current' | 'desired' | 'peripheral') => {
    const adder =
      target === 'current'
        ? onAddComponent
        : target === 'peripheral'
          ? onAddPeripheral
          : onAddDesiredComponent;
    if (!adder || savingAdd) return;
    if (addFetchTimerRef.current !== null) {
      window.clearTimeout(addFetchTimerRef.current);
      addFetchTimerRef.current = null;
    }
    const existingList =
      target === 'current'
        ? components
        : target === 'peripheral'
          ? peripherals
          : desiredComponents;
    if (existingList.length >= 24) {
      setAddError(
        target === 'current'
          ? 'Hai raggiunto il limite massimo di 24 componenti.'
          : target === 'peripheral'
            ? 'Hai raggiunto il limite massimo di 24 periferiche.'
            : 'Hai raggiunto il limite massimo di 24 componenti desiderati.'
      );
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
    let cleanName = addName.trim().slice(0, 120);
    let resolvedImageUrl = imgRes.valid;
    let resolvedStore = addStore.trim().slice(0, 60) || undefined;
    let resolvedPrice = parsePriceDraft(addPrice);
    if (
      onInspectComponentUrl &&
      urlRes.valid &&
      (!cleanName || !resolvedImageUrl) &&
      (lastAutoFetchedAddUrlRef.current !== urlRes.valid ||
        addFetchInFlightRef.current?.url === urlRes.valid)
    ) {
      setSavingAdd(true);
      setAddError(null);
      const autoInfo = await runFetchPhotoForAdd(urlRes.valid, { silentIfMissing: true });
      if (!cleanName && autoInfo?.title) cleanName = autoInfo.title.trim().slice(0, 120);
      if (autoInfo?.imageUrl) {
        const autoImgRes = normalizeComponentUrl(autoInfo.imageUrl);
        if (autoImgRes.valid) resolvedImageUrl = autoImgRes.valid;
      }
      if (!resolvedStore && autoInfo?.store) resolvedStore = autoInfo.store.slice(0, 60);
      if (resolvedPrice === undefined && typeof autoInfo?.priceEur === 'number' && autoInfo.priceEur > 0) {
        resolvedPrice = autoInfo.priceEur;
      }
    }
    if (!cleanName) {
      setSavingAdd(false);
      setAddError(
        target === 'current'
          ? 'Inserisci il nome del componente.'
          : target === 'peripheral'
            ? 'Inserisci il nome della periferica.'
            : 'Inserisci il nome del componente desiderato.'
      );
      return;
    }
    const cleanNotes = addNotes.trim().slice(0, 200) || undefined;
    const baseFields = {
      id: `${target === 'current' ? 'cmp' : target === 'peripheral' ? 'per' : 'des'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      ...(typeof resolvedPrice === 'number' ? { priceEur: resolvedPrice } : {}),
      ...(urlRes.valid ? { url: urlRes.valid } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      ...(resolvedStore ? { store: resolvedStore } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(target === 'peripheral' || target === 'current' ? { purchased: true } : {}),
    };
    setSavingAdd(true);
    setAddError(null);
    try {
      if (target === 'peripheral') {
        const nextPeripheral: ProductResearchPeripheral = {
          ...baseFields,
          role: addRole as ProductPeripheralRole,
        };
        await onAddPeripheral!(nextPeripheral);
      } else if (target === 'current') {
        const nextComponent: ProductResearchComponent = {
          ...baseFields,
          role: addRole as ProductComponentRole,
        };
        await onAddComponent!(nextComponent);
      } else {
        const nextComponent: ProductResearchComponent = {
          ...baseFields,
          role: addRole as ProductComponentRole,
        };
        await onAddDesiredComponent!(nextComponent);
      }
      clearBrokenIfValid(resolvedImageUrl);
      resetAddForm();
    } catch (err) {
      setAddError(formatComponentSaveError(err));
    } finally {
      setSavingAdd(false);
    }
  };

  const renderInlineEditor = (target: ListTarget, cmp: AnySubItem) => {
    const canDeleteThis =
      target === 'current'
        ? Boolean(onDeleteComponent)
        : target === 'desired'
          ? Boolean(onDeleteDesiredComponent)
          : Boolean(onDeletePeripheral);
    const isDesired = target === 'desired';
    const isPeripheral = target === 'peripheral';
    const roleOptions = isPeripheral ? PRODUCT_PERIPHERAL_ROLES : PRODUCT_COMPONENT_ROLES;

    return (
      <div
        key={cmp.id}
        className={`col-span-full p-2.5 rounded-lg border bg-white dark:bg-slate-900/95 space-y-2 ${
          isDesired
            ? 'border-amber-300 dark:border-amber-500/45'
            : isPeripheral
              ? 'border-teal-300 dark:border-teal-500/45'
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
            onChange={(e) => setEditRole(e.target.value)}
            aria-label={isPeripheral ? 'Tipo periferica' : 'Tipo componente'}
            className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {roleOptions.map((r) => (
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
            placeholder={isPeripheral ? 'Nome periferica' : 'Nome componente'}
            aria-label={isPeripheral ? 'Nome periferica' : 'Nome componente'}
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
          <div className="flex flex-wrap items-center gap-1.5">
            {isDesired && !readOnly && onPromoteDesiredComponent && (
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setPendingPromote(cmp)}
                title="Installato nel PC · sposta in Configurazione attuale"
                className="h-7 px-2 rounded-md border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/35 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/45 inline-flex items-center gap-1 disabled:opacity-50"
              >
                <ArrowUp className="w-3 h-3" />
                <span>Sposta in attuale</span>
              </button>
            )}
            {canDeleteThis && (
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setPendingDelete({ target, component: cmp })}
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
                  : isPeripheral
                    ? 'bg-teal-600 hover:bg-teal-700'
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

  const renderCard = (target: ListTarget, cmp: AnySubItem) => {
    const isDesired = target === 'desired';
    const isPeripheral = target === 'peripheral';
    const isEditingThis = editingTarget === target && editingId === cmp.id;
    if (isEditingThis) return renderInlineEditor(target, cmp);

    const canEditThis =
      target === 'current'
        ? canEditCurrent
        : target === 'desired'
          ? canEditDesired
          : canEditPeripheral;
    const RoleIcon = isPeripheral
      ? getPeripheralRoleIcon(cmp.role as ProductPeripheralRole)
      : getRolePlaceholderIcon(cmp.role as ProductComponentRole);
    const shortRoleLabel = isPeripheral
      ? getProductPeripheralRoleLabel(cmp.role as ProductPeripheralRole, true)
      : getProductComponentRoleLabel(cmp.role as ProductComponentRole, true);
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
            : isPeripheral
              ? 'text-teal-500/80 dark:text-teal-300/65'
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
            : isPeripheral
              ? 'border-teal-200/90 dark:border-teal-500/25 bg-white dark:bg-slate-900/90'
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
                : isPeripheral
                  ? 'border-teal-300/80 dark:border-teal-500/35 text-teal-700 dark:text-teal-300'
                  : 'border-indigo-200/80 dark:border-indigo-500/35 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            {shortRoleLabel}
          </span>

          <div className="absolute top-1 right-1 flex items-center gap-0.5">
            {canEditThis && (
              <button
                type="button"
                onClick={() => openEditor(target, cmp)}
                aria-label={`Modifica ${cmp.name}`}
                title={
                  cmp.url || cmp.imageUrl
                    ? isPeripheral
                      ? 'Modifica periferica, link o foto'
                      : 'Modifica componente, link o foto'
                    : isPeripheral
                      ? 'Aggiungi link o foto alla periferica'
                      : 'Aggiungi link o foto al componente'
                }
                className={`w-[18px] h-[18px] rounded border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-500 dark:text-stone-400 inline-flex items-center justify-center shadow-sm transition-colors ${
                  isDesired
                    ? 'hover:text-amber-600 dark:hover:text-amber-300 hover:border-amber-300 dark:hover:border-amber-500/50'
                    : isPeripheral
                      ? 'hover:text-teal-600 dark:hover:text-teal-300 hover:border-teal-300 dark:hover:border-teal-500/50'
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
                  : isPeripheral
                    ? 'hover:text-teal-700 dark:hover:text-teal-300'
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
                  : isPeripheral
                    ? 'text-teal-700 dark:text-teal-300'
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

  const renderQuickAddForm = (target: 'current' | 'desired' | 'peripheral') => {
    const isCurrent = target === 'current';
    const isPeripheral = target === 'peripheral';
    const roleOptions = isPeripheral ? PRODUCT_PERIPHERAL_ROLES : PRODUCT_COMPONENT_ROLES;
    const borderClass = isPeripheral
      ? 'border-teal-300 dark:border-teal-500/45 focus:border-teal-500'
      : isCurrent
        ? 'border-indigo-300 dark:border-indigo-500/45 focus:border-indigo-500'
        : 'border-amber-300 dark:border-amber-500/45 focus:border-amber-500';
    const accentTextClass = isPeripheral
      ? 'text-teal-700 dark:text-teal-300'
      : isCurrent
        ? 'text-indigo-700 dark:text-indigo-300'
        : 'text-amber-700 dark:text-amber-300';
    const saveBtnClass = isPeripheral
      ? 'bg-teal-600 hover:bg-teal-700'
      : isCurrent
        ? 'bg-indigo-600 hover:bg-indigo-700'
        : 'bg-amber-600 hover:bg-amber-700';

    return (
      <div
        className={`p-2.5 bg-white/95 dark:bg-slate-900/95 border-b space-y-2 ${
          isPeripheral
            ? 'border-teal-200/60 dark:border-teal-500/20'
            : isCurrent
              ? 'border-indigo-200/60 dark:border-indigo-500/20'
              : 'border-amber-200/60 dark:border-amber-500/20'
        }`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            resetAddForm();
          }
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
          <select
            value={addRole}
            onChange={(e) => setAddRole(e.target.value)}
            aria-label={
              isPeripheral
                ? 'Tipo periferica'
                : isCurrent
                  ? 'Tipo componente'
                  : 'Tipo componente desiderato'
            }
            className="sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {roleOptions.map((r) => (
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
                void handleCreateItem(target);
              }
            }}
            placeholder={
              isPeripheral
                ? 'Es. LG UltraGear 27" o Xbox Wireless Controller'
                : 'Es. RTX 5070 Ti o 32GB DDR5 CL30'
            }
            aria-label={isPeripheral ? 'Nome periferica' : 'Nome componente desiderato'}
            className={`sm:col-span-6 h-9 sm:h-7 px-2 rounded-md border bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none ${borderClass}`}
          />
          <input
            type="text"
            inputMode="decimal"
            value={addPrice}
            onChange={(e) => setAddPrice(e.target.value)}
            placeholder="Prezzo €"
            aria-label={isPeripheral ? 'Prezzo periferica' : 'Prezzo componente desiderato'}
            className={`sm:col-span-3 h-9 sm:h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none ${
              isPeripheral ? 'focus:border-teal-500' : 'focus:border-amber-500'
            }`}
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
                if (!nextVal.trim()) {
                  lastAutoFetchedAddUrlRef.current = '';
                  addFetchInFlightRef.current = null;
                }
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
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateItem(target);
                }
              }}
              placeholder="Link del prodotto (foto automatica)"
              aria-label={isPeripheral ? 'Link periferica' : 'Link componente desiderato'}
              className={`w-full h-9 sm:h-7 pl-7 pr-7 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none ${
                isPeripheral ? 'focus:border-teal-500' : 'focus:border-amber-500'
              }`}
            />
            {fetchingAddPhoto && (
              <Loader2
                className={`w-3.5 h-3.5 animate-spin absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${
                  isPeripheral ? 'text-teal-500' : 'text-amber-500'
                }`}
              />
            )}
          </div>
          {onInspectComponentUrl && addUrl.trim() && !fetchingAddPhoto && (
            <button
              type="button"
              onClick={() => void runFetchPhotoForAdd(addUrl, { force: true })}
              title="Aggiorna foto dal link"
              aria-label="Aggiorna foto dal link"
              className={`w-9 h-9 sm:w-7 sm:h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-stone-400 inline-flex items-center justify-center shrink-0 transition-colors ${
                isPeripheral
                  ? 'hover:text-teal-600 dark:hover:text-teal-300'
                  : 'hover:text-amber-600 dark:hover:text-amber-300'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {addPhotoStatus && !addError && (
          <p className={`text-[10.5px] font-medium ${accentTextClass}`}>{addPhotoStatus}</p>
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
              aria-label={isPeripheral ? 'Link immagine periferica' : 'Link immagine componente desiderato'}
              className={`w-full h-9 sm:h-7 pl-7 pr-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none ${
                isPeripheral ? 'focus:border-teal-500' : 'focus:border-amber-500'
              }`}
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
            className={`h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none ${
              isPeripheral ? 'focus:border-teal-500' : 'focus:border-amber-500'
            }`}
          />
          <input
            type="text"
            maxLength={200}
            value={addNotes}
            onChange={(e) => setAddNotes(e.target.value)}
            placeholder="Note (opzionale)"
            className={`h-9 sm:h-7 px-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-base sm:text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none ${
              isPeripheral ? 'focus:border-teal-500' : 'focus:border-amber-500'
            }`}
          />
        </div>

        {addError && (
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{addError}</p>
        )}

        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          <button
            type="button"
            disabled={savingAdd}
            onClick={resetAddForm}
            className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={savingAdd}
            onClick={() => void handleCreateItem(target)}
            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold text-white disabled:opacity-50 ${saveBtnClass}`}
          >
            {savingAdd
              ? 'Salvataggio...'
              : isPeripheral
                ? 'Salva periferica'
                : isCurrent
                  ? 'Salva componente'
                  : 'Salva desiderato'}
          </button>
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
            <div className="flex items-center gap-2 shrink-0">
              {currentTotalEur > 0 && (
                <span className="text-[11px] font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                  {formatEur(currentTotalEur)}
                </span>
              )}
              {canAddCurrent && addingTarget !== 'current' && components.length < 24 && (
                <button
                  type="button"
                  onClick={() => openAddForm('current')}
                  className="h-6 px-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aggiungi</span>
                </button>
              )}
            </div>
          </div>

          {addingTarget === 'current' && renderQuickAddForm('current')}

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

      {(hasPeripherals || canAddPeripheral || canLinkPeripheral) && (
        <div className="rounded-xl border border-teal-200/85 dark:border-teal-500/30 bg-teal-50/40 dark:bg-teal-950/15 overflow-hidden">
          <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-teal-200/60 dark:border-teal-500/20">
            <div className="flex items-center gap-1.5 min-w-0">
              <Monitor className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                Periferiche
                {hasPeripherals ? ` (${totalPeripheralsCount})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {peripheralsTotalEur > 0 && (
                <span className="text-[11px] font-mono font-bold tabular-nums text-teal-700 dark:text-teal-300 mr-0.5">
                  {formatEur(peripheralsTotalEur)}
                </span>
              )}
              {canLinkPeripheral && !linkingOpen && (
                <button
                  type="button"
                  onClick={() => {
                    resetAddForm();
                    setLinkQuery('');
                    setLinkingOpen(true);
                  }}
                  className="h-6 px-2 rounded-md border border-teal-300 dark:border-teal-500/45 bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-900/40 text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Link2 className="w-3 h-3" />
                  <span>Collega scheda</span>
                </button>
              )}
              {canAddPeripheral && addingTarget !== 'peripheral' && peripherals.length < 24 && (
                <button
                  type="button"
                  onClick={() => {
                    setLinkingOpen(false);
                    openAddForm('peripheral');
                  }}
                  className="h-6 px-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aggiungi</span>
                </button>
              )}
            </div>
          </div>

          {linkingOpen && (
            <div className="p-2.5 bg-white/95 dark:bg-slate-900/95 border-b border-teal-200/60 dark:border-teal-500/20 space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={linkQuery}
                  autoFocus
                  onChange={(e) => setLinkQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setLinkingOpen(false);
                    }
                  }}
                  placeholder="Cerca scheda esistente (es. monitor, controller, LG, PS4)..."
                  aria-label="Cerca scheda periferica da collegare"
                  className="flex-1 h-8 sm:h-7 px-2.5 rounded-md border border-teal-300 dark:border-teal-500/45 bg-slate-50 dark:bg-slate-950 text-base sm:text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={() => setLinkingOpen(false)}
                  className="h-8 sm:h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Chiudi
                </button>
              </div>
              {filteredLinkCandidates.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-stone-400">
                  Nessuna scheda trovata.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredLinkCandidates.slice(0, 20).map((cand) => {
                    const priceVal = cand.paidPriceEur ?? cand.priceEur;
                    const busy = linkBusyId === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        disabled={Boolean(linkBusyId)}
                        onClick={async () => {
                          if (!onLinkPeripheralProduct) return;
                          setLinkBusyId(cand.id);
                          try {
                            await onLinkPeripheralProduct(cand.id);
                            setLinkQuery('');
                            if (linkablePeripheralCandidates.length <= 1) {
                              setLinkingOpen(false);
                            }
                          } finally {
                            setLinkBusyId(null);
                          }
                        }}
                        className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 hover:border-teal-400 hover:bg-teal-50/60 dark:hover:bg-teal-950/30 text-left disabled:opacity-50 transition-colors"
                      >
                        {cand.imageUrl && !brokenImages[cand.imageUrl] ? (
                          <img
                            src={cand.imageUrl}
                            alt=""
                            className="w-8 h-8 rounded bg-white object-contain p-0.5 border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
                            <Monitor className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                            {cand.title}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-stone-400 truncate">
                            {cand.store}
                            {typeof priceVal === 'number' ? ` · ${formatEur(priceVal)}` : ''}
                          </div>
                        </div>
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600 shrink-0" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {addingTarget === 'peripheral' && renderQuickAddForm('peripheral')}

          {hasPeripherals ? (
            <>
              <div className="p-2 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1.5">
                {visibleLinkedPeripherals.map((rec) => {
                  const hasImg = Boolean(rec.imageUrl && !brokenImages[rec.imageUrl]);
                  const priceVal =
                    typeof rec.paidPriceEur === 'number'
                      ? rec.paidPriceEur
                      : rec.priceEur;
                  return (
                    <div
                      key={`linked_${rec.id}`}
                      title={`${rec.title} · Scheda prodotto collegata`}
                      className="group relative flex flex-col rounded-lg border border-teal-300/90 dark:border-teal-500/35 bg-white dark:bg-slate-900/90 overflow-hidden transition-all hover:shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => onJumpToProduct?.(rec.id)}
                        className="relative aspect-square w-full bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-100 dark:border-white/5 flex items-center justify-center overflow-hidden"
                        title={`Vai alla scheda: ${rec.title}`}
                      >
                        {hasImg ? (
                          <img
                            src={rec.imageUrl}
                            alt={rec.title}
                            loading="lazy"
                            onError={() => {
                              if (rec.imageUrl) {
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [rec.imageUrl!]: true,
                                }));
                              }
                            }}
                            className="w-full h-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="text-teal-500/80 dark:text-teal-300/65">
                            <Monitor className="w-6 h-6 stroke-[1.5]" />
                          </div>
                        )}
                        <span className="absolute top-1 left-1 px-1 py-0.5 rounded text-[8.5px] leading-none font-bold uppercase tracking-wide bg-white/95 dark:bg-slate-900/90 border border-teal-300/90 dark:border-teal-500/40 text-teal-700 dark:text-teal-300 shadow-sm pointer-events-none">
                          Scheda
                        </span>
                      </button>

                      {canUnlinkPeripheral && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingUnlinkProduct(rec);
                          }}
                          title="Scollega scheda periferica"
                          aria-label={`Scollega ${rec.title}`}
                          className="absolute top-1 right-1 w-[18px] h-[18px] rounded border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 text-slate-500 hover:text-rose-600 hover:border-rose-300 dark:text-stone-400 dark:hover:text-rose-400 inline-flex items-center justify-center shadow-sm transition-colors"
                        >
                          <Unlink className="w-2.5 h-2.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onJumpToProduct?.(rec.id)}
                        className="p-1.5 flex flex-col gap-0.5 min-w-0 flex-1 text-left"
                      >
                        <div className="text-[10px] leading-tight font-semibold text-slate-900 dark:text-stone-100 line-clamp-2 group-hover:text-teal-700 dark:group-hover:text-teal-300">
                          {rec.title}
                        </div>
                        {typeof priceVal === 'number' && (
                          <div className="mt-auto pt-0.5 text-[10px] font-mono font-bold tabular-nums leading-none text-teal-700 dark:text-teal-300">
                            {formatEur(priceVal)}
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
                {visiblePeripherals.map((per) => renderCard('peripheral', per))}
              </div>
              {compact && (peripherals.length > 5 || linkedPeripherals.length > 5) && (
                <button
                  type="button"
                  onClick={() => setShowAllPeripherals((v) => !v)}
                  className="w-full py-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100/60 dark:hover:bg-teal-900/30 border-t border-teal-200/60 dark:border-teal-500/20 transition-colors"
                >
                  {showAllPeripherals
                    ? 'Mostra meno periferiche'
                    : `Vedi tutte le ${totalPeripheralsCount} periferiche`}
                </button>
              )}
            </>
          ) : (
            addingTarget !== 'peripheral' &&
            !linkingOpen && (
              <div className="px-3 py-2 text-[11px] text-teal-900/70 dark:text-teal-200/70">
                Collega schede esistenti (es. monitor, controller) oppure aggiungi periferiche separate.
              </div>
            )
          )}
        </div>
      )}

      {showStationTotalFooter && currentTotalEur > 0 && peripheralsTotalEur > 0 && (
        <div className="px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/75 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-600 dark:text-stone-300">
            Totale postazione (PC + periferiche)
          </span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-stone-100">
            {formatEur(Math.round((currentTotalEur + peripheralsTotalEur) * 100) / 100)}
          </span>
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
              {canAddDesired && addingTarget !== 'desired' && desiredComponents.length < 24 && (
                <button
                  type="button"
                  onClick={() => openAddForm('desired')}
                  className="h-6 px-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aggiungi</span>
                </button>
              )}
            </div>
          </div>

          {addingTarget === 'desired' && renderQuickAddForm('desired')}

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
            addingTarget !== 'desired' && (
              <div className="px-3 py-2 text-[11px] text-amber-900/70 dark:text-amber-200/70">
                Nessun upgrade salvato: aggiungi i componenti che vorresti mettere nel PC.
              </div>
            )
          )}
        </div>
      )}

      <DeleteComponentConfirmDialog
        component={pendingDelete?.component ?? null}
        isPeripheral={pendingDelete?.target === 'peripheral'}
        listLabel={
          pendingDelete?.target === 'desired'
            ? 'componente desiderato'
            : pendingDelete?.target === 'peripheral'
              ? 'periferica'
              : 'componente attuale'
        }
        isDeleting={savingEdit}
        onCancel={() => {
          if (!savingEdit) setPendingDelete(null);
        }}
        onConfirm={() => {
          if (!pendingDelete) return;
          const { target, component } = pendingDelete;
          void handleDelete(target, component.id).finally(() => {
            setPendingDelete(null);
          });
        }}
      />

      {pendingUnlinkProduct && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={(e) => {
                e.stopPropagation();
                setPendingUnlinkProduct(null);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Unlink className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                      Scollegare questa periferica?
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed break-words">
                      <span className="font-semibold text-slate-900 dark:text-stone-100">
                        {pendingUnlinkProduct.title}
                      </span>{' '}
                      non verrà eliminata: sarà solo scollegata da questo prodotto.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingUnlinkProduct(null)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const prodId = pendingUnlinkProduct.id;
                      setPendingUnlinkProduct(null);
                      void onUnlinkPeripheralProduct?.(prodId);
                    }}
                    className="h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>Scollega</span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
      {pendingPromote && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={(e) => {
                e.stopPropagation();
                if (!savingEdit) setPendingPromote(null);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <ArrowUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                      Spostare nella configurazione attuale?
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed break-words">
                      <span className="font-semibold text-slate-900 dark:text-stone-100">
                        {pendingPromote.name}
                      </span>{' '}
                      verrà rimosso dai desiderati e aggiunto alla configurazione attuale come componente installato.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => setPendingPromote(null)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={async () => {
                      if (!onPromoteDesiredComponent) return;
                      const cmpId = pendingPromote.id;
                      setSavingEdit(true);
                      setEditError(null);
                      try {
                        await onPromoteDesiredComponent(cmpId);
                        setPendingPromote(null);
                        closeEditor();
                      } catch (err) {
                        setPendingPromote(null);
                        setEditError(formatComponentSaveError(err));
                      } finally {
                        setSavingEdit(false);
                      }
                    }}
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>{savingEdit ? 'Spostamento...' : 'Sposta in attuale'}</span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
};
