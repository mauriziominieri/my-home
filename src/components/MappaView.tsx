import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  DoorOpen,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  Moon,
  Music,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Sofa,
  Sun,
  Sunset,
  Unlink,
  X,
} from 'lucide-react';
import { HomeArticleRecord, ProductResearchRecord } from '../types/home';
import {
  ALWAYS_VISIBLE_FURNITURE_IDS,
  areMappaConfigsEqual,
  buildMappaModel,
  DEFAULT_MAPPA_CONFIG,
  findBestFaceForCompositeSpan,
  findMatchingCompositeDisplayEntryForFace,
  formatMappaMeasurement,
  getDisplayCompositeEntries,
  getMappaPhysicalOpeningKey,
  isTerraceGlassSegmentId,
  isVenetaKitchenModuleKind,
  shouldShowCompositeWallSegments,
  MAPPA_PARAM_META,
  MappaClickableFace,
  MappaCompositeSegment,
  MappaCompositeWallGroup,
  MappaCompositeWallGroupId,
  MappaDimensionsConfig,
  MappaEditableParamKey,
  MappaFurnitureAxis,
  MappaFurnitureId,
  MappaFurnitureItem,
  MappaOpening,
  MappaOpeningAxis,
  MappaRoomId,
  MappaSelection,
  parseMappaConfigFromArticles,
  readLocalMappaConfig,
  resolveFurnitureEffectiveLinkedProductId,
  sanitizeMappaConfig,
  writeLocalMappaConfig,
} from '../utils/mappaModel';
import { MappaCameraPreset, MappaCanvas3D, MappaTimeOfDay } from './MappaCanvas3D';
import {
  computePadovaSun,
  formatMinuteHHMM,
  getAzimuthCardinalLabel,
  getPadovaPresetMinute,
  inferTimeOfDayFromMinute,
} from '../utils/padovaSun';
import { MappaGroupSwitcher } from './MappaGroupSwitcher';
import { SwipeableSheet } from './SwipeableSheet';
import { PianoKeyboardBar } from './PianoKeyboardBar';
import { triggerHaptic } from '../utils/haptics';

interface MappaViewProps {
  articles: HomeArticleRecord[];
  articlesLoaded: boolean;
  researches?: ProductResearchRecord[];
  readOnly: boolean;
  onSaveConfig: (cfg: MappaDimensionsConfig) => Promise<void> | void;
  onOpenProductResearch?: (researchId: string) => void;
  focusFurnitureRequest?: { furnitureId: string; nonce: number } | null;
  onConsumeFocusFurniture?: () => void;
  isActive?: boolean;
}

const ORDERED_ESTIMATE_KEYS: MappaEditableParamKey[] = [
  'matrimonialeLenM',
  'matrimonialeWidthM',
  'bagnoPrincipaleLenM',
  'bagnoOspitiLenM',
  'robertaLenM',
  'robertaWidthM',
  'saloneLenM',
  'ripostiglioWidthM',
  'ripostiglioLenM',
  'cucinaLenM',
  'cucinaWidthM',
  'terrazzaEstDepthM',
];

const GLOBAL_SETTING_KEYS: MappaEditableParamKey[] = ['ceilingHeightM'];

const ALL_PARAM_KEYS: MappaEditableParamKey[] = [
  ...ORDERED_ESTIMATE_KEYS,
  ...GLOBAL_SETTING_KEYS,
];

const formatSimpleWallTitle = (title: string): string =>
  title
    .replace(/\s*\([^)]*\d[^)]*\)\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

type RoomPerimeterMeasureItem =
  | {
      kind: 'face';
      id: string;
      label: string;
      lengthM: number;
      isExact: boolean;
      isDeduced?: boolean;
      face: MappaClickableFace;
    }
  | {
      kind: 'opening';
      id: string;
      label: string;
      lengthM: number;
      isExact: boolean;
      opening: MappaOpening;
    };

function metersToCmString(m: number): string {
  const cm = Math.round(m * 1000) / 10;
  return Math.abs(cm - Math.round(cm)) < 0.05 ? String(Math.round(cm)) : cm.toFixed(1);
}

export function MappaView({
  articles,
  articlesLoaded,
  researches = [],
  readOnly,
  onSaveConfig,
  onOpenProductResearch,
  focusFurnitureRequest,
  onConsumeFocusFurniture,
  isActive = true,
}: MappaViewProps) {
  const cloudConfig = useMemo(
    () => parseMappaConfigFromArticles(articles),
    [articles]
  );
  const dbBaselineConfig = cloudConfig ?? DEFAULT_MAPPA_CONFIG;
  const [optimisticSavedConfig, setOptimisticSavedConfig] =
    useState<MappaDimensionsConfig | null>(null);
  const optimisticSavedConfigRef = useRef<MappaDimensionsConfig | null>(null);
  optimisticSavedConfigRef.current = optimisticSavedConfig;
  const savedDbConfig = optimisticSavedConfig ?? dbBaselineConfig;

  const [config, setConfig] = useState<MappaDimensionsConfig>(
    () => parseMappaConfigFromArticles(articles) ?? readLocalMappaConfig() ?? DEFAULT_MAPPA_CONFIG
  );
  const lastCloudBaselineRef = useRef<MappaDimensionsConfig | null>(cloudConfig);
  const userEditedSinceMountRef = useRef(false);
  const [undoStack, setUndoStack] = useState<MappaDimensionsConfig[]>([]);
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [justSavedDb, setJustSavedDb] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true
  );
  const [selection, setSelection] = useState<MappaSelection | null>(null);
  const [doorOpenByKey, setDoorOpenByKey] = useState<Record<string, boolean>>({});
  const [vetrataOpenByKey, setVetrataOpenByKey] = useState<Record<string, boolean>>({});
  const [curtainOpenByKey, setCurtainOpenByKey] = useState<Record<string, boolean>>({
    furn_cuc_tenda_nord: false,
    furn_cuc_tenda_sud: false,
  });
  const [showRoomLabels, setShowRoomLabels] = useState(false);
  const [showFurniture, setShowFurniture] = useState(() => Boolean(focusFurnitureRequest));
  const [timeOfDay, setTimeOfDay] = useState<MappaTimeOfDay>(() => {
    if (typeof window === 'undefined') return 'giorno';
    const saved = window.localStorage.getItem('myhome_mappa_time_of_day');
    return saved === 'giorno' || saved === 'pomeriggio' || saved === 'sera' || saved === 'notte'
      ? saved
      : 'giorno';
  });
  const [sunMinute, setSunMinute] = useState<number>(() => {
    if (typeof window === 'undefined') return getPadovaPresetMinute('giorno');
    const savedMin = Number(window.localStorage.getItem('myhome_mappa_sun_minute'));
    if (Number.isFinite(savedMin) && savedMin >= 0 && savedMin <= 1439) {
      return Math.round(savedMin);
    }
    const savedTod = window.localStorage.getItem('myhome_mappa_time_of_day');
    const preset: MappaTimeOfDay =
      savedTod === 'giorno' || savedTod === 'pomeriggio' || savedTod === 'sera' || savedTod === 'notte'
        ? savedTod
        : 'giorno';
    return getPadovaPresetMinute(preset);
  });
  const [sunClockOpen, setSunClockOpen] = useState(false);
  const [lightsOnByKey, setLightsOnByKey] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('myhome_mappa_lights_on');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [lightsMenuOpen, setLightsMenuOpen] = useState(false);
  const [lightToast, setLightToast] = useState<string | null>(null);
  const lightToastTimerRef = useRef<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [pianoOpen, setPianoOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [expandedRooms, setExpandedRooms] = useState<Record<string, boolean>>({});
  const [expandedFurnSections, setExpandedFurnSections] = useState<Record<string, boolean>>({});
  const [expandedSegSections, setExpandedSegSections] = useState<Record<string, boolean>>({});
  const [globalExpanded, setGlobalExpanded] = useState(false);
  const [cameraRequest, setCameraRequest] = useState<MappaCameraPreset | null>(null);
  const [productSearch, setProductSearch] = useState('');

  const [inlineCmDraft, setInlineCmDraft] = useState('');
  const [allDrafts, setAllDrafts] = useState<Record<string, string>>({});
  const [editingFurnAxis, setEditingFurnAxis] = useState<{
    furnId: MappaFurnitureId;
    axis: MappaFurnitureAxis;
    source: 'bottom' | 'sidebar';
  } | null>(null);
  const [furnAxisDraft, setFurnAxisDraft] = useState('');
  const [editingOpeningAxis, setEditingOpeningAxis] = useState<{
    physKey: string;
    axis: MappaOpeningAxis;
    source: 'bottom' | 'sidebar';
  } | null>(null);
  const [openingAxisDraft, setOpeningAxisDraft] = useState('');
  const [editingSegmentMeasure, setEditingSegmentMeasure] = useState<{
    segId: string;
    source: 'bottom' | 'sidebar';
  } | null>(null);
  const [segMeasureDraft, setSegMeasureDraft] = useState('');
  const [editingGlassAxis, setEditingGlassAxis] = useState<'p' | 'h' | null>(null);
  const [glassAxisDraft, setGlassAxisDraft] = useState('');
  const [sessionUnlockedMeasureKeys, setSessionUnlockedMeasureKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingUnlockMeasure, setPendingUnlockMeasure] = useState<
    | {
        kind: 'segment';
        key: string;
        label: string;
        currentM: number;
        seg: MappaCompositeSegment;
        source: 'bottom' | 'sidebar';
      }
    | {
        kind: 'furn_axis';
        key: string;
        label: string;
        currentM: number;
        furn: MappaFurnitureItem;
        axis: MappaFurnitureAxis;
        source: 'bottom' | 'sidebar';
      }
    | {
        kind: 'opening_axis';
        key: string;
        label: string;
        currentM: number;
        op: MappaOpening;
        axis: MappaOpeningAxis;
        source: 'bottom' | 'sidebar';
      }
    | {
        kind: 'face_param';
        key: string;
        label: string;
        currentM: number;
        faceId: string;
      }
    | null
  >(null);
  const [pendingUnconfirm, setPendingUnconfirm] = useState<
    | {
        kind: 'segment';
        seg: MappaCompositeSegment;
        hasCustomLen: boolean;
      }
    | {
        kind: 'face';
        id: string;
        label: string;
        hasCustomLen: boolean;
      }
    | null
  >(null);

  const configRef = useRef(config);
  configRef.current = config;
  const undoStackRef = useRef(undoStack);
  undoStackRef.current = undoStack;
  const continuousBaseRef = useRef<MappaDimensionsConfig | null>(null);
  const continuousTimerRef = useRef<number | null>(null);
  const focusedFieldRef = useRef<string | null>(null);
  const consumedFocusNonceRef = useRef<number | null>(null);
  const accordionScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRef = useRef<{
    roomId: MappaRoomId;
    itemId: string;
    segmentId?: string;
    compositeHeaderId?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!articlesLoaded) return;
    if (!cloudConfig) return;
    if (optimisticSavedConfigRef.current) {
      if (areMappaConfigsEqual(cloudConfig, optimisticSavedConfigRef.current)) {
        lastCloudBaselineRef.current = cloudConfig;
        setOptimisticSavedConfig(null);
      }
      return;
    }
    const prevCloud = lastCloudBaselineRef.current;
    const isInitialOrChanged =
      !prevCloud ||
      !areMappaConfigsEqual(prevCloud, cloudConfig) ||
      (!userEditedSinceMountRef.current && !areMappaConfigsEqual(configRef.current, cloudConfig));
    if (!isInitialOrChanged) return;
    const hasLocalUnsavedDraft =
      userEditedSinceMountRef.current &&
      (prevCloud ? !areMappaConfigsEqual(configRef.current, prevCloud) : true);
    lastCloudBaselineRef.current = cloudConfig;
    if (!hasLocalUnsavedDraft) {
      setConfig(cloudConfig);
      writeLocalMappaConfig(cloudConfig);
      setUndoStack([]);
      setSaveError(null);
    }
  }, [articlesLoaded, cloudConfig]);

  useEffect(() => {
    if (optimisticSavedConfig && areMappaConfigsEqual(dbBaselineConfig, optimisticSavedConfig)) {
      setOptimisticSavedConfig(null);
    }
  }, [dbBaselineConfig, optimisticSavedConfig]);

  const hasUnsavedChanges = useMemo(
    () => !areMappaConfigsEqual(config, savedDbConfig),
    [config, savedDbConfig]
  );
  const isAlreadyDefault = useMemo(
    () => areMappaConfigsEqual(config, DEFAULT_MAPPA_CONFIG),
    [config]
  );
  const canUndo = undoStack.length > 0 || continuousBaseRef.current !== null;

  const model = useMemo(() => buildMappaModel(config), [config]);
  const compositeWallsRef = useRef(model.compositeWalls);
  compositeWallsRef.current = model.compositeWalls;

  const userConfirmedSet = useMemo(
    () => new Set(config.confirmedFaceIds || []),
    [config.confirmedFaceIds]
  );

  const savedDbConfirmedFaceSet = useMemo(
    () => new Set(savedDbConfig.confirmedFaceIds || []),
    [savedDbConfig.confirmedFaceIds]
  );

  const savedDbConfirmedSegSet = useMemo(
    () => new Set(savedDbConfig.confirmedSegmentIds || []),
    [savedDbConfig.confirmedSegmentIds]
  );

  const savedDbConfirmedFurnAxisSet = useMemo(
    () => new Set(savedDbConfig.confirmedFurnitureMeasureIds || []),
    [savedDbConfig.confirmedFurnitureMeasureIds]
  );

  const savedDbConfirmedOpeningAxisSet = useMemo(
    () => new Set(savedDbConfig.confirmedOpeningMeasureIds || []),
    [savedDbConfig.confirmedOpeningMeasureIds]
  );

  const isSegConfirmedLocked = (seg: MappaCompositeSegment): boolean => {
    if (seg.isBuiltinExact) return true;
    if (savedDbConfirmedSegSet.has(seg.id)) return true;
    if (savedDbConfig.segmentMeasureOverrides?.[seg.id] !== undefined) return true;
    const isSyncableUniqueOpening =
      seg.targetKind === 'opening' && !seg.id.includes('cornice');
    if (
      (seg.targetKind === 'face' || isSyncableUniqueOpening) &&
      savedDbConfirmedFaceSet.has(seg.targetId)
    ) {
      const count = model.compositeWalls.reduce(
        (cnt, cg) =>
          cnt +
          cg.segments.filter(
            (s) =>
              s.targetKind === seg.targetKind &&
              s.targetId === seg.targetId &&
              (seg.targetKind === 'face' || !s.id.includes('cornice'))
          ).length,
        0
      );
      if (count === 1) return true;
    }
    if (seg.id === 'seg_cuc_ovest_frigo') {
      if (
        savedDbConfirmedFurnAxisSet.has('furn_cuc_frigo:w') ||
        savedDbConfig.furnitureMeasureOverrides?.furn_cuc_frigo?.widthM !== undefined
      ) {
        return true;
      }
    }
    return false;
  };

  const isSegLockedByDb = (seg: MappaCompositeSegment): boolean =>
    !sessionUnlockedMeasureKeys.has(`seg:${seg.id}`) && isSegConfirmedLocked(seg);

  const isFurnAxisConfirmedLocked = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis
  ): boolean =>
    Boolean(furn.builtinConfirmedAxes?.[axis]) ||
    savedDbConfirmedFurnAxisSet.has(`${furn.id}:${axis}`) ||
    (furn.id === 'furn_cuc_frigo' &&
      axis === 'w' &&
      (savedDbConfirmedSegSet.has('seg_cuc_ovest_frigo') ||
        savedDbConfig.segmentMeasureOverrides?.seg_cuc_ovest_frigo !== undefined));

  const isFurnAxisLockedByDb = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis
  ): boolean =>
    !sessionUnlockedMeasureKeys.has(`furn:${furn.id}:${axis}`) &&
    isFurnAxisConfirmedLocked(furn, axis);

  const isFaceConfirmedLocked = (face: { id: string; isExact: boolean }): boolean =>
    savedDbConfirmedFaceSet.has(face.id) || (face.isExact && !userConfirmedSet.has(face.id));

  const isFaceLockedByDb = (face: { id: string; isExact: boolean }): boolean =>
    !sessionUnlockedMeasureKeys.has(`face:${face.id}`) && isFaceConfirmedLocked(face);

  // Per-room perimeter checklist & confirmation progress (deduplicated against composite walls)
  const roomSummaries = useMemo(() => {
    const coveredWallTargets = new Set<string>();
    for (const cg of model.compositeWalls) {
      for (const seg of cg.segments) {
        if (seg.targetKind === 'face' || seg.targetKind === 'opening') {
          coveredWallTargets.add(`${seg.targetKind}:${seg.targetId}`);
        }
      }
    }

    const map: Record<
      MappaRoomId,
      {
        items: RoomPerimeterMeasureItem[];
        itemsConfirmedCount: number;
        confirmedCount: number;
        totalCount: number;
        unconfirmedCount: number;
      }
    > = {
      camera_maurizio: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      camera_matrimoniale: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      corridoio: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      bagno_principale: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      bagno_ospiti: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      camera_roberta: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      salone: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      ripostiglio: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      cucina: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      terrazza_est: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
      terrazza_ovest: { items: [], itemsConfirmedCount: 0, confirmedCount: 0, totalCount: 0, unconfirmedCount: 0 },
    };

    const compositeIds = new Set(model.compositeWalls.map((cg) => cg.id));
    for (const face of model.faces) {
      if (
        coveredWallTargets.has(`face:${face.id}`) ||
        (face.compositeGroupId && compositeIds.has(face.compositeGroupId))
      ) {
        continue;
      }
      map[face.roomId].items.push({
        kind: 'face',
        id: face.id,
        label: face.label,
        lengthM: face.lengthM,
        isExact: face.isExact,
        isDeduced: face.isDeduced,
        face,
      });
    }
    for (const op of model.openings) {
      if (
        coveredWallTargets.has(`opening:${op.id}`) ||
        (op.compositeGroupId && compositeIds.has(op.compositeGroupId))
      ) {
        continue;
      }
      map[op.roomId].items.push({
        kind: 'opening',
        id: op.id,
        label: op.label,
        lengthM: op.widthM,
        isExact: op.isExact,
        opening: op,
      });
    }

    const compositesByRoom = new Map<MappaRoomId, MappaCompositeWallGroup[]>();
    for (const cg of model.compositeWalls) {
      const list = compositesByRoom.get(cg.roomId) ?? [];
      list.push(cg);
      compositesByRoom.set(cg.roomId, list);
    }

    for (const roomId of Object.keys(map) as MappaRoomId[]) {
      const entry = map[roomId];
      // Show unconfirmed ("da confermare") items first, then confirmed items
      entry.items.sort((a, b) => Number(a.isExact) - Number(b.isExact));
      entry.itemsConfirmedCount = entry.items.filter((i) => i.isExact).length;
      const roomComps = compositesByRoom.get(roomId) ?? [];
      const compsConfirmed = roomComps.filter(
        (cg) => cg.segments.length > 0 && cg.segments.every((s) => s.isExact)
      ).length;
      entry.totalCount = entry.items.length + roomComps.length;
      entry.confirmedCount = entry.itemsConfirmedCount + compsConfirmed;
      entry.unconfirmedCount = entry.totalCount - entry.confirmedCount;
    }

    return map;
  }, [model.compositeWalls, model.faces, model.openings]);

  const houseTotals = useMemo(() => {
    let confirmed = 0;
    let total = 0;
    let area = 0;
    for (const rm of model.rooms) {
      const sum = roomSummaries[rm.id];
      confirmed += sum.confirmedCount;
      total += sum.totalCount;
      area += rm.areaSqm;
    }
    return {
      confirmed,
      total,
      areaSqm: Math.round(area * 10) / 10,
    };
  }, [model.rooms, roomSummaries]);

  const linkedProductTitles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of researches) {
      map[r.id] = r.title;
    }
    return map;
  }, [researches]);

  const activeFurn =
    selection?.kind === 'furniture'
      ? model.furniture.find((f) => f.id === selection.furniture.id) ?? selection.furniture
      : undefined;
  const activeWallpaper =
    selection?.kind === 'wallpaper'
      ? model.wallpapers.find((w) => w.id === selection.wallpaper.id) ?? selection.wallpaper
      : undefined;
  const activeFurnKind = activeFurn?.kind;
  const activeFurnGroupId = activeFurn?.groupId;
  const activeFurnLinkedId = activeFurn
    ? resolveFurnitureEffectiveLinkedProductId(activeFurn, model.furniture).productId
    : activeWallpaper
      ? activeWallpaper.linkedProductId
      : config.deskLinkedProductId;

  const linkedMapProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const f of model.furniture) {
      const eff = resolveFurnitureEffectiveLinkedProductId(f, model.furniture).productId;
      if (eff) ids.add(eff);
    }
    for (const wp of model.wallpapers) {
      if (wp.linkedProductId) ids.add(wp.linkedProductId);
    }
    return ids;
  }, [model.furniture, model.wallpapers]);

  const { roomProductStats, furnitureTotals, roomFurnMeasureStats, furnitureMeasureTotals } =
    useMemo(() => {
      const perRoom: Record<MappaRoomId, { linked: number; total: number }> = {
        camera_maurizio: { linked: 0, total: 0 },
        camera_matrimoniale: { linked: 0, total: 0 },
        corridoio: { linked: 0, total: 0 },
        bagno_principale: { linked: 0, total: 0 },
        bagno_ospiti: { linked: 0, total: 0 },
        camera_roberta: { linked: 0, total: 0 },
        salone: { linked: 0, total: 0 },
        ripostiglio: { linked: 0, total: 0 },
        cucina: { linked: 0, total: 0 },
        terrazza_est: { linked: 0, total: 0 },
        terrazza_ovest: { linked: 0, total: 0 },
      };

      const perRoomMeasures: Record<
        MappaRoomId,
        { confirmedItems: number; totalItems: number; confirmedAxes: number; totalAxes: number }
      > = {
        camera_maurizio: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        camera_matrimoniale: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        corridoio: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        bagno_principale: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        bagno_ospiti: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        camera_roberta: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        salone: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        ripostiglio: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        cucina: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        terrazza_est: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
        terrazza_ovest: { confirmedItems: 0, totalItems: 0, confirmedAxes: 0, totalAxes: 0 },
      };

      const roomSeenKeys = new Map<MappaRoomId, Set<string>>();
      const globalSeen = new Map<string, boolean>();
      for (const rm of model.rooms) {
        roomSeenKeys.set(rm.id, new Set<string>());
      }

      let globalConfirmedItems = 0;
      let globalTotalItems = 0;

      for (const furn of model.furniture) {
        if (furn.id === 'furn_cuc_finestra') continue;
        const isLinked = Boolean(
          resolveFurnitureEffectiveLinkedProductId(furn, model.furniture).productId
        );
        const roomGroup = furn.groupId
          ? model.furnitureGroups.find(
              (g) =>
                g.id === furn.groupId &&
                g.memberIds.filter((id) =>
                  model.furniture.some((m) => m.id === id && m.roomId === furn.roomId)
                ).length > 1
            )
          : undefined;
        const roomKey = roomGroup ? roomGroup.id : furn.id;
        const rSet = roomSeenKeys.get(furn.roomId);
        if (rSet && !rSet.has(roomKey)) {
          rSet.add(roomKey);
          perRoom[furn.roomId].total += 1;
          if (isLinked) perRoom[furn.roomId].linked += 1;
        }

        const globalKey = furn.groupId ?? furn.id;
        if (!globalSeen.has(globalKey)) {
          globalSeen.set(globalKey, isLinked);
        } else if (isLinked && !globalSeen.get(globalKey)) {
          globalSeen.set(globalKey, true);
        }

        const hasDepth = furn.kind !== 'curtain';
        const expectedAxes = hasDepth ? 3 : 2;
        const axesCount =
          (furn.confirmedAxes?.w ? 1 : 0) +
          (hasDepth && furn.confirmedAxes?.d ? 1 : 0) +
          (furn.confirmedAxes?.h ? 1 : 0);
        const fullyConfirmed = axesCount === expectedAxes;
        perRoomMeasures[furn.roomId].totalItems += 1;
        perRoomMeasures[furn.roomId].totalAxes += expectedAxes;
        perRoomMeasures[furn.roomId].confirmedAxes += axesCount;
        if (fullyConfirmed) {
          perRoomMeasures[furn.roomId].confirmedItems += 1;
          globalConfirmedItems += 1;
        }
        globalTotalItems += 1;
      }

      let globalLinked = 0;
      globalSeen.forEach((v) => {
        if (v) globalLinked += 1;
      });

      return {
        roomProductStats: perRoom,
        furnitureTotals: { linked: globalLinked, total: globalSeen.size },
        roomFurnMeasureStats: perRoomMeasures,
        furnitureMeasureTotals: {
          confirmedItems: globalConfirmedItems,
          totalItems: globalTotalItems,
        },
      };
    }, [model.furniture, model.furnitureGroups, model.rooms]);

  const { roomSegmentStats, segmentTotals } = useMemo(() => {
    const perRoom: Record<MappaRoomId, { confirmed: number; total: number }> = {
      camera_maurizio: { confirmed: 0, total: 0 },
      camera_matrimoniale: { confirmed: 0, total: 0 },
      corridoio: { confirmed: 0, total: 0 },
      bagno_principale: { confirmed: 0, total: 0 },
      bagno_ospiti: { confirmed: 0, total: 0 },
      camera_roberta: { confirmed: 0, total: 0 },
      salone: { confirmed: 0, total: 0 },
      ripostiglio: { confirmed: 0, total: 0 },
      cucina: { confirmed: 0, total: 0 },
      terrazza_est: { confirmed: 0, total: 0 },
      terrazza_ovest: { confirmed: 0, total: 0 },
    };
    let globalConfirmed = 0;
    let globalTotal = 0;
    for (const cg of model.compositeWalls) {
      for (const seg of cg.segments) {
        perRoom[cg.roomId].total += 1;
        globalTotal += 1;
        if (seg.isExact) {
          perRoom[cg.roomId].confirmed += 1;
          globalConfirmed += 1;
        }
      }
    }
    return {
      roomSegmentStats: perRoom,
      segmentTotals: { confirmed: globalConfirmed, total: globalTotal },
    };
  }, [model.compositeWalls]);

  const isWallpaperSelected = selection?.kind === 'wallpaper';

  const purchasedResearchesCount = useMemo(
    () =>
      researches.filter(
        (r) =>
          r.status === 'acquistato' ||
          (isWallpaperSelected && r.category === 'lavori_casa')
      ).length,
    [isWallpaperSelected, researches]
  );

  const sortedFilteredResearches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = researches.filter((r) => {
      if (isWallpaperSelected) {
        if (r.status !== 'acquistato' && r.category !== 'lavori_casa') return false;
      } else if (r.status !== 'acquistato') {
        return false;
      }
      if (linkedMapProductIds.has(r.id) && r.id !== activeFurnLinkedId) {
        return false;
      }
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
        if (isWallpaperSelected) {
          if (/parat|carta\s*da\s*parat|tappezzer|wallpaper/i.test(text)) s += 60;
          if (/matrimon/i.test(`${text} ${item.room || ''}`)) s += 20;
          if (item.category === 'lavori_casa') s += 15;
        }
        if (
          activeFurnGroupId === 'group_febal' &&
          /febal/i.test(`${text} ${item.store || ''} ${item.brand || ''}`)
        ) {
          s += 40;
        }
        if (
          activeFurnGroupId === 'group_tende_sole' &&
          /tend.*sole|cadut|oscurant|schermatur|terrazz|estern/i.test(
            `${text} ${item.room || ''} ${item.store || ''} ${item.brand || ''}`
          )
        ) {
          s += 40;
        }
        if (activeFurnKind === 'bed') {
          if (/lett|testier|rete|doghe|matrimon/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'nightstand') {
          if (/comodin|cassetti|tavolino/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'wardrobe') {
          if (/armadi|guardarob|cabina|ante|tortora/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'dresser') {
          if (/com[oò]|cassettier|specchio|tortora|lampad|mobile/i.test(text)) s += 30;
          if (/matrimon/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'sideboard') {
          if (/madia|credenza|vetrina|dispensa|mobile|cassettiera/i.test(text)) s += 30;
          if (/salone|soggiorno|cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'lowboard') {
          if (/cassetton|cassettier|mobile\s*tv|porta\s*tv|madia|basso|besta|salone/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'tv_wall_unit') {
          if (/pensil|cassetton|sospes|parete\s*attrezz|sopra\s*tv|mensol|besta|noce/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'security_camera') {
          if (/camerin|telecamer|videocamer|ip\s*cam|wi-?fi|sorveglianz|ezviz|tapo|xiaomi|reolink|imou|eufy|blink|ring/i.test(text)) s += 30;
          if (/salone|soggiorno|matrimon|ingresso|sicurezz/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'table_lamp') {
          if (/lampad|abat|pigna|ceramica|bordeaux|ross|tavol|paralume|luce/i.test(text)) s += 30;
          if (/salone|soggiorno|camera/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'smart_speaker') {
          if (/alexa|echo|dot|amazon|smart\s*speaker|altoparlant|assistent|vocale|bianc/i.test(text)) s += 30;
          if (/salone|soggiorno|camera|cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'tv') {
          if (/\btv\b|tcl|televis|pollic|75|qled|miniled|oled|schermo/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'robot_dock') {
          if (/narwal|flow|robot|aspirapol|lavapav|stazion|dock/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'dining_table') {
          if (/tavol|pranzo/i.test(text)) s += 30;
          if (/salone|soggiorno|cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'dining_chairs') {
          if (/sedi|pranzo|vellut|beige|poltroncin/i.test(text)) s += 30;
          if (/salone|soggiorno|cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'chandelier') {
          if (/lampadari|sospension|plafonier|lampad|luce|vetro|otton/i.test(text)) s += 30;
          if (/salone|soggiorno|cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'statue') {
          if (/statu|bust|scultur|decor|soprammobil|vaso|bianc/i.test(text)) s += 30;
          if (/salone|soggiorno|ingresso/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'sofa') {
          if (/divan|sofa|angol|cuscin|salott/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'rug') {
          if (/tappet|ross|salott|pelo|living/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'piano') {
          if (/pianofort|piano\b|pouf/i.test(text)) s += 30;
          if (/salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'wall_medallion') {
          if (/medaglion|mandala|quadr|decoraz|paret|metallo|bronz|roson|arazzo/i.test(text)) s += 30;
          if (/salone|soggiorno|ingresso/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'barstools') {
          if (/sgabell|penisol|bordeaux|ross|bancon|bar/i.test(text)) s += 30;
          if (/cucina|salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'induction_hob') {
          if (/induzion|piano\s*cottur|piastr|fuoch|vetroceramic/i.test(text)) s += 30;
          if (/cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'kitchen_oven') {
          if (/\bforn[io]\b|incass|pirolitic|multifunzion|ventilat/i.test(text)) s += 30;
          if (/cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'kitchen_microwave') {
          if (/microond|incass|grill/i.test(text)) s += 30;
          if (/cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'kitchen_mini_oven') {
          if (/fornett|microond|grill|air\s*fryer|friggitric|\bforn[io]\b/i.test(text)) s += 30;
          if (/cucina/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind && isVenetaKitchenModuleKind(activeFurnKind)) {
          if (
            /veneta|cucin|frigo|dispensa|paretin|mensol|pensil|cappa|lavello|miscelator|top/i.test(
              text
            )
          ) {
            s += 30;
          }
          if (/cucina|salone|soggiorno/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'desk_chair') {
          if (/sedi|gaming|poltron|uffici|ergonomic/i.test(text)) s += 30;
          if (/maurizio|studio|ufficio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'monitor') {
          if (/monitor|scherm|display|pollic|ips|oled|curv|lg|samsung|asus|acer|dell|benq|msi|aoc/i.test(text)) s += 30;
          if (/maurizio|studio|ufficio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'laptop') {
          if (/laptop|notebook|portatil|pc\s*portatil|hp|elitebook|probook|pavilion|envy|spectre|ultrabook|macbook/i.test(text)) s += 35;
          if (/maurizio|studio|ufficio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'smartphone') {
          if (/iphone|smartphone|cellulare|telefono|apple|pro\s*max|arancion|orange|cosmic/i.test(text)) s += 35;
          if (/maurizio|studio|ufficio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'bath_vanity') {
          if (/mobile.*bagn|lavabo|lavandino|sottolavab|miscelator|sospes|consoll|rovere/i.test(text)) s += 30;
          if (/bagn|ospit|lavanderi|princip/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'bath_mirror') {
          if (/specchi|retroillumin|tond|rettangol|faret|led.*bagn/i.test(text)) s += 30;
          if (/bagn|ospit|princip/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'bath_cabinet') {
          if (/pensil|giorn|mobile.*bagn|rovere|vetrin/i.test(text)) s += 30;
          if (/bagn|princip/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'bidet') {
          if (/bidet|sanitar|ceramic/i.test(text)) s += 30;
          if (/bagn|ospit/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'toilet') {
          if (/\bwc\b|water|vaso|sanitar|copriwater|geolat|ceramic/i.test(text)) s += 30;
          if (/bagn|ospit/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'shower_enclosure') {
          if (/doccia|box\s*docci|cristall|piatt|colonna\s*docci|soffion|satinat/i.test(text)) s += 30;
          if (/bagn|ospit/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'washing_machine') {
          if (/lavatric|aeg|bucato|lavanderi/i.test(text)) s += 30;
          if (/bagn|ospit|lavanderi/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'dryer') {
          if (/asciugatric|aeg|pompa\s*calor|lavanderi/i.test(text)) s += 30;
          if (/bagn|ospit|lavanderi/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'laundry_cabinet') {
          if (/lavanderi|colonn|armad|nicchi|mobile.*bagn|coprilavatric/i.test(text)) s += 30;
          if (/bagn|ospit|lavanderi/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'ceiling_light') {
          if (/plafonier|lampad|soffitt|led|illuminazion/i.test(text)) s += 30;
          if (/bagn|ospit/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'pc_tower') {
          if (/pc|computer|tower|case|fisso|desktop/i.test(text)) s += 30;
          if (/maurizio|studio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'wire_rack' || activeFurnKind === 'wall_shelves_group') {
          if (/scaffal|mensol|ripian|libreri|organizer/i.test(text)) s += 30;
          if (/maurizio|studio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'guitar' || activeFurnKind === 'ukulele' || activeFurnKind === 'guitar_amp') {
          if (/chitarr|ukulele|ibanez|amplific|musica|strument/i.test(text)) s += 30;
          if (/maurizio|studio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'armchair' || activeFurnKind === 'folding_chairs') {
          if (/poltron|sedi|pieghevol/i.test(text)) s += 30;
          if (/maurizio|studio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'exercise_bike') {
          if (/cyclette|bici|fitness|ultrasport|palestra/i.test(text)) s += 30;
          if (/maurizio|studio|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'cabinet_tall') {
          if (/mobile|colonn|armad|credenz|cassett/i.test(text)) s += 30;
          if (/roberta|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'side_table') {
          if (/tavolin|comod|cons|abbat|lampad/i.test(text)) s += 30;
          if (/roberta|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'printer') {
          if (/stampant|printer|multifunzion|canon|epson|hp|brother|laser|inkjet/i.test(text)) s += 35;
          if (/roberta|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'printer_stand') {
          if (/mobile|scaffal|ripian|comod|carrell|uffici/i.test(text)) s += 30;
          if (/roberta|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'floor_lamp') {
          if (/piantan|lampad|terra|illuminazion/i.test(text)) s += 30;
          if (/roberta|camer/i.test(item.room || '')) s += 15;
        } else if (activeFurnKind === 'curtain') {
          if (/tend|tende|tessut|tenda/i.test(text)) s += 30;
          if (/roberta|maurizio|camer/i.test(item.room || '')) s += 15;
        } else {
          if (/scrivani|desk|tavolo/i.test(text)) s += 30;
          if (/maurizio|roberta/i.test(item.room || '')) s += 15;
        }
        return s;
      };
      return score(b) - score(a) || a.title.localeCompare(b.title, 'it');
    });
  }, [activeFurnGroupId, activeFurnKind, activeFurnLinkedId, isWallpaperSelected, linkedMapProductIds, productSearch, researches]);

  const uniqueSegmentByTargetKey = useMemo(() => {
    const counts = new Map<string, { segmentId: string; groupId: MappaCompositeWallGroupId } | 'multi'>();
    for (const cg of model.compositeWalls) {
      for (const seg of cg.segments) {
        if (seg.kind === 'opening' && seg.id.includes('cornice')) continue;
        const key = `${seg.targetKind}:${seg.targetId}`;
        if (!counts.has(key)) {
          counts.set(key, { segmentId: seg.id, groupId: cg.id });
        } else {
          counts.set(key, 'multi');
        }
      }
    }
    const unique = new Map<string, { segmentId: string; groupId: MappaCompositeWallGroupId }>();
    counts.forEach((val, key) => {
      if (val !== 'multi') unique.set(key, val);
    });
    return unique;
  }, [model.compositeWalls]);

  const activeSelection = useMemo<MappaSelection | null>(() => {
    if (!selection) return null;
    if (selection.kind === 'face') {
      const updated = model.faces.find((f) => f.id === selection.face.id);
      return updated
        ? {
            kind: 'face',
            face: updated,
            compositeGroupId: selection.compositeGroupId ?? updated.compositeGroupId,
            compositeSegmentId: selection.compositeSegmentId,
          }
        : null;
    }
    if (selection.kind === 'furniture') {
      const updatedFurn = model.furniture.find((f) => f.id === selection.furniture.id);
      return updatedFurn
        ? {
            kind: 'furniture',
            furniture: updatedFurn,
            compositeGroupId: selection.compositeGroupId ?? updatedFurn.compositeGroupId,
            compositeSegmentId: selection.compositeSegmentId,
          }
        : null;
    }
    if (selection.kind === 'composite_wall') {
      const updatedWall = model.compositeWalls.find((c) => c.id === selection.compositeWall.id);
      return updatedWall
        ? {
            kind: 'composite_wall',
            compositeWall: updatedWall,
            compositeGroupId: updatedWall.id,
          }
        : null;
    }
    if (selection.kind === 'wallpaper') {
      const updatedWp = model.wallpapers.find((w) => w.id === selection.wallpaper.id);
      return updatedWp
        ? {
            kind: 'wallpaper',
            wallpaper: updatedWp,
          }
        : null;
    }
    const updatedOp = model.openings.find((o) => o.id === selection.opening.id);
    return updatedOp
      ? {
          kind: 'opening',
          opening: updatedOp,
          focusPart: selection.focusPart,
          compositeGroupId: selection.compositeGroupId ?? updatedOp.compositeGroupId,
          compositeSegmentId: selection.compositeSegmentId,
        }
      : null;
  }, [model, selection]);

  const activeSelectionId = useMemo(() => {
    if (!activeSelection) return null;
    if (activeSelection.kind === 'face') return activeSelection.face.id;
    if (activeSelection.kind === 'opening') return activeSelection.opening.id;
    if (activeSelection.kind === 'composite_wall') return activeSelection.compositeWall.id;
    if (activeSelection.kind === 'wallpaper') return activeSelection.wallpaper.id;
    return activeSelection.furniture.id;
  }, [activeSelection]);

  const activeSegmentId = activeSelection?.compositeSegmentId ?? null;

  // Open ONLY the corresponding room accordion when selecting an item in the 3D scene or list
  useEffect(() => {
    if (!selection) {
      pendingScrollRef.current = null;
      return;
    }
    const compGroupId =
      selection.kind === 'composite_wall'
        ? selection.compositeWall.id
        : selection.compositeSegmentId
          ? selection.compositeGroupId
          : undefined;
    const compGroupRoomId = compGroupId
      ? compositeWallsRef.current.find((c) => c.id === compGroupId)?.roomId
      : undefined;
    const targetRoomId =
      compGroupRoomId ??
      (selection.kind === 'face'
        ? selection.face.roomId
        : selection.kind === 'opening'
          ? selection.opening.roomId
          : selection.kind === 'composite_wall'
            ? selection.compositeWall.roomId
            : selection.kind === 'wallpaper'
              ? selection.wallpaper.roomId
              : selection.furniture.roomId);
    const targetItemId =
      selection.kind === 'face'
        ? selection.face.id
        : selection.kind === 'opening'
          ? selection.opening.id
          : selection.kind === 'composite_wall'
            ? selection.compositeWall.id
            : selection.kind === 'wallpaper'
              ? selection.wallpaper.id
              : selection.furniture.id;

    pendingScrollRef.current = {
      roomId: targetRoomId,
      itemId: targetItemId,
      segmentId: selection.compositeSegmentId,
      compositeHeaderId:
        selection.kind === 'composite_wall' ? selection.compositeWall.id : undefined,
    };
    setSidebarOpen(true);
    setGlobalExpanded(false);
    setExpandedRooms({ [targetRoomId]: true });
    if (selection.kind === 'furniture') {
      setExpandedFurnSections((prev) =>
        prev[targetRoomId] === false ? { ...prev, [targetRoomId]: true } : prev
      );
    }
    if (
      selection.kind === 'composite_wall' ||
      selection.kind === 'face' ||
      selection.kind === 'opening' ||
      selection.kind === 'wallpaper' ||
      Boolean(selection.compositeSegmentId)
    ) {
      setExpandedSegSections((prev) =>
        prev[targetRoomId] === false ? { ...prev, [targetRoomId]: true } : prev
      );
    }
  }, [selection]);

  // Smoothly scroll the right-hand sidebar to the opened section and selected row after DOM layout settles
  useEffect(() => {
    const target = pendingScrollRef.current;
    if (!target || !expandedRooms[target.roomId]) return;
    const container = accordionScrollRef.current;
    if (!container) return;

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        pendingScrollRef.current = null;
        const sectionEl = container.querySelector<HTMLElement>(
          `[data-room-section="${target.roomId}"]`
        );
        const rowEl =
          (target.compositeHeaderId
            ? container.querySelector<HTMLElement>(
                `[data-composite-header="${target.compositeHeaderId}"]`
              )
            : null) ||
          (target.segmentId
            ? container.querySelector<HTMLElement>(`[data-segment-row="${target.segmentId}"]`)
            : null) ||
          container.querySelector<HTMLElement>(`[data-measure-row="${target.itemId}"]`);
        const focusEl = rowEl || sectionEl;
        if (!focusEl) return;

        if (container.scrollHeight > container.clientHeight + 2) {
          const cRect = container.getBoundingClientRect();
          const fRect = focusEl.getBoundingClientRect();
          const curTop = container.scrollTop;
          const viewH = container.clientHeight;
          const focusTop = fRect.top - cRect.top + curTop;
          const focusBottom = fRect.bottom - cRect.top + curTop;

          const alreadyVisible =
            focusTop >= curTop + 10 && focusBottom <= curTop + viewH - 10;

          if (!alreadyVisible) {
            let nextTop: number;
            if (sectionEl && rowEl) {
              const sRect = sectionEl.getBoundingClientRect();
              const sectionTop = sRect.top - cRect.top + curTop;
              if (focusBottom - sectionTop <= viewH - 16) {
                nextTop = sectionTop - 4;
              } else {
                nextTop = focusTop - Math.round(viewH * 0.42);
              }
            } else {
              nextTop = focusTop - 8;
            }

            const maxTop = Math.max(0, container.scrollHeight - viewH);
            container.scrollTo({
              top: Math.max(0, Math.min(maxTop, nextTop)),
              behavior: 'smooth',
            });
          }
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [expandedRooms, selection, sidebarOpen]);

  // Consume focus furniture request (when jumping from Pagina Prodotti)
  useEffect(() => {
    if (!focusFurnitureRequest) return;
    if (consumedFocusNonceRef.current === focusFurnitureRequest.nonce) return;
    const match = model.furniture.find((f) => f.id === focusFurnitureRequest.furnitureId);
    consumedFocusNonceRef.current = focusFurnitureRequest.nonce;
    if (match) {
      setShowFurniture(true);
      setSelection({ kind: 'furniture', furniture: match });
      setCameraRequest({
        type: 'furniture',
        furnitureId: match.id,
        nonce: Date.now(),
        instant: true,
      });
    } else {
      const wpMatch = model.wallpapers.find((w) => w.id === focusFurnitureRequest.furnitureId);
      if (wpMatch) {
        setShowFurniture(true);
        setSelection({ kind: 'wallpaper', wallpaper: wpMatch });
        setCameraRequest({
          type: 'wallpaper',
          wallpaperId: wpMatch.id,
          nonce: Date.now(),
          instant: true,
        });
      }
    }
    onConsumeFocusFurniture?.();
  }, [focusFurnitureRequest, model.furniture, model.wallpapers, onConsumeFocusFurniture]);

  const activeComposite: MappaCompositeWallGroup | null = useMemo(() => {
    if (!activeSelection) return null;
    if (activeSelection.kind === 'composite_wall') {
      return (
        model.compositeWalls.find((c) => c.id === activeSelection.compositeWall.id) ??
        activeSelection.compositeWall
      );
    }
    if (activeSelection.kind === 'wallpaper') return null;
    const compId =
      activeSelection.kind === 'face'
        ? (activeSelection.compositeGroupId ?? activeSelection.face.compositeGroupId)
        : activeSelection.kind === 'opening'
          ? (activeSelection.compositeGroupId ?? activeSelection.opening.compositeGroupId)
          : (activeSelection.compositeGroupId ?? activeSelection.furniture.compositeGroupId);
    if (!compId) return null;
    return model.compositeWalls.find((c) => c.id === compId) || null;
  }, [activeSelection, model.compositeWalls]);

  const activeCompositeSegment: MappaCompositeSegment | null = useMemo(() => {
    if (!activeSegmentId || !activeComposite) return null;
    const direct = activeComposite.segments.find((s) => s.id === activeSegmentId);
    if (direct) return direct;
    if (!showFurniture && activeSegmentId.startsWith('bare:')) {
      return (
        getDisplayCompositeEntries(activeComposite, false).find(
          (e) => e.segment.id === activeSegmentId
        )?.segment || null
      );
    }
    return null;
  }, [activeComposite, activeSegmentId, showFurniture]);

  const shouldShowCompositeSegments = (cg: MappaCompositeWallGroup) =>
    shouldShowCompositeWallSegments(cg, showFurniture);

  const isCompositeSegmentVisible = (cg: MappaCompositeWallGroup, index: number) => {
    if (showFurniture) return true;
    const seg = cg.segments[index];
    if (!seg) return false;
    return getDisplayCompositeEntries(cg, false).some(
      (e) => !e.isMerged && e.segment.id === seg.id
    );
  };

  const handleCanvasSelect = (nextSel: MappaSelection | null) => {
    if (!nextSel) {
      setSelection(null);
      return;
    }
    let resolved: MappaSelection = nextSel;
    if (!resolved.compositeSegmentId && resolved.kind === 'face') {
      const match = uniqueSegmentByTargetKey.get(`face:${resolved.face.id}`);
      const matchCg = match
        ? compositeWallsRef.current.find((c) => c.id === match.groupId)
        : undefined;
      const matchIdx = matchCg
        ? matchCg.segments.findIndex((s) => s.id === match?.segmentId)
        : -1;
      if (match && matchCg && matchIdx >= 0 && !showFurniture) {
        const displayEntry = getDisplayCompositeEntries(matchCg, false).find(
          (e) => matchIdx >= e.startIdx && matchIdx < e.endIdx
        );
        if (displayEntry) {
          resolved = {
            ...resolved,
            compositeGroupId: matchCg.id,
            compositeSegmentId: displayEntry.segment.id,
          };
        } else {
          setSelection({
            kind: 'composite_wall',
            compositeWall: matchCg,
            compositeGroupId: matchCg.id,
          });
          return;
        }
      } else if (match && (!matchCg || (matchIdx >= 0 && isCompositeSegmentVisible(matchCg, matchIdx)))) {
        resolved = {
          ...resolved,
          compositeGroupId: match.groupId,
          compositeSegmentId: match.segmentId,
        };
      } else {
        const compId = resolved.compositeGroupId ?? resolved.face.compositeGroupId;
        const compWall = compId
          ? compositeWallsRef.current.find((c) => c.id === compId)
          : undefined;
        if (compWall) {
          if (!showFurniture) {
            const fallbackEntry = findMatchingCompositeDisplayEntryForFace(
              compWall,
              resolved.face,
              getDisplayCompositeEntries(compWall, false)
            );
            if (fallbackEntry) {
              resolved = {
                ...resolved,
                compositeGroupId: compWall.id,
                compositeSegmentId: fallbackEntry.segment.id,
              };
            } else {
              setSelection({
                kind: 'composite_wall',
                compositeWall: compWall,
                compositeGroupId: compWall.id,
              });
              return;
            }
          } else {
            setSelection({
              kind: 'composite_wall',
              compositeWall: compWall,
              compositeGroupId: compWall.id,
            });
            return;
          }
        }
      }
    } else if (!resolved.compositeSegmentId && resolved.kind === 'opening' && resolved.opening.kind === 'door') {
      const match = uniqueSegmentByTargetKey.get(`opening:${resolved.opening.id}`);
      if (match) {
        resolved = {
          ...resolved,
          focusPart: 'upper',
          compositeGroupId: match.groupId,
          compositeSegmentId: match.segmentId,
        };
      }
    }

    setSelection((prev) => {
      if (
        prev &&
        prev.kind !== 'composite_wall' &&
        resolved.compositeSegmentId &&
        prev.compositeSegmentId === resolved.compositeSegmentId
      ) {
        const compId = resolved.compositeGroupId ?? prev.compositeGroupId;
        const compWall = compId
          ? compositeWallsRef.current.find((c) => c.id === compId)
          : undefined;
        if (compWall) {
          return {
            kind: 'composite_wall',
            compositeWall: compWall,
            compositeGroupId: compWall.id,
          };
        }
      }
      return resolved;
    });
  };

  useEffect(() => {
    setSelection((prev) => {
      if (!prev || !prev.compositeSegmentId) return prev;
      const cgId = prev.compositeGroupId;
      const cg = cgId ? compositeWallsRef.current.find((c) => c.id === cgId) : undefined;
      if (showFurniture) {
        if (!prev.compositeSegmentId.startsWith('bare:')) return prev;
        if (!cg) return null;
        return {
          kind: 'composite_wall',
          compositeWall: cg,
          compositeGroupId: cg.id,
        };
      }
      const isHiddenFurn =
        prev.kind === 'furniture' &&
        prev.furniture.id !== 'furn_cuc_finestra' &&
        !ALWAYS_VISIBLE_FURNITURE_IDS.has(prev.furniture.id);
      const isVisibleDisplaySeg =
        cg !== undefined &&
        getDisplayCompositeEntries(cg, false).some(
          (e) => e.segment.id === prev.compositeSegmentId
        );
      if (!isHiddenFurn && (cg === undefined || isVisibleDisplaySeg)) return prev;
      if (!cg) return null;
      return {
        kind: 'composite_wall',
        compositeWall: cg,
        compositeGroupId: cg.id,
      };
    });
  }, [showFurniture]);

  const handleSelectCompositeSegment = (
    seg: MappaCompositeSegment,
    groupId: MappaCompositeWallGroupId
  ) => {
    if (seg.targetKind === 'face') {
      let f = model.faces.find((x) => x.id === seg.targetId);
      if (seg.isMergedBareWall) {
        const cg = model.compositeWalls.find((c) => c.id === groupId);
        const entry = cg
          ? getDisplayCompositeEntries(cg, false).find((e) => e.segment.id === seg.id)
          : undefined;
        if (cg && entry) {
          f =
            findBestFaceForCompositeSpan(
              cg,
              entry.startIdx,
              entry.endIdx,
              model.faces,
              seg.targetId
            ) ?? f;
        }
      }
      if (f) {
        setSelection({
          kind: 'face',
          face: f,
          compositeGroupId: groupId,
          compositeSegmentId: seg.id,
        });
      }
    } else if (seg.targetKind === 'furniture') {
      const furn = model.furniture.find((x) => x.id === seg.targetId);
      if (furn) {
        setSelection({
          kind: 'furniture',
          furniture: furn,
          compositeGroupId: groupId,
          compositeSegmentId: seg.id,
        });
      }
    } else {
      const o = model.openings.find((x) => x.id === seg.targetId);
      if (o)
        setSelection({
          kind: 'opening',
          opening: o,
          focusPart: 'upper',
          compositeGroupId: groupId,
          compositeSegmentId: seg.id,
        });
    }
  };

  const renderCompositeBreakdown = (group: MappaCompositeWallGroup) => {
    if (!shouldShowCompositeSegments(group)) {
      return null;
    }
    const visibleSegments = getDisplayCompositeEntries(group, showFurniture).map(
      (e) => e.segment
    );
    if (visibleSegments.length === 0) {
      return null;
    }
    const activeTargetId =
      activeSelection?.kind === 'face'
        ? activeSelection.face.id
        : activeSelection?.kind === 'opening'
          ? activeSelection.opening.id
          : activeSelection?.kind === 'furniture'
            ? activeSelection.furniture.id
            : null;
    const confirmedSegCount = visibleSegments.filter((s) => s.isExact).length;
    const totalSegCount = visibleSegments.length;
    const allSegsConfirmed = confirmedSegCount === totalSegCount;

    return (
      <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-2">
        <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 whitespace-nowrap shrink-0 flex items-center gap-1.5">
          <span>
            Totale parete{' '}
            <span className="font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              {formatMappaMeasurement(group.totalLengthM)}
            </span>
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
              allSegsConfirmed
                ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-700 dark:bg-white/[0.08] dark:text-stone-300'
            }`}
          >
            {confirmedSegCount}/{totalSegCount}
          </span>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">
          {visibleSegments.map((seg) => {
            const isUniqueTargetInGroup =
              group.segments.filter(
                (s) =>
                  s.targetKind === seg.targetKind &&
                  s.targetId === seg.targetId &&
                  !(s.targetKind === 'opening' && s.id.includes('cornice'))
              ).length === 1;
            const isActive = activeSegmentId
              ? seg.id === activeSegmentId
              : isUniqueTargetInGroup &&
                seg.targetId === activeTargetId &&
                !(seg.targetKind === 'opening' && seg.id.includes('cornice'));
            const isConfirmedSeg = Boolean(seg.isExact);
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => handleSelectCompositeSegment(seg, group.id)}
                title={formatSimpleWallTitle(seg.label)}
                className={`px-2 py-1 rounded-md border text-left transition-colors inline-flex items-baseline gap-1.5 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : isConfirmedSeg
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300/80 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/45'
                      : 'bg-white dark:bg-white/[0.06] border-slate-200 dark:border-white/15 text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/10'
                }`}
              >
                <span className="text-[10px] opacity-90 inline-flex items-center gap-0.5">
                  {isConfirmedSeg && <Check className="w-2.5 h-2.5 shrink-0 opacity-80" />}
                  <span>{seg.shortLabel}</span>
                </span>
                <span className="text-[11px] font-mono font-bold tabular-nums whitespace-nowrap shrink-0">
                  {formatMappaMeasurement(seg.lengthM)}
                </span>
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
    if (activeSelection.kind === 'face') {
      const key = activeSelection.face.editableParamKey;
      if (focusedFieldRef.current !== 'inline_len') {
        setInlineCmDraft(
          key ? metersToCmString(config[key] as number) : metersToCmString(activeSelection.face.lengthM)
        );
      }
    }
  }, [activeSelection, config]);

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
    if (base && !areMappaConfigsEqual(base, configRef.current)) {
      setUndoStack((prev) => [...prev.slice(-39), base]);
    }
  }, []);

  const saveSeqRef = useRef(0);
  const justSavedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (continuousTimerRef.current !== null) {
        window.clearTimeout(continuousTimerRef.current);
      }
      if (justSavedTimerRef.current !== null) {
        window.clearTimeout(justSavedTimerRef.current);
      }
    };
  }, []);

  const applyDraftContinuous = useCallback(
    (nextRaw: MappaDimensionsConfig) => {
      if (readOnly) return;
      const clean = sanitizeMappaConfig({ ...nextRaw, updatedAt: new Date().toISOString() });
      if (continuousBaseRef.current === null) {
        continuousBaseRef.current = configRef.current;
      }
      userEditedSinceMountRef.current = true;
      setSaveError(null);
      setConfig(clean);
      writeLocalMappaConfig(clean);
      if (continuousTimerRef.current !== null) {
        window.clearTimeout(continuousTimerRef.current);
      }
      continuousTimerRef.current = window.setTimeout(() => {
        finalizeContinuousUndo();
      }, 750);
    },
    [finalizeContinuousUndo, readOnly]
  );

  const commitConfig = useCallback(
    (nextRaw: MappaDimensionsConfig) => {
      if (readOnly) return;
      finalizeContinuousUndo();
      const clean = sanitizeMappaConfig({ ...nextRaw, updatedAt: new Date().toISOString() });
      if (!areMappaConfigsEqual(configRef.current, clean)) {
        setUndoStack((prev) => [...prev.slice(-39), configRef.current]);
      }
      userEditedSinceMountRef.current = true;
      setSaveError(null);
      configRef.current = clean;
      setConfig(clean);
      writeLocalMappaConfig(clean);
    },
    [finalizeContinuousUndo, readOnly]
  );

  const handleUndo = useCallback(() => {
    if (readOnly) return;
    if (continuousTimerRef.current !== null) {
      window.clearTimeout(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    focusedFieldRef.current = null;
    if (
      continuousBaseRef.current &&
      !areMappaConfigsEqual(continuousBaseRef.current, configRef.current)
    ) {
      const restored = continuousBaseRef.current;
      continuousBaseRef.current = null;
      setConfig(restored);
      writeLocalMappaConfig(restored);
      return;
    }
    continuousBaseRef.current = null;
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevCfg = stack[stack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setConfig(prevCfg);
    writeLocalMappaConfig(prevCfg);
  }, [readOnly]);

  useEffect(() => {
    if (readOnly || !isActive) return;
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
  }, [handleUndo, readOnly, isActive]);

  useEffect(() => {
    if (!pendingUnlockMeasure && !pendingUnconfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (pendingUnconfirm) setPendingUnconfirm(null);
        else setPendingUnlockMeasure(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [pendingUnlockMeasure, pendingUnconfirm]);

  const persistConfigToDb = async (targetRaw: MappaDimensionsConfig) => {
    if (readOnly) return;
    finalizeContinuousUndo();
    const clean = sanitizeMappaConfig({ ...targetRaw, updatedAt: new Date().toISOString() });
    const seq = ++saveSeqRef.current;
    setIsSavingDb(true);
    setSaveError(null);
    try {
      await onSaveConfig(clean);
      if (seq !== saveSeqRef.current) return;
      continuousBaseRef.current = null;
      userEditedSinceMountRef.current = false;
      lastCloudBaselineRef.current = clean;
      setUndoStack([]);
      setSessionUnlockedMeasureKeys(new Set());
      setPendingUnlockMeasure(null);
      setPendingUnconfirm(null);
      setOptimisticSavedConfig(clean);
      if (areMappaConfigsEqual(configRef.current, clean)) {
        configRef.current = clean;
        setConfig(clean);
      }
      writeLocalMappaConfig(clean);
      setJustSavedDb(true);
      if (justSavedTimerRef.current !== null) {
        window.clearTimeout(justSavedTimerRef.current);
      }
      justSavedTimerRef.current = window.setTimeout(() => {
        setJustSavedDb(false);
        justSavedTimerRef.current = null;
      }, 2200);
    } catch (err) {
      if (seq !== saveSeqRef.current) return;
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : 'Salvataggio su DB non riuscito. Verifica la connessione e riprova.';
      setSaveError(msg);
    } finally {
      if (seq === saveSeqRef.current) {
        setIsSavingDb(false);
      }
    }
  };

  const handleSaveToDb = async () => {
    if (readOnly || isSavingDb) return;
    await persistConfigToDb(configRef.current);
  };

  const handleRestoreSavedDb = () => {
    if (readOnly) return;
    if (continuousTimerRef.current !== null) {
      window.clearTimeout(continuousTimerRef.current);
      continuousTimerRef.current = null;
    }
    continuousBaseRef.current = null;
    focusedFieldRef.current = null;
    setEditingFurnAxis(null);
    setEditingSegmentMeasure(null);
    setSessionUnlockedMeasureKeys(new Set());
    setPendingUnlockMeasure(null);
    setPendingUnconfirm(null);
    const restored = sanitizeMappaConfig(savedDbConfig);
    setUndoStack([]);
    userEditedSinceMountRef.current = false;
    setSaveError(null);
    configRef.current = restored;
    setConfig(restored);
    writeLocalMappaConfig(restored);
  };

  const commitFurnitureLink = (
    itemId: string,
    productId?: string,
    extraIdsToClear?: string[]
  ) => {
    if (readOnly) return;
    const baseCfg = configRef.current;
    const nextLinks = { ...(baseCfg.furnitureLinks || {}) };
    if (productId) {
      nextLinks[itemId] = productId;
    } else {
      delete nextLinks[itemId];
      if (extraIdsToClear) {
        for (const extraId of extraIdsToClear) {
          delete nextLinks[extraId];
        }
      }
    }
    commitConfig({
      ...baseCfg,
      furnitureLinks: nextLinks,
      deskLinkedProductId:
        itemId === 'furn_mau_scrivania' ? productId : nextLinks.furn_mau_scrivania,
    });
  };

  const toggleFaceConfirmed = (faceId: string) => {
    if (readOnly) return;
    const alreadyExact =
      model.faces.some((f) => f.id === faceId && f.isExact) ||
      model.openings.some((o) => o.id === faceId && o.isExact);
    const prevList = configRef.current.confirmedFaceIds || [];
    if (alreadyExact || prevList.includes(faceId)) return;
    const nextCfg: MappaDimensionsConfig = {
      ...configRef.current,
      confirmedFaceIds: [...prevList, faceId],
    };
    commitConfig(nextCfg);
    void persistConfigToDb(nextCfg);
  };

  const toggleSegmentConfirmed = (seg: MappaCompositeSegment) => {
    if (readOnly || seg.isBuiltinExact || seg.isExact) return;
    const baseCfg = configRef.current;
    const prevSegIds = baseCfg.confirmedSegmentIds || [];
    const prevFaceIds = baseCfg.confirmedFaceIds || [];
    const isSyncableUniqueOpening =
      seg.targetKind === 'opening' && !seg.id.includes('cornice');
    const isUniqueTarget =
      (seg.targetKind === 'face' || isSyncableUniqueOpening) &&
      model.compositeWalls.reduce(
        (cnt, cg) =>
          cnt +
          cg.segments.filter(
            (s) =>
              s.targetKind === seg.targetKind &&
              s.targetId === seg.targetId &&
              (seg.targetKind === 'face' || !s.id.includes('cornice'))
          ).length,
        0
      ) === 1;

    const nextSegIds = prevSegIds.includes(seg.id) ? prevSegIds : [...prevSegIds, seg.id];
    const nextFaceIds =
      isUniqueTarget && !prevFaceIds.includes(seg.targetId)
        ? [...prevFaceIds, seg.targetId]
        : prevFaceIds;

    const prevFurnIds = baseCfg.confirmedFurnitureMeasureIds || [];
    const nextFurnIds =
      seg.id === 'seg_cuc_ovest_frigo' && !prevFurnIds.includes('furn_cuc_frigo:w')
        ? [...prevFurnIds, 'furn_cuc_frigo:w']
        : prevFurnIds;

    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      confirmedSegmentIds: nextSegIds,
      confirmedFaceIds: nextFaceIds,
      confirmedFurnitureMeasureIds: nextFurnIds,
    };
    commitConfig(nextCfg);
    void persistConfigToDb(nextCfg);
  };

  const getUniqueLinkedSegmentsForFace = (targetId: string) => {
    const matches: MappaCompositeSegment[] = [];
    for (const cg of model.compositeWalls) {
      for (const s of cg.segments) {
        if (
          s.targetId === targetId &&
          (s.targetKind === 'face' || (s.targetKind === 'opening' && !s.id.includes('cornice')))
        ) {
          matches.push(s);
        }
      }
    }
    return matches.length === 1 ? matches : [];
  };

  const requestUnconfirmSegment = (seg: MappaCompositeSegment) => {
    if (readOnly || seg.isBuiltinExact || !seg.isExact) return;
    const hasCustomLen =
      typeof configRef.current.segmentMeasureOverrides?.[seg.id] === 'number' ||
      (seg.id === 'seg_cuc_ovest_frigo' &&
        typeof configRef.current.furnitureMeasureOverrides?.furn_cuc_frigo?.widthM === 'number');
    setPendingUnconfirm({ kind: 'segment', seg, hasCustomLen });
  };

  const requestUnconfirmFace = (id: string, label: string) => {
    if (readOnly) return;
    const confirmedFaceIds = configRef.current.confirmedFaceIds || [];
    const linkedSegs = getUniqueLinkedSegmentsForFace(id);
    const hasCustomSegLen = linkedSegs.some(
      (s) => typeof configRef.current.segmentMeasureOverrides?.[s.id] === 'number'
    );
    if (!confirmedFaceIds.includes(id) && linkedSegs.length === 0) return;
    setPendingUnconfirm({ kind: 'face', id, label, hasCustomLen: hasCustomSegLen });
  };

  const handleConfirmRemoveConfirmation = () => {
    const pending = pendingUnconfirm;
    setPendingUnconfirm(null);
    if (!pending || readOnly) return;

    const baseCfg = configRef.current;
    const prevSegIds = baseCfg.confirmedSegmentIds || [];
    const prevFaceIds = baseCfg.confirmedFaceIds || [];
    const nextOverrides = { ...(baseCfg.segmentMeasureOverrides || {}) };
    const prevFurnIds = baseCfg.confirmedFurnitureMeasureIds || [];
    const nextFurnOverrides = { ...(baseCfg.furnitureMeasureOverrides || {}) };
    let nextSegIds = prevSegIds;
    let nextFaceIds = prevFaceIds;
    let nextFurnIds = prevFurnIds;

    if (pending.kind === 'segment') {
      const seg = pending.seg;
      nextSegIds = prevSegIds.filter((sid) => sid !== seg.id);
      if (seg.id in nextOverrides) {
        delete nextOverrides[seg.id];
      }
      if (seg.id === 'seg_cuc_ovest_frigo') {
        nextFurnIds = prevFurnIds.filter((fid) => fid !== 'furn_cuc_frigo:w');
        const frigoOv = nextFurnOverrides.furn_cuc_frigo;
        if (frigoOv) {
          const rest = { ...frigoOv };
          delete rest.widthM;
          if (rest.depthM !== undefined || rest.heightM !== undefined) {
            nextFurnOverrides.furn_cuc_frigo = rest;
          } else {
            delete nextFurnOverrides.furn_cuc_frigo;
          }
        }
      }
      const isSyncableUniqueOpening =
        seg.targetKind === 'opening' && !seg.id.includes('cornice');
      const isUniqueTarget =
        (seg.targetKind === 'face' || isSyncableUniqueOpening) &&
        model.compositeWalls.reduce(
          (cnt, cg) =>
            cnt +
            cg.segments.filter(
              (s) =>
                s.targetKind === seg.targetKind &&
                s.targetId === seg.targetId &&
                (seg.targetKind === 'face' || !s.id.includes('cornice'))
            ).length,
          0
        ) === 1;
      if (isUniqueTarget) {
        nextFaceIds = prevFaceIds.filter((fid) => fid !== seg.targetId);
      }
      if (editingSegmentMeasure?.segId === seg.id) {
        setEditingSegmentMeasure(null);
      }
    } else {
      nextFaceIds = prevFaceIds.filter((fid) => fid !== pending.id);
      const linkedSegs = getUniqueLinkedSegmentsForFace(pending.id);
      if (linkedSegs.length > 0) {
        const linkedIds = new Set(linkedSegs.map((s) => s.id));
        nextSegIds = prevSegIds.filter((sid) => !linkedIds.has(sid));
        for (const sid of linkedIds) {
          if (sid in nextOverrides) delete nextOverrides[sid];
        }
      }
    }

    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      confirmedSegmentIds: nextSegIds,
      confirmedFaceIds: nextFaceIds,
      confirmedFurnitureMeasureIds: nextFurnIds,
      segmentMeasureOverrides: nextOverrides,
      furnitureMeasureOverrides: nextFurnOverrides,
    };
    commitConfig(nextCfg);
    void persistConfigToDb(nextCfg);
  };

  const openSegmentMeasureEditor = (
    seg: MappaCompositeSegment,
    source: 'bottom' | 'sidebar'
  ) => {
    if (readOnly) return;
    if (isSegLockedByDb(seg)) {
      setPendingUnlockMeasure({
        kind: 'segment',
        key: `seg:${seg.id}`,
        label: seg.label,
        currentM: seg.lengthM,
        seg,
        source,
      });
      return;
    }
    if (
      editingSegmentMeasure?.segId === seg.id &&
      editingSegmentMeasure.source === source
    ) {
      setEditingSegmentMeasure(null);
      return;
    }
    setEditingSegmentMeasure({ segId: seg.id, source });
    setSegMeasureDraft(metersToCmString(seg.lengthM));
  };

  const saveTerraceGlassAxis = (
    axis: 'p' | 'h',
    rawCm: string,
    closeEditor = true
  ) => {
    if (readOnly) return;
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return;
    const parsedCm = Number(normalized);
    const minCm = axis === 'p' ? 0.5 : 30;
    const maxCm = axis === 'p' ? 5 : 200;
    if (!Number.isFinite(parsedCm) || parsedCm < minCm || parsedCm > maxCm) return;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    const baseCfg = configRef.current;
    const confKey = axis === 'p' ? 'terrazza_glass_p' : 'terrazza_glass_h';
    const prevSegIds = baseCfg.confirmedSegmentIds || [];
    const nextSegIds = prevSegIds.includes(confKey) ? prevSegIds : [...prevSegIds, confKey];
    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      ...(axis === 'p'
        ? { terrazzaGlassThicknessM: nextMeters }
        : { terrazzaGlassHeightM: nextMeters }),
      confirmedSegmentIds: nextSegIds,
    };
    commitConfig(nextCfg);
    if (closeEditor) {
      setEditingGlassAxis(null);
    }
  };

  const isSegmentDraftChanged = (seg: MappaCompositeSegment, rawCm: string): boolean => {
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return false;
    const parsedCm = Number(normalized);
    const minCm =
      seg.id === 'seg_terr_sud_vetro_spessore' ? 0.5 : seg.kind === 'wall' ? 0 : 0.1;
    const maxCm = seg.id === 'seg_terr_sud_vetro_spessore' ? 5 : 2000;
    if (!Number.isFinite(parsedCm) || parsedCm < minCm || parsedCm > maxCm) return false;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    return Math.abs(nextMeters - seg.lengthM) >= 0.0005;
  };

  const saveSegmentMeasure = (
    seg: MappaCompositeSegment,
    rawCm: string,
    closeEditor = true
  ) => {
    if (readOnly || isSegLockedByDb(seg)) return;
    if (seg.id === 'seg_terr_sud_vetro_spessore') {
      saveTerraceGlassAxis('p', rawCm, false);
      if (closeEditor) {
        setEditingSegmentMeasure((prev) =>
          prev?.segId === seg.id ? null : prev
        );
      }
      return;
    }
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return;
    const parsedCm = Number(normalized);
    const minCm = seg.kind === 'wall' ? 0 : 0.1;
    if (!Number.isFinite(parsedCm) || parsedCm < minCm || parsedCm > 2000) return;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    const baseCfg = configRef.current;
    const prevSegOverrides = baseCfg.segmentMeasureOverrides || {};
    const nextSegOverrides: Record<string, number> = {
      ...prevSegOverrides,
      [seg.id]: nextMeters,
    };
    const prevSegIds = baseCfg.confirmedSegmentIds || [];
    const nextSegIds = prevSegIds.includes(seg.id) ? prevSegIds : [...prevSegIds, seg.id];

    const isSyncableUniqueOpening =
      seg.targetKind === 'opening' && !seg.id.includes('cornice');
    const isUniqueTarget =
      (seg.targetKind === 'face' || isSyncableUniqueOpening) &&
      model.compositeWalls.reduce(
        (cnt, cg) =>
          cnt +
          cg.segments.filter(
            (s) =>
              s.targetKind === seg.targetKind &&
              s.targetId === seg.targetId &&
              (seg.targetKind === 'face' || !s.id.includes('cornice'))
          ).length,
        0
      ) === 1;
    const prevFaceIds = baseCfg.confirmedFaceIds || [];
    const nextFaceIds =
      isUniqueTarget && !prevFaceIds.includes(seg.targetId)
        ? [...prevFaceIds, seg.targetId]
        : prevFaceIds;

    const prevUnlocked = baseCfg.unlockedOverrideKeys || [];
    const segUnlockKey = `seg:${seg.id}`;
    const nextUnlocked =
      seg.isBuiltinExact && !prevUnlocked.includes(segUnlockKey)
        ? [...prevUnlocked, segUnlockKey]
        : prevUnlocked;

    const isFrigoWidthSeg = seg.id === 'seg_cuc_ovest_frigo';
    const prevFurnIds = baseCfg.confirmedFurnitureMeasureIds || [];
    const nextFurnIds =
      isFrigoWidthSeg && !prevFurnIds.includes('furn_cuc_frigo:w')
        ? [...prevFurnIds, 'furn_cuc_frigo:w']
        : prevFurnIds;
    const prevFurnOverrides = baseCfg.furnitureMeasureOverrides || {};
    const nextFurnOverrides = isFrigoWidthSeg
      ? {
          ...prevFurnOverrides,
          furn_cuc_frigo: {
            ...(prevFurnOverrides.furn_cuc_frigo || {}),
            widthM: nextMeters,
          },
        }
      : prevFurnOverrides;

    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      segmentMeasureOverrides: nextSegOverrides,
      confirmedSegmentIds: nextSegIds,
      confirmedFaceIds: nextFaceIds,
      confirmedFurnitureMeasureIds: nextFurnIds,
      furnitureMeasureOverrides: nextFurnOverrides,
      unlockedOverrideKeys: nextUnlocked,
    };
    commitConfig(nextCfg);
    if (nextMeters === 0 && seg.kind === 'wall') {
      setSelection((prev) =>
        prev && prev.compositeSegmentId === seg.id
          ? { ...prev, compositeSegmentId: undefined }
          : prev
      );
    }
    if (closeEditor) {
      setEditingSegmentMeasure((prev) =>
        prev?.segId === seg.id ? null : prev
      );
    }
  };

  const commitSegmentMeasureBlur = (
    seg: MappaCompositeSegment,
    source: 'bottom' | 'sidebar',
    rawCm: string
  ) => {
    if (isSegmentDraftChanged(seg, rawCm)) {
      saveSegmentMeasure(seg, rawCm, false);
    }
    setEditingSegmentMeasure((prev) =>
      prev?.segId === seg.id && prev.source === source ? null : prev
    );
  };

  const getFurnAxisValueM = (furn: MappaFurnitureItem, axis: MappaFurnitureAxis): number =>
    axis === 'w' ? furn.widthM : axis === 'd' ? furn.depthM : furn.heightM;

  const getFurnAxisLabel = (axis: MappaFurnitureAxis): string =>
    axis === 'w' ? 'Larghezza' : axis === 'd' ? 'Profondità' : 'Altezza';

  const getFurnEditableAxes = (furn: MappaFurnitureItem): readonly MappaFurnitureAxis[] =>
    furn.kind === 'curtain' ? (['w', 'h'] as const) : (['w', 'd', 'h'] as const);

  const getFurnConfirmedAxesCount = (furn: MappaFurnitureItem): number =>
    getFurnEditableAxes(furn).reduce((acc, axis) => acc + (furn.confirmedAxes?.[axis] ? 1 : 0), 0);

  const openFurnAxisEditor = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis,
    source: 'bottom' | 'sidebar'
  ) => {
    if (readOnly) return;
    if (isFurnAxisLockedByDb(furn, axis)) {
      setPendingUnlockMeasure({
        kind: 'furn_axis',
        key: `furn:${furn.id}:${axis}`,
        label: `${furn.label} · ${getFurnAxisLabel(axis)}`,
        currentM: getFurnAxisValueM(furn, axis),
        furn,
        axis,
        source,
      });
      return;
    }
    setShowFurniture(true);
    if (furn.kind === 'washing_machine' || furn.kind === 'dryer') {
      setDoorOpenByKey((prev) => ({
        ...prev,
        bagno_ospiti_lavanderia: true,
      }));
    }
    setSelection((prev) =>
      prev?.kind === 'furniture' &&
      prev.furniture.id === furn.id &&
      !prev.compositeSegmentId
        ? prev
        : { kind: 'furniture', furniture: furn }
    );
    if (
      editingFurnAxis?.furnId === furn.id &&
      editingFurnAxis.axis === axis &&
      editingFurnAxis.source === source
    ) {
      setEditingFurnAxis(null);
      return;
    }
    setEditingFurnAxis({ furnId: furn.id, axis, source });
    setFurnAxisDraft(metersToCmString(getFurnAxisValueM(furn, axis)));
  };

  const isFurnAxisDraftChanged = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis,
    rawCm: string
  ): boolean => {
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return false;
    const parsedCm = Number(normalized);
    if (!Number.isFinite(parsedCm) || parsedCm < 0.1 || parsedCm > 1000) return false;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    return Math.abs(nextMeters - getFurnAxisValueM(furn, axis)) >= 0.0005;
  };

  const saveAndConfirmFurnAxis = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis,
    rawCm: string,
    closeEditor = true
  ) => {
    if (readOnly || isFurnAxisLockedByDb(furn, axis)) return;
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return;
    const parsedCm = Number(normalized);
    if (!Number.isFinite(parsedCm) || parsedCm < 0.1 || parsedCm > 1000) return;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    const baseCfg = configRef.current;
    const measureKey = `${furn.id}:${axis}`;
    const prevConfirmed = baseCfg.confirmedFurnitureMeasureIds || [];
    const nextConfirmed = prevConfirmed.includes(measureKey)
      ? prevConfirmed
      : [...prevConfirmed, measureKey];

    const prevOverrides = baseCfg.furnitureMeasureOverrides || {};
    const existingItemOv = { ...(prevOverrides[furn.id] || {}) };
    const currentMeters = getFurnAxisValueM(furn, axis);
    const dimProp = axis === 'w' ? 'widthM' : axis === 'd' ? 'depthM' : 'heightM';
    if (Math.abs(nextMeters - currentMeters) >= 0.0005 || existingItemOv[dimProp] !== undefined) {
      existingItemOv[dimProp] = nextMeters;
    }
    const nextOverrides = { ...prevOverrides };
    if (
      existingItemOv.widthM !== undefined ||
      existingItemOv.depthM !== undefined ||
      existingItemOv.heightM !== undefined
    ) {
      nextOverrides[furn.id] = existingItemOv;
    }

    const prevUnlocked = baseCfg.unlockedOverrideKeys || [];
    const furnUnlockKey = `furn:${furn.id}:${axis}`;
    const nextUnlocked =
      furn.builtinConfirmedAxes?.[axis] && !prevUnlocked.includes(furnUnlockKey)
        ? [...prevUnlocked, furnUnlockKey]
        : prevUnlocked;

    const isFrigoWidthFurn = furn.id === 'furn_cuc_frigo' && axis === 'w';
    const prevSegIds = baseCfg.confirmedSegmentIds || [];
    const nextSegIds =
      isFrigoWidthFurn && !prevSegIds.includes('seg_cuc_ovest_frigo')
        ? [...prevSegIds, 'seg_cuc_ovest_frigo']
        : prevSegIds;
    const prevSegOverrides = baseCfg.segmentMeasureOverrides || {};
    const nextSegOverrides = isFrigoWidthFurn
      ? { ...prevSegOverrides, seg_cuc_ovest_frigo: nextMeters }
      : prevSegOverrides;

    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      confirmedFurnitureMeasureIds: nextConfirmed,
      furnitureMeasureOverrides: nextOverrides,
      confirmedSegmentIds: nextSegIds,
      segmentMeasureOverrides: nextSegOverrides,
      unlockedOverrideKeys: nextUnlocked,
    };
    commitConfig(nextCfg);
    if (closeEditor) {
      setEditingFurnAxis((prev) =>
        prev?.furnId === furn.id && prev.axis === axis ? null : prev
      );
    }
  };

  const commitInlineAxisBlur = (
    furn: MappaFurnitureItem,
    axis: MappaFurnitureAxis,
    source: 'bottom' | 'sidebar',
    rawCm: string
  ) => {
    if (isFurnAxisDraftChanged(furn, axis, rawCm)) {
      saveAndConfirmFurnAxis(furn, axis, rawCm, false);
    }
    setEditingFurnAxis((prev) =>
      prev?.furnId === furn.id && prev.axis === axis && prev.source === source ? null : prev
    );
  };

  const handleConfirmUnlockMeasure = () => {
    const pending = pendingUnlockMeasure;
    if (!pending) return;
    setSessionUnlockedMeasureKeys((prev) => {
      const next = new Set(prev);
      next.add(pending.key);
      if (pending.key === 'seg:seg_cuc_ovest_frigo') next.add('furn:furn_cuc_frigo:w');
      if (pending.key === 'furn:furn_cuc_frigo:w') next.add('seg:seg_cuc_ovest_frigo');
      return next;
    });
    setPendingUnlockMeasure(null);
    if (pending.kind === 'segment') {
      setEditingSegmentMeasure({ segId: pending.seg.id, source: pending.source });
      setSegMeasureDraft(metersToCmString(pending.seg.lengthM));
    } else if (pending.kind === 'furn_axis') {
      setShowFurniture(true);
      if (pending.furn.kind === 'washing_machine' || pending.furn.kind === 'dryer') {
        setDoorOpenByKey((prev) => ({
          ...prev,
          bagno_ospiti_lavanderia: true,
        }));
      }
      setSelection((prev) =>
        prev?.kind === 'furniture' &&
        prev.furniture.id === pending.furn.id &&
        !prev.compositeSegmentId
          ? prev
          : { kind: 'furniture', furniture: pending.furn }
      );
      setEditingFurnAxis({
        furnId: pending.furn.id,
        axis: pending.axis,
        source: pending.source,
      });
      setFurnAxisDraft(metersToCmString(getFurnAxisValueM(pending.furn, pending.axis)));
    } else if (pending.kind === 'opening_axis') {
      const physKey = getMappaPhysicalOpeningKey(pending.op);
      setSelection({
        kind: 'opening',
        opening: pending.op,
        focusPart:
          pending.op.kind === 'vetrata' || pending.op.kind === 'window' ? 'upper' : 'leaf',
      });
      setEditingOpeningAxis({
        physKey,
        axis: pending.axis,
        source: pending.source,
      });
      setOpeningAxisDraft(metersToCmString(getOpeningAxisValueM(pending.op, pending.axis)));
    }
  };

  const getOpeningAxisValueM = (op: MappaOpening, axis: MappaOpeningAxis): number =>
    axis === 'w'
      ? op.widthM
      : axis === 'h'
        ? op.heightM
        : axis === 'wall'
          ? op.wallThicknessM
          : axis === 'leaf'
            ? op.leafThicknessM
            : op.corniceSideM;

  const getOpeningAxisLabel = (axis: MappaOpeningAxis): string =>
    axis === 'w'
      ? 'Larghezza'
      : axis === 'h'
        ? 'Altezza'
        : axis === 'wall'
          ? 'Spessore'
          : axis === 'leaf'
            ? 'Anta'
            : 'Cornice';

  const getOpeningConfirmedAxesCount = (op: MappaOpening): number =>
    (op.confirmedAxes?.w ? 1 : 0) +
    (op.confirmedAxes?.h ? 1 : 0) +
    (op.confirmedAxes?.wall ? 1 : 0) +
    (op.confirmedAxes?.leaf ? 1 : 0);

  const isOpeningAxisConfirmedLocked = (op: MappaOpening, axis: MappaOpeningAxis): boolean => {
    const physKey = getMappaPhysicalOpeningKey(op);
    return (
      Boolean(op.builtinConfirmedAxes?.[axis]) ||
      savedDbConfirmedOpeningAxisSet.has(`${physKey}:${axis}`)
    );
  };

  const isOpeningAxisLockedByDb = (op: MappaOpening, axis: MappaOpeningAxis): boolean => {
    const physKey = getMappaPhysicalOpeningKey(op);
    return (
      !sessionUnlockedMeasureKeys.has(`opening:${physKey}:${axis}`) &&
      isOpeningAxisConfirmedLocked(op, axis)
    );
  };

  const openOpeningAxisEditor = (
    op: MappaOpening,
    axis: MappaOpeningAxis,
    source: 'bottom' | 'sidebar'
  ) => {
    if (readOnly) return;
    const physKey = getMappaPhysicalOpeningKey(op);
    if (isOpeningAxisLockedByDb(op, axis)) {
      setPendingUnlockMeasure({
        kind: 'opening_axis',
        key: `opening:${physKey}:${axis}`,
        label: `${op.label} · ${getOpeningAxisLabel(axis)}`,
        currentM: getOpeningAxisValueM(op, axis),
        op,
        axis,
        source,
      });
      return;
    }
    if (
      editingOpeningAxis?.physKey === physKey &&
      editingOpeningAxis.axis === axis &&
      editingOpeningAxis.source === source
    ) {
      return;
    }
    setEditingOpeningAxis({ physKey, axis, source });
    setOpeningAxisDraft(metersToCmString(getOpeningAxisValueM(op, axis)));
  };

  const isOpeningAxisDraftChanged = (
    op: MappaOpening,
    axis: MappaOpeningAxis,
    rawCm: string
  ): boolean => {
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return false;
    const parsedCm = Number(normalized);
    if (!Number.isFinite(parsedCm)) return false;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    return Math.abs(nextMeters - getOpeningAxisValueM(op, axis)) >= 0.0005;
  };

  const saveAndConfirmOpeningAxis = (
    op: MappaOpening,
    axis: MappaOpeningAxis,
    rawCm: string,
    closeEditor = true
  ) => {
    if (readOnly || isOpeningAxisLockedByDb(op, axis)) return;
    const normalized = rawCm.trim().replace(',', '.');
    if (!normalized) return;
    const parsedCm = Number(normalized);
    if (!Number.isFinite(parsedCm)) return;
    const minCm = axis === 'cornice' ? 0 : axis === 'leaf' ? 1 : axis === 'wall' ? 4 : 20;
    const maxCm = axis === 'cornice' ? 40 : axis === 'leaf' ? 30 : axis === 'wall' ? 80 : 600;
    if (parsedCm < minCm || parsedCm > maxCm) return;
    const nextMeters = Math.round((parsedCm / 100) * 1000) / 1000;
    const baseCfg = configRef.current;
    const physKey = getMappaPhysicalOpeningKey(op);
    const measureKey = `${physKey}:${axis}`;
    const prevConfirmed = baseCfg.confirmedOpeningMeasureIds || [];
    const nextConfirmed = prevConfirmed.includes(measureKey)
      ? prevConfirmed
      : [...prevConfirmed, measureKey];

    const prevOverrides = baseCfg.openingMeasureOverrides || {};
    const existingOv = { ...(prevOverrides[physKey] || {}) };
    const currentMeters = getOpeningAxisValueM(op, axis);
    const dimProp =
      axis === 'w'
        ? 'widthM'
        : axis === 'h'
          ? 'heightM'
          : axis === 'wall'
            ? 'wallThicknessM'
            : axis === 'leaf'
              ? 'leafThicknessM'
              : 'corniceSideM';
    if (Math.abs(nextMeters - currentMeters) >= 0.0005 || existingOv[dimProp] !== undefined) {
      existingOv[dimProp] = nextMeters;
    }
    const nextOverrides = { ...prevOverrides };
    if (
      existingOv.widthM !== undefined ||
      existingOv.heightM !== undefined ||
      existingOv.wallThicknessM !== undefined ||
      existingOv.leafThicknessM !== undefined ||
      existingOv.corniceSideM !== undefined
    ) {
      nextOverrides[physKey] = existingOv;
    }

    const nextCfg: MappaDimensionsConfig = {
      ...baseCfg,
      confirmedOpeningMeasureIds: nextConfirmed,
      openingMeasureOverrides: nextOverrides,
    };
    commitConfig(nextCfg);
    if (closeEditor) {
      setEditingOpeningAxis((prev) =>
        prev?.physKey === physKey && prev.axis === axis ? null : prev
      );
    }
  };

  const commitOpeningAxisBlur = (
    op: MappaOpening,
    axis: MappaOpeningAxis,
    source: 'bottom' | 'sidebar',
    rawCm: string
  ) => {
    const physKey = getMappaPhysicalOpeningKey(op);
    if (isOpeningAxisDraftChanged(op, axis, rawCm)) {
      saveAndConfirmOpeningAxis(op, axis, rawCm, false);
    }
    setEditingOpeningAxis((prev) =>
      prev?.physKey === physKey && prev.axis === axis && prev.source === source ? null : prev
    );
  };

  const applyParamCmLive = (
    key: MappaEditableParamKey,
    rawStr: string,
    clampIfOutOfRange = false
  ) => {
    if (readOnly) return;
    const normalized = rawStr.trim().replace(',', '.');
    if (!normalized) return;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return;
    const meta = MAPPA_PARAM_META[key];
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
    if (readOnly) return;
    focusedFieldRef.current = null;
    commitConfig({ ...DEFAULT_MAPPA_CONFIG });
  };

  const triggerPreset = (preset: Omit<MappaCameraPreset, 'nonce'>) => {
    setCameraRequest({ ...preset, nonce: Date.now() } as MappaCameraPreset);
  };

  const focusRoom = (roomId: MappaRoomId) => {
    setCameraRequest({ type: 'room', roomId, nonce: Date.now() });
  };

  const toggleRoomAccordion = (roomId: MappaRoomId) => {
    setExpandedRooms((prev) => ({
      ...prev,
      [roomId]: !prev[roomId],
    }));
  };

  const renderParamNumericControl = (
    key: MappaEditableParamKey,
    idPrefix: string,
    customHint?: string
  ) => {
    const meta = MAPPA_PARAM_META[key];
    const currentMeters = config[key] as number;
    const draftVal = allDrafts[key] ?? metersToCmString(currentMeters);

    return (
      <div
        key={`${idPrefix}-${key}`}
        className="px-2.5 py-2 rounded-lg border border-slate-200/90 dark:border-white/10 bg-white dark:bg-stone-900"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`${idPrefix}-param-${key}`}
              className="block text-xs font-medium text-slate-800 dark:text-stone-100 leading-snug"
            >
              {meta.label}
            </label>
            <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums">
              {formatMappaMeasurement(currentMeters)}
              {customHint ? ` · ${customHint}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <input
              id={`${idPrefix}-param-${key}`}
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
              className={`w-14 h-6 px-1.5 rounded border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-stone-950 text-xs font-mono font-bold tabular-nums text-right text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 ${
                readOnly ? 'opacity-65 cursor-not-allowed' : ''
              }`}
            />
            <span className="text-[11px] text-slate-400">cm</span>
          </div>
        </div>
      </div>
    );
  };

  const renderStatusPillContent = () => (
    <>
      <div className="text-xs font-bold tracking-tight text-slate-900 dark:text-stone-100 whitespace-nowrap">
        Mappa · Piantina 3D
      </div>
      <span className="hidden xl:inline text-[11px] text-slate-500 dark:text-stone-400 whitespace-nowrap">
        Pareti confermate opache · Da confermare trasparenti
      </span>
      {readOnly && (
        <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1 whitespace-nowrap">
          <Lock className="w-3 h-3 shrink-0" />
          <span>Solo lettura</span>
        </span>
      )}
      {!readOnly && (hasUnsavedChanges || isSavingDb) && (
        <button
          type="button"
          onClick={() => void handleSaveToDb()}
          disabled={isSavingDb}
          className="h-6 px-2.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
        >
          <Save className="w-3 h-3" />
          <span>{isSavingDb ? 'Salvo su DB...' : 'Salva su DB'}</span>
        </button>
      )}
      {!readOnly && !hasUnsavedChanges && justSavedDb && (
        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 whitespace-nowrap">
          <Check className="w-3 h-3" />
          <span>Salvata su DB</span>
        </span>
      )}
      {!readOnly && saveError && (
        <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span className="truncate max-w-[240px]">{saveError}</span>
        </span>
      )}
    </>
  );

  const renderCameraPresetButtons = () => (
    <>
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
    </>
  );

  const toggleRoomLabels = () => setShowRoomLabels((v) => !v);

  const toggleFurniture = () => {
    setShowFurniture((prev) => {
      const next = !prev;
      if (!next) {
        setSelection((cur) =>
          cur?.kind === 'furniture' &&
          cur.furniture.id !== 'furn_cuc_finestra' &&
          !ALWAYS_VISIBLE_FURNITURE_IDS.has(cur.furniture.id)
            ? null
            : cur
        );
      }
      return next;
    });
  };

  const lightItems = useMemo(
    () => [
      { key: 'cucina_faretti', label: 'Faretti cucina (3)', plate: 'Placca 1 · sx', onText: 'accesi', offText: 'spenti' },
      { key: 'cucina_snack', label: 'Luci piano snack (2)', plate: 'Placca 1 · dx', onText: 'accese', offText: 'spente' },
      { key: 'salone_lampadario', label: 'Lampadario salone', plate: 'Placca 2 · sx', onText: 'acceso', offText: 'spento' },
      { key: 'salone_faretti', label: 'Faretti salone', plate: 'Placca 2 · dx', onText: 'accesi', offText: 'spenti' },
    ],
    []
  );

  const padovaSun = useMemo(() => computePadovaSun(sunMinute), [sunMinute]);
  const padovaSunriseLabel = formatMinuteHHMM(padovaSun.sunriseMinute);
  const padovaSunsetLabel = formatMinuteHHMM(padovaSun.sunsetMinute);
  const padovaNoonLabel = formatMinuteHHMM(padovaSun.solarNoonMinute);
  const padovaTimeLabel = formatMinuteHHMM(sunMinute);
  const padovaCardinal = getAzimuthCardinalLabel(padovaSun.azimuthDeg);
  const padovaPhaseLabel =
    padovaSun.elevationDeg < -9
      ? 'notte'
      : padovaSun.elevationDeg < 0
        ? padovaSun.minuteOfDay < padovaSun.solarNoonMinute
          ? 'alba · crepuscolo'
          : 'crepuscolo'
        : padovaSun.elevationDeg < 7
          ? padovaSun.minuteOfDay < padovaSun.solarNoonMinute
            ? 'alba'
            : 'tramonto'
          : 'giorno';

  const timeOfDayOptions: Array<{
    id: MappaTimeOfDay;
    label: string;
    shortLabel: string;
  }> = useMemo(
    () => [
      {
        id: 'giorno',
        label: `Giorno · sole a Est (${formatMinuteHHMM(getPadovaPresetMinute('giorno'))} Padova)`,
        shortLabel: 'Giorno',
      },
      {
        id: 'pomeriggio',
        label: `Pomeriggio · sole a SO (${formatMinuteHHMM(getPadovaPresetMinute('pomeriggio'))} Padova)`,
        shortLabel: 'Pom',
      },
      {
        id: 'sera',
        label: `Tramonto a Ovest (${formatMinuteHHMM(getPadovaPresetMinute('sera'))} Padova)`,
        shortLabel: 'Sera',
      },
      { id: 'notte', label: 'Notte (luna · 22:30)', shortLabel: 'Notte' },
    ],
    []
  );

  const setAndPersistSunMinute = useCallback((rawMin: number) => {
    const nextMin = Math.max(0, Math.min(1439, Math.round(rawMin)));
    const nextTod = inferTimeOfDayFromMinute(nextMin);
    setSunMinute(nextMin);
    setTimeOfDay(nextTod);
    try {
      window.localStorage.setItem('myhome_mappa_sun_minute', String(nextMin));
      window.localStorage.setItem('myhome_mappa_time_of_day', nextTod);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setAndPersistTimeOfDay = useCallback((next: MappaTimeOfDay) => {
    const nextMin = getPadovaPresetMinute(next);
    setTimeOfDay(next);
    setSunMinute(nextMin);
    try {
      window.localStorage.setItem('myhome_mappa_time_of_day', next);
      window.localStorage.setItem('myhome_mappa_sun_minute', String(nextMin));
    } catch {
      // ignore storage errors
    }
  }, []);

  const cycleTimeOfDay = useCallback(() => {
    const order: MappaTimeOfDay[] = ['giorno', 'pomeriggio', 'sera', 'notte'];
    const idx = order.indexOf(timeOfDay);
    const next = order[(idx + 1) % order.length];
    triggerHaptic('light');
    setAndPersistTimeOfDay(next);
  }, [setAndPersistTimeOfDay, timeOfDay]);

  const handleToggleLightKey = useCallback(
    (key: string) => {
      triggerHaptic('light');
      setLightsOnByKey((prev) => {
        const nextVal = !prev[key];
        const next = { ...prev, [key]: nextVal };
        try {
          window.localStorage.setItem('myhome_mappa_lights_on', JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        const meta = lightItems.find((i) => i.key === key);
        const msg = meta
          ? `${meta.label}: ${nextVal ? meta.onText : meta.offText}`
          : nextVal
            ? 'Luce accesa'
            : 'Luce spenta';
        setLightToast(msg);
        if (lightToastTimerRef.current) window.clearTimeout(lightToastTimerRef.current);
        lightToastTimerRef.current = window.setTimeout(() => setLightToast(null), 1900);
        return next;
      });
    },
    [lightItems]
  );

  useEffect(() => {
    return () => {
      if (lightToastTimerRef.current) window.clearTimeout(lightToastTimerRef.current);
    };
  }, []);

  const activeLightsCount = lightItems.filter((i) => Boolean(lightsOnByKey[i.key])).length;

  const activeMobileToggleCount =
    (showRoomLabels ? 1 : 0) + (showFurniture ? 1 : 0) + (activeLightsCount > 0 ? 1 : 0);

  const renderQuickToggleButtons = () => (
    <>
      <button
        type="button"
        onClick={toggleRoomLabels}
        title={showRoomLabels ? 'Nascondi etichette stanze' : 'Mostra etichette stanze'}
        className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
          showRoomLabels
            ? 'bg-indigo-600 text-white'
            : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10'
        }`}
      >
        {showRoomLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">Nomi</span>
      </button>
      <button
        type="button"
        onClick={toggleFurniture}
        title={showFurniture ? 'Nascondi arredi 3D' : 'Mostra arredi 3D'}
        className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
          showFurniture
            ? 'bg-indigo-600 text-white'
            : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10'
        }`}
      >
        <Sofa className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Arredi</span>
        <span className="text-[11px] font-mono tabular-nums opacity-85">
          {furnitureTotals.linked}/{furnitureTotals.total}
        </span>
      </button>
    </>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-2.5 lg:gap-3 w-full lg:h-[calc(100dvh-96px)] lg:min-h-[540px]">
      {/* Left: Main 3D Interactive Canvas Viewport */}
      <div className="relative flex-none lg:flex-1 min-w-0 h-[72dvh] min-h-[460px] max-h-[760px] lg:h-full lg:max-h-none rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-100 dark:bg-stone-950">
        <MappaCanvas3D
          model={model}
          selection={activeSelection}
          onSelect={handleCanvasSelect}
          doorOpenByKey={doorOpenByKey}
          onToggleDoorKey={(key, defaultOpen = false) =>
            setDoorOpenByKey((prev) => {
              const nextOpen = !(prev[key] ?? defaultOpen);
              if (key === 'cucina_frigo_inf' && !nextOpen) {
                return {
                  ...prev,
                  cucina_frigo_inf: false,
                  cucina_freezer_cassetto_1: false,
                  cucina_freezer_cassetto_2: false,
                  cucina_freezer_cassetto_3: false,
                };
              }
              if (
                nextOpen &&
                (key === 'cucina_freezer_cassetto_1' ||
                  key === 'cucina_freezer_cassetto_2' ||
                  key === 'cucina_freezer_cassetto_3')
              ) {
                return {
                  ...prev,
                  cucina_frigo_inf: true,
                  [key]: true,
                };
              }
              if (key === 'cucina_induzione_sup' && !nextOpen) {
                return {
                  ...prev,
                  cucina_induzione_sup: false,
                  cucina_induzione_posate: false,
                };
              }
              if (key === 'cucina_induzione_posate' && nextOpen) {
                return {
                  ...prev,
                  cucina_induzione_sup: true,
                  cucina_induzione_posate: true,
                };
              }
              return {
                ...prev,
                [key]: nextOpen,
              };
            })
          }
          vetrataOpenByKey={vetrataOpenByKey}
          onToggleVetrataKey={(key) =>
            setVetrataOpenByKey((prev) => ({
              ...prev,
              [key]: !(prev[key] ?? false),
            }))
          }
          curtainOpenByKey={curtainOpenByKey}
          onToggleCurtainKey={(key) =>
            setCurtainOpenByKey((prev) => ({
              ...prev,
              [key]: !(prev[key] ?? true),
            }))
          }
          onOpenPiano={() => setPianoOpen(true)}
          timeOfDay={timeOfDay}
          sunMinute={sunMinute}
          lightsOnByKey={lightsOnByKey}
          onToggleLightKey={handleToggleLightKey}
          showRoomLabels={showRoomLabels}
          showFurniture={showFurniture}
          isDark={isDark}
          cameraRequest={cameraRequest}
          linkedProductTitles={linkedProductTitles}
          isActive={isActive}
        />

        {/* Compact mobile top-left Day/Night cycle pill */}
        <div className="pointer-events-none flex lg:hidden absolute top-2.5 left-2.5 z-20 items-center gap-1.5">
          <button
            type="button"
            onClick={cycleTimeOfDay}
            title="Cambia fascia oraria (Giorno, Pomeriggio, Sera, Notte)"
            className="pointer-events-auto h-10 px-3 rounded-xl border border-slate-200/90 dark:border-white/15 bg-white/95 dark:bg-stone-900/95 text-slate-800 dark:text-stone-100 shadow-md inline-flex items-center gap-1.5 text-xs font-semibold active:scale-[0.97] transition-transform"
          >
            {timeOfDay === 'giorno' ? (
              <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            ) : timeOfDay === 'pomeriggio' ? (
              <Sun className="w-4 h-4 text-orange-500 shrink-0" />
            ) : timeOfDay === 'sera' ? (
              <Sunset className="w-4 h-4 text-rose-500 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
            )}
            <span className="capitalize">{timeOfDay}</span>
            <span className="font-mono tabular-nums text-[11px] opacity-75">{padovaTimeLabel}</span>
          </button>
        </div>

        {/* Transient feedback toast when toggling BTicino lights in 3D */}
        {lightToast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 whitespace-nowrap">
            <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{lightToast}</span>
          </div>
        )}

        {/* Mobile-only compact top-right settings button (plus save pill only when unsaved) */}
        <div className="pointer-events-none flex lg:hidden absolute top-2.5 right-2.5 z-20 items-center gap-2">
          {!readOnly && (hasUnsavedChanges || isSavingDb) && (
            <button
              type="button"
              onClick={() => void handleSaveToDb()}
              disabled={isSavingDb}
              className="pointer-events-auto h-10 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md active:scale-[0.97] transition-transform whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>{isSavingDb ? 'Salvo...' : 'Salva'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMobileSettingsOpen(true);
            }}
            aria-label="Impostazioni Mappa"
            className="pointer-events-auto relative w-11 h-11 rounded-xl border border-slate-200/90 dark:border-white/15 bg-white/95 dark:bg-stone-900/95 text-slate-800 dark:text-stone-100 shadow-md inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-700 dark:text-stone-200 shrink-0" />
            {saveError ? (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-stone-900" />
            ) : hasUnsavedChanges ? (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white dark:ring-stone-900" />
            ) : activeMobileToggleCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none shadow-xs">
                {activeMobileToggleCount}
              </span>
            ) : null}
          </button>
        </div>

        {/* Desktop-only floating Top Bar Overlay */}
        <div className="pointer-events-none hidden lg:flex absolute top-3 inset-x-3 z-20 flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-1.5">
            <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 shadow-xs">
              {renderStatusPillContent()}
            </div>

            {/* Compact Day/Afternoon/Evening/Night selector + BTicino Lights popover */}
            <div className="pointer-events-auto relative flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 shadow-xs">
              {timeOfDayOptions.map((opt) => {
                const active = timeOfDay === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setAndPersistTimeOfDay(opt.id);
                    }}
                    title={opt.label}
                    className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? opt.id === 'notte'
                          ? 'bg-indigo-700 text-white'
                          : opt.id === 'sera'
                            ? 'bg-orange-600 text-white'
                            : 'bg-amber-500 text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10'
                    }`}
                  >
                    {opt.id === 'giorno' ? (
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                    ) : opt.id === 'pomeriggio' ? (
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                    ) : opt.id === 'sera' ? (
                      <Sunset className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
              <span className="h-4 w-px bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  setLightsMenuOpen(false);
                  setSunClockOpen((v) => !v);
                }}
                title={`Sole a Padova (${padovaTimeLabel} · Alba ${padovaSunriseLabel} · Tramonto ${padovaSunsetLabel})`}
                className={`px-2 py-1 rounded-md text-xs font-mono font-semibold tabular-nums inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  sunClockOpen
                    ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{padovaTimeLabel}</span>
              </button>
              <span className="h-4 w-px bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  setSunClockOpen(false);
                  setLightsMenuOpen((v) => !v);
                }}
                title="Accendi o spegni le luci BTicino"
                className={`px-2 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  activeLightsCount > 0 || lightsMenuOpen
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Luci</span>
                {activeLightsCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums font-bold">
                    {activeLightsCount}/4
                  </span>
                )}
              </button>

              {sunClockOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-stone-900/95 shadow-lg p-3 z-30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                        Sole a Padova
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                        Alba {padovaSunriseLabel} · Tram. {padovaSunsetLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSunClockOpen(false)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="time"
                      value={padovaTimeLabel}
                      aria-label="Orario simulato a Padova"
                      onChange={(e) => {
                        const [hh, mm] = e.target.value.split(':').map(Number);
                        if (Number.isFinite(hh) && Number.isFinite(mm)) {
                          setAndPersistSunMinute(hh * 60 + mm);
                        }
                      }}
                      className="h-7 px-2 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-950 text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                    <span className="text-[11px] font-medium text-slate-600 dark:text-stone-300 text-right truncate">
                      {padovaCardinal} · {padovaSun.elevationDeg >= 0 ? '+' : ''}
                      {Math.round(padovaSun.elevationDeg)}° · {padovaPhaseLabel}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={1435}
                    step={5}
                    value={Math.min(1435, Math.round(sunMinute / 5) * 5)}
                    aria-label="Scorri l'orario del sole a Padova"
                    onChange={(e) => setAndPersistSunMinute(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />

                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => setAndPersistSunMinute(padovaSun.sunriseMinute)}
                      className="h-6 rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-stone-950 text-[10px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                    >
                      Alba {padovaSunriseLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAndPersistSunMinute(padovaSun.solarNoonMinute)}
                      className="h-6 rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-stone-950 text-[10px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                    >
                      Mezz. {padovaNoonLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAndPersistSunMinute(padovaSun.sunsetMinute)}
                      className="h-6 rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-stone-950 text-[10px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors"
                    >
                      Tram. {padovaSunsetLabel}
                    </button>
                  </div>
                </div>
              )}

              {lightsMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-stone-900/95 shadow-lg p-1.5 z-30">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 flex items-center justify-between">
                    <span>Tasti BTicino</span>
                    <button
                      type="button"
                      onClick={() => setLightsMenuOpen(false)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-stone-200"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {lightItems.map((item) => {
                      const on = Boolean(lightsOnByKey[item.key]);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleToggleLightKey(item.key)}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition-colors ${
                            on
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                              : 'text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{item.label}</div>
                            <div className="text-[10px] opacity-70">{item.plate}</div>
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              on
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-stone-400'
                            }`}
                          >
                            {on ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-stone-900/95 shadow-xs overflow-x-auto max-w-full">
            {renderCameraPresetButtons()}
            <span className="h-4 w-px bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />
            {renderQuickToggleButtons()}
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Nascondi scheda stanze' : 'Mostra scheda stanze'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
            >
              {sidebarOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span>Stanze</span>
            </button>
          </div>
        </div>

        {/* Contextual Bottom Inspector (visible ONLY when a wall, opening, or furniture item is selected) */}
        {activeSelection && (() => {
          const isSegmentBarActive =
            Boolean(activeCompositeSegment) &&
            !(
              activeSelection.kind === 'opening' &&
              !activeCompositeSegment?.id.includes('cornice')
            );
          const isGlassSeg =
            isSegmentBarActive &&
            Boolean(activeCompositeSegment) &&
            isTerraceGlassSegmentId(activeCompositeSegment!.id);
          return (
          <div className="pointer-events-none absolute bottom-3 inset-x-3 z-20 flex justify-center">
            <div
              className={`pointer-events-auto w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-stone-900/95 shadow-lg overflow-hidden ${
                isSegmentBarActive
                  ? isGlassSeg
                    ? 'max-w-[560px]'
                    : activeComposite && shouldShowCompositeSegments(activeComposite)
                      ? 'max-w-[660px]'
                      : activeSelection.kind === 'opening'
                        ? 'max-w-[580px]'
                        : 'max-w-[440px]'
                  : activeSelection.kind === 'furniture' || activeSelection.kind === 'opening'
                    ? 'max-w-[700px]'
                    : 'max-w-[660px]'
              }`}
            >
              {isSegmentBarActive && activeCompositeSegment ? (
                (() => {
                  const seg = activeCompositeSegment;
                  const isMergedBare = Boolean(seg.isMergedBareWall);
                  const isSegExact = Boolean(seg.isExact);
                  const isSegLocked = isSegLockedByDb(seg);
                  const canConfirmSeg = !readOnly && !isSegExact && !isMergedBare;
                  const isGlassThickOnly = seg.id === 'seg_terr_sud_vetro_spessore';
                  const glassThicknessM =
                    config.terrazzaGlassThicknessM ??
                    DEFAULT_MAPPA_CONFIG.terrazzaGlassThicknessM ??
                    0.016;
                  const glassHeightM =
                    config.terrazzaGlassHeightM ??
                    DEFAULT_MAPPA_CONFIG.terrazzaGlassHeightM ??
                    0.77;
                  const isGlassPConfirmed = Boolean(
                    config.confirmedSegmentIds?.includes('terrazza_glass_p')
                  );
                  const isGlassHConfirmed = Boolean(
                    config.confirmedSegmentIds?.includes('terrazza_glass_h')
                  );
                  const openingForToggle =
                    activeSelection.kind === 'opening' ? activeSelection.opening : null;
                  const secondaryMetric = isGlassSeg
                    ? 'Spessore P e Altezza H valgono per tutti i vetri · da 29 cm'
                    : activeSelection.kind === 'face'
                      ? `H ${formatMappaMeasurement(activeSelection.face.heightM)} · Sp. ${formatMappaMeasurement(activeSelection.face.thicknessM)}`
                      : activeSelection.kind === 'opening'
                        ? activeSelection.opening.kind === 'window' &&
                          activeSelection.opening.sillM
                          ? `H ${formatMappaMeasurement(activeSelection.opening.heightM)} · da ${formatMappaMeasurement(activeSelection.opening.sillM)}`
                          : `H ${formatMappaMeasurement(activeSelection.opening.heightM)}`
                        : activeSelection.kind === 'furniture'
                          ? `H ${formatMappaMeasurement(activeSelection.furniture.heightM)}`
                          : activeSelection.kind === 'wallpaper'
                            ? `H ${formatMappaMeasurement(activeSelection.wallpaper.heightM)}`
                            : `H ${formatMappaMeasurement(activeSelection.compositeWall.heightM)}`;

                  return (
                    <div className="px-3.5 py-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                          {formatSimpleWallTitle(seg.label)}
                        </h3>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400 truncate mt-0.5">
                          {isMergedBare
                            ? `Tratto libero (arredi nascosti) · ${secondaryMetric}`
                            : secondaryMetric}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isMergedBare ? (
                          <span className="text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 whitespace-nowrap px-1.5 py-0.5">
                            {formatMappaMeasurement(seg.lengthM)}
                          </span>
                        ) : !readOnly &&
                        !isSegLocked &&
                        editingSegmentMeasure?.segId === seg.id &&
                        editingSegmentMeasure.source === 'bottom' ? (
                          <div className="inline-flex items-baseline gap-0.5 px-2 py-1 rounded-lg border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={segMeasureDraft}
                              data-allow-native-undo="true"
                              autoFocus
                              aria-label={`${seg.label} in cm`}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) => setSegMeasureDraft(e.target.value)}
                              onBlur={() =>
                                commitSegmentMeasureBlur(seg, 'bottom', segMeasureDraft)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const changed = isSegmentDraftChanged(seg, segMeasureDraft);
                                  if (isSegExact && !changed) {
                                    setEditingSegmentMeasure(null);
                                    return;
                                  }
                                  saveSegmentMeasure(seg, segMeasureDraft);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingSegmentMeasure(null);
                                }
                              }}
                              className="w-16 bg-transparent text-right text-base sm:text-lg font-mono font-bold tabular-nums leading-none text-slate-900 dark:text-white focus:outline-none"
                            />
                            <span className="text-xs font-mono text-slate-400 dark:text-stone-500 leading-none">
                              cm
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => openSegmentMeasureEditor(seg, 'bottom')}
                            title={
                              readOnly
                                ? undefined
                                : isSegLocked
                                  ? 'Misura confermata · clicca per sbloccare e modificare'
                                  : 'Clicca per modificare la misura'
                            }
                            className={`text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 whitespace-nowrap rounded-md px-1.5 py-0.5 transition-colors ${
                              readOnly
                                ? 'cursor-default'
                                : isSegLocked
                                  ? 'cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                                  : 'cursor-text hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                            }`}
                          >
                            {formatMappaMeasurement(seg.lengthM)}
                          </button>
                        )}
                        {openingForToggle &&
                          (openingForToggle.kind === 'door' ? (
                            (() => {
                              const physKey = getMappaPhysicalOpeningKey(openingForToggle);
                              const defaultDoorOpen = !(openingForToggle.defaultClosed ?? false);
                              const isDoorOpen = doorOpenByKey[physKey] ?? defaultDoorOpen;
                              return (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDoorOpenByKey((prev) => ({
                                      ...prev,
                                      [physKey]: !(prev[physKey] ?? defaultDoorOpen),
                                    }))
                                  }
                                  className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                >
                                  <DoorOpen className="w-3.5 h-3.5" />
                                  <span>{isDoorOpen ? 'Chiudi porta' : 'Apri porta'}</span>
                                </button>
                              );
                            })()
                          ) : (
                            (() => {
                              const physKey = getMappaPhysicalOpeningKey(openingForToggle);
                              const isVetOpen = vetrataOpenByKey[physKey] ?? false;
                              const isWin = openingForToggle.kind === 'window';
                              return (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVetrataOpenByKey((prev) => ({
                                      ...prev,
                                      [physKey]: !(prev[physKey] ?? false),
                                    }))
                                  }
                                  className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                >
                                  <DoorOpen className="w-3.5 h-3.5" />
                                  <span>
                                    {isWin
                                      ? isVetOpen
                                        ? 'Chiudi finestra'
                                        : 'Apri finestra'
                                      : isVetOpen
                                        ? 'Chiudi vetrata'
                                        : 'Apri vetrata'}
                                  </span>
                                </button>
                              );
                            })()
                          ))}
                        {seg.id === 'seg_terr_casa_nord_caldaia' && (() => {
                          const isBoilerOpen = Boolean(doorOpenByKey.terrazza_caldaia_sportelli);
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  terrazza_caldaia_sportelli: !prev.terrazza_caldaia_sportelli,
                                }))
                              }
                              className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>{isBoilerOpen ? 'Chiudi sportelli' : 'Apri sportelli'}</span>
                            </button>
                          );
                        })()}
                        {seg.targetId === 'furn_cuc_finestra' && (() => {
                          const isKitchenWinOpen = Boolean(doorOpenByKey.cucina_finestra);
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_finestra: !prev.cucina_finestra,
                                }))
                              }
                              className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>{isKitchenWinOpen ? 'Chiudi finestra' : 'Apri finestra'}</span>
                            </button>
                          );
                        })()}
                        {canConfirmSeg && (
                          <button
                            type="button"
                            onClick={() => toggleSegmentConfirmed(seg)}
                            title="Conferma misura"
                            className="w-7 h-7 rounded-md inline-flex items-center justify-center border border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!readOnly && isSegExact && !seg.isBuiltinExact && !isMergedBare && (
                          <button
                            type="button"
                            onClick={() => requestUnconfirmSegment(seg)}
                            title="Rimuovi conferma"
                            aria-label="Rimuovi conferma misura"
                            className="w-7 h-7 rounded-md inline-flex items-center justify-center border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-amber-500/40 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelection(null)}
                          aria-label="Chiudi selezione segmento"
                          className="w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      </div>

                      {seg.id === 'seg_terr_casa_nord_caldaia' &&
                        Boolean(doorOpenByKey.terrazza_caldaia_sportelli) && (
                          <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-600 dark:text-stone-300">
                            <span><strong className="text-fuchsia-700 dark:text-fuchsia-300 font-semibold">VMC</strong> · Filtri G4 e F7</span>
                            <span><strong className="text-slate-800 dark:text-stone-100 font-semibold">Collettore</strong> · Radiante pavimento</span>
                            <span><strong className="text-sky-700 dark:text-sky-300 font-semibold">Idronico</strong> · Pompa di calore Ariston</span>
                            <span>Defangatore</span>
                            <span>Vaso espansione</span>
                            <span>Sifone condensa</span>
                            <span>Scatola filtri ricambio</span>
                          </div>
                        )}
                      {isGlassSeg && (
                        <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10">
                          <div
                            className={`grid gap-2 ${isGlassThickOnly ? 'grid-cols-2' : 'grid-cols-3'}`}
                          >
                            {!isGlassThickOnly && (
                              editingSegmentMeasure?.segId === seg.id &&
                              editingSegmentMeasure.source === 'bottom' ? (
                                <div className="min-w-0 px-2.5 py-1.5 rounded-lg border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-medium truncate text-indigo-700 dark:text-indigo-300">
                                    Larghezza (L)
                                  </span>
                                  <div className="flex items-baseline gap-0.5 shrink-0">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={segMeasureDraft}
                                      data-allow-native-undo="true"
                                      autoFocus
                                      aria-label="Larghezza vetro in cm"
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setSegMeasureDraft(e.target.value)}
                                      onBlur={() =>
                                        commitSegmentMeasureBlur(seg, 'bottom', segMeasureDraft)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          saveSegmentMeasure(seg, segMeasureDraft);
                                        } else if (e.key === 'Escape') {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setEditingSegmentMeasure(null);
                                        }
                                      }}
                                      className="w-16 sm:w-12 bg-transparent text-right text-[13px] font-mono font-bold tabular-nums leading-none text-slate-900 dark:text-white focus:outline-none"
                                    />
                                    <span className="text-[11px] font-mono text-slate-400">cm</span>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={readOnly}
                                  onClick={() => openSegmentMeasureEditor(seg, 'bottom')}
                                  className={`min-w-0 px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 transition-colors ${
                                    isSegExact
                                      ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 text-slate-900 dark:text-stone-100'
                                      : 'border-amber-200/90 dark:border-amber-500/30 bg-amber-50/45 dark:bg-amber-950/20 text-slate-900 dark:text-stone-100'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    {isSegExact ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                    )}
                                    <span className="text-[11px] font-medium truncate">
                                      Larghezza (L)
                                    </span>
                                  </span>
                                  <span className="text-[12.5px] font-mono font-bold tabular-nums shrink-0">
                                    {formatMappaMeasurement(seg.lengthM)}
                                  </span>
                                </button>
                              )
                            )}

                            {editingGlassAxis === 'p' && !readOnly ? (
                              <div className="min-w-0 px-2.5 py-1.5 rounded-lg border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-medium truncate text-indigo-700 dark:text-indigo-300">
                                  Profondità (P)
                                </span>
                                <div className="flex items-baseline gap-0.5 shrink-0">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={glassAxisDraft}
                                    data-allow-native-undo="true"
                                    autoFocus
                                    aria-label="Spessore vetro in cm"
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => setGlassAxisDraft(e.target.value)}
                                    onBlur={() => {
                                      saveTerraceGlassAxis('p', glassAxisDraft, false);
                                      setEditingGlassAxis(null);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        saveTerraceGlassAxis('p', glassAxisDraft);
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setEditingGlassAxis(null);
                                      }
                                    }}
                                    className="w-16 sm:w-12 bg-transparent text-right text-[13px] font-mono font-bold tabular-nums leading-none text-slate-900 dark:text-white focus:outline-none"
                                  />
                                  <span className="text-[11px] font-mono text-slate-400">cm</span>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => {
                                  setEditingSegmentMeasure(null);
                                  setEditingGlassAxis('p');
                                  setGlassAxisDraft(metersToCmString(glassThicknessM));
                                }}
                                title="Spessore valido per tutti i vetri della terrazza"
                                className={`min-w-0 px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 transition-colors ${
                                  isGlassPConfirmed
                                    ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 text-slate-900 dark:text-stone-100'
                                    : 'border-amber-200/90 dark:border-amber-500/30 bg-amber-50/45 dark:bg-amber-950/20 text-slate-900 dark:text-stone-100'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  {isGlassPConfirmed ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                  )}
                                  <span className="text-[11px] font-medium truncate">
                                    Profondità (P)
                                  </span>
                                </span>
                                <span className="text-[12.5px] font-mono font-bold tabular-nums shrink-0">
                                  {formatMappaMeasurement(glassThicknessM)}
                                </span>
                              </button>
                            )}

                            {editingGlassAxis === 'h' && !readOnly ? (
                              <div className="min-w-0 px-2.5 py-1.5 rounded-lg border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-medium truncate text-indigo-700 dark:text-indigo-300">
                                  Altezza (H)
                                </span>
                                <div className="flex items-baseline gap-0.5 shrink-0">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={glassAxisDraft}
                                    data-allow-native-undo="true"
                                    autoFocus
                                    aria-label="Altezza vetro in cm"
                                    onFocus={(e) => e.currentTarget.select()}
                                    onChange={(e) => setGlassAxisDraft(e.target.value)}
                                    onBlur={() => {
                                      saveTerraceGlassAxis('h', glassAxisDraft, false);
                                      setEditingGlassAxis(null);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        saveTerraceGlassAxis('h', glassAxisDraft);
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setEditingGlassAxis(null);
                                      }
                                    }}
                                    className="w-16 sm:w-12 bg-transparent text-right text-[13px] font-mono font-bold tabular-nums leading-none text-slate-900 dark:text-white focus:outline-none"
                                  />
                                  <span className="text-[11px] font-mono text-slate-400">cm</span>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => {
                                  setEditingSegmentMeasure(null);
                                  setEditingGlassAxis('h');
                                  setGlassAxisDraft(metersToCmString(glassHeightM));
                                }}
                                title="Altezza valida per tutti i vetri della terrazza"
                                className={`min-w-0 px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 transition-colors ${
                                  isGlassHConfirmed
                                    ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 text-slate-900 dark:text-stone-100'
                                    : 'border-amber-200/90 dark:border-amber-500/30 bg-amber-50/45 dark:bg-amber-950/20 text-slate-900 dark:text-stone-100'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  {isGlassHConfirmed ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                  )}
                                  <span className="text-[11px] font-medium truncate">
                                    Altezza (H)
                                  </span>
                                </span>
                                <span className="text-[12.5px] font-mono font-bold tabular-nums shrink-0">
                                  {formatMappaMeasurement(glassHeightM)}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : activeSelection.kind === 'face' ? (
                (() => {
                  const displayTitle = formatSimpleWallTitle(activeSelection.face.label);
                  const displayLengthM = activeSelection.face.lengthM;
                  const isDisplayExact = activeSelection.face.isExact;
                  const canToggleConfirm = !activeSelection.face.isExact;

                  return (
                    <div className="p-3 sm:px-4 sm:py-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                            {activeSelection.face.roomName} ·{' '}
                            {isDisplayExact
                              ? 'Misura confermata'
                              : activeSelection.face.isDeduced
                                ? 'Da confermare · dedotta ortogonalmente'
                                : 'Da confermare · misura stimata'}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                            {displayTitle}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {!readOnly && canToggleConfirm && (
                            <button
                              type="button"
                              onClick={() => toggleFaceConfirmed(activeSelection.face.id)}
                              className="h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Conferma</span>
                            </button>
                          )}
                          {!readOnly &&
                            isDisplayExact &&
                            Boolean(config.confirmedFaceIds?.includes(activeSelection.face.id)) && (
                              <button
                                type="button"
                                onClick={() =>
                                  requestUnconfirmFace(activeSelection.face.id, displayTitle)
                                }
                                title="Rimuovi conferma"
                                aria-label="Rimuovi conferma parete"
                                className="h-7 px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-amber-500/40 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Rimuovi conferma</span>
                              </button>
                            )}
                          <div className="text-right">
                            <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none">
                              {formatMappaMeasurement(displayLengthM)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                              H {formatMappaMeasurement(activeSelection.face.heightM)} · Sp.{' '}
                              {formatMappaMeasurement(activeSelection.face.thicknessM)}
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

                  {activeSelection.face.editableParamKey &&
                    !readOnly &&
                    (() => {
                    const paramKey = activeSelection.face.editableParamKey;
                    const meta = MAPPA_PARAM_META[paramKey];
                    const isFaceLocked = isFaceLockedByDb(activeSelection.face);
                    return (
                      <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={isFaceLocked ? undefined : 'mappa-face-len-input'}
                            className="text-xs font-medium text-slate-600 dark:text-stone-300 truncate"
                          >
                            {meta.label}
                          </label>
                          {isFaceLocked ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingUnlockMeasure({
                                  kind: 'face_param',
                                  key: `face:${activeSelection.face.id}`,
                                  label: meta.label,
                                  currentM: configRef.current[paramKey] as number,
                                  faceId: activeSelection.face.id,
                                })
                              }
                              className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-stone-950 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 shrink-0 transition-colors"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Modifica misura</span>
                            </button>
                          ) : (
                            <div className="flex items-center border border-slate-300 dark:border-white/20 rounded-md bg-slate-50 dark:bg-stone-950 px-2 h-7 shrink-0">
                              <input
                                id="mappa-face-len-input"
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
                                  setInlineCmDraft(
                                    metersToCmString(configRef.current[paramKey] as number)
                                  );
                                }}
                                className="w-14 bg-transparent text-xs font-mono font-bold tabular-nums text-right text-slate-900 dark:text-white focus:outline-none"
                              />
                              <span className="text-[11px] text-slate-400 pl-1">cm</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                    </div>
                  );
                })()
              ) : activeSelection.kind === 'opening' ? (
                (() => {
                  const op = activeSelection.opening;
                  const physKey = getMappaPhysicalOpeningKey(op);
                  const displayOpTitle = op.label;
                  const isOpConfirmed = op.isExact;
                  const canToggleOpConfirm = !op.isExact;
                  const confirmedAxesCount = getOpeningConfirmedAxesCount(op);
                  const openingAxes: MappaOpeningAxis[] = ['w', 'h', 'wall', 'leaf'];
                  const isEditorHere =
                    editingOpeningAxis?.physKey === physKey &&
                    editingOpeningAxis.source === 'bottom';

                  return (
                    <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 space-y-2 max-h-[300px] overflow-y-auto">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
                        <div className="flex items-start justify-between gap-2 min-w-0 sm:flex-1">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 leading-snug">
                              {op.roomName} · {op.openingNote}
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 leading-tight mt-0.5 break-words sm:truncate">
                              {displayOpTitle}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelection(null)}
                            aria-label="Chiudi selezione apertura"
                            className="sm:hidden w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
                          <div className="text-left sm:text-right">
                            <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none whitespace-nowrap">
                              {formatMappaMeasurement(op.widthM)} ×{' '}
                              {formatMappaMeasurement(op.heightM)}
                            </div>
                            <div
                              className={`text-[10.5px] font-medium tabular-nums mt-0.5 whitespace-nowrap ${
                                confirmedAxesCount === 4 || isOpConfirmed
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {confirmedAxesCount}/4 confermate
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {op.kind === 'door' ? (
                              (() => {
                                const defaultDoorOpen = !(op.defaultClosed ?? false);
                                const isDoorOpen = doorOpenByKey[physKey] ?? defaultDoorOpen;
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDoorOpenByKey((prev) => ({
                                        ...prev,
                                        [physKey]: !(prev[physKey] ?? defaultDoorOpen),
                                      }))
                                    }
                                    className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                  >
                                    <DoorOpen className="w-3.5 h-3.5" />
                                    <span>{isDoorOpen ? 'Chiudi porta' : 'Apri porta'}</span>
                                  </button>
                                );
                              })()
                            ) : (
                              (() => {
                                const isVetOpen = vetrataOpenByKey[physKey] ?? false;
                                const isWin = op.kind === 'window';
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVetrataOpenByKey((prev) => ({
                                        ...prev,
                                        [physKey]: !(prev[physKey] ?? false),
                                      }))
                                    }
                                    className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                  >
                                    <DoorOpen className="w-3.5 h-3.5" />
                                    <span>
                                      {isWin
                                        ? isVetOpen
                                          ? 'Chiudi finestra'
                                          : 'Apri finestra'
                                        : isVetOpen
                                          ? 'Chiudi vetrata'
                                          : 'Apri vetrata'}
                                    </span>
                                  </button>
                                );
                              })()
                            )}
                            {!readOnly && canToggleOpConfirm && (
                              <button
                                type="button"
                                onClick={() => toggleFaceConfirmed(op.id)}
                                title="Conferma intera apertura"
                                className="w-7 h-7 rounded-md inline-flex items-center justify-center border border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!readOnly &&
                              isOpConfirmed &&
                              Boolean(config.confirmedFaceIds?.includes(op.id)) && (
                                <button
                                  type="button"
                                  onClick={() => requestUnconfirmFace(op.id, displayOpTitle)}
                                  title="Rimuovi conferma"
                                  aria-label="Rimuovi conferma apertura"
                                  className="w-7 h-7 rounded-md inline-flex items-center justify-center border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-amber-500/40 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors shrink-0"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => setSelection(null)}
                              aria-label="Chiudi selezione apertura"
                              className="hidden sm:inline-flex w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white items-center justify-center shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Furniture-style inline-editable axis grid */}
                      <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {openingAxes.map((axis) => {
                            const isConfirmed = Boolean(op.confirmedAxes?.[axis]);
                            const isAxisLocked = isOpeningAxisLockedByDb(op, axis);
                            const isEditingThis =
                              !readOnly &&
                              !isAxisLocked &&
                              isEditorHere &&
                              editingOpeningAxis?.axis === axis;
                            const valM = getOpeningAxisValueM(op, axis);
                            const axisLabel = getOpeningAxisLabel(axis);
                            if (isEditingThis) {
                              return (
                                <div
                                  key={axis}
                                  className="min-w-0 px-2 py-1.5 rounded-lg border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex flex-col gap-0.5"
                                >
                                  <span className="flex items-center gap-1 min-w-0">
                                    {isConfirmed ? (
                                      <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                    )}
                                    <span className="text-[10.5px] font-medium truncate text-indigo-700 dark:text-indigo-300">
                                      {axisLabel}
                                    </span>
                                  </span>
                                  <div className="flex items-baseline justify-end gap-0.5 shrink-0">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={openingAxisDraft}
                                      data-allow-native-undo="true"
                                      autoFocus
                                      aria-label={`${axisLabel} in cm`}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setOpeningAxisDraft(e.target.value)}
                                      onBlur={() =>
                                        commitOpeningAxisBlur(op, axis, 'bottom', openingAxisDraft)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          const changed = isOpeningAxisDraftChanged(
                                            op,
                                            axis,
                                            openingAxisDraft
                                          );
                                          if (isConfirmed && !changed) {
                                            setEditingOpeningAxis(null);
                                            return;
                                          }
                                          saveAndConfirmOpeningAxis(op, axis, openingAxisDraft);
                                        } else if (e.key === 'Escape') {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setEditingOpeningAxis(null);
                                        }
                                      }}
                                      className="w-12 bg-transparent text-right text-[12.5px] font-mono font-bold tabular-nums tracking-tight leading-none text-slate-900 dark:text-white focus:outline-none"
                                    />
                                    <span className="text-[10px] font-mono text-slate-400 dark:text-stone-500 leading-none">
                                      cm
                                    </span>
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <button
                                key={axis}
                                type="button"
                                disabled={readOnly}
                                onClick={() => openOpeningAxisEditor(op, axis, 'bottom')}
                                title={
                                  readOnly
                                    ? undefined
                                    : isAxisLocked
                                      ? `${axisLabel} confermata · clicca per sbloccare e modificare`
                                      : isConfirmed
                                        ? `${axisLabel} confermata · clicca per modificare`
                                        : `${axisLabel} da misurare/confermare · clicca per inserire`
                                }
                                className={`group min-w-0 px-2 py-1.5 rounded-lg border text-left transition-all flex flex-col gap-0.5 ${
                                  readOnly
                                    ? 'cursor-default'
                                    : isAxisLocked
                                      ? 'cursor-pointer'
                                      : 'cursor-text'
                                } ${
                                  isConfirmed
                                    ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 text-slate-900 dark:text-stone-100 hover:border-emerald-400/80 dark:hover:border-emerald-400/50'
                                    : 'border-amber-200/90 dark:border-amber-500/30 bg-amber-50/45 dark:bg-amber-950/20 text-slate-900 dark:text-stone-100 hover:border-amber-400/80 dark:hover:border-amber-400/50'
                                }`}
                              >
                                <span className="flex items-center gap-1 min-w-0">
                                  {isConfirmed ? (
                                    <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                  )}
                                  <span
                                    className={`text-[10.5px] font-medium truncate ${
                                      isConfirmed
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {axisLabel}
                                  </span>
                                </span>
                                <span className="text-[12.5px] font-mono font-bold tabular-nums text-right leading-none">
                                  {formatMappaMeasurement(valM)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {op.vetrataSpec && (
                        <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap gap-1 text-[10px] tabular-nums">
                          {[
                            {
                              lbl: op.orientation === 'h' ? 'Corn. O' : 'Corn. N',
                              val: op.vetrataSpec.outerStartM,
                              glass: false,
                            },
                            { lbl: 'Interna', val: op.vetrataSpec.innerStartM, glass: false },
                            {
                              lbl: op.orientation === 'h' ? 'Telaio O' : 'Telaio N',
                              val: op.vetrataSpec.stileStartM,
                              glass: false,
                            },
                            { lbl: 'Vetro 1', val: op.vetrataSpec.pane1WidthM, glass: true },
                            { lbl: 'Centro', val: op.vetrataSpec.centerMullionM, glass: false },
                            { lbl: 'Vetro 2', val: op.vetrataSpec.pane2WidthM, glass: true },
                            {
                              lbl: op.orientation === 'h' ? 'Telaio E' : 'Telaio S',
                              val: op.vetrataSpec.stileEndM,
                              glass: false,
                            },
                            {
                              lbl: op.orientation === 'h' ? 'Corn. E' : 'Corn. S',
                              val: op.vetrataSpec.outerEndM,
                              glass: false,
                            },
                          ]
                            .filter((part) => part.val > 0.001)
                            .map((part) => (
                              <div
                                key={part.lbl}
                                className={`flex-1 min-w-[60px] rounded px-1.5 py-1 border ${
                                  part.glass
                                    ? 'border-indigo-200/80 bg-indigo-50/60 text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/35 dark:text-indigo-200'
                                    : 'border-slate-200 bg-slate-50/80 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200'
                                }`}
                              >
                                <div className="truncate opacity-80">{part.lbl}</div>
                                <div className="font-mono font-bold">
                                  {formatMappaMeasurement(part.val)}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : activeSelection.kind === 'composite_wall' ? (
                (() => {
                  const cg = activeSelection.compositeWall;
                  const cgRoomName =
                    model.rooms.find((r) => r.id === cg.roomId)?.name ?? cg.roomId;
                  return (
                    <div className="p-3 sm:px-4 sm:py-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                            {cgRoomName} · Intera parete
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                            {formatSimpleWallTitle(cg.title)}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none">
                              {formatMappaMeasurement(cg.totalLengthM)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                              H {formatMappaMeasurement(cg.heightM)}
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

                      {renderCompositeBreakdown(cg)}
                    </div>
                  );
                })()
              ) : activeSelection.kind === 'wallpaper' ? (
                (() => {
                  const wp = activeSelection.wallpaper;
                  const linkedProd = wp.linkedProductId
                    ? researches.find((r) => r.id === wp.linkedProductId)
                    : undefined;
                  const priceEur = linkedProd?.paidPriceEur ?? linkedProd?.priceEur;

                  return (
                    <div className="p-3 sm:px-4 sm:py-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-stone-400 flex items-center gap-1.5 truncate">
                            <span
                              className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                              style={{ backgroundColor: '#411519' }}
                            />
                            <span className="truncate">
                              {wp.roomName} · {wp.wallLabel}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                            {wp.label}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none whitespace-nowrap">
                              {formatMappaMeasurement(wp.widthM)} ×{' '}
                              {formatMappaMeasurement(wp.heightM)}
                            </div>
                            <div className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400 mt-0.5 whitespace-nowrap">
                              L × H parete
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelection(null)}
                            aria-label="Chiudi selezione carta da parati"
                            className="w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-stone-200">
                            <Link2 className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Collegamento pagina Prodotti / Lavori</span>
                          </div>
                          {!readOnly && !wp.linkedProductId && purchasedResearchesCount > 0 && (
                            <div className="relative flex-1 max-w-[240px] min-w-[160px]">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={productSearch}
                                data-allow-native-undo="true"
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Filtra parato o lavori..."
                                className="w-full h-7 pl-7 pr-2 rounded-md border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-stone-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          )}
                        </div>

                        {wp.linkedProductId ? (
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
                                  {linkedProd ? linkedProd.title : 'Voce collegata non trovata'}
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
                                        .join(' · ') || 'Salvato in Prodotti / Lavori'
                                    : `ID: ${wp.linkedProductId}`}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {!readOnly && (hasUnsavedChanges || isSavingDb) && (
                                <button
                                  type="button"
                                  onClick={() => void handleSaveToDb()}
                                  disabled={isSavingDb}
                                  className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <Save className="w-3 h-3" />
                                  <span>{isSavingDb ? 'Salvo...' : 'Salva su DB'}</span>
                                </button>
                              )}
                              {linkedProd && onOpenProductResearch && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProductResearch(linkedProd.id)}
                                  className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <span>Apri in Lavori</span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              )}
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => commitFurnitureLink(wp.id, undefined)}
                                  title="Rimuovi collegamento"
                                  className="h-7 px-2 rounded-md border border-slate-300 dark:border-white/20 text-slate-600 hover:text-rose-600 dark:text-stone-300 dark:hover:text-rose-400 text-xs inline-flex items-center gap-1"
                                >
                                  <Unlink className="w-3 h-3" />
                                  <span className="hidden sm:inline">Scollega</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ) : readOnly ? (
                          <div className="text-xs text-slate-500 dark:text-stone-400">
                            Nessun prodotto o lavoro collegato al parato.
                          </div>
                        ) : sortedFilteredResearches.length === 0 ? (
                          <div className="text-xs text-slate-500 dark:text-stone-400">
                            {productSearch.trim()
                              ? 'Nessuna voce disponibile corrisponde al filtro.'
                              : 'Aggiungi il parato nella scheda Lavori e finiture (o tra i prodotti acquistati) per collegarlo qui.'}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {sortedFilteredResearches.slice(0, 24).map((prod) => {
                              const pVal = prod.paidPriceEur ?? prod.priceEur;
                              return (
                                <button
                                  key={prod.id}
                                  type="button"
                                  onClick={() => commitFurnitureLink(wp.id, prod.id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 text-left shrink-0 max-w-[200px] transition-colors"
                                >
                                  <div className="text-xs font-semibold truncate">
                                    {prod.title}
                                  </div>
                                  <div className="text-[10px] font-mono tabular-nums truncate text-slate-500 dark:text-stone-400">
                                    {prod.store || prod.category}
                                    {typeof pVal === 'number'
                                      ? ` · € ${pVal.toFixed(0)}`
                                      : ''}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const furn = activeSelection.furniture;
                  const furnGroup = furn.groupId
                    ? model.furnitureGroups.find((g) => g.id === furn.groupId)
                    : undefined;
                  const groupMembers = furnGroup
                    ? furnGroup.memberIds
                        .map((id) => model.furniture.find((m) => m.id === id))
                        .filter((m): m is MappaFurnitureItem => Boolean(m))
                    : [];
                  const effectiveLink = resolveFurnitureEffectiveLinkedProductId(
                    furn,
                    model.furniture
                  );
                  const effectiveProductId = effectiveLink.productId;
                  const linkedProd = effectiveProductId
                    ? researches.find((r) => r.id === effectiveProductId)
                    : undefined;
                  const priceEur = linkedProd?.paidPriceEur ?? linkedProd?.priceEur;
                  const linkTargetId =
                    furnGroup &&
                    (furnGroup.id === 'group_telecamerina' ||
                      furnGroup.id === 'group_febal' ||
                      furnGroup.id === 'group_tende_sole')
                      ? furnGroup.primaryFurnitureId
                      : furnGroup && !furn.linkedProductId
                        ? furnGroup.primaryFurnitureId
                        : furn.id;
                  const extraIdsToClear =
                    furnGroup?.id === 'group_telecamerina'
                      ? [
                          'furn_salone_telecamera',
                          'furn_mat_telecamera',
                          'furn_rob_telecamera',
                          'furn_mau_telecamera',
                        ]
                      : furnGroup?.id === 'group_tende_sole'
                        ? [
                            'furn_tovest_tenda_1',
                            'furn_tovest_tenda_2',
                            'furn_tovest_tenda_3',
                            'furn_tovest_tenda_4',
                          ]
                        : furnGroup?.id === 'group_febal'
                          ? [
                              'furn_salone_madia',
                              'furn_salone_cassettoni',
                              'furn_salone_pensili_tv',
                              'furn_mat_letto',
                              'furn_mat_armadio',
                            ]
                          : furnGroup && linkTargetId === furnGroup.primaryFurnitureId
                            ? ['furn_cuc_paretina']
                            : undefined;
                  const positionSummary =
                    furn.kind === 'desk'
                      ? `Lato ${furn.orientation === 'nord' ? 'Nord' : 'Ovest'}`
                      : furn.kind === 'desk_chair'
                        ? `Davanti scrivania · Lato ${furn.orientation === 'nord' ? 'Nord' : 'Ovest'}`
                        : furn.kind === 'monitor'
                          ? `${furn.id === 'furn_mau_monitor_sx' ? 'Monitor SX' : 'Monitor DX'} · Sopra scrivania`
                          : furn.kind === 'laptop'
                            ? furn.id === 'furn_mau_macbook'
                              ? 'Grigio siderale · Lato sinistro scrivania'
                              : 'Portatile HP chiuso · Sopra scrivania'
                            : furn.kind === 'smartphone'
                              ? 'Arancione cosmico · Lato destro scrivania'
                          : furn.kind === 'sideboard'
                            ? 'Parete Nord-Est'
                        : furn.kind === 'lowboard'
                          ? 'Parete Nord-Ovest'
                          : furn.kind === 'tv_wall_unit'
                            ? 'Sopra TV · Parete Nord-Ovest'
                            : furn.kind === 'security_camera'
                              ? furn.roomId === 'camera_matrimoniale'
                                ? 'Sopra mini-cassettiera sul comò'
                                : furn.roomId === 'camera_roberta'
                                  ? 'Sopra tavolino tortora accanto alla porta'
                                  : furn.roomId === 'camera_maurizio'
                                    ? 'Parete Sud dopo la cyclette · verso la vetrata'
                                    : 'Sopra i due cassettoni bianchi'
                              : furn.kind === 'table_lamp'
                                ? 'Sopra i due cassettoni bianchi · lato sinistro'
                                : furn.kind === 'smart_speaker'
                                  ? 'Sopra i due cassettoni bianchi · vicino alla TV'
                                  : furn.kind === 'tv'
                                ? furn.roomId === 'camera_roberta'
                                  ? 'Sopra mobiletto alto · angolo NO'
                                  : 'Sopra cassettone dx'
                                : furn.kind === 'robot_dock'
                                  ? 'Parete Nord-Est'
                                  : furn.kind === 'wall_shelf_unit'
                                    ? 'Parete Est · Modulo Veneta Cucine'
                                    : furn.kind === 'kitchen_run'
                                      ? 'Parete Est · Veneta Cucine'
                                      : furn.kind === 'induction_hob'
                                        ? 'Incassato su top marmo sotto cappa'
                                        : furn.kind === 'barstools'
                                          ? 'Sotto penisola in noce (×2)'
                                          : furn.kind === 'kitchen_fridge'
                                            ? 'Veneta Cucine · Frigo'
                                            : furn.kind === 'kitchen_oven'
                                              ? 'Colonna centrale Cucina · Forno'
                                              : furn.kind === 'kitchen_microwave'
                                                ? 'Sopra il forno · Microonde'
                                                : furn.kind === 'kitchen_mini_oven'
                                                  ? 'Sul top marmo · sotto Pensile Sud'
                                                  : furn.kind === 'kitchen_pantry'
                                                  ? 'Veneta Cucine · Dispensa'
                                                  : furn.kind === 'wardrobe'
                                                    ? 'Parete Sud · 7 ante tortora'
                                                    : furn.kind === 'dresser'
                                                      ? 'Parete Est · 105cm da Nord · 50cm da cornice'
                                                      : furn.kind === 'dining_table'
                                                        ? 'Salone Est · vicino Vetrata Est'
                                                        : furn.kind === 'dining_chairs'
                                                          ? 'Intorno al tavolo da pranzo (×4)'
                                                          : furn.kind === 'chandelier'
                                                            ? furn.roomId === 'camera_roberta'
                                                              ? 'Soffitto centro Camera Roberta'
                                                              : 'Soffitto Salone · sopra tavolo pranzo'
                                                            : furn.kind === 'statue'
                                                              ? 'Sopra Madia Bianca · Parete Nord-Est'
                                                              : furn.kind === 'sofa'
                                                                ? furn.roomId === 'camera_roberta'
                                                                  ? 'Parete Sud · Camera Roberta'
                                                                  : 'Salone Ovest · davanti Vetrata Ovest'
                                                                : furn.kind === 'rug'
                                                                  ? 'Salone Ovest · a 30cm dai cassettoni TV'
                                                                  : furn.kind === 'piano'
                                                                    ? 'Parete Ripostiglio · zona ingresso'
                                                                    : furn.kind === 'wall_medallion'
                                                                      ? 'Sopra pianoforte · Parete Ripostiglio'
                                                                      : furn.kind === 'bath_vanity'
                                                                        ? furn.roomId === 'bagno_principale'
                                                                          ? 'Parete Sud · Rovere doppio miscelatore'
                                                                          : 'Parete Nord · Bagno Ospiti'
                                                                        : furn.kind === 'bath_mirror'
                                                                          ? furn.roomId === 'bagno_principale'
                                                                            ? 'Sopra lavabo · Parete Sud con LED'
                                                                            : 'Sopra lavabo · Parete Nord'
                                                                          : furn.kind === 'bath_cabinet'
                                                                            ? 'Parete Est · Pensile rovere a giorno'
                                                                            : furn.kind === 'bidet'
                                                                              ? furn.roomId === 'bagno_principale'
                                                                                ? 'Parete Sud · fronte WC'
                                                                                : 'Parete Nord · accanto al mobile'
                                                                              : furn.kind === 'toilet'
                                                                                ? furn.roomId === 'bagno_principale'
                                                                                  ? 'Parete Nord · fronte bidet'
                                                                                  : 'Parete Nord · lato finestra Est'
                                                                                : furn.kind === 'shower_enclosure'
                                                                                  ? furn.roomId === 'bagno_principale'
                                                                                    ? 'Angolo Nord-Ovest · cristallo trasparente'
                                                                                    : 'Angolo Sud-Est · vetro satinato'
                                                                                  : furn.kind === 'washing_machine'
                                                                                    ? 'Nicchia lavanderia Sud-Ovest (base)'
                                                                                    : furn.kind === 'dryer'
                                                                                      ? 'Sopra lavatrice · Nicchia Sud-Ovest'
                                                                                      : furn.kind === 'laundry_cabinet'
                                                                                        ? 'Parete Sud · 75cm aperto + 36.5cm con anta (P 65cm)'
                                                                                        : furn.kind === 'ceiling_light'
                                                                                        ? furn.roomId === 'bagno_principale'
                                                                                          ? 'Soffitto Bagno Principale · centro'
                                                                                          : 'Soffitto Bagno Ospiti · centro'
                                                                                        : furn.kind === 'pc_tower'
                                                                                          ? 'Lato destro scrivania · a pavimento'
                                                                                          : furn.kind === 'wire_rack'
                                                                                            ? 'Angolo Nord-Est · Camera Maurizio'
                                                                                            : furn.kind === 'guitar' || furn.kind === 'ukulele' || furn.kind === 'guitar_amp'
                                                                                              ? 'Parete Est · zona strumenti'
                                                                                              : furn.kind === 'wall_shelves_group'
                                                                                                ? 'Parete Est · mensole nere'
                                                                                                : furn.kind === 'armchair'
                                                                                                  ? 'Angolo Sud-Est · Camera Maurizio'
                                                                                                  : furn.kind === 'folding_chairs'
                                                                                                    ? 'Parete Sud · sedie ripiegate'
                                                                                                    : furn.kind === 'exercise_bike'
                                                                                                      ? 'Davanti parete Sud · cyclette'
                                                                                                      : furn.kind === 'cabinet_tall'
                                                                                                        ? 'Angolo Nord-Ovest · Camera Roberta'
                                                                                                        : furn.kind === 'side_table'
                                                                                                          ? 'Parete Est · accanto porta Roberta'
                                                                                                          : furn.kind === 'printer_stand'
                                                                                                            ? 'Parete Sud · ovest divano'
                                                                                                            : furn.kind === 'printer'
                                                                                                              ? 'Sopra mobiletto bianco · Parete Sud'
                                                                                                            : furn.kind === 'floor_lamp'
                                                                                                              ? 'Angolo Sud-Ovest · accanto tenda'
                                                                                                              : furn.kind === 'curtain' || furn.kind === 'terrace_prop' || furn.kind === 'kitchen_module' || furn.kind === 'storage_prop'
                                                                                                                ? furn.subtitle
                                                                                                                : 'Parete Nord';

                  const editableAxes = getFurnEditableAxes(furn);
                  const totalAxesCount = editableAxes.length;
                  const confirmedAxesCount = getFurnConfirmedAxesCount(furn);
                  return (
                    <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 space-y-1.5 max-h-[min(360px,46vh)] overflow-y-auto">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
                          <h3 className="text-[13px] font-bold text-slate-900 dark:text-stone-100 leading-tight truncate">
                            {furn.id === 'furn_mau_scrivania' ? `${furn.label} 120×60` : furn.label}
                          </h3>
                          <span className="text-[10.5px] text-slate-500 dark:text-stone-400 leading-tight truncate">
                            {furnGroup
                              ? furnGroup.id === 'group_telecamerina'
                                ? `${furn.roomName} · ${positionSummary}`
                                : furnGroup.id === 'group_tende_sole'
                                  ? `${furn.roomName} · ${furn.subtitle}`
                                  : `${furn.roomName} · ${furnGroup.label.replace(/\s*\(×\d+\)\s*$/u, '')}`
                              : `${furn.roomName} · ${positionSummary}`}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-[13px] font-mono font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-none whitespace-nowrap">
                              {formatMappaMeasurement(furn.widthM)} ×{' '}
                              {formatMappaMeasurement(
                                furn.kind === 'curtain' ? furn.heightM : furn.depthM
                              )}
                            </span>
                            <span
                              className={`text-[10px] font-medium tabular-nums leading-none whitespace-nowrap ${
                                confirmedAxesCount === totalAxesCount
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {confirmedAxesCount}/{totalAxesCount}
                            </span>
                          </div>
                          {!readOnly && furn.id === 'furn_mau_scrivania' && (
                            <button
                              type="button"
                              onClick={() =>
                                commitConfig({
                                  ...configRef.current,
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
                          {(furn.kind === 'laundry_cabinet' ||
                            furn.kind === 'washing_machine' ||
                            furn.kind === 'dryer') && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  bagno_ospiti_lavanderia: !prev.bagno_ospiti_lavanderia,
                                }))
                              }
                              title="Apri o chiudi l'anta della struttura lavanderia"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.bagno_ospiti_lavanderia
                                  ? 'Chiudi anta'
                                  : 'Apri anta'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_salone_madia' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  salone_madia_ante: !prev.salone_madia_ante,
                                }))
                              }
                              title="Apri o chiudi le 2 ante push-pull della madia"
                              className="h-7 px-2 rounded-md border border-slate-300 dark:border-white/20 text-[11px] font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3 h-3" />
                              <span>
                                {doorOpenByKey.salone_madia_ante ? 'Chiudi ante' : 'Apri ante'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_salone_cassettoni' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setDoorOpenByKey((prev) => ({
                                    ...prev,
                                    salone_tv_cassetto_sx: !prev.salone_tv_cassetto_sx,
                                  }))
                                }
                                title="Apri o chiudi il cassettone sinistro (medicine e altro)"
                                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <DoorOpen className="w-3.5 h-3.5" />
                                <span>
                                  {doorOpenByKey.salone_tv_cassetto_sx
                                    ? 'Chiudi sx · Medicine'
                                    : 'Apri sx · Medicine'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDoorOpenByKey((prev) => ({
                                    ...prev,
                                    salone_tv_cassetto_dx: !prev.salone_tv_cassetto_dx,
                                  }))
                                }
                                title="Apri o chiudi il cassettone destro (buste e bustine)"
                                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <DoorOpen className="w-3.5 h-3.5" />
                                <span>
                                  {doorOpenByKey.salone_tv_cassetto_dx
                                    ? 'Chiudi dx · Buste'
                                    : 'Apri dx · Buste'}
                                </span>
                              </button>
                            </>
                          )}
                          {furn.id === 'furn_salone_pensili_tv' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setDoorOpenByKey((prev) => ({
                                    ...prev,
                                    salone_tv_pensile_sx: !prev.salone_tv_pensile_sx,
                                  }))
                                }
                                title="Apri o chiudi il pensile sinistro sopra la TV"
                                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <DoorOpen className="w-3.5 h-3.5" />
                                <span>
                                  {doorOpenByKey.salone_tv_pensile_sx
                                    ? 'Chiudi pensile sx'
                                    : 'Apri pensile sx'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDoorOpenByKey((prev) => ({
                                    ...prev,
                                    salone_tv_pensile_dx: !prev.salone_tv_pensile_dx,
                                  }))
                                }
                                title="Apri o chiudi il pensile destro sopra la TV"
                                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <DoorOpen className="w-3.5 h-3.5" />
                                <span>
                                  {doorOpenByKey.salone_tv_pensile_dx
                                    ? 'Chiudi pensile dx'
                                    : 'Apri pensile dx'}
                                </span>
                              </button>
                            </>
                          )}
                          {furn.id === 'furn_mat_armadio' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  matrimoniale_armadio_ante: !prev.matrimoniale_armadio_ante,
                                }))
                              }
                              title="Apri o chiudi le 7 ante dell'armadio"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.matrimoniale_armadio_ante
                                  ? 'Chiudi ante'
                                  : 'Apri ante'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_mat_letto' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  matrimoniale_letto_contenitore:
                                    !prev.matrimoniale_letto_contenitore,
                                }))
                              }
                              title="Solleva o chiudi il contenitore del letto"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.matrimoniale_letto_contenitore
                                  ? 'Chiudi contenitore'
                                  : 'Apri contenitore'}
                              </span>
                            </button>
                          )}
                          {furn.kind === 'nightstand' && (
                            <button
                              type="button"
                              onClick={() => {
                                const key = `comodino_${furn.id}`;
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  [key]: !prev[key],
                                }));
                              }}
                              title="Apri o chiudi i cassetti del comodino"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey[`comodino_${furn.id}`]
                                  ? 'Chiudi cassetti'
                                  : 'Apri cassetti'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_mat_como' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  matrimoniale_como_cassetti: !prev.matrimoniale_como_cassetti,
                                }))
                              }
                              title="Apri o chiudi i 3 cassetti del comò"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.matrimoniale_como_cassetti
                                  ? 'Chiudi cassetti'
                                  : 'Apri cassetti'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_bagno_mobile' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  bagno_principale_mobile: !prev.bagno_principale_mobile,
                                }))
                              }
                              title="Apri o chiudi i cassetti del mobile lavabo"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.bagno_principale_mobile
                                  ? 'Chiudi cassetti'
                                  : 'Apri cassetti'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_ospiti_mobile' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  bagno_ospiti_mobile: !prev.bagno_ospiti_mobile,
                                }))
                              }
                              title="Apri o chiudi i cassetti del mobile lavabo"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.bagno_ospiti_mobile
                                  ? 'Chiudi cassetti'
                                  : 'Apri cassetti'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_salone_pianoforte' && (
                            <button
                              type="button"
                              onClick={() => setPianoOpen((prev) => !prev)}
                              title="Apri o chiudi la tastiera del pianoforte"
                              className="h-8 px-2.5 rounded-lg border border-amber-600/40 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-400/30 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Music className="w-3.5 h-3.5" />
                              <span>{pianoOpen ? 'Chiudi piano' : 'Suona piano'}</span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_forno' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_forno_anta: !prev.cucina_forno_anta,
                                }))
                              }
                              title="Apri o chiudi lo sportello del forno"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_forno_anta ? 'Chiudi forno' : 'Apri forno'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_microonde' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_microonde_anta: !prev.cucina_microonde_anta,
                                }))
                              }
                              title="Apri o chiudi lo sportello del microonde"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_microonde_anta
                                  ? 'Chiudi microonde'
                                  : 'Apri microonde'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_pensile_cappa' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_pensile_cappa: !prev.cucina_pensile_cappa,
                                }))
                              }
                              title="Apri o chiudi il pensile cappa verso l'alto"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_pensile_cappa
                                  ? 'Chiudi pensile'
                                  : 'Apri pensile'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_pensile_sud' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_pensile_sud: !prev.cucina_pensile_sud,
                                }))
                              }
                              title="Apri o chiudi il pensile sud verso l'alto"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_pensile_sud
                                  ? 'Chiudi pensile'
                                  : 'Apri pensile'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_finestra' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_finestra: !prev.cucina_finestra,
                                }))
                              }
                              title="Apri o chiudi la finestra cucina verso l'interno"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_finestra
                                  ? 'Chiudi finestra'
                                  : 'Apri finestra'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_rip_ganci_cappotti' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  ripostiglio_ganci: !prev.ripostiglio_ganci,
                                }))
                              }
                              title="Apri o chiudi i 6 ganci appendiabiti del ripostiglio"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.ripostiglio_ganci
                                  ? 'Chiudi ganci'
                                  : 'Apri ganci'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_mau_scatola_derivazione' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  maurizio_scatola_derivazione:
                                    !prev.maurizio_scatola_derivazione,
                                }))
                              }
                              title="Svita le 4 viti e apri il coperchio della scatola di derivazione"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.maurizio_scatola_derivazione
                                  ? 'Riavvita coperchio'
                                  : 'Svita coperchio'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_rip_pannelli_derivazione' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  ripostiglio_pannelli_derivazione:
                                    !prev.ripostiglio_pannelli_derivazione,
                                }))
                              }
                              title="Svita le viti e apri i pannelli di derivazione del riscaldamento/raffrescamento a pavimento"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.ripostiglio_pannelli_derivazione
                                  ? 'Riavvita pannelli'
                                  : 'Svita pannelli'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_corr_grata_deumidificatore' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  corridoio_grata_deumidificatore:
                                    !prev.corridoio_grata_deumidificatore,
                                }))
                              }
                              title="Apri o chiudi la grata del deumidificatore sulla parete ovest del corridoio"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.corridoio_grata_deumidificatore
                                  ? 'Chiudi grata'
                                  : 'Apri grata'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_forno_cassettone' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_forno_cassettone: !prev.cucina_forno_cassettone,
                                }))
                              }
                              title="Apri o chiudi il cassettone sotto il forno"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_forno_cassettone
                                  ? 'Chiudi cassettone'
                                  : 'Apri cassettone'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_forno_dispensa' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_forno_dispensa: !prev.cucina_forno_dispensa,
                                }))
                              }
                              title="Apri o chiudi l'anta sopra il microonde"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_forno_dispensa ? 'Chiudi anta' : 'Apri anta'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_lavastoviglie' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_lavastoviglie_anta: !prev.cucina_lavastoviglie_anta,
                                }))
                              }
                              title="Apri o chiudi la lavastoviglie"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_lavastoviglie_anta
                                  ? 'Chiudi lavastoviglie'
                                  : 'Apri lavastoviglie'}
                              </span>
                            </button>
                          )}
                          {furn.id === 'furn_cuc_piano_snack' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_penisola_dispensa: !prev.cucina_penisola_dispensa,
                                }))
                              }
                              title="Apri o chiudi l'anta dispensa sotto il piano snack"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {doorOpenByKey.cucina_penisola_dispensa
                                  ? 'Chiudi dispensa'
                                  : 'Apri dispensa'}
                              </span>
                            </button>
                          )}
                          {furn.kind === 'curtain' && (
                            <button
                              type="button"
                              onClick={() =>
                                setCurtainOpenByKey((prev) => ({
                                  ...prev,
                                  [furn.id]: !(prev[furn.id] ?? true),
                                }))
                              }
                              title="Apri o chiudi la tenda lungo il binario"
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              <span>
                                {(curtainOpenByKey[furn.id] ?? true) ? 'Chiudi tenda' : 'Apri tenda'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelection(null)}
                            aria-label="Chiudi selezione arredo"
                            className="w-7 h-7 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-stone-400 dark:hover:bg-white/10 dark:hover:text-white inline-flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {furn.id === 'furn_rip_pannelli_derivazione' &&
                        Boolean(doorOpenByKey.ripostiglio_pannelli_derivazione) && (
                          <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-600 dark:text-stone-300">
                            <span>
                              <strong className="text-amber-700 dark:text-amber-300 font-semibold">
                                Collettore
                              </strong>{' '}
                              · Mandata/ritorno radiante
                            </span>
                            <span>Flussimetri</span>
                            <span>Testine elettrotermiche</span>
                            <span>
                              <strong className="text-red-600 dark:text-red-400 font-semibold">
                                Tubi
                              </strong>{' '}
                              <strong className="text-blue-600 dark:text-blue-400 font-semibold">
                                PEX
                              </strong>
                            </span>
                            <span>Defangatore magnetico</span>
                            <span>Morsettiera zone</span>
                          </div>
                        )}

                      {furn.id === 'furn_corr_grata_deumidificatore' &&
                        Boolean(doorOpenByKey.corridoio_grata_deumidificatore) && (
                          <div className="pt-1.5 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-600 dark:text-stone-300">
                            <span>
                              <strong className="text-sky-700 dark:text-sky-300 font-semibold">
                                Filtro aria
                              </strong>{' '}
                              · Lavabile
                            </span>
                            <span>Batteria alettata</span>
                            <span>Vaschetta e sifone condensa</span>
                            <span>Tubi acqua refrigerata</span>
                            <span>Ventola radiale</span>
                            <span>Centralina UR</span>
                          </div>
                        )}

                      {furn.id === 'furn_cuc_frigo' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_frigo_sup: !prev.cucina_frigo_sup,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_frigo_sup ? 'Chiudi frigo' : 'Apri frigo'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => {
                                const nextOpen = !prev.cucina_frigo_inf;
                                return {
                                  ...prev,
                                  cucina_frigo_inf: nextOpen,
                                  ...(nextOpen
                                    ? {}
                                    : {
                                        cucina_freezer_cassetto_1: false,
                                        cucina_freezer_cassetto_2: false,
                                        cucina_freezer_cassetto_3: false,
                                      }),
                                };
                              })
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_frigo_inf
                                ? 'Chiudi freezer'
                                : 'Apri freezer'}
                            </span>
                          </button>
                          {(
                            [
                              ['cucina_freezer_cassetto_1', 'Cassetto 1 · Carne'],
                              ['cucina_freezer_cassetto_2', 'Cassetto 2 · Pesce'],
                              ['cucina_freezer_cassetto_3', 'Cassetto 3 · Contorni'],
                            ] as const
                          ).map(([key, label]) => {
                            const isOpen = Boolean(doorOpenByKey[key]);
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() =>
                                  setDoorOpenByKey((prev) => {
                                    const nextOpen = !prev[key];
                                    return {
                                      ...prev,
                                      cucina_frigo_inf: nextOpen ? true : prev.cucina_frigo_inf,
                                      [key]: nextOpen,
                                    };
                                  })
                                }
                                className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                                  isOpen
                                    ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200'
                                    : 'border-slate-300 dark:border-white/20 text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10'
                                }`}
                              >
                                <span>{isOpen ? `Chiudi ${label}` : label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {furn.id === 'furn_cuc_dispensa' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_dispensa_sup: !prev.cucina_dispensa_sup,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_dispensa_sup
                                ? 'Chiudi dispensa alta'
                                : 'Apri dispensa alta'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_dispensa_inf: !prev.cucina_dispensa_inf,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_dispensa_inf
                                ? 'Chiudi dispensa bassa'
                                : 'Apri dispensa bassa'}
                            </span>
                          </button>
                        </div>
                      )}

                      {furn.id === 'furn_cuc_cassettoni_induzione' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => {
                                const nextOpen = !prev.cucina_induzione_sup;
                                return {
                                  ...prev,
                                  cucina_induzione_sup: nextOpen,
                                  ...(nextOpen ? {} : { cucina_induzione_posate: false }),
                                };
                              })
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_induzione_sup
                                ? 'Chiudi sopra (posate/tovaglie)'
                                : 'Apri sopra (posate/tovaglie)'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_induzione_sup: true,
                                cucina_induzione_posate: !prev.cucina_induzione_posate,
                              }))
                            }
                            className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                              doorOpenByKey.cucina_induzione_posate
                                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200'
                                : 'border-slate-300 dark:border-white/20 text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10'
                            }`}
                          >
                            <span>
                              {doorOpenByKey.cucina_induzione_posate
                                ? 'Arretra posate (tovaglie)'
                                : 'Avanza cassettino posate'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_induzione_inf: !prev.cucina_induzione_inf,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_induzione_inf
                                ? 'Chiudi sotto (pentole)'
                                : 'Apri sotto (pentole)'}
                            </span>
                          </button>
                        </div>
                      )}

                      {furn.id === 'furn_cuc_cassettoni_sud' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_sud_cassetto_sup: !prev.cucina_sud_cassetto_sup,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_sud_cassetto_sup
                                ? 'Chiudi sopra (barattoli)'
                                : 'Apri sopra (barattoli)'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_sud_cassetto_inf: !prev.cucina_sud_cassetto_inf,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_sud_cassetto_inf
                                ? 'Chiudi sotto (carta forno/alluminio)'
                                : 'Apri sotto (carta forno/alluminio)'}
                            </span>
                          </button>
                        </div>
                      )}

                      {furn.id === 'furn_cuc_cassettone_40' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_cassettone_40: !prev.cucina_cassettone_40,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_cassettone_40
                                ? 'Chiudi cassettone (olio/patate)'
                                : 'Apri cassettone (olio/patate)'}
                            </span>
                          </button>
                        </div>
                      )}

                      {furn.id === 'furn_cuc_cassettoni_lavello' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_lavello_sup: !prev.cucina_lavello_sup,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_lavello_sup
                                ? 'Chiudi sopra (pastiglie)'
                                : 'Apri sopra (pastiglie)'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDoorOpenByKey((prev) => ({
                                ...prev,
                                cucina_lavello_inf: !prev.cucina_lavello_inf,
                              }))
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            <span>
                              {doorOpenByKey.cucina_lavello_inf
                                ? 'Chiudi sotto (3 bidoni)'
                                : 'Apri sotto (3 bidoni)'}
                            </span>
                          </button>
                        </div>
                      )}

                      {(() => {
                        const isEditorHere =
                          editingFurnAxis?.furnId === furn.id &&
                          editingFurnAxis.source === 'bottom';
                        return (
                          <div className="pt-1 border-t border-slate-200/80 dark:border-white/10">
                            <div
                              className={`grid gap-1.5 ${
                                editableAxes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                              }`}
                            >
                              {editableAxes.map((axis) => {
                                const isConfirmed = Boolean(furn.confirmedAxes?.[axis]);
                                const isAxisLocked = isFurnAxisLockedByDb(furn, axis);
                                const isEditingThis =
                                  !readOnly &&
                                  !isAxisLocked &&
                                  isEditorHere &&
                                  editingFurnAxis?.axis === axis;
                                if (isEditingThis) {
                                  return (
                                    <div
                                      key={axis}
                                      className="min-w-0 px-2 py-1 rounded-md border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex items-center justify-between gap-1"
                                    >
                                      <span className="flex items-center gap-1 min-w-0">
                                        {isConfirmed ? (
                                          <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                          <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                        )}
                                        <span className="text-[10.5px] font-medium truncate text-indigo-700 dark:text-indigo-300">
                                          {getFurnAxisLabel(axis)}
                                        </span>
                                      </span>
                                      <div className="flex items-baseline justify-end gap-0.5 shrink-0">
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={furnAxisDraft}
                                          data-allow-native-undo="true"
                                          autoFocus
                                          aria-label={`${getFurnAxisLabel(axis)} in cm`}
                                          onFocus={(e) => e.currentTarget.select()}
                                          onChange={(e) => setFurnAxisDraft(e.target.value)}
                                          onBlur={() =>
                                            commitInlineAxisBlur(
                                              furn,
                                              axis,
                                              'bottom',
                                              furnAxisDraft
                                            )
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              const changed = isFurnAxisDraftChanged(
                                                furn,
                                                axis,
                                                furnAxisDraft
                                              );
                                              if (isConfirmed && !changed) {
                                                setEditingFurnAxis(null);
                                                return;
                                              }
                                              saveAndConfirmFurnAxis(furn, axis, furnAxisDraft);
                                            } else if (e.key === 'Escape') {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              setEditingFurnAxis(null);
                                            }
                                          }}
                                          className="w-14 sm:w-12 bg-transparent text-right text-xs font-mono font-bold tabular-nums tracking-tight leading-none text-slate-900 dark:text-white focus:outline-none"
                                        />
                                        <span className="text-[10px] font-mono text-slate-400 dark:text-stone-500 leading-none">
                                          cm
                                        </span>
                                      </div>
                                    </div>
                                  );
                                }
                                return (
                                  <button
                                    key={axis}
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => openFurnAxisEditor(furn, axis, 'bottom')}
                                    title={
                                      readOnly
                                        ? undefined
                                        : isAxisLocked
                                          ? `${getFurnAxisLabel(axis)} confermata · clicca per sbloccare e modificare`
                                          : isConfirmed
                                            ? `${getFurnAxisLabel(axis)} in bozza · clicca per modificare`
                                            : `${getFurnAxisLabel(axis)} da misurare/confermare · clicca per inserire`
                                    }
                                    className={`group min-w-0 px-2 py-1 rounded-md border text-left transition-all flex items-center justify-between gap-1 ${
                                      readOnly
                                        ? 'cursor-default'
                                        : isAxisLocked
                                          ? 'cursor-pointer'
                                          : 'cursor-text'
                                    } ${
                                      isConfirmed
                                        ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 text-slate-900 dark:text-stone-100 hover:border-emerald-400/80 dark:hover:border-emerald-400/50'
                                        : 'border-amber-200/90 dark:border-amber-500/30 bg-amber-50/45 dark:bg-amber-950/20 text-slate-900 dark:text-stone-100 hover:border-amber-400/80 dark:hover:border-amber-400/50'
                                    }`}
                                  >
                                    <span className="flex items-center gap-1 min-w-0">
                                      {isConfirmed ? (
                                        <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                      )}
                                      <span
                                        className={`text-[10.5px] font-medium truncate ${
                                          isConfirmed
                                            ? 'text-emerald-700 dark:text-emerald-300'
                                            : 'text-amber-700 dark:text-amber-300'
                                        }`}
                                      >
                                        {getFurnAxisLabel(axis)}
                                      </span>
                                    </span>

                                    <span className="text-xs font-mono font-bold tabular-nums tracking-tight leading-none whitespace-nowrap shrink-0">
                                      {formatMappaMeasurement(getFurnAxisValueM(furn, axis))}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {furnGroup && groupMembers.length > 0 && (
                        <MappaGroupSwitcher
                          group={furnGroup}
                          members={groupMembers}
                          activeFurnitureId={furn.id}
                          onSelect={(member) =>
                            setSelection({ kind: 'furniture', furniture: member })
                          }
                        />
                      )}

                      {!activeCompositeSegment && (
                        <div className="pt-1 border-t border-slate-200/80 dark:border-white/10 space-y-1">
                          {!effectiveProductId && (
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                                <Link2 className="w-3 h-3 text-indigo-500" />
                                <span>
                                  {furnGroup
                                    ? `Collegamento Prodotti · ${furnGroup.label.replace(/\s*\(×\d+\)\s*$/u, '')}`
                                    : 'Collegamento Prodotti'}
                                </span>
                              </div>
                              {!readOnly && purchasedResearchesCount > 0 && (
                                <div className="relative flex-1 max-w-[220px] min-w-[140px]">
                                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={productSearch}
                                    data-allow-native-undo="true"
                                    onChange={(e) => setProductSearch(e.target.value)}
                                    placeholder="Filtra prodotti..."
                                    className="w-full h-6 pl-6 pr-2 rounded-md border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-stone-950 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {effectiveProductId ? (
                            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-md border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-950/30">
                              <div className="flex items-center gap-2 min-w-0">
                                {linkedProd?.imageUrl && (
                                  <img
                                    src={linkedProd.imageUrl}
                                    alt={linkedProd.title}
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                    className="w-7 h-7 rounded object-cover bg-white shrink-0 border border-slate-200 dark:border-white/10"
                                  />
                                )}
                                <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5">
                                  <span className="text-[11.5px] font-bold text-slate-900 dark:text-white truncate">
                                    {linkedProd ? linkedProd.title : 'Prodotto collegato non trovato'}
                                  </span>
                                  <span className="text-[10.5px] text-slate-600 dark:text-stone-300 font-mono tabular-nums truncate">
                                    {linkedProd
                                      ? [
                                          linkedProd.store || linkedProd.brand,
                                          typeof priceEur === 'number'
                                            ? `€ ${priceEur.toFixed(2).replace('.', ',')}`
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ') || 'Salvato in Prodotti'
                                      : `ID: ${effectiveProductId}`}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {!readOnly && (hasUnsavedChanges || isSavingDb) && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveToDb()}
                                    disabled={isSavingDb}
                                    className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Save className="w-3 h-3" />
                                    <span>{isSavingDb ? 'Salvo...' : 'Salva'}</span>
                                  </button>
                                )}
                                {linkedProd && onOpenProductResearch && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenProductResearch(linkedProd.id)}
                                    className="h-6 px-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <span>Prodotti</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </button>
                                )}
                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      commitFurnitureLink(linkTargetId, undefined, extraIdsToClear)
                                    }
                                    title="Rimuovi collegamento"
                                    className="h-6 px-1.5 rounded border border-slate-300 dark:border-white/20 text-slate-600 hover:text-rose-600 dark:text-stone-300 dark:hover:text-rose-400 text-[11px] inline-flex items-center gap-1"
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : readOnly ? (
                            <div className="text-xs text-slate-500 dark:text-stone-400">
                              Nessun prodotto collegato a questo arredo.
                            </div>
                          ) : researches.length === 0 ? (
                            <div className="text-xs text-slate-500 dark:text-stone-400">
                              Nessun prodotto presente nella sezione Prodotti.
                            </div>
                          ) : purchasedResearchesCount === 0 ? (
                            <div className="text-xs text-slate-500 dark:text-stone-400">
                              Nessun prodotto acquistato disponibile nella sezione Prodotti.
                            </div>
                          ) : sortedFilteredResearches.length === 0 ? (
                            <div className="text-xs text-slate-500 dark:text-stone-400">
                              {productSearch.trim()
                                ? 'Nessun prodotto acquistato disponibile corrisponde al filtro.'
                                : 'Tutti i prodotti acquistati risultano già collegati nella mappa 3D.'}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                              {sortedFilteredResearches.slice(0, 24).map((prod) => {
                                const pVal = prod.paidPriceEur ?? prod.priceEur;
                                return (
                                  <button
                                    key={prod.id}
                                    type="button"
                                    onClick={() => commitFurnitureLink(linkTargetId, prod.id)}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 text-left shrink-0 max-w-[200px] transition-colors"
                                  >
                                    <div className="text-xs font-semibold truncate">
                                      {prod.title}
                                    </div>
                                    <div className="text-[10px] font-mono tabular-nums truncate text-slate-500 dark:text-stone-400">
                                      {prod.store || prod.category}
                                      {typeof pVal === 'number'
                                        ? ` · € ${pVal.toFixed(0)}`
                                        : ''}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          </div>
          );
        })()}
      </div>

      {/* Right: Vertical Room Accordion Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'flex' : 'flex lg:hidden'
        } w-full lg:w-[376px] xl:w-[408px] shrink-0 lg:h-full flex-col rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-stone-900 overflow-hidden`}
      >
        {/* Sticky Panel Header */}
        <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-stone-950/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                  Stanze e misure
                </h2>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums mt-0.5">
                {model.rooms.length} stanze · {houseTotals.areaSqm.toFixed(1).replace('.', ',')} m²
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 text-right">
              <div
                title="Prodotti: misure confermate · collegati"
                className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-white/75 dark:bg-white/[0.05] ring-1 ring-inset ring-slate-200/80 dark:ring-white/10"
              >
                <div>
                  <div className="text-xs font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-stone-100">
                    {furnitureMeasureTotals.confirmedItems}/{furnitureMeasureTotals.totalItems}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-500 dark:text-stone-400">
                    misure
                  </div>
                </div>
                <span className="w-px h-5 bg-slate-200/90 dark:bg-white/10 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-stone-100">
                    {furnitureTotals.linked}/{furnitureTotals.total}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-500 dark:text-stone-400">
                    collegati
                  </div>
                </div>
              </div>
              <div
                title="Struttura: tratti · pareti confermate"
                className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-white/75 dark:bg-white/[0.05] ring-1 ring-inset ring-slate-200/80 dark:ring-white/10"
              >
                <div>
                  <div className="text-xs font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-stone-100">
                    {segmentTotals.confirmed}/{segmentTotals.total}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-500 dark:text-stone-400">
                    tratti
                  </div>
                </div>
                <span className="w-px h-5 bg-slate-200/90 dark:bg-white/10 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-stone-100">
                    {houseTotals.confirmed}/{houseTotals.total}
                  </div>
                  <div className="text-[10px] leading-tight text-slate-500 dark:text-stone-400">
                    pareti
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Global Confirmation Bar */}
          <div className="h-1 w-full bg-slate-200 dark:bg-white/10 overflow-hidden rounded-xs">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-200"
              style={{
                width: `${houseTotals.total > 0 ? Math.round((houseTotals.confirmed / houseTotals.total) * 100) : 0}%`,
              }}
            />
          </div>

          {/* DB Save / Undo / Restore Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
            <div className="text-[11px] font-medium text-slate-600 dark:text-stone-300 truncate inline-flex items-center gap-1.5">
              {readOnly ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400 shrink-0" />
                  <span>Modalità sola lettura</span>
                </>
              ) : (
                <>
                  {justSavedDb && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>
                    {justSavedDb
                      ? 'Salvata su DB'
                      : hasUnsavedChanges
                        ? 'Modifiche in bozza'
                        : 'Allineata al DB'}
                  </span>
                </>
              )}
            </div>

            {!readOnly && (hasUnsavedChanges || isSavingDb) && (
              <div className="flex items-center gap-1 shrink-0">
                {hasUnsavedChanges && (
                  <button
                    type="button"
                    onClick={handleRestoreSavedDb}
                    title="Ripristina misure salvate su DB"
                    className="h-6 px-2 rounded border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Ripristina</span>
                  </button>
                )}

                {(hasUnsavedChanges || isSavingDb) && (
                  <button
                    type="button"
                    onClick={() => void handleSaveToDb()}
                    disabled={isSavingDb}
                    className="h-6 px-2.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Save className="w-3 h-3" />
                    <span>{isSavingDb ? 'Salvo...' : 'Salva'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {saveError && (
            <div className="px-2.5 py-1.5 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 text-[11px] font-medium text-rose-700 dark:text-rose-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="min-w-0 break-words">{saveError}</span>
            </div>
          )}
        </div>

        {/* Scrollable Vertical Room Accordions */}
        <div
          ref={accordionScrollRef}
          className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200/80 dark:divide-white/10"
        >
          {model.rooms.map((rm) => {
            const isExpanded = Boolean(expandedRooms[rm.id]);
            const summary = roomSummaries[rm.id];
            const isAllConfirmed = summary.totalCount > 0 && summary.unconfirmedCount === 0;
            const isPartialConfirmed = summary.confirmedCount > 0 && summary.unconfirmedCount > 0;
            const pct =
              summary.totalCount > 0
                ? Math.round((summary.confirmedCount / summary.totalCount) * 100)
                : 0;
            const roomFurn = model.furniture.filter(
              (f) => f.roomId === rm.id && f.id !== 'furn_cuc_finestra'
            );
            const roomProd = roomProductStats[rm.id];
            const roomFurnMeasures = roomFurnMeasureStats[rm.id];
            const roomSegs = roomSegmentStats[rm.id];
            const roomComposites = model.compositeWalls
              .filter((c) => c.roomId === rm.id)
              .sort((a, b) => {
                const aPend = a.segments.some((s) => !s.isExact) ? 0 : 1;
                const bPend = b.segments.some((s) => !s.isExact) ? 0 : 1;
                return aPend - bPend;
              });
            const isAllProdLinked = roomProd.total > 0 && roomProd.linked === roomProd.total;
            const isPartialProdLinked = roomProd.linked > 0 && roomProd.linked < roomProd.total;
            const isAllFurnMeasured =
              roomFurnMeasures.totalItems > 0 &&
              roomFurnMeasures.confirmedItems === roomFurnMeasures.totalItems;
            const isPartialFurnMeasured =
              roomFurnMeasures.confirmedItems > 0 &&
              roomFurnMeasures.confirmedItems < roomFurnMeasures.totalItems;
            const isAllSegsConfirmed = roomSegs.total > 0 && roomSegs.confirmed === roomSegs.total;
            const isPartialSegsConfirmed =
              roomSegs.confirmed > 0 && roomSegs.confirmed < roomSegs.total;

            return (
              <section key={rm.id} data-room-section={rm.id} aria-labelledby={`room-acc-${rm.id}`}>
                {/* Room Accordion Header */}
                <div
                  className={`transition-colors ${
                    isExpanded
                      ? 'bg-indigo-50/45 dark:bg-indigo-950/20'
                      : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 px-2.5 py-2">
                    <button
                      id={`room-acc-${rm.id}`}
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleRoomAccordion(rm.id)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left py-0.5 px-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                          {rm.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums truncate">
                          {rm.areaSqm.toFixed(1).replace('.', ',')} m²
                        </div>
                      </div>
                    </button>

                    <div className="text-right shrink-0 flex items-center gap-1">
                      {(roomFurnMeasures.totalItems > 0 || roomProd.total > 0) && (
                        <div className="inline-flex items-center gap-1 px-1 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/[0.06] ring-1 ring-inset ring-slate-200/75 dark:ring-white/10">
                          {roomFurnMeasures.totalItems > 0 && (
                            <span
                              title={`${roomFurnMeasures.confirmedItems} prodotti con misure confermate su ${roomFurnMeasures.totalItems}`}
                              className={`inline-flex items-center gap-0.5 text-[11px] leading-none font-mono font-semibold tabular-nums ${
                                isAllFurnMeasured
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isPartialFurnMeasured
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-400 dark:text-stone-500'
                              }`}
                            >
                              <Sofa className="w-3 h-3 shrink-0" />
                              <span>
                                {roomFurnMeasures.confirmedItems}/{roomFurnMeasures.totalItems}
                              </span>
                            </span>
                          )}
                          {roomProd.total > 0 && (
                            <span
                              title={`${roomProd.linked} prodotti collegati su ${roomProd.total}`}
                              className={`inline-flex items-center gap-0.5 text-[11px] leading-none font-mono font-semibold tabular-nums ${
                                isAllProdLinked
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isPartialProdLinked
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-400 dark:text-stone-500'
                              }`}
                            >
                              <Link2 className="w-3 h-3 shrink-0" />
                              <span>
                                {roomProd.linked}/{roomProd.total}
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                      <div className="inline-flex items-center gap-1 px-1 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/[0.06] ring-1 ring-inset ring-slate-200/75 dark:ring-white/10">
                        {roomSegs.total > 0 && (
                          <span
                            title={`${roomSegs.confirmed} segmenti confermati su ${roomSegs.total}`}
                            className={`inline-flex items-center gap-0.5 text-[11px] leading-none font-mono font-semibold tabular-nums ${
                              isAllSegsConfirmed
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isPartialSegsConfirmed
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-slate-400 dark:text-stone-500'
                            }`}
                          >
                            <Layers className="w-3 h-3 shrink-0" />
                            <span>
                              {roomSegs.confirmed}/{roomSegs.total}
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            rm.id === 'camera_maurizio'
                              ? triggerPreset({ type: 'maurizio' })
                              : focusRoom(rm.id)
                          }
                          title={`${summary.confirmedCount} pareti confermate su ${summary.totalCount} · Clicca per inquadrare ${rm.name} nel 3D`}
                          aria-label={`Inquadra ${rm.name} nel 3D (${summary.confirmedCount} pareti confermate su ${summary.totalCount})`}
                          className={`inline-flex items-center gap-0.5 -my-0.5 py-0.5 -mr-1 pr-1 pl-0.5 rounded-r-md text-[11px] leading-none font-mono font-semibold tabular-nums transition-colors cursor-pointer hover:bg-white hover:text-indigo-600 dark:hover:bg-white/10 dark:hover:text-indigo-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                            isAllConfirmed
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isPartialConfirmed
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400 dark:text-stone-500'
                          }`}
                        >
                          <Ruler className="w-3 h-3 shrink-0" />
                          <span>
                            {summary.confirmedCount}/{summary.totalCount}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Thin Progress Track */}
                  <div className="h-[2px] w-full bg-slate-100 dark:bg-white/[0.06]">
                    <div
                      className={`h-full transition-all duration-200 ${
                        isAllConfirmed
                          ? 'bg-emerald-500'
                          : isPartialConfirmed
                            ? 'bg-indigo-500'
                            : 'bg-transparent'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Expanded Room Content: Arredi + Measures List + Section Door Controls */}
                {isExpanded && (
                  <div className="bg-slate-50/70 dark:bg-stone-950/50 py-2.5 space-y-2.5 border-t border-slate-200/70 dark:border-white/10">

                    {/* Room Furniture Measures & Product Link Checklist */}
                    {roomFurn.length > 0 && (() => {
                      const roomGroups = model.furnitureGroups.filter(
                        (g) =>
                          g.memberIds.filter((id) => roomFurn.some((f) => f.id === id)).length > 1
                      );
                      const groupedMemberIds = new Set(roomGroups.flatMap((g) => g.memberIds));
                      const standaloneFurn = [...roomFurn.filter((f) => !groupedMemberIds.has(f.id))].sort(
                        (a, b) => {
                          const aFull =
                            getFurnConfirmedAxesCount(a) === getFurnEditableAxes(a).length ? 1 : 0;
                          const bFull =
                            getFurnConfirmedAxesCount(b) === getFurnEditableAxes(b).length ? 1 : 0;
                          if (aFull !== bFull) return aFull - bFull;
                          return getFurnConfirmedAxesCount(b) - getFurnConfirmedAxesCount(a);
                        }
                      );
                      const selectFurnitureInRoom = (target: MappaFurnitureItem) => {
                        setShowFurniture(true);
                        if (target.kind === 'washing_machine' || target.kind === 'dryer') {
                          setDoorOpenByKey((prev) => ({
                            ...prev,
                            bagno_ospiti_lavanderia: true,
                          }));
                        }
                        setSelection({ kind: 'furniture', furniture: target });
                      };

                      const renderSidebarFurnitureRow = (
                        furn: MappaFurnitureItem,
                        displayLabel?: string,
                        compactPadding = false
                      ) => {
                        const rowEditableAxes = getFurnEditableAxes(furn);
                        const rowTotalAxes = rowEditableAxes.length;
                        const confirmedCount = getFurnConfirmedAxesCount(furn);
                        const isFullyConfirmed = confirmedCount === rowTotalAxes;
                        const isFurnLinked = Boolean(
                          resolveFurnitureEffectiveLinkedProductId(furn, model.furniture).productId
                        );
                        const isSelected = activeSelectionId === furn.id;
                        const isEditingThisItem =
                          editingFurnAxis?.furnId === furn.id &&
                          editingFurnAxis.source === 'sidebar';
                        const rowTitle =
                          displayLabel ??
                          (furn.kind === 'desk' ? `${furn.label} 120×60` : furn.label);

                        return (
                          <div
                            key={furn.id}
                            data-measure-row={furn.id}
                            className={`${compactPadding ? 'px-2 py-1.5' : 'px-3 py-2'} space-y-1.5 transition-colors ${
                              isSelected
                                ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-1 ring-inset ring-indigo-500/45'
                                : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.025]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => selectFurnitureInRoom(furn)}
                                className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
                              >
                                {isFullyConfirmed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                ) : (
                                  <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                )}
                                <span className="text-xs font-semibold text-slate-800 dark:text-stone-100 truncate">
                                  {rowTitle}
                                </span>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {isFurnLinked && (
                                  <span
                                    title="Prodotto collegato"
                                    className="inline-flex items-center justify-center w-4 h-4 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300"
                                  >
                                    <Link2 className="w-2.5 h-2.5" />
                                  </span>
                                )}
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                                    isFullyConfirmed
                                      ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : confirmedCount > 0
                                        ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-stone-400'
                                  }`}
                                >
                                  {confirmedCount}/{rowTotalAxes}
                                </span>
                              </div>
                            </div>

                            <div
                              className={`grid gap-1.5 ${
                                rowEditableAxes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                              }`}
                            >
                              {rowEditableAxes.map((axis) => {
                                const isAxisOk = Boolean(furn.confirmedAxes?.[axis]);
                                const isAxisLocked = isFurnAxisLockedByDb(furn, axis);
                                const isEditingAxis =
                                  !readOnly &&
                                  !isAxisLocked &&
                                  isEditingThisItem &&
                                  editingFurnAxis?.axis === axis;
                                if (isEditingAxis) {
                                  return (
                                    <div
                                      key={axis}
                                      className="min-w-0 px-2 py-1 rounded-md border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20 flex flex-col gap-0.5"
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="text-[9.5px] font-semibold tracking-tight truncate text-indigo-700 dark:text-indigo-300">
                                          {getFurnAxisLabel(axis)}
                                        </span>
                                        {isAxisOk ? (
                                          <Check className="w-2.5 h-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                          <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                        )}
                                      </div>
                                      <div className="flex items-baseline gap-0.5">
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={furnAxisDraft}
                                          data-allow-native-undo="true"
                                          autoFocus
                                          aria-label={`${getFurnAxisLabel(axis)} in cm`}
                                          onFocus={(e) => e.currentTarget.select()}
                                          onChange={(e) => setFurnAxisDraft(e.target.value)}
                                          onBlur={() =>
                                            commitInlineAxisBlur(
                                              furn,
                                              axis,
                                              'sidebar',
                                              furnAxisDraft
                                            )
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              const changed = isFurnAxisDraftChanged(
                                                furn,
                                                axis,
                                                furnAxisDraft
                                              );
                                              if (isAxisOk && !changed) {
                                                setEditingFurnAxis(null);
                                                return;
                                              }
                                              saveAndConfirmFurnAxis(furn, axis, furnAxisDraft);
                                            } else if (e.key === 'Escape') {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              setEditingFurnAxis(null);
                                            }
                                          }}
                                          className="w-full min-w-0 bg-transparent text-[11px] font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-white focus:outline-none"
                                        />
                                        <span className="text-[9.5px] font-mono text-slate-400 dark:text-stone-500 shrink-0 leading-tight">
                                          cm
                                        </span>
                                      </div>
                                    </div>
                                  );
                                }
                                return (
                                  <button
                                    key={axis}
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => openFurnAxisEditor(furn, axis, 'sidebar')}
                                    title={
                                      readOnly
                                        ? undefined
                                        : isAxisLocked
                                          ? `${getFurnAxisLabel(axis)} confermata · clicca per sbloccare e modificare`
                                          : isAxisOk
                                            ? `${getFurnAxisLabel(axis)} in bozza · clicca per modificare`
                                            : `${getFurnAxisLabel(axis)} mai misurata / da confermare · clicca per inserire`
                                    }
                                    className={`min-w-0 px-2 py-1 rounded-md border text-left transition-all flex flex-col gap-0.5 ${
                                      readOnly
                                        ? 'cursor-default'
                                        : isAxisLocked
                                          ? 'cursor-pointer'
                                          : 'cursor-text'
                                    } ${
                                      isAxisOk
                                        ? 'border-emerald-200 dark:border-emerald-500/35 bg-gradient-to-b from-emerald-50/85 to-emerald-50/30 dark:from-emerald-950/35 dark:to-emerald-950/15 text-emerald-950 dark:text-emerald-100 hover:border-emerald-400 dark:hover:border-emerald-400/55'
                                        : 'border-amber-200/90 dark:border-amber-500/30 bg-gradient-to-b from-amber-50/75 to-white dark:from-amber-950/25 dark:to-stone-900/65 text-slate-900 dark:text-stone-100 hover:border-amber-400 dark:hover:border-amber-400/55'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span
                                        className={`text-[9.5px] font-semibold tracking-tight truncate ${
                                          isAxisOk
                                            ? 'text-emerald-700 dark:text-emerald-300'
                                            : 'text-amber-700 dark:text-amber-300'
                                        }`}
                                      >
                                        {getFurnAxisLabel(axis)}
                                      </span>
                                      {isAxisOk ? (
                                        <Check className="w-2.5 h-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                      )}
                                    </div>
                                    <span className="text-[11px] font-mono font-bold tabular-nums leading-tight truncate">
                                      {formatMappaMeasurement(getFurnAxisValueM(furn, axis))}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      };

                      const isFurnSectionOpen = expandedFurnSections[rm.id] ?? true;

                      return (
                        <div>
                          <button
                            type="button"
                            aria-expanded={isFurnSectionOpen}
                            onClick={() =>
                              setExpandedFurnSections((prev) => ({
                                ...prev,
                                [rm.id]: !(prev[rm.id] ?? true),
                              }))
                            }
                            className={`w-full px-3 py-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100/70 dark:hover:bg-white/[0.04] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                              isFurnSectionOpen ? 'mb-1' : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1 min-w-0">
                              {isFurnSectionOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">Arredi e misure</span>
                            </span>
                            <span className="font-mono tabular-nums normal-case shrink-0">
                              {roomFurnMeasures.confirmedItems}/{roomFurnMeasures.totalItems}{' '}
                              confermati
                            </span>
                          </button>

                          {isFurnSectionOpen && (
                          <div className="space-y-1.5">
                          {roomGroups.map((grp) => {
                            const members = grp.memberIds
                              .map((id) => roomFurn.find((f) => f.id === id))
                              .filter((f): f is MappaFurnitureItem => Boolean(f));
                            const primaryMember =
                              members.find((m) => m.id === grp.primaryFurnitureId) ?? members[0];
                            if (!primaryMember) return null;
                            const isGroupSelected = members.some(
                              (m) => m.id === activeSelectionId
                            );
                            const isGroupLinked = Boolean(
                              resolveFurnitureEffectiveLinkedProductId(
                                primaryMember,
                                model.furniture
                              ).productId
                            );
                            const grpConfirmedMembers = members.filter(
                              (m) => getFurnConfirmedAxesCount(m) === getFurnEditableAxes(m).length
                            ).length;

                            return (
                              <div
                                key={grp.id}
                                className={`mx-2.5 rounded-lg border overflow-hidden transition-colors ${
                                  isGroupSelected
                                    ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-500/45 dark:bg-indigo-950/25'
                                    : 'border-slate-200 dark:border-white/12 bg-white dark:bg-stone-900'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => selectFurnitureInRoom(primaryMember)}
                                  className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/60 dark:bg-white/[0.02]"
                                >
                                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                                    {isGroupLinked ? (
                                      <Link2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                    ) : (
                                      <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                    )}
                                    <span className="truncate">{grp.label}</span>
                                  </span>
                                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-stone-400 shrink-0">
                                    {grpConfirmedMembers}/{members.length} OK
                                  </span>
                                </button>

                                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                                  {members.map((member) =>
                                    renderSidebarFurnitureRow(
                                      member,
                                      member.groupRoleLabel ?? member.label,
                                      true
                                    )
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {standaloneFurn.length > 0 && (
                            <div className="bg-white dark:bg-stone-900/90 border-y border-slate-200/80 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/[0.06]">
                              {standaloneFurn.map((furn) => renderSidebarFurnitureRow(furn))}
                            </div>
                          )}
                          </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Composite Wall Segments & Remaining Perimeter Walls/Openings */}
                    {(roomComposites.length > 0 || summary.items.length > 0) && (() => {
                      const isSegsSectionOpen = expandedSegSections[rm.id] ?? true;
                      const sectionConfirmed = roomSegs.confirmed + summary.itemsConfirmedCount;
                      const sectionTotal = roomSegs.total + summary.items.length;
                      return (
                      <div>
                        <button
                          type="button"
                          aria-expanded={isSegsSectionOpen}
                          onClick={() =>
                            setExpandedSegSections((prev) => ({
                              ...prev,
                              [rm.id]: !(prev[rm.id] ?? true),
                            }))
                          }
                          className={`w-full px-3 py-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100/70 dark:hover:bg-white/[0.04] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                            isSegsSectionOpen ? 'mb-1' : ''
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 min-w-0">
                            {isSegsSectionOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate">
                              {roomComposites.length > 0
                                ? 'Tratti e spazi tra arredi'
                                : 'Pareti e aperture'}
                            </span>
                          </span>
                          <span className="font-mono tabular-nums normal-case shrink-0">
                            {sectionConfirmed}/{sectionTotal}{' '}
                            {roomComposites.length > 0 ? 'confermati' : 'confermate'}
                          </span>
                        </button>

                        {isSegsSectionOpen && (
                        <div className="border-y border-slate-200/80 dark:border-white/10 divide-y divide-slate-200/80 dark:divide-white/10 bg-white dark:bg-stone-900/90">
                        {roomComposites.map((cg) => {
                          const visibleCgSegments = shouldShowCompositeSegments(cg)
                            ? getDisplayCompositeEntries(cg, showFurniture).map((e) => e.segment)
                            : [];
                          const countSource =
                            !showFurniture && visibleCgSegments.length > 0
                              ? visibleCgSegments
                              : cg.segments;
                          const cgConfirmed = countSource.filter((s) => s.isExact).length;
                          const cgTotal = countSource.length;
                          const cgAllOk = cgTotal > 0 && cgConfirmed === cgTotal;
                          const isCgActive = activeComposite?.id === cg.id;
                          const isFullWallSelected =
                            activeSelection?.kind === 'composite_wall' &&
                            activeSelection.compositeWall.id === cg.id;

                          return (
                            <div
                              key={cg.id}
                              className={`transition-colors ${
                                isFullWallSelected
                                  ? 'ring-1 ring-inset ring-indigo-500/50 dark:ring-indigo-400/50'
                                  : isCgActive
                                    ? 'ring-1 ring-inset ring-indigo-300/60 dark:ring-indigo-500/35'
                                    : ''
                              }`}
                            >
                              <button
                                type="button"
                                data-composite-header={cg.id}
                                onClick={() =>
                                  setSelection({
                                    kind: 'composite_wall',
                                    compositeWall: cg,
                                    compositeGroupId: cg.id,
                                  })
                                }
                                className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left border-b border-slate-100 dark:border-white/[0.06] transition-colors ${
                                  isFullWallSelected
                                    ? 'bg-indigo-50 dark:bg-indigo-950/55 ring-1 ring-inset ring-indigo-500/50'
                                    : 'bg-slate-50/75 dark:bg-white/[0.025] hover:bg-slate-100/70 dark:hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="text-[11px] font-bold text-slate-800 dark:text-stone-100 truncate">
                                  {formatSimpleWallTitle(cg.title)}
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[11px] font-mono font-bold tabular-nums text-slate-700 dark:text-stone-200">
                                    {formatMappaMeasurement(cg.totalLengthM)}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                                      cgAllOk
                                        ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-amber-100/90 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    }`}
                                  >
                                    {cgAllOk ? `${cgConfirmed}/${cgTotal} OK` : `${cgConfirmed}/${cgTotal}`}
                                  </span>
                                </span>
                              </button>

                              {(() => {
                                if (!shouldShowCompositeSegments(cg)) return null;
                                if (visibleCgSegments.length === 0) return null;
                                return (
                              <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                                {visibleCgSegments.map((seg) => {
                                  const isMergedBare = Boolean(seg.isMergedBareWall);
                                  const isSegConfirmed = Boolean(seg.isExact);
                                  const isUniqueTargetInCg =
                                    cg.segments.filter(
                                      (s) =>
                                        s.targetKind === seg.targetKind &&
                                        s.targetId === seg.targetId &&
                                        !(s.kind === 'opening' && s.id.includes('cornice'))
                                    ).length === 1;
                                  const isSegTargetSelected =
                                    !isFullWallSelected &&
                                    (activeSegmentId
                                      ? activeSegmentId === seg.id
                                      : !isMergedBare &&
                                        isUniqueTargetInCg &&
                                        activeSelectionId === seg.targetId &&
                                        !(seg.kind === 'opening' && seg.id.includes('cornice')));
                                  const kindLabel = isMergedBare
                                    ? 'Tratto libero (arredi nascosti)'
                                    : seg.kind === 'furniture'
                                      ? 'Arredo'
                                      : seg.kind === 'opening'
                                        ? seg.id.includes('cornice_est')
                                          ? 'Cornice esterna'
                                          : seg.id.includes('cornice_int')
                                            ? 'Cornice interna'
                                            : seg.id.includes('cornice_vetro')
                                              ? 'Cornice vetro'
                                              : seg.id.includes('cornice')
                                                ? 'Cornice'
                                                : seg.id.includes('_vetro1') ||
                                                    seg.id.includes('_vetro2')
                                                  ? 'Vetro'
                                                  : 'Apertura'
                                        : 'Tratto muro';

                                  return (
                                    <div
                                      key={seg.id}
                                      data-segment-row={seg.id}
                                      className={`flex items-center justify-between gap-2 px-3 py-1.5 text-xs transition-colors ${
                                        isSegTargetSelected
                                          ? 'bg-indigo-50 dark:bg-indigo-950/55 ring-1 ring-inset ring-indigo-500/60'
                                          : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.025]'
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => handleSelectCompositeSegment(seg, cg.id)}
                                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
                                      >
                                        {isSegConfirmed ? (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        ) : (
                                          <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                        )}
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-medium text-slate-800 dark:text-stone-100 truncate">
                                            {formatSimpleWallTitle(seg.label)}
                                          </div>
                                          <div
                                            className={`text-[10px] truncate ${
                                              isSegConfirmed
                                                ? 'text-slate-500 dark:text-stone-400'
                                                : 'text-amber-700 dark:text-amber-300 font-medium'
                                            }`}
                                          >
                                            {kindLabel} ·{' '}
                                            {isSegConfirmed
                                              ? seg.isBuiltinExact
                                                ? 'Confermato'
                                                : 'Confermato da te'
                                              : 'Da confermare'}
                                          </div>
                                        </div>
                                      </button>
                                      {seg.id === 'seg_terr_casa_nord_caldaia' && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDoorOpenByKey((prev) => ({
                                              ...prev,
                                              terrazza_caldaia_sportelli:
                                                !prev.terrazza_caldaia_sportelli,
                                            }));
                                          }}
                                          title={
                                            doorOpenByKey.terrazza_caldaia_sportelli
                                              ? 'Chiudi gli sportelli del vano caldaia'
                                              : 'Apri gli sportelli del vano caldaia'
                                          }
                                          className="h-6 px-2 rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-stone-900 text-[10px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                        >
                                          <DoorOpen className="w-3 h-3" />
                                          <span>
                                            {doorOpenByKey.terrazza_caldaia_sportelli
                                              ? 'Chiudi'
                                              : 'Apri'}
                                          </span>
                                        </button>
                                      )}
                                      {(seg.id === 'seg_cuc_est_finestra_vetro1' ||
                                        seg.id === 'seg_cuc_est_finestra_vetro2') && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDoorOpenByKey((prev) => ({
                                              ...prev,
                                              cucina_finestra: !prev.cucina_finestra,
                                            }));
                                          }}
                                          title={
                                            doorOpenByKey.cucina_finestra
                                              ? 'Chiudi la finestra cucina'
                                              : "Apri la finestra cucina verso l'interno"
                                          }
                                          className="h-6 px-2 rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-stone-900 text-[10px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                        >
                                          <DoorOpen className="w-3 h-3" />
                                          <span>
                                            {doorOpenByKey.cucina_finestra ? 'Chiudi' : 'Apri'}
                                          </span>
                                        </button>
                                      )}

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {(() => {
                                          const isSegLocked = isSegLockedByDb(seg);
                                          if (isMergedBare) {
                                            return (
                                              <span
                                                className={`text-[11px] font-mono font-bold tabular-nums whitespace-nowrap px-1 py-0.5 ${
                                                  isSegConfirmed
                                                    ? 'text-slate-900 dark:text-white'
                                                    : 'text-amber-700 dark:text-amber-300'
                                                }`}
                                              >
                                                {formatMappaMeasurement(seg.lengthM)}
                                              </span>
                                            );
                                          }
                                          return !readOnly &&
                                            !isSegLocked &&
                                            editingSegmentMeasure?.segId === seg.id &&
                                            editingSegmentMeasure.source === 'sidebar' ? (
                                            <div className="inline-flex items-baseline gap-0.5 px-1.5 py-0.5 rounded border border-indigo-500 bg-white dark:bg-stone-950 ring-2 ring-indigo-500/20">
                                              <input
                                                type="text"
                                                inputMode="decimal"
                                                value={segMeasureDraft}
                                                data-allow-native-undo="true"
                                                autoFocus
                                                aria-label={`${seg.label} in cm`}
                                                onFocus={(e) => e.currentTarget.select()}
                                                onChange={(e) => setSegMeasureDraft(e.target.value)}
                                                onBlur={() =>
                                                  commitSegmentMeasureBlur(
                                                    seg,
                                                    'sidebar',
                                                    segMeasureDraft
                                                  )
                                                }
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    const changed = isSegmentDraftChanged(
                                                      seg,
                                                      segMeasureDraft
                                                    );
                                                    if (isSegConfirmed && !changed) {
                                                      setEditingSegmentMeasure(null);
                                                      return;
                                                    }
                                                    saveSegmentMeasure(seg, segMeasureDraft);
                                                  } else if (e.key === 'Escape') {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setEditingSegmentMeasure(null);
                                                  }
                                                }}
                                                className="w-16 sm:w-12 bg-transparent text-right text-[11px] font-mono font-bold tabular-nums leading-tight text-slate-900 dark:text-white focus:outline-none"
                                              />
                                              <span className="text-[9.5px] font-mono text-slate-400 dark:text-stone-500 leading-tight">
                                                cm
                                              </span>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              disabled={readOnly}
                                              onClick={() =>
                                                openSegmentMeasureEditor(seg, 'sidebar')
                                              }
                                              title={
                                                readOnly
                                                  ? undefined
                                                  : isSegLocked
                                                    ? 'Misura confermata · clicca per sbloccare e modificare'
                                                    : 'Clicca per modificare la misura'
                                              }
                                              className={`text-[11px] font-mono font-bold tabular-nums whitespace-nowrap rounded px-1 py-0.5 transition-colors ${
                                                isSegConfirmed
                                                  ? 'text-slate-900 dark:text-white'
                                                  : 'text-amber-700 dark:text-amber-300'
                                              } ${
                                                readOnly
                                                  ? 'cursor-default'
                                                  : isSegLocked
                                                    ? 'cursor-pointer hover:bg-slate-200/70 dark:hover:bg-white/10'
                                                    : 'cursor-text hover:bg-slate-200/70 dark:hover:bg-white/10'
                                              }`}
                                            >
                                              {formatMappaMeasurement(seg.lengthM)}
                                            </button>
                                          );
                                        })()}

                                        {!readOnly && !isSegConfirmed && !isMergedBare && (
                                          <button
                                            type="button"
                                            onClick={() => toggleSegmentConfirmed(seg)}
                                            title="Conferma questo tratto"
                                            className="h-5 px-1.5 rounded text-[10px] font-semibold whitespace-nowrap border border-amber-300 bg-amber-50 text-amber-800 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-emerald-600 dark:hover:text-white transition-colors"
                                          >
                                            Conferma
                                          </button>
                                        )}
                                        {!readOnly && isSegConfirmed && !seg.isBuiltinExact && !isMergedBare && (
                                          <button
                                            type="button"
                                            onClick={() => requestUnconfirmSegment(seg)}
                                            title="Rimuovi conferma"
                                            aria-label={`Rimuovi conferma ${formatSimpleWallTitle(seg.label)}`}
                                            className="w-5 h-5 rounded inline-flex items-center justify-center border border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:bg-stone-900 dark:text-stone-400 dark:hover:border-amber-500/40 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors shrink-0"
                                          >
                                            <RotateCcw className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                                );
                              })()}
                              {model.wallpapers
                                .filter((wp) => {
                                  if (wp.roomId !== cg.roomId) return false;
                                  return cg.id === 'composite_mat_nord';
                                })
                                .map((wp) => {
                                  const isWpSelected =
                                    activeSelection?.kind === 'wallpaper' &&
                                    activeSelection.wallpaper.id === wp.id;
                                  return (
                                    <button
                                      key={wp.id}
                                      type="button"
                                      data-measure-row={wp.id}
                                      onClick={() =>
                                        setSelection({ kind: 'wallpaper', wallpaper: wp })
                                      }
                                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left border-t transition-colors ${
                                        isWpSelected
                                          ? 'bg-indigo-50 dark:bg-indigo-950/55 border-indigo-400/70 dark:border-indigo-500/45 ring-1 ring-inset ring-indigo-500/50'
                                          : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-500/20 hover:bg-rose-100/60 dark:hover:bg-rose-950/35'
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-2 min-w-0">
                                        <span
                                          className="w-3.5 h-3.5 rounded-sm border border-rose-950/25 dark:border-white/25 shrink-0"
                                          style={{ backgroundColor: '#411519' }}
                                        />
                                        <span className="min-w-0">
                                          <span className="block text-[11px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                                            {wp.label}
                                          </span>
                                          <span className="block text-[10px] text-rose-900/75 dark:text-rose-200/75 truncate">
                                            Rivestimento parete
                                            {wp.linkedProductId ? ' · Collegato' : ' · Da collegare'}
                                          </span>
                                        </span>
                                      </span>
                                      <span className="inline-flex items-center gap-1 shrink-0 text-[10.5px] font-mono font-semibold tabular-nums text-slate-700 dark:text-stone-200">
                                        {wp.linkedProductId && (
                                          <Link2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                        )}
                                        <span>
                                          {formatMappaMeasurement(wp.widthM)} ×{' '}
                                          {formatMappaMeasurement(wp.heightM)}
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          );
                        })}
                        {summary.items.map((item) => {
                          const isSelected =
                            activeSelection?.kind !== 'composite_wall' &&
                            !activeSegmentId &&
                            activeSelectionId === item.id;
                          const isBuiltInLocked =
                            item.isExact && !userConfirmedSet.has(item.id);
                          const selectItem = () => {
                            if (item.kind === 'face') {
                              setSelection({ kind: 'face', face: item.face });
                            } else {
                              setSelection({
                                kind: 'opening',
                                opening: item.opening,
                                focusPart:
                                  item.opening.kind === 'vetrata' ||
                                  item.opening.kind === 'window'
                                    ? 'upper'
                                    : 'leaf',
                              });
                            }
                          };

                          return (
                            <div
                              key={item.id}
                              data-measure-row={item.id}
                              className={`transition-colors ${
                                isSelected
                                  ? 'ring-1 ring-inset ring-indigo-500/50 dark:ring-indigo-400/50'
                                  : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={selectItem}
                                className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left border-b border-slate-100 dark:border-white/[0.06] transition-colors ${
                                  isSelected
                                    ? 'bg-indigo-50 dark:bg-indigo-950/55 ring-1 ring-inset ring-indigo-500/50'
                                    : 'bg-slate-50/75 dark:bg-white/[0.025] hover:bg-slate-100/70 dark:hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="text-[11px] font-bold text-slate-800 dark:text-stone-100 truncate">
                                  {formatSimpleWallTitle(item.label)}
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[11px] font-mono font-bold tabular-nums text-slate-700 dark:text-stone-200">
                                    {formatMappaMeasurement(item.lengthM)}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                                      item.isExact
                                        ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-amber-100/90 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    }`}
                                  >
                                    {item.isExact ? '1/1 OK' : '0/1'}
                                  </span>
                                </span>
                              </button>

                              <div
                                className={`flex items-center justify-between gap-2 px-3 py-1.5 text-xs transition-colors ${
                                  isSelected
                                    ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                                    : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.025]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={selectItem}
                                  className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
                                >
                                  {item.isExact ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  ) : (
                                    <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-medium text-slate-800 dark:text-stone-100 truncate">
                                      {item.label}
                                    </div>
                                    <div
                                      className={`text-[10px] truncate ${
                                        item.isExact
                                          ? 'text-slate-500 dark:text-stone-400'
                                          : 'text-amber-700 dark:text-amber-300 font-medium'
                                      }`}
                                    >
                                      {item.kind === 'opening'
                                        ? `${item.isExact ? 'Confermata' : 'Da confermare'} · Spessore ${formatMappaMeasurement(item.opening.wallThicknessM)}${
                                            item.opening.corniceDepthM
                                              ? ` (con cornici ${formatMappaMeasurement(item.opening.corniceDepthM)})`
                                              : ''
                                          } · Anta ${formatMappaMeasurement(item.opening.leafThicknessM)}`
                                        : item.isExact
                                          ? isBuiltInLocked
                                            ? `Parete · Confermata (fissa) · Sp. ${formatMappaMeasurement(item.face.thicknessM)}`
                                            : `Parete · Confermata · Sp. ${formatMappaMeasurement(item.face.thicknessM)}`
                                          : item.isDeduced
                                            ? `Parete · Da confermare · dedotta ortogonale · Sp. ${formatMappaMeasurement(item.face.thicknessM)}`
                                            : `Parete · Da confermare · stimata · Sp. ${formatMappaMeasurement(item.face.thicknessM)}`}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${
                                      item.isExact
                                        ? 'text-slate-900 dark:text-white'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {formatMappaMeasurement(item.lengthM)}
                                  </span>

                                  {!readOnly && !item.isExact && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFaceConfirmed(item.id)}
                                      title="Conferma questa misura"
                                      className="h-5 px-1.5 rounded text-[10px] font-semibold whitespace-nowrap border border-amber-300 bg-amber-50 text-amber-800 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-emerald-600 dark:hover:text-white transition-colors"
                                    >
                                      Conferma
                                    </button>
                                  )}
                                  {!readOnly &&
                                    item.isExact &&
                                    Boolean(config.confirmedFaceIds?.includes(item.id)) && (
                                      <button
                                        type="button"
                                        onClick={() => requestUnconfirmFace(item.id, item.label)}
                                        title="Rimuovi conferma"
                                        aria-label={`Rimuovi conferma ${item.label}`}
                                        className="w-5 h-5 rounded inline-flex items-center justify-center border border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:bg-stone-900 dark:text-stone-400 dark:hover:border-amber-500/40 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors shrink-0"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                      </button>
                                    )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        </div>
                        )}
                      </div>
                      );
                    })()}

                    {/* Section Door / Vetrata Controls at bottom of section */}
                    {(() => {
                      const roomDoorOpenings = model.openings.filter(
                        (o) => o.roomId === rm.id && o.kind === 'door'
                      );
                      const roomDoorKeys = Array.from(
                        new Set(roomDoorOpenings.map((o) => getMappaPhysicalOpeningKey(o)))
                      );
                      const roomGlazingOpenings = model.openings.filter(
                        (o) =>
                          (o.roomId === rm.id && (o.kind === 'vetrata' || o.kind === 'window')) ||
                          (rm.id === 'terrazza_est' && o.id === 'op_vetrata_salone') ||
                          (rm.id === 'terrazza_ovest' && o.id === 'op_vetrata_salone_ovest')
                      );
                      const roomVetrataKeys = Array.from(
                        new Set(roomGlazingOpenings.map((o) => getMappaPhysicalOpeningKey(o)))
                      );
                      const isWindowOnly =
                        roomGlazingOpenings.length > 0 &&
                        roomGlazingOpenings.every((o) => o.kind === 'window');
                      const hasLaundryAnta = rm.id === 'bagno_ospiti';
                      const isLaundryAntaOpen = Boolean(doorOpenByKey.bagno_ospiti_lavanderia);
                      const hasKitchenWindow = rm.id === 'cucina';
                      const isKitchenWindowOpen = Boolean(doorOpenByKey.cucina_finestra);
                      const roomCurtains = model.furniture.filter(
                        (f) => f.roomId === rm.id && f.kind === 'curtain'
                      );
                      const anyCurtainOpen = roomCurtains.some(
                        (c) => curtainOpenByKey[c.id] ?? true
                      );
                      if (
                        roomDoorKeys.length === 0 &&
                        roomVetrataKeys.length === 0 &&
                        !hasLaundryAnta &&
                        !hasKitchenWindow &&
                        roomCurtains.length === 0
                      ) {
                        return null;
                      }

                      const anyDoorOpen = roomDoorOpenings.some(
                        (o) =>
                          doorOpenByKey[getMappaPhysicalOpeningKey(o)] ?? !(o.defaultClosed ?? false)
                      );
                      const anyVetrataOpen = roomVetrataKeys.some(
                        (k) => vetrataOpenByKey[k] ?? false
                      );
                      const buttonCount =
                        (roomDoorKeys.length > 0 ? 1 : 0) +
                        (roomVetrataKeys.length > 0 ? 1 : 0) +
                        (hasLaundryAnta ? 1 : 0) +
                        (hasKitchenWindow ? 1 : 0) +
                        (roomCurtains.length > 0 ? 1 : 0);

                      return (
                        <div
                          className={`px-3 ${
                            buttonCount > 1 ? 'grid grid-cols-2 gap-2' : 'flex'
                          }`}
                        >
                          {roomDoorKeys.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextOpen = !anyDoorOpen;
                                setDoorOpenByKey((prev) => {
                                  const next = { ...prev };
                                  for (const k of roomDoorKeys) {
                                    next[k] = nextOpen;
                                  }
                                  return next;
                                });
                              }}
                              className="w-full h-8 px-3 rounded-lg border border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-xs font-semibold text-slate-700 dark:text-stone-100 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:border-indigo-500/40 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-2xs"
                            >
                              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {roomDoorKeys.length > 1
                                  ? anyDoorOpen
                                    ? 'Chiudi porte'
                                    : 'Apri porte'
                                  : anyDoorOpen
                                    ? 'Chiudi porta'
                                    : 'Apri porta'}
                              </span>
                            </button>
                          )}

                          {roomVetrataKeys.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextOpen = !anyVetrataOpen;
                                setVetrataOpenByKey((prev) => {
                                  const next = { ...prev };
                                  for (const k of roomVetrataKeys) {
                                    next[k] = nextOpen;
                                  }
                                  return next;
                                });
                              }}
                              className="w-full h-8 px-3 rounded-lg border border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-xs font-semibold text-slate-700 dark:text-stone-100 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:border-indigo-500/40 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-2xs"
                            >
                              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isWindowOnly
                                  ? anyVetrataOpen
                                    ? 'Chiudi finestra'
                                    : 'Apri finestra'
                                  : roomVetrataKeys.length > 1
                                    ? anyVetrataOpen
                                      ? 'Chiudi vetrate'
                                      : 'Apri vetrate'
                                    : anyVetrataOpen
                                      ? 'Chiudi vetrata'
                                      : 'Apri vetrata'}
                              </span>
                            </button>
                          )}

                          {hasLaundryAnta && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  bagno_ospiti_lavanderia: !prev.bagno_ospiti_lavanderia,
                                }))
                              }
                              className="col-span-2 w-full h-8 px-3 rounded-lg border border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-xs font-semibold text-slate-700 dark:text-stone-100 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:border-indigo-500/40 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-2xs"
                            >
                              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isLaundryAntaOpen
                                  ? 'Chiudi anta lavanderia'
                                  : 'Apri anta lavanderia'}
                              </span>
                            </button>
                          )}

                          {hasKitchenWindow && (
                            <button
                              type="button"
                              onClick={() =>
                                setDoorOpenByKey((prev) => ({
                                  ...prev,
                                  cucina_finestra: !prev.cucina_finestra,
                                }))
                              }
                              className="w-full h-8 px-3 rounded-lg border border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-xs font-semibold text-slate-700 dark:text-stone-100 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:border-indigo-500/40 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-2xs"
                            >
                              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isKitchenWindowOpen ? 'Chiudi finestra' : 'Apri finestra'}
                              </span>
                            </button>
                          )}

                          {roomCurtains.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextOpen = !anyCurtainOpen;
                                if (nextOpen && rm.id !== 'terrazza_ovest') setShowFurniture(true);
                                setCurtainOpenByKey((prev) => {
                                  const next = { ...prev };
                                  for (const c of roomCurtains) {
                                    next[c.id] = nextOpen;
                                  }
                                  return next;
                                });
                              }}
                              className={`${
                                buttonCount > 1 && buttonCount % 2 === 1 ? 'col-span-2 ' : ''
                              }w-full h-8 px-3 rounded-lg border border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-xs font-semibold text-slate-700 dark:text-stone-100 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:border-indigo-500/40 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-2xs`}
                            >
                              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {anyCurtainOpen
                                  ? roomCurtains.length > 1
                                    ? rm.id === 'terrazza_ovest'
                                      ? 'Chiudi tutte le tende'
                                      : 'Chiudi tende'
                                    : 'Chiudi tenda'
                                  : roomCurtains.length > 1
                                    ? rm.id === 'terrazza_ovest'
                                      ? 'Apri tutte le tende'
                                      : 'Apri tende'
                                    : 'Apri tenda'}
                              </span>
                            </button>
                          )}

                          {rm.id === 'terrazza_ovest' && roomCurtains.length > 1 && (
                            <div className="col-span-full grid grid-cols-2 gap-1.5 pt-0.5">
                              {roomCurtains.map((c, idx) => {
                                const isOpen = curtainOpenByKey[c.id] ?? true;
                                const shortLabel =
                                  idx === 0
                                    ? 'Tenda 1 · Nord'
                                    : idx === 1
                                      ? 'Tenda 2 · Roberta'
                                      : idx === 2
                                        ? 'Tenda 3 · Salone'
                                        : 'Tenda 4 · Sud-Ovest';
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() =>
                                      setCurtainOpenByKey((prev) => ({
                                        ...prev,
                                        [c.id]: !(prev[c.id] ?? true),
                                      }))
                                    }
                                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-between gap-1.5 whitespace-nowrap transition-colors ${
                                      !isOpen
                                        ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-500/60 dark:bg-indigo-950/50 dark:text-indigo-200'
                                        : 'border-slate-200/90 dark:border-white/15 bg-white dark:bg-stone-800/90 text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/10'
                                    }`}
                                  >
                                    <span className="truncate">{shortLabel}</span>
                                    <span className="text-[10px] font-medium opacity-75">
                                      {isOpen ? 'Su' : 'Giù'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </section>
            );
          })}

          {/* Expandable Ceiling Structure Accordion */}
          <section aria-labelledby="room-acc-global">
            <button
              id="room-acc-global"
              type="button"
              aria-expanded={globalExpanded}
              onClick={() => setGlobalExpanded((v) => !v)}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                globalExpanded
                  ? 'bg-indigo-50/45 dark:bg-indigo-950/20'
                  : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {globalExpanded ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                )}
                <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                    Altezza soffitto casa
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums truncate">
                    H {formatMappaMeasurement(config.ceilingHeightM)} · Tutti gli ambienti
                  </div>
                </div>
              </div>
            </button>

            {globalExpanded && (
              <div className="bg-slate-50/75 dark:bg-stone-950/55 px-3 py-3 space-y-2 border-t border-slate-200/70 dark:border-white/10">
                {GLOBAL_SETTING_KEYS.map((gKey) =>
                  renderParamNumericControl(gKey, 'global', 'Tutti gli ambienti')
                )}
                {!readOnly && hasUnsavedChanges && !isAlreadyDefault && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-900 text-xs font-medium text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Valori di default</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </aside>

      {pendingUnlockMeasure && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setPendingUnlockMeasure(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-measure-dialog-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-stone-900 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="unlock-measure-dialog-title"
                  className="text-sm font-bold text-slate-900 dark:text-stone-100"
                >
                  Misura già confermata
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-stone-300">
                  Sei sicuro di voler modificare{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {pendingUnlockMeasure.label}
                  </span>{' '}
                  (attualmente{' '}
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatMappaMeasurement(pendingUnlockMeasure.currentM)}
                  </span>
                  )? La modifica resterà in bozza finché non clicchi «Salva su DB».
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingUnlockMeasure(null)}
                className="h-8 px-3.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-950 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleConfirmUnlockMeasure}
                autoFocus
                className="h-8 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-xs font-semibold text-white transition-colors"
              >
                Sì, modifica
              </button>
            </div>
          </div>
        </div>
      )}
      {pendingUnconfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setPendingUnconfirm(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unconfirm-measure-dialog-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-stone-900 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="unconfirm-measure-dialog-title"
                  className="text-sm font-bold text-slate-900 dark:text-stone-100"
                >
                  Rimuovere la conferma?
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-stone-300">
                  Sei sicuro di voler riportare{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {pendingUnconfirm.kind === 'segment'
                      ? formatSimpleWallTitle(pendingUnconfirm.seg.label)
                      : pendingUnconfirm.label}
                  </span>{' '}
                  tra le misure da confermare?
                  {pendingUnconfirm.hasCustomLen
                    ? ' Anche la misura personalizzata salvata per questo tratto verrà rimossa e ripristinata alla stima.'
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingUnconfirm(null)}
                className="h-8 px-3.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-950 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveConfirmation}
                autoFocus
                className="h-8 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-xs font-semibold text-white transition-colors"
              >
                Sì, rimuovi conferma
              </button>
            </div>
          </div>
        </div>
      )}
      {mobileSettingsOpen && (
        <SwipeableSheet
          onDismiss={() => setMobileSettingsOpen(false)}
          mobileBreakpoint="always"
          trackKeyboardViewport={false}
          portal
          backdropClassName="lg:hidden fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-stone-900 border-t border-slate-200 dark:border-white/12 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85dvh] flex flex-col animate-sheet-slide-up"
          ariaLabel="Impostazioni Mappa"
        >
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-2 shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Impostazioni Mappa
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setMobileSettingsOpen(false)}
              className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
            >
              Chiudi
            </button>
          </div>

          <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
            {/* Sezione 0: Visualizzazione */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Visualizzazione
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 divide-y divide-slate-200/80 dark:divide-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    toggleRoomLabels();
                  }}
                  className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showRoomLabels
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {showRoomLabels ? (
                        <Eye className="w-[18px] h-[18px]" />
                      ) : (
                        <EyeOff className="w-[18px] h-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Nomi stanze
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        {showRoomLabels
                          ? 'Etichette visibili sulla mappa 3D'
                          : 'Etichette nascoste sulla mappa 3D'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      showRoomLabels ? 'bg-indigo-600 justify-end' : 'bg-slate-300 dark:bg-white/20 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    toggleFurniture();
                  }}
                  className="w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showFurniture
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Sofa className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Arredi 3D
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                        {furnitureTotals.linked}/{furnitureTotals.total} prodotti collegati
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      showFurniture ? 'bg-indigo-600 justify-end' : 'bg-slate-300 dark:bg-white/20 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              </div>
            </div>

            {/* Sezione 1: Sole & Luci di casa */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Sole &amp; Luci di casa
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {timeOfDayOptions.map((opt) => {
                  const active = timeOfDay === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setAndPersistTimeOfDay(opt.id);
                      }}
                      className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        active
                          ? opt.id === 'notte'
                            ? 'bg-indigo-700 border-indigo-600 text-white'
                            : opt.id === 'sera'
                              ? 'bg-orange-600 border-orange-500 text-white'
                              : 'bg-amber-500 border-amber-400 text-white'
                          : 'bg-slate-50 dark:bg-stone-950/65 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {opt.id === 'giorno' ? (
                        <Sun className="w-4 h-4 shrink-0" />
                      ) : opt.id === 'pomeriggio' ? (
                        <Sun className="w-4 h-4 shrink-0" />
                      ) : opt.id === 'sera' ? (
                        <Sunset className="w-4 h-4 shrink-0" />
                      ) : (
                        <Moon className="w-4 h-4 shrink-0" />
                      )}
                      <span>{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 p-3 space-y-2 mt-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                      Ora a Padova · <span className="font-mono tabular-nums">{padovaTimeLabel}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                      Alba {padovaSunriseLabel} · Tram. {padovaSunsetLabel} · {padovaCardinal} {padovaSun.elevationDeg >= 0 ? '+' : ''}
                      {Math.round(padovaSun.elevationDeg)}°
                    </div>
                  </div>
                  <input
                    type="time"
                    value={padovaTimeLabel}
                    aria-label="Orario simulato a Padova"
                    onChange={(e) => {
                      const [hh, mm] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(hh) && Number.isFinite(mm)) {
                        setAndPersistSunMinute(hh * 60 + mm);
                      }
                    }}
                    className="h-8 px-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-stone-900 text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={1435}
                  step={5}
                  value={Math.min(1435, Math.round(sunMinute / 5) * 5)}
                  aria-label="Scorri l'orario del sole a Padova"
                  onChange={(e) => setAndPersistSunMinute(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 divide-y divide-slate-200/80 dark:divide-white/10 overflow-hidden mt-2">
                {lightItems.map((item) => {
                  const on = Boolean(lightsOnByKey[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleLightKey(item.key)}
                      className="w-full min-h-[52px] px-3.5 py-2 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            on
                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                              : 'bg-slate-200/70 dark:bg-white/10 text-slate-500 dark:text-stone-400'
                          }`}
                        >
                          <Lightbulb className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400">
                            {item.plate}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                          on ? 'bg-amber-500 justify-end' : 'bg-slate-300 dark:bg-white/20 justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sezione 2: Viste rapide */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Viste rapide
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    label: 'Tutta la casa',
                    icon: Home,
                    onClick: () => triggerPreset({ type: 'house' }),
                  },
                  {
                    label: "Dall'alto",
                    icon: Layers,
                    onClick: () => triggerPreset({ type: 'top' }),
                  },
                  {
                    label: 'Porta & Corridoio',
                    icon: DoorOpen,
                    onClick: () => triggerPreset({ type: 'door' }),
                  },
                  {
                    label: 'Camera Maurizio',
                    icon: Compass,
                    onClick: () => triggerPreset({ type: 'maurizio' }),
                  },
                ].map(({ label, icon: Icon, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onClick();
                      setMobileSettingsOpen(false);
                    }}
                    className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 text-left flex items-center gap-2.5 text-sm font-semibold text-slate-800 dark:text-stone-100 active:scale-[0.98] transition-transform"
                  >
                    <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sezione 3: Stanze */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Stanze ({model.rooms.length})
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 divide-y divide-slate-200/80 dark:divide-white/10 overflow-hidden">
                {model.rooms.map((rm) => {
                  const summary = roomSummaries[rm.id];
                  const isAllConfirmed =
                    summary.totalCount > 0 && summary.confirmedCount === summary.totalCount;
                  return (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        if (rm.id === 'camera_maurizio') {
                          triggerPreset({ type: 'maurizio' });
                        } else {
                          focusRoom(rm.id);
                        }
                        setMobileSettingsOpen(false);
                      }}
                      className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/5 transition-colors"
                    >
                      <span className="text-sm font-medium text-slate-900 dark:text-stone-100 truncate">
                        {rm.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-mono font-semibold tabular-nums ${
                            isAllConfirmed
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : summary.confirmedCount > 0
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400 dark:text-stone-500'
                          }`}
                        >
                          {summary.confirmedCount}/{summary.totalCount}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sezione 4: Stato e salvataggio */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Stato mappa
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-stone-950/65 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-stone-300">
                  <span className="inline-flex items-center gap-1.5">
                    {readOnly ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400 shrink-0" />
                        <span>Modalità sola lettura</span>
                      </>
                    ) : justSavedDb && !hasUnsavedChanges ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-emerald-700 dark:text-emerald-300">Salvata su DB</span>
                      </>
                    ) : hasUnsavedChanges ? (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>Modifiche in bozza</span>
                      </>
                    ) : (
                      <span>Allineata al DB</span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-stone-400">
                    {houseTotals.areaSqm.toFixed(1).replace('.', ',')} m²
                  </span>
                </div>

                {!readOnly && saveError && (
                  <div className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{saveError}</span>
                  </div>
                )}

                {!readOnly && (hasUnsavedChanges || isSavingDb) && (
                  <div className="flex items-center gap-2 pt-0.5">
                    {hasUnsavedChanges && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          handleRestoreSavedDb();
                          setMobileSettingsOpen(false);
                        }}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Ripristina</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('success');
                        void handleSaveToDb();
                        setMobileSettingsOpen(false);
                      }}
                      disabled={isSavingDb}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingDb ? 'Salvo su DB...' : 'Salva su DB'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </SwipeableSheet>
      )}
      {pianoOpen && <PianoKeyboardBar onClose={() => setPianoOpen(false)} />}
    </div>
  );
}
