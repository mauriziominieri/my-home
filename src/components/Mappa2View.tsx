import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Undo2,
  Unlink,
  X,
} from 'lucide-react';
import { HomeArticleRecord, ProductResearchRecord } from '../types/home';
import {
  areMappa2ConfigsEqual,
  buildMappa2Model,
  DEFAULT_MAPPA2_CONFIG,
  formatMappa2Measurement,
  MAPPA2_PARAM_META,
  Mappa2CompositeSegment,
  Mappa2CompositeWallGroup,
  Mappa2DimensionsConfig,
  Mappa2EditableParamKey,
  Mappa2RoomId,
  Mappa2Selection,
  parseMappa2ConfigFromArticles,
  readLocalMappa2Config,
  sanitizeMappa2Config,
  writeLocalMappa2Config,
} from '../utils/mappa2Model';
import { Mappa2CameraPreset, Mappa2Canvas3D } from './Mappa2Canvas3D';

interface Mappa2ViewProps {
  articles: HomeArticleRecord[];
  articlesLoaded: boolean;
  researches?: ProductResearchRecord[];
  readOnly: boolean;
  onSaveConfig: (cfg: Mappa2DimensionsConfig) => Promise<void> | void;
  onOpenProductResearch?: (researchId: string) => void;
}

const ORDERED_ESTIMATE_KEYS: Mappa2EditableParamKey[] = [
  'corridoioLenM',
  'corridoioWidthM',
  'matrimonialeLenM',
  'matrimonialeWidthM',
  'bagnoPrincipaleLenM',
  'bagnoOspitiLenM',
  'robertaLenM',
  'robertaWidthM',
  'saloneWidthM',
  'saloneLenM',
  'ripostiglioWidthM',
  'ripostiglioLenM',
  'cucinaLenM',
  'cucinaWidthM',
];

const GLOBAL_SETTING_KEYS: Mappa2EditableParamKey[] = [
  'interiorWallThicknessM',
  'exteriorWallThicknessM',
  'ceilingHeightM',
];

const ALL_PARAM_KEYS: Mappa2EditableParamKey[] = [
  ...ORDERED_ESTIMATE_KEYS,
  ...GLOBAL_SETTING_KEYS,
];

function metersToCmString(m: number): string {
  const cm = Math.round(m * 1000) / 10;
  return Math.abs(cm - Math.round(cm)) < 0.05 ? String(Math.round(cm)) : cm.toFixed(1);
}

export function Mappa2View({
  articles,
  articlesLoaded,
  researches = [],
  readOnly,
  onSaveConfig,
  onOpenProductResearch,
}: Mappa2ViewProps) {
  const dbBaselineConfig = useMemo(
    () => parseMappa2ConfigFromArticles(articles) ?? DEFAULT_MAPPA2_CONFIG,
    [articles]
  );
  const [optimisticSavedConfig, setOptimisticSavedConfig] =
    useState<Mappa2DimensionsConfig | null>(null);
  const savedDbConfig = optimisticSavedConfig ?? dbBaselineConfig;

  const [config, setConfig] = useState<Mappa2DimensionsConfig>(
    () => parseMappa2ConfigFromArticles(articles) ?? readLocalMappa2Config() ?? DEFAULT_MAPPA2_CONFIG
  );
  const [hydratedFromCloud, setHydratedFromCloud] = useState(false);
  const [undoStack, setUndoStack] = useState<Mappa2DimensionsConfig[]>([]);
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [justSavedDb, setJustSavedDb] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true
  );
  const [selection, setSelection] = useState<Mappa2Selection | null>(null);
  const [doorOpen, setDoorOpen] = useState(true);
  const [vetrataOpen, setVetrataOpen] = useState(false);
  const [showRoomLabels, setShowRoomLabels] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [dockTab, setDockTab] = useState<'stanze' | 'stime' | 'impostazioni'>('stanze');
  const [cameraRequest, setCameraRequest] = useState<Mappa2CameraPreset | null>(null);
  const [productSearch, setProductSearch] = useState('');

  // Selected inline input draft (cm) + continuous gesture undo refs
  const [inlineCmDraft, setInlineCmDraft] = useState('');
  const [allDrafts, setAllDrafts] = useState<Record<string, string>>({});

  const configRef = useRef(config);
  configRef.current = config;
  const undoStackRef = useRef(undoStack);
  undoStackRef.current = undoStack;
  const continuousBaseRef = useRef<Mappa2DimensionsConfig | null>(null);
  const continuousTimerRef = useRef<number | null>(null);
  const focusedFieldRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // Sync cloud article once loaded
  useEffect(() => {
    if (!articlesLoaded || hydratedFromCloud) return;
    const fromCloud = parseMappa2ConfigFromArticles(articles);
    if (fromCloud) {
      setConfig(fromCloud);
      writeLocalMappa2Config(fromCloud);
    }
    setHydratedFromCloud(true);
  }, [articles, articlesLoaded, hydratedFromCloud]);

  // Clear optimistic override once Firestore snapshot matches or updates
  useEffect(() => {
    if (optimisticSavedConfig && areMappa2ConfigsEqual(dbBaselineConfig, optimisticSavedConfig)) {
      setOptimisticSavedConfig(null);
    }
  }, [dbBaselineConfig, optimisticSavedConfig]);

  const hasUnsavedChanges = useMemo(
    () => !areMappa2ConfigsEqual(config, savedDbConfig),
    [config, savedDbConfig]
  );
  const isAlreadyDefault = useMemo(
    () => areMappa2ConfigsEqual(config, DEFAULT_MAPPA2_CONFIG),
    [config]
  );
  const canUndo = undoStack.length > 0 || continuousBaseRef.current !== null;

  const model = useMemo(() => buildMappa2Model(config), [config]);

  const linkedProductTitles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of researches) {
      map[r.id] = r.title;
    }
    return map;
  }, [researches]);

  const activeFurnId =
    selection?.kind === 'furniture' ? selection.furniture.id : undefined;
  const activeFurnKind =
    selection?.kind === 'furniture' ? selection.furniture.kind : undefined;
  const activeFurnLinkedId =
    selection?.kind === 'furniture'
      ? (config.furnitureLinks?.[selection.furniture.id] ??
        (selection.furniture.id === 'furn_mau_scrivania' ? config.deskLinkedProductId : undefined))
      : config.deskLinkedProductId;

  const sortedFilteredResearches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = researches.filter((r) => {
      if (!q) return true;
      return `${r.title} ${r.store || ''} ${r.brand || ''} ${r.room || ''}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const score = (item: ProductResearchRecord) => {
        let s = 0;
        if (activeFurnLinkedId && item.id === activeFurnLinkedId) s += 100;
        const text = `${item.title} ${item.notes || ''}`;
        if (activeFurnKind === 'bed') {
          if (/lett|testier|rete|doghe|matrimon/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'nightstand') {
          if (/comodin|cassetti|tavolino/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else {
          if (/scrivani|desk|tavolo/i.test(text)) s += 30;
          if (/maurizio/i.test(item.room || '')) s += 15;
        }
        return s;
      };
      return score(b) - score(a) || a.title.localeCompare(b.title, 'it');
    });
  }, [activeFurnKind, activeFurnLinkedId, productSearch, researches]);

  // Keep selected item synced with updated dimensions when geometry rebuilds
  const activeSelection = useMemo<Mappa2Selection | null>(() => {
    if (!selection) return null;
    if (selection.kind === 'face') {
      const updated = model.faces.find((f) => f.id === selection.face.id);
      return updated ? { kind: 'face', face: updated } : null;
    }
    if (selection.kind === 'furniture') {
      const updatedFurn = model.furniture.find((f) => f.id === selection.furniture.id);
      return updatedFurn ? { kind: 'furniture', furniture: updatedFurn } : null;
    }
    const updatedOp = model.openings.find((o) => o.id === selection.opening.id);
    return updatedOp ? { kind: 'opening', opening: updatedOp } : null;
  }, [model, selection]);

  const activeComposite: Mappa2CompositeWallGroup | null = useMemo(() => {
    if (!activeSelection || activeSelection.kind === 'furniture') return null;
    const compId =
      activeSelection.kind === 'face'
        ? activeSelection.face.compositeGroupId
        : activeSelection.opening.compositeGroupId;
    if (!compId) return null;
    return model.compositeWalls.find((c) => c.id === compId) || null;
  }, [activeSelection, model.compositeWalls]);

  const handleSelectCompositeSegment = (seg: Mappa2CompositeSegment) => {
    if (seg.targetKind === 'face') {
      const f = model.faces.find((x) => x.id === seg.targetId);
      if (f) setSelection({ kind: 'face', face: f });
    } else {
      const o = model.openings.find((x) => x.id === seg.targetId);
      if (o) setSelection({ kind: 'opening', opening: o });
    }
  };

  const renderCompositeBreakdown = (group: Mappa2CompositeWallGroup) => {
    const activeTargetId =
      activeSelection?.kind === 'face'
        ? activeSelection.face.id
        : activeSelection?.kind === 'opening'
          ? activeSelection.opening.id
          : null;

    return (
      <div className="rounded-lg border border-amber-200/90 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/25 px-2.5 py-2 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-semibold">
            <Ruler className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{group.title}</span>
          </div>
          <div className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
            Totale parete: {formatMappa2Measurement(group.totalLengthM)}
          </div>
        </div>

        <div className="flex items-stretch gap-1 w-full">
          {group.segments.map((seg) => {
            const isActive = seg.targetId === activeTargetId;
            const pct = Math.max(18, Math.round((seg.lengthM / group.totalLengthM) * 100));
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => handleSelectCompositeSegment(seg)}
                style={{ flexGrow: pct, flexBasis: 0 }}
                className={`min-w-[68px] px-2 py-1.5 rounded-md border text-left transition-all ${
                  isActive
                    ? seg.kind === 'opening'
                      ? 'bg-sky-600 border-sky-500 text-white shadow-xs'
                      : 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
                    : seg.kind === 'opening'
                      ? 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-200 dark:border-sky-500/30 text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50'
                      : 'bg-white dark:bg-stone-900 border-slate-200 dark:border-white/15 text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/10'
                }`}
              >
                <div className="text-[10px] leading-tight truncate opacity-85">{seg.shortLabel}</div>
                <div className="text-xs font-mono font-bold tabular-nums leading-tight mt-0.5 whitespace-nowrap">
                  {formatMappa2Measurement(seg.lengthM)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (!activeSelection) {
      setInlineCmDraft('');
      return;
    }
    setDockCollapsed(false);
    if (activeSelection.kind === 'face') {
      const key = activeSelection.face.editableParamKey;
      if (focusedFieldRef.current !== 'inline_len') {
        setInlineCmDraft(
          key ? metersToCmString(config[key] as number) : metersToCmString(activeSelection.face.lengthM)
        );
      }
    }
  }, [activeSelection, config]);

  // Sync global drafts map with config (avoid overwriting actively typed field)
  useEffect(() => {
    setAllDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const k of ALL_PARAM_KEYS) {
        if (focusedFieldRef.current === `param:${k}` && typeof prev[k] === 'string') {
          next[k] = prev[k];
        } else {
          next[k] = metersToCmString(config[k] as number);
        }
      }
      return next;
    });
  }, [config]);

  const finalizeContinuousUndo = useCallback(() => {
    if (continuousTimerRef.current !== null) {
      window.clearTimeout(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    const base = continuousBaseRef.current;
    continuousBaseRef.current = null;
    if (base && !areMappa2ConfigsEqual(base, configRef.current)) {
      setUndoStack((prev) => [...prev.slice(-39), base]);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (continuousTimerRef.current !== null) {
        window.clearTimeout(continuousTimerRef.current);
      }
    };
  }, []);

  const applyDraftContinuous = useCallback(
    (nextRaw: Mappa2DimensionsConfig) => {
      const clean = sanitizeMappa2Config({ ...nextRaw, updatedAt: new Date().toISOString() });
      if (continuousBaseRef.current === null) {
        continuousBaseRef.current = configRef.current;
      }
      setConfig(clean);
      writeLocalMappa2Config(clean);
      if (continuousTimerRef.current !== null) {
        window.clearTimeout(continuousTimerRef.current);
      }
      continuousTimerRef.current = window.setTimeout(() => {
        finalizeContinuousUndo();
      }, 750);
    },
    [finalizeContinuousUndo]
  );

  const commitConfig = useCallback(
    (nextRaw: Mappa2DimensionsConfig) => {
      finalizeContinuousUndo();
      const clean = sanitizeMappa2Config({ ...nextRaw, updatedAt: new Date().toISOString() });
      if (!areMappa2ConfigsEqual(configRef.current, clean)) {
        setUndoStack((prev) => [...prev.slice(-39), configRef.current]);
      }
      setConfig(clean);
      writeLocalMappa2Config(clean);
    },
    [finalizeContinuousUndo]
  );

  const handleUndo = useCallback(() => {
    if (continuousTimerRef.current !== null) {
      window.clearTimeout(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    focusedFieldRef.current = null;
    if (
      continuousBaseRef.current &&
      !areMappa2ConfigsEqual(continuousBaseRef.current, configRef.current)
    ) {
      const restored = continuousBaseRef.current;
      continuousBaseRef.current = null;
      setConfig(restored);
      writeLocalMappa2Config(restored);
      return;
    }
    continuousBaseRef.current = null;
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevCfg = stack[stack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setConfig(prevCfg);
    writeLocalMappa2Config(prevCfg);
  }, []);

  // Global Ctrl+Z / Cmd+Z listener inside Mappa 2
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement | null;
        if (target?.dataset?.allowNativeUndo === 'true') return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  const handleSaveToDb = async () => {
    if (readOnly || isSavingDb) return;
    finalizeContinuousUndo();
    const clean = sanitizeMappa2Config({ ...configRef.current, updatedAt: new Date().toISOString() });
    setIsSavingDb(true);
    try {
      await onSaveConfig(clean);
      setOptimisticSavedConfig(clean);
      setConfig(clean);
      writeLocalMappa2Config(clean);
      setJustSavedDb(true);
      window.setTimeout(() => setJustSavedDb(false), 2200);
    } finally {
      setIsSavingDb(false);
    }
  };

  const handleRestoreSavedDb = () => {
    focusedFieldRef.current = null;
    commitConfig(savedDbConfig);
  };

  const commitFurnitureLink = (itemId: string, productId?: string) => {
    const nextLinks = { ...(config.furnitureLinks || {}) };
    if (productId) {
      nextLinks[itemId] = productId;
    } else {
      delete nextLinks[itemId];
    }
    commitConfig({
      ...config,
      furnitureLinks: nextLinks,
      deskLinkedProductId:
        itemId === 'furn_mau_scrivania' ? productId : nextLinks.furn_mau_scrivania,
    });
  };

  const applyParamCmLive = (
    key: Mappa2EditableParamKey,
    rawStr: string,
    clampIfOutOfRange = false
  ) => {
    const normalized = rawStr.trim().replace(',', '.');
    if (!normalized) return;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return;
    const meta = MAPPA2_PARAM_META[key];
    if (!clampIfOutOfRange && (parsed < meta.minCm || parsed > meta.maxCm)) {
      return;
    }
    const clampedCm = Math.max(meta.minCm, Math.min(meta.maxCm, parsed));
    applyDraftContinuous({
      ...configRef.current,
      [key]: Math.round((clampedCm / 100) * 1000) / 1000,
    });
  };

  const handleResetDefaults = () => {
    focusedFieldRef.current = null;
    commitConfig({ ...DEFAULT_MAPPA2_CONFIG });
  };

  const triggerPreset = (preset: Omit<Mappa2CameraPreset, 'nonce'>) => {
    setCameraRequest({ ...preset, nonce: Date.now() } as Mappa2CameraPreset);
  };

  const focusRoom = (roomId: Mappa2RoomId) => {
    setCameraRequest({ type: 'room', roomId, nonce: Date.now() });
  };

  void activeFurnId;

  return (
    <div className="relative w-full h-[calc(100dvh-118px)] md:h-[calc(100dvh-96px)] min-h-[480px] rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-100 dark:bg-stone-950">
      {/* Main 3D Interactive Canvas */}
      <Mappa2Canvas3D
        model={model}
        selection={activeSelection}
        onSelect={setSelection}
        doorOpen={doorOpen}
        vetrataOpen={vetrataOpen}
        showRoomLabels={showRoomLabels}
        isDark={isDark}
        cameraRequest={cameraRequest}
        linkedProductTitles={linkedProductTitles}
      />

      {/* Minimal Top Bar Overlay (Solid opaque surface, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 shadow-xs">
          <div className="text-xs font-bold tracking-tight text-slate-900 dark:text-stone-100 whitespace-nowrap">
            Mappa 2 · Piantina 3D
          </div>
          <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-stone-400 whitespace-nowrap">
            Pareti misurate opache · Pareti non misurate trasparenti
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 shadow-xs overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => triggerPreset({ type: 'maurizio' })}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-stone-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            Camera Maurizio
          </button>
          <button
            type="button"
            onClick={() => focusRoom('camera_matrimoniale')}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-stone-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            Matrimoniale
          </button>
          <button
            type="button"
            onClick={() => triggerPreset({ type: 'door' })}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-stone-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            Porta &amp; Corridoio
          </button>
          <button
            type="button"
            onClick={() => triggerPreset({ type: 'house' })}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-stone-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            Tutta la casa
          </button>
          <button
            type="button"
            onClick={() => triggerPreset({ type: 'top' })}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-stone-200 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            Dall&apos;alto
          </button>
          <span className="h-4 w-px bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />
          <button
            type="button"
            onClick={() => setShowRoomLabels((v) => !v)}
            title={showRoomLabels ? 'Nascondi etichette stanze' : 'Mostra etichette stanze'}
            className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            {showRoomLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Nomi</span>
          </button>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 z-20 flex flex-col items-center">
        <div className="pointer-events-auto flex flex-col items-center w-full max-w-[920px]">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-3 py-1 rounded-t-lg border border-b-0 border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 text-[11px] font-medium text-slate-600 dark:text-stone-300 inline-flex items-center gap-1 shadow-xs"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Mostra controlli</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Nascondi</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-stone-900/95 shadow-lg overflow-hidden">
              {/* Persistent DB Save / Restore / Undo Bar */}
              <div className="px-3 py-1.5 min-h-[40px] bg-slate-50/95 dark:bg-stone-950/75 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-medium text-slate-600 dark:text-stone-300 truncate inline-flex items-center gap-1.5">
                  {justSavedDb && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>
                    {justSavedDb
                      ? 'Versione salvata su DB'
                      : hasUnsavedChanges
                        ? 'Modifiche in bozza · non ancora salvate su DB'
                        : 'Allineata alla versione su DB'}
                  </span>
                </div>

                {!readOnly && (canUndo || hasUnsavedChanges || isSavingDb) && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canUndo && (
                      <button
                        type="button"
                        onClick={handleUndo}
                        title="Annulla ultima modifica (Ctrl+Z)"
                        className="h-7 px-2 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-900 text-[11px] font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Annulla</span>
                        <span className="hidden sm:inline opacity-60 font-mono text-[10px]">
                          Ctrl+Z
                        </span>
                      </button>
                    )}

                    {hasUnsavedChanges && (
                      <button
                        type="button"
                        onClick={handleRestoreSavedDb}
                        title="Ripristina le misure salvate su DB"
                        className="h-7 px-2.5 rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Ripristina</span>
                      </button>
                    )}

                    {(hasUnsavedChanges || isSavingDb) && (
                      <button
                        type="button"
                        onClick={() => void handleSaveToDb()}
                        disabled={isSavingDb}
                        className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-xs text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSavingDb ? 'Salvataggio...' : 'Salva su DB'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activeSelection?.kind === 'face' ? (
                <div className="p-3 sm:px-4 sm:py-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                        {activeSelection.face.roomName} ·{' '}
                        {activeSelection.face.isExact
                          ? 'Misura esatta'
                          : activeSelection.face.isDeduced
                            ? 'Parete trasparente · non misurata col metro (dedotta)'
                            : 'Parete stimata trasparente'}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                        {activeSelection.face.label}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none">
                          {formatMappa2Measurement(activeSelection.face.lengthM)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                          H {formatMappa2Measurement(activeSelection.face.heightM)} · Sp.{' '}
                          {formatMappa2Measurement(activeSelection.face.thicknessM)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelection(null)}
                        aria-label="Chiudi selezione parete"
                        className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {activeComposite && renderCompositeBreakdown(activeComposite)}

                  {activeSelection.face.roomId === 'camera_matrimoniale' &&
                    ((config.bedWall !== 'est' && activeSelection.face.id === 'face_mat_nord') ||
                      (config.bedWall === 'est' && activeSelection.face.id === 'face_mat_est')) && (
                      <div className="rounded-lg border border-rose-900/25 dark:border-rose-400/30 bg-rose-950/10 dark:bg-rose-950/30 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: '#411519' }}
                          />
                          <span className="font-medium text-slate-800 dark:text-stone-200 truncate">
                            Carta da parati botanica bordeaux dietro il letto
                          </span>
                        </div>
                        {(() => {
                          const bed = model.furniture.find((f) => f.id === 'furn_mat_letto');
                          if (!bed) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => setSelection({ kind: 'furniture', furniture: bed })}
                              className="px-2 py-1 rounded-md bg-white dark:bg-stone-800 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                            >
                              Seleziona Letto
                            </button>
                          );
                        })()}
                      </div>
                    )}

                  {/* Live Slider + Arrowless Field for estimated wall length (thickness is managed globally in Impostazioni) */}
                  {activeSelection.face.editableParamKey && !readOnly && (() => {
                    const paramKey = activeSelection.face.editableParamKey;
                    const meta = MAPPA2_PARAM_META[paramKey];
                    const currentCm = Math.round((config[paramKey] as number) * 1000) / 10;
                    return (
                      <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="mappa2-face-len-slider"
                            className="text-xs font-medium text-slate-600 dark:text-stone-300 truncate"
                          >
                            {meta.label}
                          </label>
                          <div className="flex items-center border border-slate-300 dark:border-white/20 rounded-md bg-slate-50 dark:bg-stone-950 px-2 h-7 shrink-0">
                            <input
                              id="mappa2-face-len-input"
                              type="text"
                              inputMode="decimal"
                              value={inlineCmDraft}
                              onFocus={() => {
                                focusedFieldRef.current = 'inline_len';
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setInlineCmDraft(val);
                                applyParamCmLive(paramKey, val, false);
                              }}
                              onBlur={() => {
                                focusedFieldRef.current = null;
                                applyParamCmLive(paramKey, inlineCmDraft, true);
                                finalizeContinuousUndo();
                                setInlineCmDraft(metersToCmString(configRef.current[paramKey] as number));
                              }}
                              className="w-14 bg-transparent text-xs font-mono font-bold tabular-nums text-right text-slate-900 dark:text-white focus:outline-none"
                            />
                            <span className="text-[11px] text-slate-400 pl-1">cm</span>
                          </div>
                        </div>
                        <input
                          id="mappa2-face-len-slider"
                          type="range"
                          min={meta.minCm}
                          max={meta.maxCm}
                          step={1}
                          value={Math.max(meta.minCm, Math.min(meta.maxCm, currentCm))}
                          onChange={(e) => {
                            const nextStr = e.target.value;
                            setInlineCmDraft(nextStr);
                            applyParamCmLive(paramKey, nextStr, true);
                          }}
                          onPointerUp={finalizeContinuousUndo}
                          onTouchEnd={finalizeContinuousUndo}
                          onKeyUp={finalizeContinuousUndo}
                          className="w-full h-2 accent-indigo-600 cursor-pointer"
                        />
                      </div>
                    );
                  })()}
                </div>
              ) : activeSelection?.kind === 'opening' ? (
                <div className="p-3 sm:px-4 sm:py-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                        {activeSelection.opening.roomName} · {activeSelection.opening.openingNote}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                        {activeSelection.opening.label}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {activeSelection.opening.kind === 'door' ? (
                        <button
                          type="button"
                          onClick={() => setDoorOpen((v) => !v)}
                          className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <DoorOpen className="w-3.5 h-3.5" />
                          <span>{doorOpen ? 'Chiudi porta' : 'Apri porta'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setVetrataOpen((v) => !v)}
                          className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <DoorOpen className="w-3.5 h-3.5" />
                          <span>{vetrataOpen ? 'Chiudi vetrata' : 'Apri vetrata'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelection(null)}
                        aria-label="Chiudi selezione apertura"
                        className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {activeComposite && renderCompositeBreakdown(activeComposite)}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-slate-200/80 dark:border-white/10 text-xs font-mono tabular-nums">
                    <div>
                      <span className="block font-sans text-[11px] text-slate-500 dark:text-stone-400">
                        Larghezza
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMappa2Measurement(activeSelection.opening.widthM)}
                      </span>
                    </div>
                    <div>
                      <span className="block font-sans text-[11px] text-slate-500 dark:text-stone-400">
                        Altezza
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMappa2Measurement(activeSelection.opening.heightM)}
                      </span>
                    </div>
                    <div>
                      <span className="block font-sans text-[11px] text-slate-500 dark:text-stone-400">
                        Spessore anta
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMappa2Measurement(activeSelection.opening.leafThicknessM)}
                      </span>
                    </div>
                    <div>
                      <span className="block font-sans text-[11px] text-slate-500 dark:text-stone-400">
                        Cornici
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {activeSelection.opening.kind === 'door'
                          ? `Lat. ${formatMappa2Measurement(activeSelection.opening.corniceSideM)} / Sup. ${formatMappa2Measurement(activeSelection.opening.corniceTopM)}`
                          : formatMappa2Measurement(activeSelection.opening.corniceSideM)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : activeSelection?.kind === 'furniture' ? (
                (() => {
                  const furn = activeSelection.furniture;
                  const linkedProd = furn.linkedProductId
                    ? researches.find((r) => r.id === furn.linkedProductId)
                    : undefined;
                  const priceEur = linkedProd?.paidPriceEur ?? linkedProd?.priceEur;

                  return (
                    <div className="p-3 sm:px-4 sm:py-3 space-y-2.5 max-h-[280px] overflow-y-auto">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                            {furn.roomName} · {furn.subtitle}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                            {furn.kind === 'desk' ? `${furn.label} 120×60` : furn.label}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none">
                              {formatMappa2Measurement(furn.widthM)} ×{' '}
                              {formatMappa2Measurement(furn.depthM)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                              H {formatMappa2Measurement(furn.heightM)} ·{' '}
                              {furn.kind === 'desk'
                                ? `Lato ${furn.orientation === 'nord' ? 'Nord' : 'Ovest'}`
                                : `Parete ${config.bedWall === 'est' ? 'Est' : 'Nord'}`}
                            </div>
                          </div>
                          {!readOnly && furn.kind === 'desk' && (
                            <button
                              type="button"
                              onClick={() =>
                                commitConfig({
                                  ...config,
                                  deskOrientation: furn.orientation === 'nord' ? 'ovest' : 'nord',
                                })
                              }
                              title="Ruota orientamento (Nord / Ovest)"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Ruota 90°</span>
                            </button>
                          )}
                          {!readOnly && furn.kind === 'bed' && (
                            <button
                              type="button"
                              onClick={() =>
                                commitConfig({
                                  ...config,
                                  bedWall: config.bedWall === 'est' ? 'nord' : 'est',
                                })
                              }
                              title="Sposta testiera e carta da parati tra Parete Nord e Parete Est"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">
                                Parete {config.bedWall === 'est' ? 'Nord' : 'Est'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelection(null)}
                            aria-label="Chiudi selezione arredo"
                            className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Linked Product Card + Picker from Pagina Prodotti */}
                      <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-stone-200">
                            <Link2 className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Collegamento pagina Prodotti</span>
                          </div>
                          {!readOnly && researches.length > 0 && (
                            <div className="relative flex-1 max-w-[240px] min-w-[160px]">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={productSearch}
                                data-allow-native-undo="true"
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Filtra prodotti..."
                                className="w-full h-7 pl-7 pr-2 rounded-md border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-stone-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          )}
                        </div>

                        {furn.linkedProductId && (
                          <div className="flex items-center justify-between gap-2.5 p-2 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-950/30">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {linkedProd?.imageUrl && (
                                <img
                                  src={linkedProd.imageUrl}
                                  alt={linkedProd.title}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                  className="w-10 h-10 rounded-md object-cover bg-white shrink-0 border border-slate-200 dark:border-white/10"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {linkedProd ? linkedProd.title : 'Prodotto collegato non trovato'}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                                  {linkedProd
                                    ? [
                                        linkedProd.store || linkedProd.brand,
                                        typeof priceEur === 'number'
                                          ? `€ ${priceEur.toFixed(2).replace('.', ',')}`
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ') || 'Salvato in Prodotti'
                                    : `ID: ${furn.linkedProductId}`}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {linkedProd && onOpenProductResearch && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProductResearch(linkedProd.id)}
                                  className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <span>Apri in Prodotti</span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              )}
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => commitFurnitureLink(furn.id, undefined)}
                                  title="Rimuovi collegamento"
                                  className="h-7 px-2 rounded-md border border-slate-300 dark:border-white/20 text-slate-600 hover:text-rose-600 dark:text-stone-300 dark:hover:text-rose-400 text-xs inline-flex items-center gap-1"
                                >
                                  <Unlink className="w-3 h-3" />
                                  <span className="hidden sm:inline">Scollega</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {!readOnly && (
                          researches.length === 0 ? (
                            <div className="text-xs text-slate-500 dark:text-stone-400">
                              Nessun prodotto presente nella sezione Prodotti.
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                              {sortedFilteredResearches.slice(0, 24).map((prod) => {
                                const isLinked = prod.id === furn.linkedProductId;
                                const pVal = prod.paidPriceEur ?? prod.priceEur;
                                return (
                                  <button
                                    key={prod.id}
                                    type="button"
                                    onClick={() =>
                                      commitFurnitureLink(furn.id, isLinked ? undefined : prod.id)
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg border text-left shrink-0 max-w-[200px] transition-colors ${
                                      isLinked
                                        ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                                        : 'border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10'
                                    }`}
                                  >
                                    <div className="text-xs font-semibold truncate">
                                      {prod.title}
                                    </div>
                                    <div
                                      className={`text-[10px] font-mono tabular-nums truncate ${
                                        isLinked ? 'text-indigo-100' : 'text-slate-500 dark:text-stone-400'
                                      }`}
                                    >
                                      {prod.store || prod.category}
                                      {typeof pVal === 'number'
                                        ? ` · € ${pVal.toFixed(0)}`
                                        : ''}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-white/10">
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-white/5">
                      <button
                        type="button"
                        onClick={() => setDockTab('stanze')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          dockTab === 'stanze'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-stone-800 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-stone-400 dark:hover:text-white'
                        }`}
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Stanze (9)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDockTab('stime')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          dockTab === 'stime'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-stone-800 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-stone-400 dark:hover:text-white'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Misure pareti stimate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDockTab('impostazioni')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          dockTab === 'impostazioni'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-stone-800 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-stone-400 dark:hover:text-white'
                        }`}
                      >
                        <Settings className="w-3.5 h-3.5" />
                        <span>Impostazioni</span>
                      </button>
                    </div>

                    <span className="hidden sm:inline text-xs text-slate-500 dark:text-stone-400 truncate">
                      Clicca una parete nel 3D per evidenziarne il lato e la misura
                    </span>
                  </div>

                  {dockTab === 'stanze' ? (
                    <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
                      {model.furniture
                        .filter((f) => f.kind !== 'nightstand')
                        .map((furn) => (
                          <button
                            key={furn.id}
                            type="button"
                            onClick={() => {
                              setSelection({ kind: 'furniture', furniture: furn });
                              if (furn.roomId === 'camera_maurizio') {
                                triggerPreset({ type: 'maurizio' });
                              } else {
                                focusRoom(furn.roomId);
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-left shrink-0 transition-colors ${
                              furn.kind === 'bed'
                                ? 'border-rose-900/50 bg-[#3e161a] hover:bg-[#4e1d22] text-stone-100'
                                : 'border-stone-700 bg-stone-900 hover:bg-stone-800 text-stone-100'
                            }`}
                          >
                            <div className="text-xs font-semibold whitespace-nowrap">
                              {furn.kind === 'desk' ? `${furn.label} 120×60` : furn.label}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-stone-300 whitespace-nowrap">
                              {furn.linkedProductId
                                ? `Collegato · ${furn.roomName}`
                                : furn.roomName}
                            </div>
                          </button>
                        ))}
                      {model.rooms.map((rm) => (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => focusRoom(rm.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-left shrink-0 transition-colors ${
                            rm.isExact
                              ? 'border-indigo-300 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-950 dark:border-indigo-400/40 dark:bg-indigo-950/50 dark:text-indigo-100 dark:hover:bg-indigo-900/50'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="text-xs font-semibold whitespace-nowrap">{rm.name}</div>
                          <div className="text-[11px] font-mono tabular-nums opacity-75 whitespace-nowrap">
                            {rm.areaSqm.toFixed(1).replace('.', ',')} m² ·{' '}
                            {rm.isExact ? 'Esatta' : rm.isOpenToParent ? 'Aperta' : 'Stimata'}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : dockTab === 'stime' ? (
                    <div className="p-3 space-y-2.5 max-h-[235px] overflow-y-auto">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {ORDERED_ESTIMATE_KEYS.map((key) => {
                          const meta = MAPPA2_PARAM_META[key];
                          const currentCm = Math.round((config[key] as number) * 1000) / 10;
                          const draftVal = allDrafts[key] ?? metersToCmString(config[key] as number);
                          return (
                            <div
                              key={key}
                              className="px-2.5 py-2 rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <label
                                  htmlFor={`m2-slider-${key}`}
                                  className="min-w-0 flex-1 text-xs text-slate-700 dark:text-stone-200 truncate"
                                  title={`${meta.roomName} · ${meta.label}`}
                                >
                                  {meta.label}
                                </label>
                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    id={`m2-param-${key}`}
                                    type="text"
                                    inputMode="decimal"
                                    disabled={readOnly}
                                    value={draftVal}
                                    onFocus={() => {
                                      focusedFieldRef.current = `param:${key}`;
                                    }}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAllDrafts((prev) => ({ ...prev, [key]: val }));
                                      if (!readOnly) applyParamCmLive(key, val, false);
                                    }}
                                    onBlur={() => {
                                      focusedFieldRef.current = null;
                                      if (!readOnly) {
                                        applyParamCmLive(key, draftVal, true);
                                        finalizeContinuousUndo();
                                        setAllDrafts((prev) => ({
                                          ...prev,
                                          [key]: metersToCmString(configRef.current[key] as number),
                                        }));
                                      }
                                    }}
                                    className="w-14 h-6 px-1.5 rounded border border-slate-300 dark:border-white/20 bg-white dark:bg-stone-950 text-xs font-mono font-bold tabular-nums text-right text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                  />
                                  <span className="text-[11px] text-slate-400">cm</span>
                                </div>
                              </div>
                              <input
                                id={`m2-slider-${key}`}
                                type="range"
                                min={meta.minCm}
                                max={meta.maxCm}
                                step={1}
                                disabled={readOnly}
                                value={Math.max(meta.minCm, Math.min(meta.maxCm, currentCm))}
                                onChange={(e) => {
                                  const nextStr = e.target.value;
                                  setAllDrafts((prev) => ({ ...prev, [key]: nextStr }));
                                  if (!readOnly) applyParamCmLive(key, nextStr, true);
                                }}
                                onPointerUp={finalizeContinuousUndo}
                                onTouchEnd={finalizeContinuousUndo}
                                onKeyUp={finalizeContinuousUndo}
                                className="w-full h-1.5 accent-indigo-600 cursor-pointer"
                              />
                            </div>
                          );
                        })}
                      </div>
                      {!readOnly && hasUnsavedChanges && !isAlreadyDefault && (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={handleResetDefaults}
                            className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-white/15 text-xs font-medium text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Valori di default</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 space-y-2.5 max-h-[235px] overflow-y-auto">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {GLOBAL_SETTING_KEYS.map((key) => {
                          const meta = MAPPA2_PARAM_META[key];
                          const currentCm = Math.round((config[key] as number) * 1000) / 10;
                          const draftVal = allDrafts[key] ?? metersToCmString(config[key] as number);
                          const scopeHint =
                            key === 'interiorWallThicknessM'
                              ? 'Vale per tutte le pareti interne'
                              : key === 'exteriorWallThicknessM'
                                ? 'Vale per tutte le pareti esterne'
                                : 'Vale per tutti gli ambienti';
                          return (
                            <div
                              key={key}
                              className="px-3 py-2.5 rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <label
                                    htmlFor={`m2-global-slider-${key}`}
                                    className="block text-xs font-semibold text-slate-800 dark:text-stone-100 truncate"
                                  >
                                    {meta.label}
                                  </label>
                                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                                    {scopeHint}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    id={`m2-global-param-${key}`}
                                    type="text"
                                    inputMode="decimal"
                                    disabled={readOnly}
                                    value={draftVal}
                                    onFocus={() => {
                                      focusedFieldRef.current = `param:${key}`;
                                    }}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAllDrafts((prev) => ({ ...prev, [key]: val }));
                                      if (!readOnly) applyParamCmLive(key, val, false);
                                    }}
                                    onBlur={() => {
                                      focusedFieldRef.current = null;
                                      if (!readOnly) {
                                        applyParamCmLive(key, draftVal, true);
                                        finalizeContinuousUndo();
                                        setAllDrafts((prev) => ({
                                          ...prev,
                                          [key]: metersToCmString(configRef.current[key] as number),
                                        }));
                                      }
                                    }}
                                    className="w-14 h-7 px-1.5 rounded border border-slate-300 dark:border-white/20 bg-white dark:bg-stone-950 text-xs font-mono font-bold tabular-nums text-right text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                  />
                                  <span className="text-[11px] text-slate-400">cm</span>
                                </div>
                              </div>
                              <input
                                id={`m2-global-slider-${key}`}
                                type="range"
                                min={meta.minCm}
                                max={meta.maxCm}
                                step={1}
                                disabled={readOnly}
                                value={Math.max(meta.minCm, Math.min(meta.maxCm, currentCm))}
                                onChange={(e) => {
                                  const nextStr = e.target.value;
                                  setAllDrafts((prev) => ({ ...prev, [key]: nextStr }));
                                  if (!readOnly) applyParamCmLive(key, nextStr, true);
                                }}
                                onPointerUp={finalizeContinuousUndo}
                                onTouchEnd={finalizeContinuousUndo}
                                onKeyUp={finalizeContinuousUndo}
                                className="w-full h-1.5 accent-indigo-600 cursor-pointer"
                              />
                            </div>
                          );
                        })}
                      </div>
                      {!readOnly && hasUnsavedChanges && !isAlreadyDefault && (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={handleResetDefaults}
                            className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-white/15 text-xs font-medium text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Valori di default</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
