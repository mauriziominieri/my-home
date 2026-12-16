import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AlertTriangle,
  Armchair,
  Box,
  Check,
  Compass,
  Crosshair,
  ExternalLink,
  Link2,
  Lock,
  Map as MapIcon,
  Minus,
  Move,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Settings,
  ShieldCheck,
  SplitSquareHorizontal,
  Tag,
  Trash2,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import {
  HomeArticleRecord,
  HomeSystemConfig,
  NavSection,
  ProductResearchRecord,
} from '../types/home';
import {
  DEFAULT_DOOR_LEAF_THICKNESS_M,
  DEFAULT_VETRATA_CORNICE_M,
  DeducedWallConflictItem,
  DoorFinishStyle,
  DoorLockedFields,
  DoorOverride,
  DoorWallAdaptationPreview,
  EXTERIOR_WALL_THICKNESS_M,
  EdgeResizeAdaptationPreview,
  EvaluatedTapeMeasureItem,
  FLOORPLAN_CEILING_HEIGHT_M,
  FLOORPLAN_DOORS,
  FLOORPLAN_FURNITURE,
  FLOORPLAN_ROOMS,
  FloorDoorway,
  FloorFurnitureItem,
  FloorFurnitureKind,
  FloorPlanRoomId,
  FloorPoint,
  FurnitureOverride,
  HOUSE_FLOORPLAN_STATE_MAX_CHARS,
  HouseFloorplanCustomization,
  INTERIOR_WALL_THICKNESS_M,
  MultiSelectTarget,
  ResolvedFloorPlanRoom,
  ResolvedFloorPlanState,
  ResolvedWallSegment,
  USER_VERIFIED_ROOM_MEASURES,
  VerifiedRoomMeasuresMap,
  VerifiedTapeMeasureSpec,
  applyDoorAndSpalleAdaptation,
  applyDoorLengthAsSegment,
  buildWallMeasureEditCandidate,
  computeDeducedSafeWalls,
  describeDoorKind,
  describeFurnitureKind,
  describePolygonEdgeAnchorLabels,
  describeWallFaceDirection,
  diagnoseDeducedWallChange,
  doesWallLieOnRoomPolygon,
  doesWallMatchRoomEdgeForLock,
  enforceImmutableVerifiedRoomMeasures,
  ensureClockwisePolygon,
  evaluateAllVerifiedMeasures,
  evaluateRoomVerifiedMeasures,
  findAdjacentDoorSpallaForWall,
  findDoorRoomAndEdge,
  findExtendedRoomDoorForWall,
  findMatchingPolygonEdgeIndex,
  formatCompactSchedaMeasure,
  formatHumanMeasurement,
  getDefaultFloorplanCustomization,
  getDoorDefaultFinishStyle,
  getDoorEffectiveLeafThicknessM,
  getDoorWallBounds,
  getPolygonEdgeNormal,
  getWallDisplayLabel,
  getWallThicknessM,
  getWallVisibleLengthM,
  getWallVisibleSegments,
  inspectDoorWallAdaptation,
  inspectEdgeResizeAdaptation,
  inspectWallMeasureEdit,
  isDoorFieldLocked,
  isDoorOnRoomBoundary,
  isHardcodedVerifiedRoom,
  lockWallsInCustomization,
  moveSelectedComponentsGroup,
  normalizeFurnitureRotationDeg,
  parseFloorplanCustomizationFromArticles,
  readLocalFloorplanCustomization,
  resizePolygonEdgeLength,
  resizeRoomEdgeWithPropagation,
  resolveFloorPlanState,
  round2,
  round3,
  sanitizeFloorplanCustomization,
  updateFloorplanWallThicknessCustomization,
  validateCustomizationPreservesLocks,
  validateGroupMovePreservesLocks,
  validateRoomPolygonPreservesLocks,
  writeLocalFloorplanCustomization,
} from '../utils/houseFloorplan';
import { formatEuroIt } from '../utils/researchHelpers';
import { triggerHaptic } from '../utils/haptics';
import { HouseMap2D, Map2DToolMode } from './HouseMap2D';
import { HouseMap3D } from './HouseMap3D';
import { SwipeableSheet } from './SwipeableSheet';

type MapViewMode = '2d' | '3d' | 'split';

interface DeducedConflictNotice {
  wallLabel: string;
  roomId?: FloorPlanRoomId;
  deducedCm: number;
  enteredCm: number;
  deltaCm: number;
  causalItems: DeducedWallConflictItem[];
}

interface HouseMapViewProps {
  homeConfig?: Omit<HomeSystemConfig, 'ownerId'> | HomeSystemConfig;
  articles?: HomeArticleRecord[];
  articlesLoaded?: boolean;
  researches?: ProductResearchRecord[];
  onNavigate?: (section: NavSection) => void;
  onOpenProductResearch?: (researchId: string) => void;
  focusFurnitureRequest?: { furnitureId: string; nonce: number } | null;
  onConsumeFocusFurniture?: () => void;
  onFurnitureChange?: (furniture: FloorFurnitureItem[]) => void;
  readOnly?: boolean;
  onSaveFloorplanCustomization?: (cfg: HouseFloorplanCustomization) => Promise<void> | void;
}

const FLOORPLAN_SYNCED_HASH_KEY = 'myhome_house_floorplan_synced_hash_v1';

function readSyncedFloorplanHash(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(FLOORPLAN_SYNCED_HASH_KEY);
  } catch {
    return null;
  }
}

function writeSyncedFloorplanHash(hash: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(FLOORPLAN_SYNCED_HASH_KEY, hash);
  } catch {
    // ignore storage errors
  }
}

function readIsDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function getInitialViewMode(): MapViewMode {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'split';
  }
  return '2d';
}

function formatCmInputValue(meters: number): string {
  const tenths = Math.max(0, Math.round(meters * 1000));
  return String(tenths / 10);
}

function parseCmInputValue(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 10) / 10;
}

function findMatchingWallAfterUpdate(
  nextPlan: ResolvedFloorPlanState,
  prevWall: ResolvedWallSegment,
  preferredRoomId?: FloorPlanRoomId | null
): ResolvedWallSegment | null {
  const byId = nextPlan.walls.find((w) => w.id === prevWall.id);
  if (byId) return byId;

  let best: ResolvedWallSegment | null = null;
  let bestScore = Infinity;
  for (const w of nextPlan.walls) {
    if (w.orientation !== prevWall.orientation) continue;
    const dist = Math.hypot(w.midX - prevWall.midX, w.midY - prevWall.midY);
    const roomPenalty =
      preferredRoomId && !w.roomIds.includes(preferredRoomId) ? 0.5 : 0;
    const score = dist + roomPenalty;
    if (dist < 1.8 && score < bestScore) {
      bestScore = score;
      best = w;
    }
  }
  return best;
}

export function HouseMapView({
  articles = [],
  articlesLoaded = false,
  researches = [],
  onOpenProductResearch,
  focusFurnitureRequest = null,
  onConsumeFocusFurniture,
  onFurnitureChange,
  readOnly = false,
  onSaveFloorplanCustomization,
}: HouseMapViewProps) {
  const [viewMode, setViewMode] = useState<MapViewMode>(getInitialViewMode);
  const [savingToDb, setSavingToDb] = useState(false);
  const [justSavedDb, setJustSavedDb] = useState(false);
  const [dbSaveError, setDbSaveError] = useState<string | null>(null);
  const [optimisticSavedJson, setOptimisticSavedJson] = useState<string | null>(null);

  const [selectedRoomId, setSelectedRoomId] = useState<FloorPlanRoomId | null>(null);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedDoorId, setSelectedDoorId] = useState<string | null>(null);
  const [selectedEdgeIndex, setSelectedEdgeIndex] = useState<number | null>(null);
  const [selectedOpenBoundaryId, setSelectedOpenBoundaryId] = useState<string | null>(null);
  const [selectedCustomSegmentId, setSelectedCustomSegmentId] = useState<string | null>(null);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);
  const [multiSelection, setMultiSelection] = useState<MultiSelectTarget[]>([]);
  const multiSelectionRef = useRef<MultiSelectTarget[]>(multiSelection);
  multiSelectionRef.current = multiSelection;

  const [toolMode, setToolMode] = useState<Map2DToolMode>('select');

  const [showFurniture, setShowFurniture] = useState(false);
  const prevShowFurnitureRef = useRef(showFurniture);
  const [showLabels, setShowLabels] = useState(false);
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [allowEditLocked, setAllowEditLocked] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [desktopSettingsOpen, setDesktopSettingsOpen] = useState(false);
  const [deducedConflictNotice, setDeducedConflictNotice] =
    useState<DeducedConflictNotice | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    roomId: FloorPlanRoomId;
    nonce: number;
  } | null>(null);
  const [externalLongPressRequest, setExternalLongPressRequest] = useState<{
    key: string;
    nonce: number;
  } | null>(null);
  const [schedaEditorRoomId, setSchedaEditorRoomId] = useState<FloorPlanRoomId | null>(null);
  const [isDark, setIsDark] = useState<boolean>(readIsDarkMode);

  const settingsPopoverRef = useRef<HTMLDivElement | null>(null);
  const wallInputRef = useRef<HTMLInputElement | null>(null);

  const canModify = !readOnly;

  const cloudCustomization = useMemo(
    () => parseFloorplanCustomizationFromArticles(articles),
    [articles]
  );

  const dbBaseline = useMemo(
    () => cloudCustomization ?? getDefaultFloorplanCustomization(),
    [cloudCustomization]
  );
  const dbBaselineJson = useMemo(() => JSON.stringify(dbBaseline), [dbBaseline]);
  const cloudCustomizationJson = useMemo(
    () => (cloudCustomization ? JSON.stringify(cloudCustomization) : null),
    [cloudCustomization]
  );

  const optimisticSavedBaseline = useMemo(() => {
    if (!optimisticSavedJson) return null;
    try {
      return sanitizeFloorplanCustomization(JSON.parse(optimisticSavedJson));
    } catch {
      return null;
    }
  }, [optimisticSavedJson]);

  const immutableDbBaseline = useMemo<HouseFloorplanCustomization | null>(
    () => optimisticSavedBaseline ?? cloudCustomization,
    [cloudCustomization, optimisticSavedBaseline]
  );
  const immutableDbBaselineRef = useRef<HouseFloorplanCustomization | null>(immutableDbBaseline);
  immutableDbBaselineRef.current = immutableDbBaseline;

  const isRoomSheetLockedInDb = (roomId: FloorPlanRoomId): boolean =>
    isHardcodedVerifiedRoom(roomId) ||
    Boolean(immutableDbBaselineRef.current?.verifiedRoomMeasures?.[roomId]?.length);

  const [customization, setCustomization] = useState<HouseFloorplanCustomization>(() => {
    const local = readLocalFloorplanCustomization();
    return cloudCustomization
      ? enforceImmutableVerifiedRoomMeasures(cloudCustomization, cloudCustomization)
      : local;
  });
  const [undoStack, setUndoStack] = useState<HouseFloorplanCustomization[]>([]);

  const customizationRef = useRef<HouseFloorplanCustomization>(customization);
  customizationRef.current = customization;
  const undoStackRef = useRef<HouseFloorplanCustomization[]>(undoStack);
  undoStackRef.current = undoStack;
  const dirtyInSessionRef = useRef<boolean>(false);
  const prevCloudJsonRef = useRef<string | null>(cloudCustomizationJson);
  const optimisticSavedJsonRef = useRef<string | null>(optimisticSavedJson);
  optimisticSavedJsonRef.current = optimisticSavedJson;

  // Sync inbound cloud customization updates when Firestore snapshot arrives or changes remotely
  useEffect(() => {
    if (!cloudCustomization || !cloudCustomizationJson) return;
    if (
      optimisticSavedJsonRef.current &&
      cloudCustomizationJson === optimisticSavedJsonRef.current
    ) {
      setOptimisticSavedJson(null);
    }

    const prevCloud = prevCloudJsonRef.current;
    prevCloudJsonRef.current = cloudCustomizationJson;

    const currentJson = JSON.stringify(sanitizeFloorplanCustomization(customizationRef.current));
    if (cloudCustomizationJson === currentJson) {
      writeLocalFloorplanCustomization(cloudCustomization);
      writeSyncedFloorplanHash(cloudCustomizationJson);
      dirtyInSessionRef.current = false;
      return;
    }

    const syncedHash = readSyncedFloorplanHash();
    const defaultJson = JSON.stringify(getDefaultFloorplanCustomization());
    const hasUnsavedLocalDraft =
      dirtyInSessionRef.current ||
      (prevCloud === null &&
        currentJson !== defaultJson &&
        syncedHash !== null &&
        currentJson !== syncedHash);

    if (!hasUnsavedLocalDraft) {
      customizationRef.current = cloudCustomization;
      writeLocalFloorplanCustomization(cloudCustomization);
      writeSyncedFloorplanHash(cloudCustomizationJson);
      setCustomization(cloudCustomization);
    } else {
      const mergedWithDbImmutable = enforceImmutableVerifiedRoomMeasures(
        sanitizeFloorplanCustomization(customizationRef.current),
        cloudCustomization
      );
      if (JSON.stringify(mergedWithDbImmutable) !== currentJson) {
        customizationRef.current = mergedWithDbImmutable;
        writeLocalFloorplanCustomization(mergedWithDbImmutable);
        setCustomization(mergedWithDbImmutable);
      }
    }
  }, [cloudCustomization, cloudCustomizationJson]);

  const currentSerialized = useMemo(
    () => JSON.stringify(sanitizeFloorplanCustomization(customization)),
    [customization]
  );
  const effectiveDbJson = optimisticSavedJson ?? dbBaselineJson;
  const hasPendingDbChanges =
    !readOnly &&
    Boolean(onSaveFloorplanCustomization) &&
    (articlesLoaded || cloudCustomization !== null || optimisticSavedJson !== null) &&
    currentSerialized !== effectiveDbJson;

  async function handleSaveNowToDb() {
    if (readOnly || !onSaveFloorplanCustomization || savingToDb) return;
    const snapshot = enforceImmutableVerifiedRoomMeasures(
      sanitizeFloorplanCustomization(customizationRef.current),
      immutableDbBaselineRef.current
    );
    const snapshotJson = JSON.stringify(snapshot);
    if (snapshotJson.length > HOUSE_FLOORPLAN_STATE_MAX_CHARS) {
      setDbSaveError(
        `Limite salvataggio superato (${snapshotJson.length}/${HOUSE_FLOORPLAN_STATE_MAX_CHARS} caratteri).`
      );
      return;
    }
    setSavingToDb(true);
    setDbSaveError(null);
    try {
      await onSaveFloorplanCustomization(snapshot);
      dirtyInSessionRef.current = false;
      customizationRef.current = snapshot;
      setCustomization(snapshot);
      writeLocalFloorplanCustomization(snapshot);
      writeSyncedFloorplanHash(snapshotJson);
      if (cloudCustomizationJson !== snapshotJson) {
        setOptimisticSavedJson(snapshotJson);
      } else {
        setOptimisticSavedJson(null);
      }
      triggerHaptic('success');
      setJustSavedDb(true);
      window.setTimeout(() => setJustSavedDb(false), 2000);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Salvataggio su DB non riuscito. Riprova tra poco.';
      setDbSaveError(msg);
    } finally {
      setSavingToDb(false);
    }
  }

  function handleRestoreFromDb() {
    if (readOnly) return;
    const restored = enforceImmutableVerifiedRoomMeasures(
      sanitizeFloorplanCustomization(dbBaseline),
      immutableDbBaselineRef.current
    );
    const restoredJson = JSON.stringify(restored);
    const prev = customizationRef.current;

    setUndoStack([]);
    dirtyInSessionRef.current = false;
    setOptimisticSavedJson(null);
    setJustSavedDb(false);
    setDbSaveError(null);

    if (JSON.stringify(prev) === restoredJson) return;

    triggerHaptic('selection');
    customizationRef.current = restored;
    setCustomization(restored);
    writeLocalFloorplanCustomization(restored);
    if (cloudCustomizationJson) {
      writeSyncedFloorplanHash(cloudCustomizationJson);
    }
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    setMultiSelection([]);
    setDeducedConflictNotice(null);
    setSchedaEditorRoomId(null);
  }

  function commitCustomization(
    updater: (prev: HouseFloorplanCustomization) => HouseFloorplanCustomization
  ) {
    const prev = customizationRef.current;
    const candidate = sanitizeFloorplanCustomization(updater(prev));
    const next = enforceImmutableVerifiedRoomMeasures(candidate, immutableDbBaselineRef.current);
    const nextJson = JSON.stringify(next);
    if (nextJson.length > HOUSE_FLOORPLAN_STATE_MAX_CHARS) {
      setDbSaveError(
        `Limite salvataggio mappa raggiunto (${nextJson.length}/${HOUSE_FLOORPLAN_STATE_MAX_CHARS} caratteri).`
      );
      return;
    }
    if (nextJson === JSON.stringify(prev)) return;

    dirtyInSessionRef.current = true;
    setOptimisticSavedJson(null);
    setJustSavedDb(false);
    setDbSaveError(null);
    setUndoStack((stack) => [...stack.slice(-29), prev]);
    customizationRef.current = next;
    setCustomization(next);
    writeLocalFloorplanCustomization(next);
  }

  function handleUndo() {
    if (!canModify || undoStackRef.current.length === 0) return;
    const prevSnapshot = undoStackRef.current[undoStackRef.current.length - 1];
    const restored = enforceImmutableVerifiedRoomMeasures(
      sanitizeFloorplanCustomization(prevSnapshot),
      immutableDbBaselineRef.current
    );
    const restoredJson = JSON.stringify(restored);

    triggerHaptic('selection');
    dirtyInSessionRef.current = restoredJson !== (optimisticSavedJsonRef.current ?? dbBaselineJson);
    setOptimisticSavedJson(null);
    setJustSavedDb(false);
    setDbSaveError(null);
    setUndoStack((stack) => stack.slice(0, -1));
    customizationRef.current = restored;
    setCustomization(restored);
    writeLocalFloorplanCustomization(restored);
  }

  const handleUndoRef = useRef(handleUndo);
  handleUndoRef.current = handleUndo;
  const handleDeleteKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    if (!canModify) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        if (undoStackRef.current.length === 0) return;
        e.preventDefault();
        handleUndoRef.current();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) {
        handleDeleteKeyRef.current(e);
        return;
      }

      if (e.key === 'Escape' && multiSelectionRef.current.length > 0) {
        setMultiSelection([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canModify]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sync = () => setIsDark(readIsDarkMode());
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!desktopSettingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        settingsPopoverRef.current &&
        !settingsPopoverRef.current.contains(e.target as Node)
      ) {
        setDesktopSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesktopSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopSettingsOpen]);

  const plan = useMemo(() => resolveFloorPlanState(customization), [customization]);

  const verifiedEvaluation = useMemo(
    () => evaluateAllVerifiedMeasures(plan, customization.verifiedRoomMeasures),
    [plan, customization.verifiedRoomMeasures]
  );

  const creatableSchedaRoomIds = useMemo(
    () =>
      FLOORPLAN_ROOMS.map((r) => r.id).filter(
        (id) => !isHardcodedVerifiedRoom(id) && !immutableDbBaseline?.verifiedRoomMeasures?.[id]?.length
      ),
    [immutableDbBaseline]
  );

  const deducedSafe = useMemo(
    () => computeDeducedSafeWalls(plan, customization),
    [plan, customization]
  );

  const autoSafeWallIdSet = useMemo(
    () => new Set(deducedSafe.autoSafeWallIds),
    [deducedSafe.autoSafeWallIds]
  );

  const [interiorThickDraft, setInteriorThickDraft] = useState(() =>
    formatCmInputValue(plan.interiorWallThicknessM)
  );
  const [exteriorThickDraft, setExteriorThickDraft] = useState(() =>
    formatCmInputValue(plan.exteriorWallThicknessM)
  );

  useEffect(() => {
    setInteriorThickDraft(formatCmInputValue(plan.interiorWallThicknessM));
  }, [plan.interiorWallThicknessM]);

  useEffect(() => {
    setExteriorThickDraft(formatCmInputValue(plan.exteriorWallThicknessM));
  }, [plan.exteriorWallThicknessM]);

  function applyGlobalWallThicknessCm(kind: 'interior' | 'exterior', raw: string) {
    setInteriorThickDraft((prev) => (kind === 'interior' ? raw : prev));
    setExteriorThickDraft((prev) => (kind === 'exterior' ? raw : prev));
    const parsed = parseCmInputValue(raw);
    if (parsed === null) return;
    if (kind === 'interior') {
      if (parsed < 5 || parsed > 50) return;
      const meters = round3(parsed / 100);
      commitCustomization((prev) =>
        updateFloorplanWallThicknessCustomization(prev, 'interior', meters)
      );
    } else {
      if (parsed < 8 || parsed > 80) return;
      const meters = round3(parsed / 100);
      commitCustomization((prev) =>
        updateFloorplanWallThicknessCustomization(prev, 'exterior', meters)
      );
    }
  }

  useEffect(() => {
    onFurnitureChange?.(plan.furniture);
  }, [onFurnitureChange, plan.furniture]);

  const selectedRoom = useMemo(
    () => (selectedRoomId ? plan.rooms.find((r) => r.id === selectedRoomId) || null : null),
    [plan.rooms, selectedRoomId]
  );

  const selectedWall = useMemo(
    () => (selectedWallId ? plan.walls.find((w) => w.id === selectedWallId) || null : null),
    [plan.walls, selectedWallId]
  );

  const selectedDoor = useMemo(
    () => (selectedDoorId ? plan.doors.find((d) => d.id === selectedDoorId) || null : null),
    [plan.doors, selectedDoorId]
  );

  const selectedCustomSegment = useMemo(
    () =>
      selectedCustomSegmentId
        ? plan.customSegments.find((s) => s.id === selectedCustomSegmentId) || null
        : null,
    [plan.customSegments, selectedCustomSegmentId]
  );

  const selectedFurniture = useMemo(
    () =>
      showFurniture && selectedFurnitureId
        ? plan.furniture.find((f) => f.id === selectedFurnitureId) || null
        : null,
    [plan.furniture, selectedFurnitureId, showFurniture]
  );

  useEffect(() => {
    const wasShowing = prevShowFurnitureRef.current;
    prevShowFurnitureRef.current = showFurniture;
    if (wasShowing && !showFurniture) {
      setSelectedFurnitureId(null);
    }
  }, [showFurniture]);

  useEffect(() => {
    if (!focusFurnitureRequest?.furnitureId) return;
    const target = plan.furniture.find((f) => f.id === focusFurnitureRequest.furnitureId);
    setShowFurniture(true);
    setSelectedRoomId(null);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    setMultiSelection([]);
    if (target) {
      setSelectedFurnitureId(target.id);
      if (target.roomId) {
        setFocusRequest({ roomId: target.roomId, nonce: focusFurnitureRequest.nonce });
      }
    }
    onConsumeFocusFurniture?.();
  }, [focusFurnitureRequest, onConsumeFocusFurniture, plan.furniture]);

  // Pick the editable room matching the clicked wall: prefer the currently selected indoor room
  // (or outdoor room if the wall belongs only to outdoor spaces), falling back to the best-fitting edge
  const activeEditableRoom = useMemo<ResolvedFloorPlanRoom | null>(() => {
    if (selectedWall && selectedWall.roomIds.length > 0) {
      if (selectedRoomId && selectedWall.roomIds.includes(selectedRoomId)) {
        const curRm = plan.rooms.find((r) => r.id === selectedRoomId);
        const hasIndoorRoom = selectedWall.roomIds.some((rId) => {
          const rm = plan.rooms.find((r) => r.id === rId);
          return Boolean(rm && !rm.isOutdoor);
        });
        if (curRm && (!curRm.isOutdoor || !hasIndoorRoom)) {
          return curRm;
        }
      }
      let bestRoom: ResolvedFloorPlanRoom | null = null;
      let bestDiff = Infinity;
      for (const rId of selectedWall.roomIds) {
        const rm = plan.rooms.find((r) => r.id === rId);
        if (!rm) continue;
        const ei = findMatchingPolygonEdgeIndex(rm.polygon, selectedWall);
        if (ei !== null) {
          const edgeLen = getPolygonEdgeNormal(rm.polygon, ei).length;
          const matchesForEdit = doesWallMatchRoomEdgeForLock(selectedWall, rm, ei);
          const diff =
            Math.abs(edgeLen - selectedWall.length) +
            (matchesForEdit ? -0.35 : 0) +
            (rId === selectedRoomId ? -0.005 : 0);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestRoom = rm;
          }
        }
      }
      if (bestRoom) return bestRoom;
      const fallbackId =
        selectedRoomId && selectedWall.roomIds.includes(selectedRoomId)
          ? selectedRoomId
          : selectedWall.roomIds[0];
      return plan.rooms.find((r) => r.id === fallbackId) || selectedRoom;
    }
    return selectedRoom;
  }, [plan.rooms, selectedRoom, selectedRoomId, selectedWall]);

  // Room whose visible interior wall length is shown in inspectors (always honors selectedRoomId)
  const wallDisplayRoom = useMemo<ResolvedFloorPlanRoom | null>(() => {
    if (selectedWall) {
      if (selectedRoomId && selectedWall.roomIds.includes(selectedRoomId)) {
        const rm = plan.rooms.find((r) => r.id === selectedRoomId);
        if (rm) return rm;
      }
      return activeEditableRoom;
    }
    return selectedRoom;
  }, [activeEditableRoom, plan.rooms, selectedRoom, selectedRoomId, selectedWall]);

  const selectedWallAdjacentDoor = useMemo(
    () =>
      selectedWall
        ? findAdjacentDoorSpallaForWall(
            selectedWall,
            plan.doors,
            plan.rooms,
            activeEditableRoom?.id
          )
        : null,
    [activeEditableRoom?.id, plan.doors, plan.rooms, selectedWall]
  );

  const activeEdgeIndex = useMemo<number | null>(() => {
    if (selectedWall && activeEditableRoom) {
      const matched = findMatchingPolygonEdgeIndex(activeEditableRoom.polygon, selectedWall);
      if (matched !== null) return matched;
      if (
        selectedWall.roomIds[0] === activeEditableRoom.id &&
        selectedWall.polygonEdgeIndex !== undefined &&
        selectedWall.polygonEdgeIndex < activeEditableRoom.polygon.length
      ) {
        return selectedWall.polygonEdgeIndex;
      }
    }
    if (
      selectedRoom &&
      selectedEdgeIndex !== null &&
      selectedEdgeIndex >= 0 &&
      selectedEdgeIndex < selectedRoom.polygon.length
    ) {
      return selectedEdgeIndex;
    }
    return null;
  }, [activeEditableRoom, selectedEdgeIndex, selectedRoom, selectedWall]);

  const activeOpenBoundary = useMemo(() => {
    if (selectedWall || selectedDoor || !selectedRoom || activeEdgeIndex === null) return null;
    const roomOpen = (plan.openBoundaries || []).filter(
      (ob) =>
        ob.roomIds.includes(selectedRoom.id) &&
        (ob.polygonEdgeIndex === activeEdgeIndex ||
          findMatchingPolygonEdgeIndex(selectedRoom.polygon, ob) === activeEdgeIndex)
    );
    if (roomOpen.length === 0) return null;
    if (selectedOpenBoundaryId) {
      const exact = roomOpen.find((ob) => ob.id === selectedOpenBoundaryId);
      if (exact) return exact;
    }
    return roomOpen[0];
  }, [activeEdgeIndex, plan.openBoundaries, selectedDoor, selectedOpenBoundaryId, selectedRoom, selectedWall]);

  function isSameMultiTarget(a: MultiSelectTarget, b: MultiSelectTarget): boolean {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'edge') {
      return (
        a.id === b.id ||
        (a.roomId !== undefined && a.roomId === b.roomId && a.edgeIndex === b.edgeIndex)
      );
    }
    return a.id === b.id;
  }

  function handleCtrlSelectTarget(target: MultiSelectTarget) {
    setMultiSelection((prev) => {
      let base = prev;
      if (base.length === 0) {
        if (selectedWallId) {
          base = [{ kind: 'wall', id: selectedWallId }];
        } else if (selectedDoorId) {
          base = [{ kind: 'door', id: selectedDoorId }];
        } else if (selectedRoomId && activeEdgeIndex !== null && activeOpenBoundary) {
          base = [
            {
              kind: 'edge',
              id: activeOpenBoundary.id,
              roomId: selectedRoomId,
              edgeIndex: activeEdgeIndex,
            },
          ];
        }
      }
      const exists = base.some((item) => isSameMultiTarget(item, target));
      return exists ? base.filter((item) => !isSameMultiTarget(item, target)) : [...base, target];
    });
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
  }

  function handleSelectRoom(roomId: FloorPlanRoomId | null) {
    setSchedaEditorRoomId(null);
    setMultiSelection([]);
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedOpenBoundaryId(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    if (!roomId && toolMode === 'edit_room') {
      setToolMode('select');
    }
  }

  function handleSelectWall(wallId: string | null, preferredRoomOverride?: FloorPlanRoomId | null) {
    setSchedaEditorRoomId(null);
    setMultiSelection([]);
    setSelectedWallId(wallId);
    setSelectedDoorId(null);
    setSelectedOpenBoundaryId(null);
    if (!wallId) {
      setSelectedEdgeIndex(null);
      return;
    }
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall || wall.roomIds.length === 0) return;

    const hasExplicitPref = Boolean(
      preferredRoomOverride && wall.roomIds.includes(preferredRoomOverride)
    );
    const stayInCurrentRoom = Boolean(
      !hasExplicitPref && selectedRoomId && wall.roomIds.includes(selectedRoomId)
    );
    let preferredRoomId: FloorPlanRoomId = hasExplicitPref
      ? preferredRoomOverride!
      : stayInCurrentRoom
        ? selectedRoomId!
        : wall.roomIds[0];

    if (!hasExplicitPref && !stayInCurrentRoom) {
      let bestScore = Infinity;
      for (const rId of wall.roomIds) {
        const rm = plan.rooms.find((r) => r.id === rId);
        if (!rm) continue;
        const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
        if (ei !== null) {
          const matchesForEdit = doesWallMatchRoomEdgeForLock(wall, rm, ei);
          const score =
            Math.abs(getPolygonEdgeNormal(rm.polygon, ei).length - wall.length) +
            (matchesForEdit ? -0.35 : 0);
          if (score < bestScore) {
            bestScore = score;
            preferredRoomId = rId;
          }
        }
      }
    }

    const targetRoom = plan.rooms.find((r) => r.id === preferredRoomId);
    if (!targetRoom) return;

    const matchedEdgeIdx =
      findMatchingPolygonEdgeIndex(targetRoom.polygon, wall) ??
      (wall.roomIds[0] === targetRoom.id &&
      wall.polygonEdgeIndex !== undefined &&
      wall.polygonEdgeIndex < targetRoom.polygon.length
        ? wall.polygonEdgeIndex
        : 0);

    setSelectedRoomId(targetRoom.id);
    setSelectedEdgeIndex(matchedEdgeIdx);
  }

  function handleSelectDoor(doorId: string | null) {
    setSchedaEditorRoomId(null);
    setMultiSelection([]);
    setSelectedDoorId(doorId);
    setSelectedOpenBoundaryId(null);
    if (!doorId) return;
    setSelectedWallId(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    const loc = findDoorRoomAndEdge(door, plan.rooms, selectedRoomId);
    if (loc) {
      setSelectedRoomId(loc.room.id);
      setSelectedEdgeIndex(loc.edgeIndex);
    }
  }

  function handleInspectConflictTarget(item: DeducedWallConflictItem, enableSafeEdit = true) {
    triggerHaptic('selection');
    setSchedaEditorRoomId(null);
    if (enableSafeEdit) {
      setAllowEditLocked(true);
    }
    if (item.kind === 'door') {
      handleSelectDoor(item.id);
      return;
    }
    if (item.kind === 'wall') {
      handleSelectWall(item.id);
      return;
    }
    if (item.kind === 'edge' && item.roomId) {
      const idxRaw = item.id.split(':').pop();
      const edgeIdx = idxRaw !== undefined ? Number(idxRaw) : NaN;
      if (Number.isInteger(edgeIdx) && edgeIdx >= 0) {
        setMultiSelection([]);
        setSelectedRoomId(item.roomId);
        setSelectedWallId(null);
        setSelectedDoorId(null);
        setSelectedCustomSegmentId(null);
        setSelectedFurnitureId(null);
        setSelectedEdgeIndex(edgeIdx);
      }
    }
  }

  function handleSelectFurniture(furnitureId: string | null) {
    if (furnitureId && !showFurniture) return;
    setSchedaEditorRoomId(null);
    setMultiSelection([]);
    setSelectedFurnitureId(furnitureId);
    if (!furnitureId) return;
    setSelectedRoomId(null);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
  }

  function handleSaveSchedaDraft(roomId: FloorPlanRoomId, specs: VerifiedTapeMeasureSpec[]) {
    if (!canModify || isRoomSheetLockedInDb(roomId)) return;
    triggerHaptic('success');
    const normalized = specs.slice(0, 32).map((s, idx) => ({
      id: s.id,
      order: idx + 1,
      targetKind: s.targetKind,
      targetId: s.targetId,
      label: s.label.trim().slice(0, 72) || `Segmento #${idx + 1}`,
      expectedM: round3(Math.max(0.01, s.expectedM)),
    }));
    commitCustomization((prev) => {
      const nextMap: VerifiedRoomMeasuresMap = { ...(prev.verifiedRoomMeasures || {}) };
      if (normalized.length === 0) {
        delete nextMap[roomId];
      } else {
        nextMap[roomId] = normalized;
      }
      if (Object.keys(nextMap).length === 0) {
        const { verifiedRoomMeasures: _removed, ...rest } = prev;
        return rest;
      }
      return {
        ...prev,
        verifiedRoomMeasures: nextMap,
      };
    });
    setSchedaEditorRoomId(null);
    handleSelectRoom(roomId);
  }

  function handleDeleteSchedaDraft(roomId: FloorPlanRoomId) {
    if (!canModify || isRoomSheetLockedInDb(roomId)) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      if (!prev.verifiedRoomMeasures?.[roomId]) return prev;
      const nextMap: VerifiedRoomMeasuresMap = { ...prev.verifiedRoomMeasures };
      delete nextMap[roomId];
      if (Object.keys(nextMap).length === 0) {
        const { verifiedRoomMeasures: _removed, ...rest } = prev;
        return rest;
      }
      return {
        ...prev,
        verifiedRoomMeasures: nextMap,
      };
    });
    if (schedaEditorRoomId === roomId) {
      setSchedaEditorRoomId(null);
    }
  }

  function handleSelectVerifiedTarget(roomId: FloorPlanRoomId, item: EvaluatedTapeMeasureItem) {
    triggerHaptic('selection');
    setSchedaEditorRoomId(null);
    setMultiSelection([]);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    setSelectedRoomId(roomId);

    const targetId = item.resolvedTargetId || item.targetId;
    if (item.targetKind === 'door') {
      const door = plan.doors.find((d) => d.id === targetId);
      if (door) {
        setSelectedWallId(null);
        setSelectedDoorId(door.id);
        setSelectedOpenBoundaryId(null);
        const loc = findDoorRoomAndEdge(door, plan.rooms, roomId);
        setSelectedEdgeIndex(loc ? loc.edgeIndex : null);
        return;
      }
    } else if (item.targetKind === 'wall') {
      const wall = plan.walls.find((w) => w.id === targetId);
      if (wall) {
        setSelectedDoorId(null);
        setSelectedWallId(wall.id);
        setSelectedOpenBoundaryId(null);
        const rm = plan.rooms.find((r) => r.id === roomId);
        const edgeIdx = rm ? findMatchingPolygonEdgeIndex(rm.polygon, wall) : null;
        setSelectedEdgeIndex(edgeIdx);
        return;
      }
    } else if (item.targetKind === 'open') {
      const rm = plan.rooms.find((r) => r.id === roomId);
      const ob = (plan.openBoundaries || []).find((o) => o.id === targetId);
      const edgeIdx =
        ob && rm ? (ob.polygonEdgeIndex ?? findMatchingPolygonEdgeIndex(rm.polygon, ob)) : null;
      setSelectedWallId(null);
      setSelectedDoorId(null);
      setSelectedEdgeIndex(edgeIdx);
      setSelectedOpenBoundaryId(ob?.id ?? null);
      return;
    }

    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedOpenBoundaryId(null);
  }

  function handleUpdateFurniture(
    furnitureId: string,
    patch: Partial<Omit<FurnitureOverride, 'linkedProductId'>> & {
      linkedProductId?: string | null;
    }
  ) {
    if (!canModify) return;
    commitCustomization((prev) => {
      const customList = prev.customFurniture || [];
      const customIdx = customList.findIndex((f) => f.id === furnitureId);
      if (customIdx >= 0) {
        const existing = customList[customIdx];
        const nextLinked =
          patch.linkedProductId === null
            ? undefined
            : patch.linkedProductId !== undefined
              ? patch.linkedProductId || undefined
              : existing.linkedProductId;
        const updated: FloorFurnitureItem = {
          ...existing,
          ...(patch.label !== undefined ? { label: patch.label } : {}),
          ...(patch.x !== undefined ? { x: round2(patch.x) } : {}),
          ...(patch.y !== undefined ? { y: round2(patch.y) } : {}),
          ...(patch.w !== undefined ? { w: Math.max(0.2, round2(patch.w)) } : {}),
          ...(patch.h !== undefined ? { h: Math.max(0.2, round2(patch.h)) } : {}),
          ...(patch.rotationDeg !== undefined
            ? { rotationDeg: normalizeFurnitureRotationDeg(patch.rotationDeg) }
            : {}),
          ...(patch.color !== undefined ? { color: patch.color } : {}),
          ...(nextLinked ? { linkedProductId: nextLinked } : {}),
        };
        if (!nextLinked) delete updated.linkedProductId;
        const nextCustom = [...customList];
        nextCustom[customIdx] = updated;
        return { ...prev, customFurniture: nextCustom };
      }

      const baseItem = FLOORPLAN_FURNITURE.find((f) => f.id === furnitureId);
      if (!baseItem) return prev;
      const prevOverrides = { ...(prev.furnitureOverrides || {}) };
      const prevOv = prevOverrides[furnitureId] || {};
      const nextLinked =
        patch.linkedProductId === null
          ? undefined
          : patch.linkedProductId !== undefined
            ? patch.linkedProductId || undefined
            : prevOv.linkedProductId;
      const merged: FurnitureOverride = {
        ...prevOv,
        ...(patch.label !== undefined ? { label: patch.label } : {}),
        ...(patch.x !== undefined ? { x: round2(patch.x) } : {}),
        ...(patch.y !== undefined ? { y: round2(patch.y) } : {}),
        ...(patch.w !== undefined ? { w: Math.max(0.2, round2(patch.w)) } : {}),
        ...(patch.h !== undefined ? { h: Math.max(0.2, round2(patch.h)) } : {}),
        ...(patch.rotationDeg !== undefined
          ? { rotationDeg: normalizeFurnitureRotationDeg(patch.rotationDeg) }
          : {}),
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(nextLinked ? { linkedProductId: nextLinked } : {}),
      };
      if (!nextLinked) delete merged.linkedProductId;
      if (merged.label === baseItem.label) delete merged.label;
      if (merged.x !== undefined && Math.abs(merged.x - baseItem.x) < 0.005) delete merged.x;
      if (merged.y !== undefined && Math.abs(merged.y - baseItem.y) < 0.005) delete merged.y;
      if (merged.w !== undefined && Math.abs(merged.w - baseItem.w) < 0.005) delete merged.w;
      if (merged.h !== undefined && Math.abs(merged.h - baseItem.h) < 0.005) delete merged.h;
      if (
        merged.rotationDeg !== undefined &&
        merged.rotationDeg === normalizeFurnitureRotationDeg(baseItem.rotationDeg ?? 0)
      ) {
        delete merged.rotationDeg;
      }
      if (merged.color !== undefined && merged.color === baseItem.color) delete merged.color;

      if (Object.keys(merged).length === 0) {
        delete prevOverrides[furnitureId];
      } else {
        prevOverrides[furnitureId] = merged;
      }
      return {
        ...prev,
        furnitureOverrides: Object.keys(prevOverrides).length > 0 ? prevOverrides : undefined,
      };
    });
  }

  function handleResetFurniture(furnitureId: string) {
    if (!canModify) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      if (!prev.furnitureOverrides?.[furnitureId]) return prev;
      const nextOverrides = { ...prev.furnitureOverrides };
      delete nextOverrides[furnitureId];
      return {
        ...prev,
        furnitureOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
      };
    });
  }

  function handleAddCustomFurniture(options: {
    roomId: FloorPlanRoomId;
    kind: FloorFurnitureKind;
    label: string;
    w: number;
    h: number;
    color?: string;
    linkedProductId?: string;
  }) {
    if (!canModify) return;
    const room = plan.rooms.find((r) => r.id === options.roomId);
    const w = Math.max(0.2, round2(options.w));
    const h = Math.max(0.2, round2(options.h));
    const cx = room ? room.labelPos.x : 2.5;
    const cy = room ? room.labelPos.y : 2.5;
    const id = `furn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newItem: FloorFurnitureItem = {
      id,
      roomId: options.roomId,
      kind: options.kind,
      label: options.label.trim() || describeFurnitureKind(options.kind),
      x: round2(cx - w / 2),
      y: round2(cy - h / 2),
      w,
      h,
      rotationDeg: 0,
      ...(options.color ? { color: options.color } : {}),
      ...(options.linkedProductId ? { linkedProductId: options.linkedProductId } : {}),
    };
    triggerHaptic('success');
    commitCustomization((prev) => ({
      ...prev,
      customFurniture: [...(prev.customFurniture || []), newItem],
    }));
    setShowFurniture(true);
    setSelectedRoomId(null);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(id);
  }

  function handleDeleteCustomFurniture(furnitureId: string) {
    if (!canModify) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const nextList = (prev.customFurniture || []).filter((f) => f.id !== furnitureId);
      return {
        ...prev,
        customFurniture: nextList.length > 0 ? nextList : undefined,
      };
    });
    if (selectedFurnitureId === furnitureId) {
      setSelectedFurnitureId(null);
    }
  }

  function handleLongPressWall(wallId: string, preferredRoomOverride?: FloorPlanRoomId | null) {
    handleSelectWall(wallId, preferredRoomOverride);
    setExternalLongPressRequest({ key: `wall:${wallId}`, nonce: Date.now() });
    const wall = plan.walls.find((w) => w.id === wallId);
    if (wall && isWallSegmentLocked(wall) && !allowEditLocked) {
      return;
    }
    window.setTimeout(() => {
      wallInputRef.current?.focus();
      wallInputRef.current?.select();
    }, 60);
  }

  function handleLongPressEdge(roomId: FloorPlanRoomId, edgeIdx: number) {
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(edgeIdx);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    setExternalLongPressRequest({ key: `open:${edgeIdx}`, nonce: Date.now() });
    const rm = plan.rooms.find((r) => r.id === roomId);
    if (rm && rm.lockedEdges.includes(edgeIdx) && !allowEditLocked) {
      return;
    }
    window.setTimeout(() => {
      wallInputRef.current?.focus();
      wallInputRef.current?.select();
    }, 60);
  }

  function validateRoomPolygonChange(roomId: FloorPlanRoomId, polygon: FloorPoint[]): string[] {
    if (allowEditLocked) return [];
    return validateRoomPolygonPreservesLocks(customizationRef.current, plan, roomId, polygon);
  }

  function handleUpdateRoomPolygon(roomId: FloorPlanRoomId, polygon: FloorPoint[]) {
    if (!canModify) return;
    if (!allowEditLocked) {
      const violations = validateRoomPolygonPreservesLocks(
        customizationRef.current,
        plan,
        roomId,
        polygon
      );
      if (violations.length > 0) {
        return;
      }
    }
    commitCustomization((prev) => ({
      ...prev,
      roomOverrides: {
        ...prev.roomOverrides,
        [roomId]: {
          ...prev.roomOverrides[roomId],
          polygon,
          rects: undefined,
        },
      },
    }));
  }

  function handleConfirmDeducedWalls(wallsToLock: ResolvedWallSegment[]) {
    if (!canModify || wallsToLock.length === 0) return;
    triggerHaptic('success');
    commitCustomization((prev) => lockWallsInCustomization(prev, plan, wallsToLock));
  }

  function handleSaveCustomSegment(seg: {
    label: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }) {
    if (!canModify) return;
    const id = `seg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    commitCustomization((prev) => ({
      ...prev,
      customSegments: [...prev.customSegments, { id, ...seg }],
    }));
    setSelectedCustomSegmentId(id);
    setToolMode('select');
  }

  function handleDeleteCustomSegment(id: string) {
    if (!canModify) return;
    triggerHaptic('selection');
    commitCustomization((prev) => ({
      ...prev,
      customSegments: prev.customSegments.filter((s) => s.id !== id),
    }));
    if (selectedCustomSegmentId === id) {
      setSelectedCustomSegmentId(null);
    }
  }

  function handleToggleWallLock(wall: ResolvedWallSegment) {
    if (!canModify) return;
    const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms, activeEditableRoom?.id);
    const currentlyLocked = isWallSegmentLocked(wall);
    if (currentlyLocked && !allowEditLocked) return;
    triggerHaptic('selection');

    if (adj) {
      const field: keyof DoorLockedFields =
        adj.side === 'before' ? 'spallaBefore' : 'spallaAfter';
      commitCustomization((prev) => {
        const curWallLocks = prev.lockedWallIds || [];
        const nextWallLocks = currentlyLocked
          ? curWallLocks.filter((id) => id !== wall.id)
          : Array.from(new Set([...curWallLocks, wall.id]));
        const prevOv = prev.doorOverrides?.[adj.door.id];
        const nextFields: DoorLockedFields = {
          ...(prevOv?.lockedFields || {}),
          [field]: !currentlyLocked,
        };
        if (currentlyLocked) delete nextFields[field];
        const hasFields = Object.values(nextFields).some(Boolean);
        return {
          ...prev,
          lockedWallIds: nextWallLocks.length > 0 ? nextWallLocks : undefined,
          doorOverrides: {
            ...(prev.doorOverrides || {}),
            [adj.door.id]: {
              ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
              start: prevOv?.start ?? round3(adj.door.start),
              end: prevOv?.end ?? round3(adj.door.end),
              ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
              ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
              ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
              ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
              ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
              ...(prevOv?.locked ? { locked: true } : {}),
              ...(hasFields ? { lockedFields: nextFields } : {}),
            },
          },
        };
      });
      return;
    }

    commitCustomization((prev) => {
      if (!currentlyLocked) {
        return lockWallsInCustomization(prev, plan, [wall]);
      }

      const curWallLocks = prev.lockedWallIds || [];
      const nextWallLocks = curWallLocks.filter((id) => id !== wall.id);
      const nextRoomOverrides = { ...prev.roomOverrides };

      for (const rId of wall.roomIds) {
        const rm = plan.rooms.find((r) => r.id === rId);
        if (!rm) continue;
        const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
        if (ei !== null && doesWallMatchRoomEdgeForLock(wall, rm, ei)) {
          const curEdges = nextRoomOverrides[rId]?.lockedEdges || [];
          if (curEdges.includes(ei)) {
            const nextEdges = curEdges.filter((idx) => idx !== ei);
            nextRoomOverrides[rId] = {
              ...nextRoomOverrides[rId],
              lockedEdges: nextEdges.length > 0 ? nextEdges : undefined,
            };
          }
        }
      }

      return {
        ...prev,
        roomOverrides: nextRoomOverrides,
        lockedWallIds: nextWallLocks.length > 0 ? nextWallLocks : undefined,
      };
    });
  }

  function handleToggleEdgeLock(roomId: FloorPlanRoomId, edgeIdx: number) {
    if (!canModify) return;
    const isCurrentlyLocked = Boolean(
      customizationRef.current.roomOverrides[roomId]?.lockedEdges?.includes(edgeIdx)
    );
    if (isCurrentlyLocked && !allowEditLocked) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const cur = prev.roomOverrides[roomId]?.lockedEdges || [];
      const next = cur.includes(edgeIdx)
        ? cur.filter((idx) => idx !== edgeIdx)
        : [...cur, edgeIdx].sort((a, b) => a - b);
      return {
        ...prev,
        roomOverrides: {
          ...prev.roomOverrides,
          [roomId]: {
            ...prev.roomOverrides[roomId],
            lockedEdges: next.length > 0 ? next : undefined,
          },
        },
      };
    });
  }

  function handleApplyWallSegmentMeasure(
    wall: ResolvedWallSegment,
    targetCm: number,
    lockConfirmed: boolean,
    anchor: 'start' | 'end' = 'start',
    allowDeducedOverride = false
  ) {
    if (!canModify) return;
    const isAutoSafeWall = !isWallSegmentLocked(wall) && autoSafeWallIdSet.has(wall.id);
    const canBypassLock = allowEditLocked || (allowDeducedOverride && isAutoSafeWall);
    if (isWallSegmentLocked(wall) && !allowEditLocked) return;
    const safeCm = Math.max(0, Math.min(2000, Math.round(targetCm * 10) / 10));
    const targetVisibleM = round3(safeCm / 100);
    const measureRoomId = wallDisplayRoom?.id ?? activeEditableRoom?.id;
    const curVisibleM = getWallVisibleLengthM(wall, measureRoomId);
    const deltaVisibleM = round3(targetVisibleM - curVisibleM);

    const deducedDiagnostic =
      allowDeducedOverride && isAutoSafeWall && Math.abs(deltaVisibleM) >= 0.001
        ? diagnoseDeducedWallChange(
            plan,
            customizationRef.current,
            wall,
            safeCm,
            activeEditableRoom,
            activeEdgeIndex,
            measureRoomId
          )
        : null;

    const preview = inspectWallMeasureEdit(plan, customizationRef.current, {
      wall,
      targetVisibleCm: safeCm,
      anchor,
      displayRoomId: measureRoomId,
      activeRoom: activeEditableRoom,
      activeEdgeIndex,
    });
    const chosenAnchor =
      preview.lockConflicts.length > 0 && preview.recommendedAnchor !== anchor
        ? preview.recommendedAnchor
        : anchor;

    const adj = findAdjacentDoorSpallaForWall(
      wall,
      plan.doors,
      plan.rooms,
      activeEditableRoom?.id
    );

    let remappedWallId: string | null = wall.id;
    let didApply = false;
    commitCustomization((prev) => {
      const nextLockedFields: DoorLockedFields | undefined =
        adj && lockConfirmed
          ? {
              ...(adj.door.lockedFields || {}),
              [adj.side === 'before' ? 'spallaBefore' : 'spallaAfter']: true,
            }
          : adj?.door.lockedFields;

      const { nextCustomization, mode } = buildWallMeasureEditCandidate(prev, plan, {
        wall,
        targetVisibleCm: safeCm,
        anchor: chosenAnchor,
        displayRoomId: measureRoomId,
        activeRoom: activeEditableRoom,
        activeEdgeIndex,
        ...(nextLockedFields ? { lockedFields: nextLockedFields } : {}),
      });
      if (!nextCustomization) return prev;
      if (!canBypassLock && validateCustomizationPreservesLocks(plan, nextCustomization).length > 0) {
        return prev;
      }

      didApply = true;
      let nextCfg = nextCustomization;
      const nextPlan = resolveFloorPlanState(nextCfg);
      const matched = findMatchingWallAfterUpdate(nextPlan, wall, measureRoomId);
      remappedWallId = matched?.id || null;

      if (lockConfirmed) {
        if (matched) {
          nextCfg = lockWallsInCustomization(nextCfg, nextPlan, [matched]);
        } else if (mode === 'edge_resize' && activeEditableRoom && activeEdgeIndex !== null) {
          const curEdges = nextCfg.roomOverrides[activeEditableRoom.id]?.lockedEdges || [];
          const nextEdges = Array.from(new Set([...curEdges, activeEdgeIndex])).sort(
            (a, b) => a - b
          );
          nextCfg = {
            ...nextCfg,
            roomOverrides: {
              ...nextCfg.roomOverrides,
              [activeEditableRoom.id]: {
                ...nextCfg.roomOverrides[activeEditableRoom.id],
                lockedEdges: nextEdges,
              },
            },
          };
        }
      }
      return nextCfg;
    });

    if (didApply) {
      triggerHaptic('success');
      if (remappedWallId) {
        setSelectedWallId(remappedWallId);
      }
      if (deducedDiagnostic && deducedDiagnostic.causalItems.length > 0) {
        setDeducedConflictNotice({
          wallLabel: wall.label || wall.id,
          roomId: measureRoomId || wall.roomIds[0],
          deducedCm: deducedDiagnostic.deducedCm,
          enteredCm: deducedDiagnostic.enteredCm,
          deltaCm: deducedDiagnostic.deltaCm,
          causalItems: deducedDiagnostic.causalItems,
        });
      }
    }
  }

  function validateWallMeasureDrag(
    wallId: string,
    roomId: FloorPlanRoomId,
    targetVisibleCm: number,
    anchor: 'start' | 'end'
  ): string[] {
    if (allowEditLocked) return [];
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall) return ['Parete non trovata'];
    const room = plan.rooms.find((r) => r.id === roomId) || null;
    const edgeIdx = room ? findMatchingPolygonEdgeIndex(room.polygon, wall) : null;
    const safeCm = Math.max(5, Math.round(targetVisibleCm * 10) / 10);
    const curCm = Math.round(getWallVisibleLengthM(wall, roomId) * 1000) / 10;
    if (Math.abs(safeCm - curCm) < 0.05) return [];
    const preview = inspectWallMeasureEdit(plan, customizationRef.current, {
      wall,
      targetVisibleCm: safeCm,
      anchor,
      displayRoomId: roomId,
      activeRoom: room,
      activeEdgeIndex: edgeIdx,
    });
    return preview.lockConflicts;
  }

  function handleCommitWallMeasureDrag(
    wallId: string,
    roomId: FloorPlanRoomId,
    targetVisibleCm: number,
    anchor: 'start' | 'end'
  ) {
    if (!canModify) return;
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall) return;
    if (isWallSegmentLocked(wall) && !allowEditLocked) return;
    const safeCm = Math.max(5, Math.round(targetVisibleCm * 10) / 10);
    const room = plan.rooms.find((r) => r.id === roomId) || null;
    const edgeIdx = room ? findMatchingPolygonEdgeIndex(room.polygon, wall) : null;

    let remappedWallId: string | null = wall.id;
    let didApply = false;
    commitCustomization((prev) => {
      const { nextCustomization } = buildWallMeasureEditCandidate(prev, plan, {
        wall,
        targetVisibleCm: safeCm,
        anchor,
        displayRoomId: roomId,
        activeRoom: room,
        activeEdgeIndex: edgeIdx,
      });
      if (!nextCustomization) return prev;
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, nextCustomization).length > 0) {
        return prev;
      }
      didApply = true;
      const nextPlan = resolveFloorPlanState(nextCustomization);
      const matched = findMatchingWallAfterUpdate(nextPlan, wall, roomId);
      remappedWallId = matched?.id || null;
      return nextCustomization;
    });

    if (didApply) {
      triggerHaptic('success');
      if (remappedWallId) {
        setSelectedWallId(remappedWallId);
      }
    }
  }

  function buildDoorRangeCandidate(
    prev: HouseFloorplanCustomization,
    curPlan: ResolvedFloorPlanState,
    doorId: string,
    nextStart: number,
    nextEnd: number
  ): HouseFloorplanCustomization | null {
    const door = curPlan.doors.find((d) => d.id === doorId);
    if (!door) return null;
    const bounds = getDoorWallBounds(door, curPlan.rooms, curPlan.walls, curPlan);
    const clampedStart = round3(Math.max(bounds.min, Math.min(nextStart, bounds.max - 0.3)));
    const clampedEnd = round3(Math.min(bounds.max, Math.max(clampedStart + 0.3, nextEnd)));
    const prevOv = prev.doorOverrides?.[doorId];
    return {
      ...prev,
      doorOverrides: {
        ...(prev.doorOverrides || {}),
        [doorId]: {
          ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
          start: clampedStart,
          end: clampedEnd,
          ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
          ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
          ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
          ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
          ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
          ...(prevOv?.locked ? { locked: true } : {}),
          ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
        },
      },
    };
  }

  function validateDoorRangeChange(doorId: string, nextStart: number, nextEnd: number): string[] {
    if (allowEditLocked) return [];
    const cand = buildDoorRangeCandidate(customizationRef.current, plan, doorId, nextStart, nextEnd);
    if (!cand) return ['Apertura non trovata'];
    return validateCustomizationPreservesLocks(plan, cand);
  }

  function handleUpdateDoorRange(doorId: string, nextStart: number, nextEnd: number) {
    if (!canModify) return;
    let didApply = false;
    commitCustomization((prev) => {
      const cand = buildDoorRangeCandidate(prev, plan, doorId, nextStart, nextEnd);
      if (!cand) return prev;
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, cand).length > 0) {
        return prev;
      }
      didApply = true;
      return cand;
    });
    if (didApply) {
      triggerHaptic('success');
    }
  }

  function validateMoveDoorPerpendicular(doorId: string, deltaPerpM: number): string[] {
    if (allowEditLocked) return [];
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return ['Apertura non trovata'];
    if (door.locked) return [door.label || door.id];
    const dx = door.orientation === 'v' ? deltaPerpM : 0;
    const dy = door.orientation === 'h' ? deltaPerpM : 0;
    return validateGroupMovePreservesLocks(
      customizationRef.current,
      plan,
      [{ kind: 'door', id: doorId }],
      dx,
      dy
    );
  }

  function handleMoveDoorPerpendicular(doorId: string, deltaPerpM: number) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    if (door.locked && !allowEditLocked) return;
    const dx = door.orientation === 'v' ? deltaPerpM : 0;
    const dy = door.orientation === 'h' ? deltaPerpM : 0;
    let didApply = false;
    commitCustomization((prev) => {
      const moved = moveSelectedComponentsGroup(
        prev,
        plan,
        [{ kind: 'door', id: doorId }],
        dx,
        dy
      );
      if (!moved) return prev;
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, moved).length > 0) {
        return prev;
      }
      didApply = true;
      return moved;
    });
    if (didApply) {
      triggerHaptic('success');
    }
  }

  function validateMoveMultiSelection(dx: number, dy: number): string[] {
    if (allowEditLocked || multiSelectionRef.current.length === 0) return [];
    return validateGroupMovePreservesLocks(
      customizationRef.current,
      plan,
      multiSelectionRef.current,
      dx,
      dy
    );
  }

  function handleMoveMultiSelection(dx: number, dy: number) {
    if (!canModify || multiSelectionRef.current.length === 0) return;
    const activeSel = multiSelectionRef.current;
    let didApply = false;
    commitCustomization((prev) => {
      const moved = moveSelectedComponentsGroup(prev, plan, activeSel, dx, dy);
      if (!moved) return prev;
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, moved).length > 0) {
        return prev;
      }
      didApply = true;
      return moved;
    });
    if (didApply) {
      triggerHaptic('success');
    }
  }

  function handleApplyDoorSegmentLength(
    doorId: string,
    targetCm: number,
    lockConfirmed: boolean,
    preferredRoomId?: FloorPlanRoomId | null
  ) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    const isDoorWidthLocked = Boolean(door.locked || isDoorFieldLocked(door, 'width'));
    if (isDoorWidthLocked && !allowEditLocked) return;
    const safeCm = Math.max(30, Math.min(1500, Math.round(targetCm * 10) / 10));
    const targetWidthM = round3(safeCm / 100);
    let didApply = false;
    commitCustomization((prev) => {
      const updated = applyDoorLengthAsSegment(prev, plan, {
        doorId,
        targetWidthM,
        preferredRoomId: preferredRoomId ?? selectedRoomId,
        anchor: 'start',
        allowEditLocked,
        lockAfter: lockConfirmed,
      });
      if (!updated) return prev;
      didApply = true;
      return updated;
    });
    if (didApply) {
      triggerHaptic('success');
    }
  }

  function handleApplyDoorAndSpalle(options: {
    doorId: string;
    spallaBeforeM?: number;
    doorWidthM: number;
    spallaAfterM?: number;
    anchorSide?: 'start' | 'end';
    viewRoomId?: FloorPlanRoomId | null;
    moveCollinearWalls?: boolean;
    heightM?: number;
    frameTopM?: number;
    frameSideM?: number;
    leafThicknessM?: number;
    finishStyle?: DoorFinishStyle;
    locked?: boolean;
    lockedFields?: DoorLockedFields;
  }) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === options.doorId);
    if (!door) return;
    if (door.locked && !allowEditLocked) return;
    let didApply = false;
    commitCustomization((prev) => {
      const updated =
        options.spallaBeforeM !== undefined && options.spallaAfterM !== undefined
          ? applyDoorAndSpalleAdaptation(prev, plan, {
              ...options,
              spallaBeforeM: options.spallaBeforeM,
              spallaAfterM: options.spallaAfterM,
              anchorSide: options.anchorSide ?? 'start',
            })
          : applyDoorLengthAsSegment(prev, plan, {
              doorId: options.doorId,
              targetWidthM: options.doorWidthM,
              preferredRoomId: options.viewRoomId ?? selectedRoomId,
              anchor: options.anchorSide ?? 'start',
              allowEditLocked,
              lockAfter: Boolean(options.locked || options.lockedFields?.width),
              heightM: options.heightM,
              frameTopM: options.frameTopM,
              frameSideM: options.frameSideM,
              leafThicknessM: options.leafThicknessM,
              finishStyle: options.finishStyle,
            });
      if (!updated) return prev;
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, updated).length > 0) {
        return prev;
      }
      didApply = true;
      return updated;
    });
    if (didApply) {
      triggerHaptic('success');
    }
  }

  function handleToggleDoorFieldLock(doorId: string, field: keyof DoorLockedFields) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    if (isDoorFieldLocked(door, field) && !allowEditLocked) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const prevOv = prev.doorOverrides?.[doorId];
      const nextLockedFields: DoorLockedFields = {
        ...(prevOv?.lockedFields || {}),
        [field]: !prevOv?.lockedFields?.[field],
      };
      const cleanedFields: DoorLockedFields = {};
      (Object.keys(nextLockedFields) as (keyof DoorLockedFields)[]).forEach((k) => {
        if (nextLockedFields[k]) cleanedFields[k] = true;
      });
      return {
        ...prev,
        doorOverrides: {
          ...(prev.doorOverrides || {}),
          [doorId]: {
            ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
            start: prevOv?.start ?? round3(door.start),
            end: prevOv?.end ?? round3(door.end),
            ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
            ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
            ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
            ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
            ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
            ...(prevOv?.locked ? { locked: true } : {}),
            ...(Object.keys(cleanedFields).length > 0 ? { lockedFields: cleanedFields } : {}),
          },
        },
      };
    });
  }

  function handleToggleDoorLock(doorId: string) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    const isCurrentlyLocked = Boolean(door.locked || isDoorFieldLocked(door, 'width'));
    if (isCurrentlyLocked && !allowEditLocked) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const prevOv = prev.doorOverrides?.[doorId];
      const nextLocked = !isCurrentlyLocked;
      const nextFields: DoorLockedFields = { ...(prevOv?.lockedFields || {}) };
      if (nextLocked) {
        nextFields.width = true;
      } else {
        delete nextFields.width;
      }
      const hasFields = Object.values(nextFields).some(Boolean);
      return {
        ...prev,
        doorOverrides: {
          ...(prev.doorOverrides || {}),
          [doorId]: {
            ...(prevOv?.pos !== undefined ? { pos: round3(prevOv.pos) } : {}),
            start: prevOv?.start ?? round3(door.start),
            end: prevOv?.end ?? round3(door.end),
            ...(prevOv?.heightM !== undefined ? { heightM: prevOv.heightM } : {}),
            ...(prevOv?.frameTopM !== undefined ? { frameTopM: prevOv.frameTopM } : {}),
            ...(prevOv?.frameSideM !== undefined ? { frameSideM: prevOv.frameSideM } : {}),
            ...(prevOv?.leafThicknessM !== undefined ? { leafThicknessM: prevOv.leafThicknessM } : {}),
            ...(prevOv?.finishStyle !== undefined ? { finishStyle: prevOv.finishStyle } : {}),
            ...(nextLocked ? { locked: true } : {}),
            ...(hasFields ? { lockedFields: nextFields } : {}),
          },
        },
      };
    });
  }

  function handleHideWallSegment(wallId: string) {
    if (!canModify) return;
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall) return;
    if (isWallSegmentLocked(wall) && !allowEditLocked) {
      setDbSaveError(
        `Impossibile rimuovere "${wall.label || 'questa parete'}": è impostata come sicura.`
      );
      return;
    }

    const preferredRoomId =
      selectedRoomId && wall.roomIds.includes(selectedRoomId)
        ? selectedRoomId
        : wall.roomIds[0] || null;
    const targetRoom = preferredRoomId
      ? plan.rooms.find((r) => r.id === preferredRoomId) || null
      : null;
    const matchedEdgeIdx = targetRoom
      ? (findMatchingPolygonEdgeIndex(targetRoom.polygon, wall) ??
        (wall.roomIds[0] === targetRoom.id &&
        wall.polygonEdgeIndex !== undefined &&
        wall.polygonEdgeIndex < targetRoom.polygon.length
          ? wall.polygonEdgeIndex
          : null))
      : null;

    let didHide = false;
    let blockedConflicts: string[] = [];
    commitCustomization((prev) => {
      const existing = prev.hiddenWallIds || [];
      if (existing.includes(wallId)) return prev;
      const nextCfg: HouseFloorplanCustomization = {
        ...prev,
        hiddenWallIds: [...existing, wallId],
      };
      if (!allowEditLocked) {
        const conflicts = validateCustomizationPreservesLocks(plan, nextCfg);
        if (conflicts.length > 0) {
          blockedConflicts = conflicts;
          return prev;
        }
      }
      didHide = true;
      return nextCfg;
    });

    if (!didHide) {
      if (blockedConflicts.length > 0) {
        setDbSaveError(
          `Impossibile rimuovere "${wall.label || 'questa parete'}" senza modificare misure sicure (${blockedConflicts.slice(0, 2).join(', ')}).`
        );
      }
      return;
    }

    triggerHaptic('selection');
    setDbSaveError(null);
    setSelectedWallId(null);
    setMultiSelection((prevSel) =>
      prevSel.filter((item) => !(item.kind === 'wall' && item.id === wallId))
    );
    if (targetRoom) {
      setSelectedRoomId(targetRoom.id);
    }
    setSelectedEdgeIndex(matchedEdgeIdx);
    setSelectedOpenBoundaryId(`open_wall_${wallId}`);
  }

  function handleRestoreOpenBoundary(ob: ResolvedWallSegment) {
    if (!canModify) return;
    if (!allowEditLocked && ob.polygonEdgeIndex !== undefined) {
      const isAnyObEdgeLocked = ob.roomIds.some((rId) =>
        plan.rooms.find((r) => r.id === rId)?.lockedEdges.includes(ob.polygonEdgeIndex!)
      );
      if (isAnyObEdgeLocked) return;
    }
    triggerHaptic('success');
    const wallIdToRestore = ob.id.startsWith('open_wall_')
      ? ob.id.slice('open_wall_'.length)
      : null;

    commitCustomization((prev) => {
      const nextHidden = wallIdToRestore
        ? (prev.hiddenWallIds || []).filter((id) => id !== wallIdToRestore)
        : prev.hiddenWallIds;

      const nextRoomOverrides = { ...prev.roomOverrides };
      if (ob.polygonEdgeIndex !== undefined) {
        for (const rId of ob.roomIds) {
          const ov = nextRoomOverrides[rId];
          if (ov?.openEdges?.includes(ob.polygonEdgeIndex)) {
            const filtered = ov.openEdges.filter((idx) => idx !== ob.polygonEdgeIndex);
            nextRoomOverrides[rId] = {
              ...ov,
              openEdges: filtered.length > 0 ? filtered : undefined,
            };
          }
        }
      }

      return {
        ...prev,
        roomOverrides: nextRoomOverrides,
        hiddenWallIds: nextHidden && nextHidden.length > 0 ? nextHidden : undefined,
      };
    });
  }

  function isDoorLockedAny(door: Pick<FloorDoorway, 'locked' | 'lockedFields'>): boolean {
    return Boolean(
      door.locked || (door.lockedFields && Object.values(door.lockedFields).some(Boolean))
    );
  }

  function handleHideDoor(doorId: string) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    if (isDoorLockedAny(door) && !allowEditLocked) {
      setDbSaveError(
        `Impossibile rimuovere "${door.label || describeDoorKind(door)}": è contrassegnata come sicura.`
      );
      return;
    }

    let didHide = false;
    let blockedConflicts: string[] = [];
    commitCustomization((prev) => {
      const existing = prev.hiddenDoorIds || [];
      if (existing.includes(doorId)) return prev;
      const nextCfg: HouseFloorplanCustomization = {
        ...prev,
        hiddenDoorIds: [...existing, doorId],
      };
      if (!allowEditLocked) {
        const conflicts = validateCustomizationPreservesLocks(plan, nextCfg);
        if (conflicts.length > 0) {
          blockedConflicts = conflicts;
          return prev;
        }
      }
      didHide = true;
      return nextCfg;
    });

    if (!didHide) {
      if (blockedConflicts.length > 0) {
        setDbSaveError(
          `Impossibile rimuovere "${door.label || describeDoorKind(door)}" senza modificare misure sicure (${blockedConflicts.slice(0, 2).join(', ')}).`
        );
      }
      return;
    }

    triggerHaptic('selection');
    setDbSaveError(null);
    setSelectedDoorId((prevId) => (prevId === doorId ? null : prevId));
    setMultiSelection((prevSel) =>
      prevSel.filter((item) => !(item.kind === 'door' && item.id === doorId))
    );
  }

  function handleRestoreDoor(doorId: string) {
    if (!canModify) return;
    const defDoor = FLOORPLAN_DOORS.find((d) => d.id === doorId);
    let didRestore = false;
    let blockedConflicts: string[] = [];

    commitCustomization((prev) => {
      const existing = prev.hiddenDoorIds || [];
      if (!existing.includes(doorId)) return prev;
      const nextHidden = existing.filter((id) => id !== doorId);
      const nextCfg: HouseFloorplanCustomization = {
        ...prev,
        hiddenDoorIds: nextHidden.length > 0 ? nextHidden : undefined,
      };
      if (!allowEditLocked) {
        const conflicts = validateCustomizationPreservesLocks(plan, nextCfg);
        if (conflicts.length > 0) {
          blockedConflicts = conflicts;
          return prev;
        }
      }
      didRestore = true;
      return nextCfg;
    });

    if (!didRestore) {
      if (blockedConflicts.length > 0) {
        setDbSaveError(
          `Impossibile ripristinare "${defDoor?.label || doorId}" senza modificare misure sicure (${blockedConflicts.slice(0, 2).join(', ')}).`
        );
      }
      return;
    }

    triggerHaptic('success');
    setDbSaveError(null);
    setSelectedDoorId(doorId);
  }

  handleDeleteKeyRef.current = (e: KeyboardEvent) => {
    if (!canModify) return;
    if (
      selectedFurnitureId &&
      (customization.customFurniture || []).some((f) => f.id === selectedFurnitureId)
    ) {
      e.preventDefault();
      handleDeleteCustomFurniture(selectedFurnitureId);
      return;
    }
    if (selectedDoorId && plan.doors.some((d) => d.id === selectedDoorId)) {
      e.preventDefault();
      handleHideDoor(selectedDoorId);
      return;
    }
    if (selectedWallId && plan.walls.some((w) => w.id === selectedWallId)) {
      e.preventDefault();
      handleHideWallSegment(selectedWallId);
      return;
    }
    if (
      selectedCustomSegmentId &&
      plan.customSegments.some((s) => s.id === selectedCustomSegmentId)
    ) {
      e.preventDefault();
      handleDeleteCustomSegment(selectedCustomSegmentId);
    }
  };

  function isWallSegmentLocked(wall: ResolvedWallSegment): boolean {
    if (plan.lockedWallIds.includes(wall.id)) return true;
    const adj = findAdjacentDoorSpallaForWall(wall, plan.doors, plan.rooms);
    if (adj) {
      return isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter');
    }
    for (const rId of wall.roomIds) {
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm || rm.lockedEdges.length === 0) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
      if (ei !== null && rm.lockedEdges.includes(ei) && doesWallMatchRoomEdgeForLock(wall, rm, ei)) {
        return true;
      }
    }
    return false;
  }

  const hasAnyLockedMeasure =
    (customization.lockedWallIds?.length || 0) > 0 ||
    Object.values(customization.roomOverrides).some((ov) => (ov?.lockedEdges?.length || 0) > 0) ||
    Object.values(customization.doorOverrides || {}).some(
      (dov) => dov.locked || (dov.lockedFields && Object.values(dov.lockedFields).some(Boolean))
    );

  const hasAnyCustomization =
    Math.abs(customization.ceilingHeight - FLOORPLAN_CEILING_HEIGHT_M) > 0.01 ||
    Math.abs(
      (customization.interiorWallThicknessM ?? INTERIOR_WALL_THICKNESS_M) -
        INTERIOR_WALL_THICKNESS_M
    ) > 0.002 ||
    Math.abs(
      (customization.exteriorWallThicknessM ?? EXTERIOR_WALL_THICKNESS_M) -
        EXTERIOR_WALL_THICKNESS_M
    ) > 0.002 ||
    Object.keys(customization.roomOverrides).length > 0 ||
    Object.keys(customization.doorOverrides || {}).length > 0 ||
    Object.keys(customization.furnitureOverrides || {}).length > 0 ||
    (customization.customFurniture?.length || 0) > 0 ||
    (customization.hiddenWallIds?.length || 0) > 0 ||
    (customization.hiddenDoorIds?.length || 0) > 0 ||
    (customization.lockedWallIds?.length || 0) > 0 ||
    Object.keys(customization.verifiedRoomMeasures || {}).length > 0 ||
    customization.customSegments.length > 0 ||
    customization.snackDivider !== null;

  const activeLayerCount =
    (showMeasurements ? 1 : 0) + (showLabels ? 1 : 0) + (showFurniture ? 1 : 0);

  const mobileSettingsPortalNode = mobileSettingsOpen ? (
    <SwipeableSheet
      onDismiss={() => setMobileSettingsOpen(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Impostazioni Mappa"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Opzioni Mappa
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setMobileSettingsOpen(false)}
          className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-stone-300"
        >
          Chiudi
        </button>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-4">
        <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
          <button
            type="button"
            role="switch"
            aria-checked={showMeasurements}
            onClick={() => {
              triggerHaptic('selection');
              setShowMeasurements((v) => !v);
            }}
            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Ruler className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Mostra misure
              </span>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                showMeasurements ? 'bg-amber-500' : 'bg-slate-300 dark:bg-spesa-control'
              }`}
              aria-hidden="true"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  showMeasurements ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showLabels}
            onClick={() => {
              triggerHaptic('selection');
              setShowLabels((v) => !v);
            }}
            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Tag className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Mostra nomi stanze
              </span>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                showLabels ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-spesa-control'
              }`}
              aria-hidden="true"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  showLabels ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showFurniture}
            onClick={() => {
              triggerHaptic('selection');
              setShowFurniture((v) => !v);
            }}
            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Armchair className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Mostra arredi e robottino
              </span>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                showFurniture ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-spesa-control'
              }`}
              aria-hidden="true"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  showFurniture ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          {canModify && (
            <button
              type="button"
              role="switch"
              aria-checked={allowEditLocked}
              onClick={() => {
                triggerHaptic('selection');
                setAllowEditLocked((v) => !v);
              }}
              className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                {allowEditLocked ? (
                  <Unlock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Modifica misure sicure
                </span>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  allowEditLocked ? 'bg-amber-500' : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    allowEditLocked ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          )}

          {canModify && (
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              <div className="min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Altezza soffitto (m)
                </span>
                <input
                  type="number"
                  min={1.8}
                  max={5}
                  step={0.05}
                  value={customization.ceilingHeight}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 1.8 && val <= 5) {
                      commitCustomization((prev) => ({
                        ...prev,
                        ceilingHeight: round2(val),
                      }));
                    }
                  }}
                  className="w-20 h-9 px-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card font-mono text-sm font-bold text-center text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Spessore pareti interne
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Valido per tutti i muri interni (cm)
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={5}
                    max={50}
                    step={0.5}
                    value={interiorThickDraft}
                    onChange={(e) => applyGlobalWallThicknessCm('interior', e.target.value)}
                    onBlur={() => setInteriorThickDraft(formatCmInputValue(plan.interiorWallThicknessM))}
                    className="w-16 h-9 px-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card font-mono text-sm font-bold text-center text-slate-900 dark:text-stone-100"
                  />
                  <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">cm</span>
                </div>
              </div>

              <div className="min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Spessore pareti esterne
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Valido per tutti i muri perimetrali (cm)
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={8}
                    max={80}
                    step={0.5}
                    value={exteriorThickDraft}
                    onChange={(e) => applyGlobalWallThicknessCm('exterior', e.target.value)}
                    onBlur={() => setExteriorThickDraft(formatCmInputValue(plan.exteriorWallThicknessM))}
                    className="w-16 h-9 px-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card font-mono text-sm font-bold text-center text-slate-900 dark:text-stone-100"
                  />
                  <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">cm</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {canModify && hasAnyCustomization && (allowEditLocked || !hasAnyLockedMeasure) && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              commitCustomization((prev) => ({
                ...getDefaultFloorplanCustomization(),
                ...(prev.verifiedRoomMeasures
                  ? { verifiedRoomMeasures: prev.verifiedRoomMeasures }
                  : {}),
              }));
              setMobileSettingsOpen(false);
            }}
            className="w-full min-h-[46px] px-4 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ripristina mappa predefinita</span>
          </button>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  const indoorTotalSqm = useMemo(
    () => plan.rooms.filter((r) => !r.isOutdoor).reduce((acc, r) => acc + r.areaSqm, 0),
    [plan.rooms]
  );

  const inspectorNode = (() => {
    if (multiSelection.length > 0) {
      return (
        <MultiSelectGroupInspector
          plan={plan}
          multiSelection={multiSelection}
          selectedRoomId={selectedRoomId}
          canModify={canModify}
          allowEditLocked={allowEditLocked}
          validateMove={validateMoveMultiSelection}
          onMove={handleMoveMultiSelection}
          onRemoveItem={(target) => {
            triggerHaptic('selection');
            setMultiSelection((prev) => prev.filter((item) => !isSameMultiTarget(item, target)));
          }}
          onClear={() => {
            triggerHaptic('selection');
            setMultiSelection([]);
          }}
        />
      );
    }

    if (selectedFurniture) {
      const isCustomFurn = (customization.customFurniture || []).some(
        (f) => f.id === selectedFurniture.id
      );
      const hasOverride = Boolean(customization.furnitureOverrides?.[selectedFurniture.id]);
      const furnRoom = selectedFurniture.roomId
        ? plan.rooms.find((r) => r.id === selectedFurniture.roomId) || null
        : null;
      return (
        <FurnitureInspector
          key={selectedFurniture.id}
          furniture={selectedFurniture}
          roomName={furnRoom?.shortName || null}
          researches={researches}
          canModify={canModify}
          isCustom={isCustomFurn}
          hasOverride={hasOverride}
          onUpdate={(patch) => handleUpdateFurniture(selectedFurniture.id, patch)}
          onReset={() => handleResetFurniture(selectedFurniture.id)}
          onDelete={() => handleDeleteCustomFurniture(selectedFurniture.id)}
          onOpenProductResearch={onOpenProductResearch}
          onClose={() => {
            triggerHaptic('selection');
            setSelectedFurnitureId(null);
          }}
        />
      );
    }

    if (selectedCustomSegment) {
      const dx = Math.abs(selectedCustomSegment.x2 - selectedCustomSegment.x1);
      const dy = Math.abs(selectedCustomSegment.y2 - selectedCustomSegment.y1);
      const len = Math.hypot(dx, dy);
      return (
        <section
          aria-label="Dettagli misura righello"
          className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
        >
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Ruler className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                {selectedCustomSegment.label}
              </h2>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {canModify && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustomSegment(selectedCustomSegment.id)}
                  aria-label="Elimina misura"
                  className="w-8 h-8 rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 inline-flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedCustomSegmentId(null)}
                aria-label="Chiudi misura"
                className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500 dark:text-stone-400">Distanza</div>
              <div className="text-sm sm:text-[15px] font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
                {formatHumanMeasurement(len)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-stone-400">ΔX</div>
              <div className="text-xs sm:text-sm font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
                {formatHumanMeasurement(dx)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-stone-400">ΔY</div>
              <div className="text-xs sm:text-sm font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
                {formatHumanMeasurement(dy)}
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (canModify && schedaEditorRoomId !== null) {
      return (
        <SchedaMetroEditor
          key={schedaEditorRoomId}
          plan={plan}
          initialRoomId={schedaEditorRoomId}
          availableRoomIds={creatableSchedaRoomIds}
          existingMeasures={customization.verifiedRoomMeasures}
          isWallSegmentLocked={isWallSegmentLocked}
          onSave={handleSaveSchedaDraft}
          onCancel={() => {
            triggerHaptic('selection');
            setSchedaEditorRoomId(null);
          }}
        />
      );
    }

    if (selectedRoom) {
      const roomWalls = plan.walls.filter(
        (w) =>
          w.roomIds.includes(selectedRoom.id) &&
          getWallVisibleLengthM(w, selectedRoom.id) >= 0.015 &&
          (!selectedRoom.isCustomized ||
            w.id.startsWith('w_custom') ||
            doesWallLieOnRoomPolygon(w, selectedRoom))
      );
      const roomOpenBoundaries = (plan.openBoundaries || []).filter(
        (ob) => ob.roomIds.includes(selectedRoom.id) && ob.length >= 0.015
      );
      const roomDoors = plan.doors.filter((d) => isDoorOnRoomBoundary(d, selectedRoom));
      const roomLockedInDb = isRoomSheetLockedInDb(selectedRoom.id);
      return (
        <RoomDetailsInspector
          plan={plan}
          room={selectedRoom}
          roomWalls={roomWalls}
          roomOpenBoundaries={roomOpenBoundaries}
          roomDoors={roomDoors}
          lockedWallIds={plan.lockedWallIds || []}
          hiddenDoorIds={plan.hiddenDoorIds || []}
          doorOverrides={customization.doorOverrides}
          customVerifiedMeasures={customization.verifiedRoomMeasures}
          isSheetLockedInDb={roomLockedInDb}
          selectedWall={selectedWall}
          selectedDoor={selectedDoor}
          activeOpenBoundary={activeOpenBoundary}
          activeEdgeIndex={activeEdgeIndex}
          isWallSegmentLocked={isWallSegmentLocked}
          allowEditLocked={allowEditLocked}
          canModify={canModify}
          externalLongPressRequest={externalLongPressRequest}
          onFocus3D={() => {
            triggerHaptic('selection');
            if (viewMode === '2d') setViewMode('3d');
            setFocusRequest({ roomId: selectedRoom.id, nonce: Date.now() });
          }}
          onClose={() => handleSelectRoom(null)}
          onSelectDoor={handleSelectDoor}
          onSelectWall={handleSelectWall}
          onSelectOpenBoundary={(edgeIdx, boundaryId) => {
            triggerHaptic('selection');
            setMultiSelection([]);
            setSelectedDoorId(null);
            setSelectedFurnitureId(null);
            setSelectedCustomSegmentId(null);
            setSelectedWallId(null);
            setSelectedEdgeIndex(edgeIdx);
            setSelectedOpenBoundaryId(boundaryId ?? null);
          }}
          onSelectVerifiedItem={(item) => handleSelectVerifiedTarget(selectedRoom.id, item)}
          onOpenSchedaEditor={
            canModify && !roomLockedInDb
              ? () => {
                  triggerHaptic('selection');
                  setSchedaEditorRoomId(selectedRoom.id);
                }
              : undefined
          }
          onDeleteSchedaDraft={
            canModify && !roomLockedInDb ? () => handleDeleteSchedaDraft(selectedRoom.id) : undefined
          }
          onApplyWallMeasure={handleApplyWallSegmentMeasure}
          onApplyDoorSegmentLength={handleApplyDoorSegmentLength}
          onCommitOpenBoundaryResize={(edgeIdx, targetM, lockAfter, chosenAnchor = 'start') => {
            let didApply = false;
            commitCustomization((prev) => {
              const resized = !selectedRoom.isOutdoor
                ? resizeRoomEdgeWithPropagation(prev, plan, {
                    roomId: selectedRoom.id,
                    edgeIndex: edgeIdx,
                    targetLengthM: targetM,
                    anchor: chosenAnchor,
                    syncTouchingWalls: true,
                  })
                : {
                    ...prev,
                    roomOverrides: {
                      ...prev.roomOverrides,
                      [selectedRoom.id]: {
                        ...prev.roomOverrides[selectedRoom.id],
                        polygon: resizePolygonEdgeLength(
                          selectedRoom.polygon,
                          edgeIdx,
                          targetM,
                          chosenAnchor
                        ),
                        rects: undefined,
                      },
                    },
                  };
              if (!resized) return prev;
              if (!allowEditLocked && validateCustomizationPreservesLocks(plan, resized).length > 0) {
                return prev;
              }
              didApply = true;
              if (!lockAfter) return resized;
              const curEdges = resized.roomOverrides[selectedRoom.id]?.lockedEdges || [];
              const nextEdges = Array.from(new Set([...curEdges, edgeIdx])).sort(
                (a, b) => a - b
              );
              return {
                ...resized,
                roomOverrides: {
                  ...resized.roomOverrides,
                  [selectedRoom.id]: {
                    ...resized.roomOverrides[selectedRoom.id],
                    lockedEdges: nextEdges,
                  },
                },
              };
            });
            if (didApply) {
              triggerHaptic('success');
            }
          }}
          onToggleWallLock={handleToggleWallLock}
          onToggleDoorLock={handleToggleDoorLock}
          onToggleEdgeLock={handleToggleEdgeLock}
          onHideWall={handleHideWallSegment}
          onRestoreOpenBoundary={handleRestoreOpenBoundary}
          onHideDoor={handleHideDoor}
          onRestoreDoor={handleRestoreDoor}
          onEnableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(true);
          }}
          onDisableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(false);
          }}
        />
      );
    }

    if (selectedWall) {
      const selectedWallLocked = isWallSegmentLocked(selectedWall);
      return (
        <WallSegmentInspector
          key={selectedWall.id}
          plan={plan}
          customization={customization}
          wall={selectedWall}
          adjacentDoor={selectedWallAdjacentDoor}
          displayRoom={wallDisplayRoom}
          activeEditableRoom={activeEditableRoom}
          activeEdgeIndex={activeEdgeIndex}
          customVerifiedMeasures={customization.verifiedRoomMeasures}
          wallLocked={selectedWallLocked}
          isAutoSafe={!selectedWallLocked && autoSafeWallIdSet.has(selectedWall.id)}
          allowEditLocked={allowEditLocked}
          canModify={canModify}
          inputRef={wallInputRef}
          onApply={handleApplyWallSegmentMeasure}
          onToggleLock={handleToggleWallLock}
          onConfirmAutoSafe={(w) => handleConfirmDeducedWalls([w])}
          onInspectConflictTarget={handleInspectConflictTarget}
          onEnableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(true);
          }}
          onDisableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(false);
          }}
          onHide={handleHideWallSegment}
          onClose={() => {
            triggerHaptic('selection');
            setSelectedWallId(null);
            setSelectedEdgeIndex(null);
          }}
        />
      );
    }

    if (selectedDoor) {
      return (
        <DoorStandaloneInspector
          key={selectedDoor.id}
          plan={plan}
          customization={customization}
          door={selectedDoor}
          preferredRoomId={selectedRoomId}
          autoSafeDoorIds={deducedSafe.autoSafeDoorIds}
          allowEditLocked={allowEditLocked}
          canModify={canModify}
          onToggleDoorLock={handleToggleDoorLock}
          onApplyDoorAndSpalle={handleApplyDoorAndSpalle}
          onToggleDoorFieldLock={handleToggleDoorFieldLock}
          onHideDoor={handleHideDoor}
          onEnableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(true);
          }}
          onDisableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(false);
          }}
          onClose={() => {
            triggerHaptic('selection');
            setSelectedDoorId(null);
          }}
        />
      );
    }

    return (
      <section
        aria-label="Riepilogo planimetria"
        className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
      >
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100">
              Planimetria
            </h2>
            <div className="text-[11px] text-slate-500 dark:text-stone-400">
              Seleziona una stanza o una parete
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {indoorTotalSqm.toFixed(1).replace('.', ',')} m²
            </div>
            <div className="text-[11px] tabular-nums text-slate-400">
              Soffitto {formatHumanMeasurement(customization.ceilingHeight)}
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
          <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            {plan.rooms.map((rm) => {
              const roomSummary = verifiedEvaluation.byRoom[rm.id];
              return (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    handleSelectRoom(rm.id);
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-slate-900 dark:text-stone-100 truncate">
                      {rm.name}
                    </span>
                    {roomSummary && roomSummary.totalCount > 0 && (
                      <span
                        className={`block text-[10px] font-medium ${
                          roomSummary.isAllOk
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-fuchsia-700 dark:text-fuchsia-300'
                        }`}
                      >
                        Metro: {roomSummary.exactCount}/{roomSummary.totalCount} verificati
                      </span>
                    )}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-600 dark:text-stone-300 shrink-0">
                    {rm.areaSqm.toFixed(1).replace('.', ',')} m²
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Schede metro</span>
              </span>
              {canModify && creatableSchedaRoomIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setSchedaEditorRoomId(creatableSchedaRoomIds[0]);
                  }}
                  className="h-7 px-2.5 rounded-lg border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>Nuova scheda</span>
                </button>
              )}
            </div>

            {verifiedEvaluation.roomIds.map((rId) => {
              const summary = verifiedEvaluation.byRoom[rId];
              const rm = plan.rooms.find((r) => r.id === rId);
              if (!summary || !rm) return null;
              const lockedInDb = isRoomSheetLockedInDb(rId);
              return (
                <SchedaMetroCard
                  key={rId}
                  room={rm}
                  items={summary.items}
                  isLockedInDb={lockedInDb}
                  canModify={canModify}
                  showOpenRoomAction
                  selectedWallId={selectedWallId}
                  selectedDoorId={selectedDoorId}
                  selectedOpenBoundaryId={activeOpenBoundary?.id ?? null}
                  onOpenRoom={() => {
                    triggerHaptic('selection');
                    handleSelectRoom(rId);
                  }}
                  onSelectItem={(item) => handleSelectVerifiedTarget(rId, item)}
                  onEditDraft={
                    canModify && !lockedInDb
                      ? () => {
                          triggerHaptic('selection');
                          setSchedaEditorRoomId(rId);
                        }
                      : undefined
                  }
                  onDeleteDraft={
                    canModify && !lockedInDb ? () => handleDeleteSchedaDraft(rId) : undefined
                  }
                />
              );
            })}
          </div>

          {plan.hiddenDoorIds.length > 0 && (
            <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.07] space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                Aperture rimosse
              </div>
              {plan.hiddenDoorIds.map((dId) => {
                const defDoor = FLOORPLAN_DOORS.find((d) => d.id === dId);
                if (!defDoor) return null;
                return (
                  <div
                    key={dId}
                    className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-stone-300"
                  >
                    <span className="truncate font-medium">
                      {defDoor.label || describeDoorKind(defDoor)}
                    </span>
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => handleRestoreDoor(dId)}
                        className="h-6 px-2 rounded-md border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ripristina</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {plan.customSegments.length > 0 && (
            <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.07] space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                Righello
              </div>
              {plan.customSegments.map((seg) => {
                const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setSelectedCustomSegmentId(seg.id)}
                    className="w-full py-1 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    <span className="truncate font-medium">{seg.label}</span>
                    <span className="font-bold tabular-nums">{formatHumanMeasurement(len)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  })();

  return (
    <div className="space-y-2.5">
      {typeof document !== 'undefined' && mobileSettingsPortalNode
        ? createPortal(mobileSettingsPortalNode, document.body)
        : null}

      {/* Minimal Architectural Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
        <div className="flex items-baseline gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-slate-700 dark:text-stone-300 shrink-0" />
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-stone-100 whitespace-nowrap">
              Mappa Casa
            </h1>
          </div>
          {selectedRoom && (
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-stone-400 truncate">
              · {selectedRoom.shortName} ·{' '}
              <span className="font-mono tabular-nums">
                {selectedRoom.areaSqm.toFixed(1).replace('.', ',')} m²
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            role="group"
            aria-label="Modalità vista mappa"
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setViewMode('2d');
              }}
              aria-pressed={viewMode === '2d'}
              className={`min-h-[32px] px-2.5 py-1 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '2d'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5 shrink-0" />
              <span>2D</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setViewMode('3d');
              }}
              aria-pressed={viewMode === '3d'}
              className={`min-h-[32px] px-2.5 py-1 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '3d'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>3D</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setViewMode('split');
              }}
              aria-pressed={viewMode === 'split'}
              className={`hidden lg:inline-flex min-h-[32px] px-2.5 py-1 rounded-[10px] text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs'
                  : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Affiancate</span>
            </button>
          </div>

          {canModify && undoStack.length > 0 && (
            <button
              type="button"
              onClick={() => handleUndo()}
              title="Annulla ultima modifica (Ctrl+Z)"
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Annulla</span>
            </button>
          )}

          {!readOnly && onSaveFloorplanCustomization && hasPendingDbChanges && (
            <>
              <button
                type="button"
                onClick={() => void handleSaveNowToDb()}
                disabled={savingToDb}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{savingToDb ? 'Salvataggio...' : 'Salva su DB'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestoreFromDb()}
                disabled={savingToDb}
                title="Ripristina la versione salvata su DB"
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Ripristina</span>
              </button>
            </>
          )}

          {!readOnly && onSaveFloorplanCustomization && !hasPendingDbChanges && justSavedDb && (
            <span className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Salvato</span>
            </span>
          )}

          {canModify && (allowEditLocked || hasAnyLockedMeasure) && (
            <button
              type="button"
              aria-pressed={allowEditLocked}
              onClick={() => {
                triggerHaptic('selection');
                setAllowEditLocked((v) => !v);
              }}
              title={
                allowEditLocked
                  ? 'Blocca di nuovo la modifica delle misure sicure'
                  : 'Attiva modalità misure sicure per modificare anche pareti o porte protette'
              }
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                allowEditLocked
                  ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
                  : 'border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 text-slate-700 dark:text-stone-200'
              }`}
            >
              {allowEditLocked ? (
                <Unlock className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {allowEditLocked ? 'Misure sicure attive' : 'Misure sicure'}
              </span>
            </button>
          )}

          {/* Compact Settings Button (Mobile sheet / Desktop popover) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMobileSettingsOpen(true);
            }}
            aria-label="Opzioni Mappa"
            className="md:hidden relative w-9 h-9 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 inline-flex items-center justify-center shrink-0"
          >
            <Settings className="w-4 h-4 shrink-0" />
            {activeLayerCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-bold tabular-nums inline-flex items-center justify-center">
                {activeLayerCount}
              </span>
            )}
          </button>

          <div ref={settingsPopoverRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setDesktopSettingsOpen((v) => !v);
              }}
              aria-expanded={desktopSettingsOpen}
              aria-label="Opzioni Mappa"
              className="relative w-9 h-[36px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-white/[0.06] text-slate-700 dark:text-stone-200 inline-flex items-center justify-center shrink-0"
            >
              <Settings className="w-4 h-4 shrink-0" />
              {activeLayerCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-bold tabular-nums inline-flex items-center justify-center">
                  {activeLayerCount}
                </span>
              )}
            </button>

            {desktopSettingsOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-xl p-2 z-50 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setShowMeasurements((v) => !v);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <Ruler className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Mostra misure</span>
                  </span>
                  <span className={showMeasurements ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {showMeasurements ? 'Attivo' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setShowLabels((v) => !v);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Mostra nomi stanze</span>
                  </span>
                  <span className={showLabels ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {showLabels ? 'Attivo' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setShowFurniture((v) => !v);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <Armchair className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Mostra arredi</span>
                  </span>
                  <span className={showFurniture ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {showFurniture ? 'Attivo' : 'Off'}
                  </span>
                </button>

                {canModify && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setAllowEditLocked((v) => !v);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                  >
                    <span className="inline-flex items-center gap-2">
                      {allowEditLocked ? (
                        <Unlock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      <span>Modifica misure sicure</span>
                    </span>
                    <span className={allowEditLocked ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}>
                      {allowEditLocked ? 'Attivo' : 'Off'}
                    </span>
                  </button>
                )}

                {canModify && (
                  <div className="px-3 py-2 border-t border-slate-100 dark:border-white/[0.06] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-stone-200">
                        Altezza casa (m)
                      </span>
                      <input
                        type="number"
                        min={1.8}
                        max={5}
                        step={0.05}
                        value={customization.ceilingHeight}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val >= 1.8 && val <= 5) {
                            commitCustomization((prev) => ({
                              ...prev,
                              ceilingHeight: round2(val),
                            }));
                          }
                        }}
                        className="w-16 h-7 px-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-center text-slate-900 dark:text-stone-100"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-stone-200">
                        Pareti interne (cm)
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={5}
                        max={50}
                        step={0.5}
                        value={interiorThickDraft}
                        onChange={(e) => applyGlobalWallThicknessCm('interior', e.target.value)}
                        onBlur={() =>
                          setInteriorThickDraft(formatCmInputValue(plan.interiorWallThicknessM))
                        }
                        className="w-16 h-7 px-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-center text-slate-900 dark:text-stone-100"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-stone-200">
                        Pareti esterne (cm)
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={8}
                        max={80}
                        step={0.5}
                        value={exteriorThickDraft}
                        onChange={(e) => applyGlobalWallThicknessCm('exterior', e.target.value)}
                        onBlur={() =>
                          setExteriorThickDraft(formatCmInputValue(plan.exteriorWallThicknessM))
                        }
                        className="w-16 h-7 px-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 font-mono font-bold text-center text-slate-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                )}

                {canModify && hasAnyCustomization && (allowEditLocked || !hasAnyLockedMeasure) && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      commitCustomization((prev) => ({
                        ...getDefaultFloorplanCustomization(),
                        ...(prev.verifiedRoomMeasures
                          ? { verifiedRoomMeasures: prev.verifiedRoomMeasures }
                          : {}),
                      }));
                      setDesktopSettingsOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl border-t border-slate-100 dark:border-white/[0.06] text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ripristina mappa predefinita</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {dbSaveError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-200">
          <span>{dbSaveError}</span>
          <button
            type="button"
            onClick={() => setDbSaveError(null)}
            aria-label="Chiudi avviso"
            className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-500/20"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Viewport-Locked Studio Frame: Side-by-Side on Desktop, Uniform Dock on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3.5 lg:h-[calc(100dvh-160px)] lg:min-h-[520px] lg:max-h-[820px]">
        <div
          className={`lg:col-span-8 xl:col-span-9 min-h-0 ${
            viewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-3' : 'flex flex-col'
          }`}
        >
          {(viewMode === '2d' || viewMode === 'split') && (
            <section
              aria-label="Mappa 2D"
              className={`rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-spesa-card shadow-xs overflow-hidden flex flex-col ${
                viewMode === 'split'
                  ? 'lg:col-span-5 h-[calc(50dvh-180px)] min-h-[180px] max-h-[300px] lg:h-full lg:max-h-none'
                  : 'h-[calc(100dvh-382px)] min-h-[220px] max-h-[440px] lg:h-full lg:max-h-none flex-1'
              }`}
            >
              <div className="flex-1 min-h-0">
                <HouseMap2D
                  plan={plan}
                  selectedRoomId={selectedRoomId}
                  selectedWallId={selectedWallId}
                  selectedDoorId={selectedDoorId}
                  selectedFurnitureId={selectedFurnitureId}
                  multiSelection={multiSelection}
                  onSelectRoom={handleSelectRoom}
                  onSelectWall={handleSelectWall}
                  onSelectDoor={handleSelectDoor}
                  onSelectFurniture={handleSelectFurniture}
                  onCtrlSelectTarget={handleCtrlSelectTarget}
                  selectedEdgeIndex={selectedEdgeIndex}
                  onSelectEdge={(edgeIdx) => {
                    setMultiSelection([]);
                    setSelectedDoorId(null);
                    setSelectedFurnitureId(null);
                    setSelectedEdgeIndex(edgeIdx);
                    setSelectedOpenBoundaryId(null);
                    setSelectedWallId(null);
                  }}
                  toolMode={toolMode}
                  onChangeToolMode={(mode) => {
                    if (!canModify && mode === 'edit_room') return;
                    setToolMode(mode);
                    if (mode === 'edit_room' && selectedEdgeIndex === null) {
                      setSelectedEdgeIndex(0);
                    }
                  }}
                  showFurniture={showFurniture}
                  showLabels={showLabels}
                  showMeasurements={showMeasurements}
                  isDark={isDark}
                  readOnly={!canModify}
                  canQuickEditSegments={canModify}
                  allowEditLocked={allowEditLocked}
                  autoSafeWallIds={deducedSafe.autoSafeWallIds}
                  autoSafeDoorIds={deducedSafe.autoSafeDoorIds}
                  validateRoomPolygonChange={validateRoomPolygonChange}
                  onUpdateRoomPolygon={handleUpdateRoomPolygon}
                  onMoveMultiSelection={handleMoveMultiSelection}
                  validateMoveMultiSelection={validateMoveMultiSelection}
                  onUpdateFurniture={handleUpdateFurniture}
                  onLongPressWall={handleLongPressWall}
                  onLongPressEdge={handleLongPressEdge}
                  onSaveCustomSegment={handleSaveCustomSegment}
                  selectedCustomSegmentId={selectedCustomSegmentId}
                  onSelectCustomSegment={(id) => {
                    setMultiSelection([]);
                    setSelectedDoorId(null);
                    setSelectedFurnitureId(null);
                    setSelectedCustomSegmentId(id);
                  }}
                />
              </div>
            </section>
          )}

          {(viewMode === '3d' || viewMode === 'split') && (
            <section
              aria-label="Mappa 3D"
              className={`rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-spesa-card shadow-xs overflow-hidden flex flex-col ${
                viewMode === 'split'
                  ? 'lg:col-span-7 h-[calc(50dvh-180px)] min-h-[180px] max-h-[300px] lg:h-full lg:max-h-none'
                  : 'h-[calc(100dvh-382px)] min-h-[220px] max-h-[440px] lg:h-full lg:max-h-none flex-1'
              }`}
            >
              <div className="flex-1 min-h-0">
                <HouseMap3D
                  plan={plan}
                  selectedRoomId={selectedRoomId}
                  selectedWallId={selectedWallId}
                  selectedDoorId={selectedDoorId}
                  selectedEdgeIndex={activeEdgeIndex}
                  selectedFurnitureId={selectedFurnitureId}
                  multiSelection={multiSelection}
                  onSelectRoom={handleSelectRoom}
                  onSelectWall={handleSelectWall}
                  onSelectDoor={handleSelectDoor}
                  onSelectEdge={(roomId, edgeIdx) => {
                    setMultiSelection([]);
                    setSelectedDoorId(null);
                    setSelectedFurnitureId(null);
                    setSelectedRoomId(roomId);
                    setSelectedWallId(null);
                    setSelectedCustomSegmentId(null);
                    setSelectedEdgeIndex(edgeIdx);
                    setSelectedOpenBoundaryId(null);
                  }}
                  onSelectFurniture={handleSelectFurniture}
                  onCtrlSelectTarget={handleCtrlSelectTarget}
                  showFurniture={showFurniture}
                  showLabels={showLabels}
                  showMeasurements={showMeasurements}
                  onToggleMeasurements={() => setShowMeasurements((v) => !v)}
                  isDark={isDark}
                  readOnly={!canModify}
                  canQuickEditSegments={canModify}
                  allowEditLocked={allowEditLocked}
                  autoSafeWallIds={deducedSafe.autoSafeWallIds}
                  autoSafeDoorIds={deducedSafe.autoSafeDoorIds}
                  mismatchWallIds={verifiedEvaluation.mismatchWallIds}
                  mismatchDoorIds={verifiedEvaluation.mismatchDoorIds}
                  mismatchOpenBoundaryIds={verifiedEvaluation.mismatchOpenBoundaryIds}
                  validateRoomPolygonChange={validateRoomPolygonChange}
                  onUpdateRoomPolygon={handleUpdateRoomPolygon}
                  validateWallMeasureDrag={validateWallMeasureDrag}
                  onCommitWallMeasureDrag={handleCommitWallMeasureDrag}
                  onUpdateDoorRange={handleUpdateDoorRange}
                  validateDoorRangeChange={validateDoorRangeChange}
                  onMoveDoorPerpendicular={handleMoveDoorPerpendicular}
                  validateMoveDoorPerpendicular={validateMoveDoorPerpendicular}
                  onMoveMultiSelection={handleMoveMultiSelection}
                  validateMoveMultiSelection={validateMoveMultiSelection}
                  onUpdateFurniture={handleUpdateFurniture}
                  onLongPressWall={handleLongPressWall}
                  focusRequest={focusRequest}
                />
              </div>
            </section>
          )}
        </div>

        {/* Fixed-Height Inspector Rail (Desktop) / Uniform Dock (Mobile) */}
        <aside
          aria-label="Dettagli e misure"
          className={`lg:col-span-4 xl:col-span-3 min-h-0 ${
            selectedRoom ? 'h-[300px] sm:h-[290px]' : 'h-[238px] sm:h-[228px]'
          } lg:h-full rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-spesa-card shadow-xs overflow-hidden flex flex-col`}
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{inspectorNode}</div>
        </aside>
      </div>
    </div>
  );
}

interface WallSegmentInspectorProps {
  plan: ResolvedFloorPlanState;
  customization: HouseFloorplanCustomization;
  wall: ResolvedWallSegment;
  adjacentDoor: { door: FloorDoorway; side: 'before' | 'after' } | null;
  displayRoom?: ResolvedFloorPlanRoom | null;
  activeEditableRoom: ResolvedFloorPlanRoom | null;
  activeEdgeIndex: number | null;
  customVerifiedMeasures?: VerifiedRoomMeasuresMap | null;
  wallLocked: boolean;
  isAutoSafe: boolean;
  allowEditLocked: boolean;
  canModify: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  inline?: boolean;
  onApply: (
    wall: ResolvedWallSegment,
    targetCm: number,
    lockConfirmed: boolean,
    anchor: 'start' | 'end',
    allowDeducedOverride?: boolean
  ) => void;
  onToggleLock: (wall: ResolvedWallSegment) => void;
  onConfirmAutoSafe: (wall: ResolvedWallSegment) => void;
  onInspectConflictTarget?: (item: DeducedWallConflictItem, enableSafeEdit?: boolean) => void;
  onEnableSafeEditMode: () => void;
  onDisableSafeEditMode: () => void;
  onHide: (wallId: string) => void;
  onClose: () => void;
}

function WallSegmentInspector({
  plan,
  customization,
  wall,
  adjacentDoor,
  displayRoom,
  activeEditableRoom,
  activeEdgeIndex,
  customVerifiedMeasures,
  wallLocked,
  isAutoSafe,
  allowEditLocked,
  canModify,
  inputRef,
  inline = false,
  onApply,
  onToggleLock,
  onConfirmAutoSafe,
  onInspectConflictTarget,
  onEnableSafeEditMode,
  onDisableSafeEditMode,
  onHide,
  onClose,
}: WallSegmentInspectorProps) {
  const measureRoom = displayRoom ?? activeEditableRoom;
  const visLenM = getWallVisibleLengthM(wall, measureRoom?.id);
  const [cmDraft, setCmDraft] = useState(() => formatCmInputValue(visLenM));
  const [anchor, setAnchor] = useState<'start' | 'end'>(() => {
    let initial: 'start' | 'end' = 'start';
    if (adjacentDoor) {
      initial = adjacentDoor.side === 'before' ? 'end' : 'start';
    } else if (activeEditableRoom && activeEdgeIndex !== null && !activeEditableRoom.isOutdoor) {
      const poly = activeEditableRoom.polygon;
      const n = poly.length;
      if (n >= 3 && activeEdgeIndex < n) {
        const a = poly[activeEdgeIndex];
        const b = poly[(activeEdgeIndex + 1) % n];
        const edx = b.x - a.x;
        const edy = b.y - a.y;
        const elen = Math.hypot(edx, edy);
        const ux = elen > 0.01 ? edx / elen : 1;
        const uy = elen > 0.01 ? edy / elen : 0;
        const touchesPerpExterior = (pt: FloorPoint) =>
          plan.walls.some((ow) => {
            if (!ow.exterior && ow.kind !== 'parapet') return false;
            const odx = ow.x2 - ow.x1;
            const ody = ow.y2 - ow.y1;
            const olen = Math.hypot(odx, ody);
            if (olen < 0.05) return false;
            if (Math.abs((odx / olen) * ux + (ody / olen) * uy) > 0.35) return false;
            const oux = odx / olen;
            const ouy = ody / olen;
            const t = (pt.x - ow.x1) * oux + (pt.y - ow.y1) * ouy;
            const perp = Math.abs((pt.x - ow.x1) * -ouy + (pt.y - ow.y1) * oux);
            return perp < 0.04 && t >= -0.04 && t <= olen + 0.04;
          });
        const aOnExt = touchesPerpExterior(a);
        const bOnExt = touchesPerpExterior(b);
        if (bOnExt && !aOnExt) {
          initial = 'end';
        }
      }
    }
    const baseCm = Math.round(visLenM * 1000) / 10;
    for (const deltaCmProbe of [2, -2]) {
      const probeCm = Math.max(5, Math.round((baseCm + deltaCmProbe) * 10) / 10);
      const p = inspectWallMeasureEdit(plan, customization, {
        wall,
        targetVisibleCm: probeCm,
        anchor: initial,
        displayRoomId: measureRoom?.id,
        activeRoom: activeEditableRoom,
        activeEdgeIndex,
      });
      if (p.lockConflicts.length > 0 && p.recommendedAnchor !== initial) {
        return p.recommendedAnchor;
      }
    }
    return initial;
  });

  useEffect(() => {
    setCmDraft(formatCmInputValue(visLenM));
  }, [visLenM]);

  const otherRoomVisibleMeasures = useMemo(() => {
    const curId = measureRoom?.id;
    const out: {
      roomId: FloorPlanRoomId;
      label: string;
      faceLabel?: string;
      lengthM: number;
    }[] = [];
    for (const rId of wall.roomIds) {
      if (rId === curId) continue;
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm || rm.isOutdoor) continue;
      const len = getWallVisibleLengthM(wall, rId);
      if (len < 0.015) continue;
      if (Math.abs(len - visLenM) < 0.015) continue;
      const faceDir = wall.faceByRoomId?.[rId];
      out.push({
        roomId: rId,
        label: rm.shortName,
        ...(faceDir ? { faceLabel: describeWallFaceDirection(faceDir) } : {}),
        lengthM: len,
      });
    }
    return out;
  }, [measureRoom?.id, plan.rooms, visLenM, wall]);

  const isWallEditBlocked = wallLocked && !allowEditLocked;
  const bounds = adjacentDoor
    ? getDoorWallBounds(
        adjacentDoor.door,
        plan.rooms,
        plan.walls,
        plan,
        measureRoom?.id
      )
    : null;
  const totalWallM =
    adjacentDoor && bounds
      ? Math.max(visLenM, round3(bounds.max - bounds.min))
      : visLenM;
  const hasTotalWallDiff = Boolean(adjacentDoor && bounds && totalWallM > visLenM + 0.015);
  const wallThicknessM = getWallThicknessM(wall, plan);

  if (isWallEditBlocked) {
    const lockedContent = (
      <>
        <div
          className={
            inline
              ? 'grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-white/[0.07]'
              : 'p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-x-4 gap-y-3'
          }
        >
          <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Lunghezza
            </div>
            <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
              {formatHumanMeasurement(visLenM)}
            </div>
          </div>
          <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Altezza
            </div>
            <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
              {formatHumanMeasurement(wall.heightM)}
            </div>
          </div>
          <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Spessore
            </div>
            <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
              {formatHumanMeasurement(wallThicknessM)}
            </div>
          </div>
        </div>

        {(hasTotalWallDiff || otherRoomVisibleMeasures.length > 0) && (
          <div className="px-3.5 py-2 bg-slate-50/70 dark:bg-white/[0.02] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
            {hasTotalWallDiff && (
              <span className="whitespace-nowrap">
                Lato intero:{' '}
                <strong className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                  {formatHumanMeasurement(totalWallM)}
                </strong>
              </span>
            )}
            {otherRoomVisibleMeasures.map((item) => (
              <span key={item.roomId} className="whitespace-nowrap">
                {item.faceLabel ? `Lato ${item.faceLabel} (${item.label})` : `Lato ${item.label}`}:{' '}
                <strong className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                  {formatHumanMeasurement(item.lengthM)}
                </strong>
              </span>
            ))}
          </div>
        )}

        {canModify && (
          <div className="px-3.5 py-2.5 bg-slate-100/70 dark:bg-white/[0.025] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-500" />
              <span className="truncate">Misura protetta</span>
            </span>
            <button
              type="button"
              onClick={onEnableSafeEditMode}
              title="Attiva modifica misure sicure"
              className="h-7 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <Unlock className="w-3 h-3 shrink-0" />
              <span>Sblocca modifica</span>
            </button>
          </div>
        )}
      </>
    );

    if (inline) {
      return (
        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] bg-white/80 dark:bg-transparent">
          {lockedContent}
        </div>
      );
    }

    return (
      <section
        aria-label="Misure segmento sicuro"
        className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
      >
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              {getWallDisplayLabel(wall, measureRoom?.id, customVerifiedMeasures)}
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-stone-400 shrink-0">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Sicura</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli segmento"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {lockedContent}
      </section>
    );
  }

  const roomNames = wall.roomIds
    .map((rId) => plan.rooms.find((r) => r.id === rId)?.shortName)
    .filter(Boolean)
    .join(' / ');
  const curSpallaM =
    adjacentDoor && bounds
      ? Math.max(
          0,
          round3(
            adjacentDoor.side === 'before'
              ? adjacentDoor.door.start - bounds.min
              : bounds.max - adjacentDoor.door.end
          )
        )
      : 0;
  const extDoorInfo = !adjacentDoor
    ? findExtendedRoomDoorForWall(
        wall,
        plan.doors,
        plan.rooms,
        activeEditableRoom,
        activeEdgeIndex,
        plan.walls,
        plan
      )
    : null;
  const extDoorMovesWithAnchor = extDoorInfo
    ? anchor === 'start'
      ? extDoorInfo.doorMovesWhenAnchorStart
      : !extDoorInfo.doorMovesWhenAnchorStart
    : false;

  const edgeLen =
    !adjacentDoor && activeEditableRoom && activeEdgeIndex !== null
      ? getPolygonEdgeNormal(activeEditableRoom.polygon, activeEdgeIndex).length
      : 0;

  const parsedCm = parseCmInputValue(cmDraft);
  const curCm = Math.round(visLenM * 1000) / 10;
  const minCm = adjacentDoor
    ? Math.max(0, Math.ceil(Math.max(0, visLenM - curSpallaM) * 1000) / 10)
    : extDoorInfo && extDoorMovesWithAnchor
      ? Math.max(0, Math.ceil(Math.max(0, visLenM - extDoorInfo.curSpallaM) * 1000) / 10)
      : Math.max(5, Math.ceil(Math.max(0.05, 0.2 + (visLenM - edgeLen)) * 1000) / 10);
  const isValidCm = parsedCm !== null && parsedCm >= minCm && parsedCm <= 2000;
  const deltaCm = isValidCm ? Math.round((parsedCm! - curCm) * 10) / 10 : 0;
  const hasLenChange = isValidCm && Math.abs(deltaCm) >= 0.05;

  const inspectTargetCm = (
    targetCmVal: number,
    testAnchor: 'start' | 'end'
  ): { lockConflicts: string[]; recommendedAnchor: 'start' | 'end' } => {
    const res = inspectWallMeasureEdit(plan, customization, {
      wall,
      targetVisibleCm: targetCmVal,
      anchor: testAnchor,
      displayRoomId: measureRoom?.id,
      activeRoom: activeEditableRoom,
      activeEdgeIndex,
    });
    return { lockConflicts: res.lockConflicts, recommendedAnchor: res.recommendedAnchor };
  };

  const activeEditPreview =
    isValidCm && hasLenChange ? inspectTargetCm(parsedCm!, anchor) : null;
  const activeLockConflicts = activeEditPreview?.lockConflicts || [];
  const recommendedAnchor = activeEditPreview?.recommendedAnchor ?? anchor;
  const isApplyBlockedByLock =
    !allowEditLocked && !isAutoSafe && hasLenChange && activeLockConflicts.length > 0;

  const deducedDiagnostic =
    isAutoSafe && isValidCm && hasLenChange
      ? diagnoseDeducedWallChange(
          plan,
          customization,
          wall,
          parsedCm!,
          activeEditableRoom,
          activeEdgeIndex,
          measureRoom?.id
        )
      : null;

  const stepBaseCm = parsedCm !== null ? parsedCm : curCm;
  const minusTargetCm = Math.max(minCm, Math.round((stepBaseCm - 0.5) * 10) / 10);
  const plusTargetCm = Math.min(2000, Math.round((stepBaseCm + 0.5) * 10) / 10);

  const resolveStepAnchor = (nextCm: number): 'start' | 'end' | null => {
    if (allowEditLocked || isAutoSafe) return anchor;
    const res = inspectTargetCm(nextCm, anchor);
    if (!res || res.lockConflicts.length === 0) return anchor;
    if (res.recommendedAnchor !== anchor) return res.recommendedAnchor;
    return null;
  };

  const minusStepAnchor = minusTargetCm < stepBaseCm ? resolveStepAnchor(minusTargetCm) : null;
  const plusStepAnchor = plusTargetCm > stepBaseCm ? resolveStepAnchor(plusTargetCm) : null;
  const minusDisabled =
    minusTargetCm >= stepBaseCm || (!allowEditLocked && !isAutoSafe && minusStepAnchor === null);
  const plusDisabled =
    plusTargetCm <= stepBaseCm || (!allowEditLocked && !isAutoSafe && plusStepAnchor === null);

  const anchorStartLabel = adjacentDoor
    ? adjacentDoor.door.orientation === 'h'
      ? 'Sinistra'
      : 'Nord'
    : activeEditableRoom && activeEdgeIndex !== null
      ? describePolygonEdgeAnchorLabels(activeEditableRoom.polygon, activeEdgeIndex).startLabel
      : 'Inizio';
  const anchorEndLabel = adjacentDoor
    ? adjacentDoor.door.orientation === 'h'
      ? 'Destra'
      : 'Sud'
    : activeEditableRoom && activeEdgeIndex !== null
      ? describePolygonEdgeAnchorLabels(activeEditableRoom.polygon, activeEdgeIndex).endLabel
      : 'Fine';

  const wallBodyContent = (
    <>
      {wallLocked && allowEditLocked && canModify && (
        <div className="px-3 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200 inline-flex items-center gap-1">
            <Unlock className="w-3 h-3 shrink-0" />
            <span>Modalità misure sicure attiva</span>
          </span>
          <button
            type="button"
            onClick={onDisableSafeEditMode}
            className="px-2 py-0.5 rounded bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 dark:text-amber-200 text-[10px] font-semibold shrink-0"
          >
            Blocca
          </button>
        </div>
      )}

      {/* Segment Specifications */}
      <div
        className={
          inline
            ? 'grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-white/[0.07] shrink-0'
            : 'px-3.5 py-2.5 grid grid-cols-3 gap-2.5 shrink-0'
        }
      >
        <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Lunghezza
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
            {formatHumanMeasurement(visLenM)}
          </div>
        </div>
        <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Altezza
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
            {formatHumanMeasurement(wall.heightM)}
          </div>
        </div>
        <div className={inline ? 'px-3.5 py-2.5 min-w-0' : ''}>
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Spessore
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white whitespace-nowrap mt-0.5">
            {formatHumanMeasurement(wallThicknessM)}
          </div>
        </div>
      </div>

      {(hasTotalWallDiff || otherRoomVisibleMeasures.length > 0) && (
        <div className="px-3.5 py-2 bg-slate-50/70 dark:bg-white/[0.02] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-stone-400 tabular-nums shrink-0">
          {hasTotalWallDiff && (
            <span className="whitespace-nowrap">
              Lato intero:{' '}
              <strong className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                {formatHumanMeasurement(totalWallM)}
              </strong>
            </span>
          )}
          {otherRoomVisibleMeasures.map((item) => (
            <span key={item.roomId} className="whitespace-nowrap">
              {item.faceLabel ? `Lato ${item.faceLabel} (${item.label})` : `Lato ${item.label}`}:{' '}
              <strong className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                {formatHumanMeasurement(item.lengthM)}
              </strong>
            </span>
          ))}
        </div>
      )}

      {isAutoSafe && canModify && (
        <div className="px-3 py-2 bg-green-50/70 dark:bg-green-950/25 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 text-[11px] text-green-900 dark:text-green-200 leading-snug">
            Dedotta automaticamente dalle pareti sicure.
          </div>
          <button
            type="button"
            onClick={() => onConfirmAutoSafe(wall)}
            className="px-2.5 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Conferma sicura</span>
          </button>
        </div>
      )}

      {/* Direct Measure Input */}
      {canModify && (adjacentDoor || (activeEditableRoom && activeEdgeIndex !== null)) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isValidCm || isApplyBlockedByLock) return;
            onApply(wall, parsedCm!, false, anchor, isAutoSafe);
          }}
          className={inline ? 'px-3 py-2.5 space-y-2' : 'px-3.5 py-2.5 space-y-2 flex-1 flex flex-col justify-between'}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`wall-cm-input-${wall.id}`}
                className="text-xs font-semibold text-slate-600 dark:text-stone-300"
              >
                Misura reale
              </label>
              <div className="h-9 px-1 rounded-xl border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-950 inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={minusDisabled}
                  aria-label="Riduci di 0,5 cm"
                  title={
                    minusDisabled
                      ? 'Operazione bloccata da misure sicure'
                      : 'Riduci di 0,5 cm e applica subito'
                  }
                  onClick={() => {
                    if (minusDisabled) return;
                    const chosen = minusStepAnchor ?? anchor;
                    if (chosen !== anchor) setAnchor(chosen);
                    setCmDraft(String(minusTargetCm));
                    onApply(wall, minusTargetCm, false, chosen, isAutoSafe);
                  }}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={inputRef}
                  id={`wall-cm-input-${wall.id}`}
                  type="number"
                  inputMode="decimal"
                  min={minCm}
                  max={2000}
                  step="any"
                  value={cmDraft}
                  onChange={(e) => setCmDraft(e.target.value)}
                  className="w-20 bg-transparent text-sm font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-xs font-semibold text-slate-400 pr-1">cm</span>
                <button
                  type="button"
                  disabled={plusDisabled}
                  aria-label="Aumenta di 0,5 cm"
                  title={
                    plusDisabled
                      ? 'Operazione bloccata da misure sicure'
                      : 'Aumenta di 0,5 cm e applica subito'
                  }
                  onClick={() => {
                    if (plusDisabled) return;
                    const chosen = plusStepAnchor ?? anchor;
                    if (chosen !== anchor) setAnchor(chosen);
                    setCmDraft(String(plusTargetCm));
                    onApply(wall, plusTargetCm, false, chosen, isAutoSafe);
                  }}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {hasLenChange && (
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-stone-300">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-stone-400">Lato fisso</span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setAnchor('start')}
                      className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                        anchor === 'start'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {anchorStartLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnchor('end')}
                      className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                        anchor === 'end'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {anchorEndLabel}
                    </button>
                  </div>
                </div>

                {deducedDiagnostic && deducedDiagnostic.causalItems.length > 0 && (
                  <div className="rounded-lg border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/85 dark:bg-amber-950/35 px-2.5 py-2 space-y-1.5 text-[11px] text-amber-950 dark:text-amber-100">
                    <div className="flex items-start gap-1.5 font-semibold leading-snug">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        Discrepanza di{' '}
                        <span className="font-mono tabular-nums">
                          {deducedDiagnostic.deltaCm > 0 ? '+' : '-'}
                          {formatHumanMeasurement(Math.abs(deducedDiagnostic.deltaCm) / 100)}
                        </span>{' '}
                        rispetto ai {formatHumanMeasurement(deducedDiagnostic.deducedCm / 100)} dedotti
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 leading-snug">
                      C’è un errore nelle pareti sicure che determinano questa misura. Controlla bene:
                    </p>
                    <div className="divide-y divide-amber-200/70 dark:divide-amber-500/20 border-t border-amber-200/70 dark:border-amber-500/20">
                      {deducedDiagnostic.causalItems.map((item) => (
                        <div
                          key={item.key}
                          className="py-1 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-semibold">{item.label}</span>
                            <span className="text-amber-800/80 dark:text-amber-300/80 font-mono tabular-nums">
                              {' '}
                              · {item.measureLabel}
                            </span>
                          </div>
                          {onInspectConflictTarget && (
                            <button
                              type="button"
                              onClick={() => onInspectConflictTarget(item, true)}
                              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-semibold inline-flex items-center gap-1 shrink-0"
                            >
                              <span>Controlla</span>
                              <ArrowRight className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!isAutoSafe && activeLockConflicts.length > 0 && (
                  <div className="rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 px-2.5 py-1.5 text-[11px] text-rose-900 dark:text-rose-200 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {recommendedAnchor !== anchor
                          ? `Bloccata da misura sicura (${activeLockConflicts.join(', ')})`
                          : `Operazione non consentita (${activeLockConflicts.join(', ')})`}
                      </span>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {recommendedAnchor !== anchor && (
                        <button
                          type="button"
                          onClick={() => setAnchor(recommendedAnchor)}
                          className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold shrink-0"
                        >
                          Adatta libero
                        </button>
                      )}
                      {!allowEditLocked && (
                        <button
                          type="button"
                          onClick={onEnableSafeEditMode}
                          className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-semibold shrink-0"
                        >
                          Misure sicure
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1.5">
            {!wallLocked && (
              <button
                type="button"
                disabled={!isValidCm || isApplyBlockedByLock}
                onClick={() => {
                  if (!isValidCm || isApplyBlockedByLock) return;
                  onApply(wall, parsedCm!, true, anchor, isAutoSafe);
                }}
                className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Salva sicura</span>
              </button>
            )}

            <button
              type="submit"
              disabled={!isValidCm || !hasLenChange || isApplyBlockedByLock}
              className="flex-1 h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{isAutoSafe ? 'Correggi' : 'Applica'}</span>
            </button>
          </div>
        </form>
      )}
    </>
  );

  if (inline) {
    return (
      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] bg-white/80 dark:bg-transparent">
        {wallBodyContent}
      </div>
    );
  }

  return (
    <section
      aria-label="Dettagli e modifica segmento"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              {getWallDisplayLabel(wall, measureRoom?.id, customVerifiedMeasures)}
            </h2>
            {wallLocked ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-stone-400 shrink-0">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Sicura</span>
              </span>
            ) : isAutoSafe ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 dark:text-green-400 shrink-0">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>Dedotta</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 shrink-0">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
                <span>Non sicura</span>
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            {wall.kind === 'parapet'
              ? 'Parapetto'
              : wall.exterior
                ? 'Perimetrale'
                : 'Interna'}
            {roomNames ? ` · ${roomNames}` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canModify && (
            <>
              <button
                type="button"
                onClick={() => onToggleLock(wall)}
                title={wallLocked ? 'Sblocca parete' : 'Segna come sicura'}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  wallLocked
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
                }`}
              >
                {wallLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline lg:hidden xl:inline">
                  {wallLocked ? 'Sicura' : 'Segna sicura'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onHide(wall.id)}
                title="Elimina parete"
                aria-label="Elimina parete"
                className="w-8 h-8 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 inline-flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli segmento"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {wallBodyContent}
    </section>
  );
}

interface MultiSelectGroupInspectorProps {
  plan: ResolvedFloorPlanState;
  multiSelection: MultiSelectTarget[];
  selectedRoomId?: FloorPlanRoomId | null;
  canModify: boolean;
  allowEditLocked: boolean;
  validateMove: (dx: number, dy: number) => string[];
  onMove: (dx: number, dy: number) => void;
  onRemoveItem: (target: MultiSelectTarget) => void;
  onClear: () => void;
}

function MultiSelectGroupInspector({
  plan,
  multiSelection,
  selectedRoomId,
  canModify,
  allowEditLocked,
  validateMove,
  onMove,
  onRemoveItem,
  onClear,
}: MultiSelectGroupInspectorProps) {
  const [stepCm, setStepCm] = useState<number>(1);
  const [dxCmDraft, setDxCmDraft] = useState('0');
  const [dyCmDraft, setDyCmDraft] = useState('0');

  const resolvedItems = multiSelection.map((item) => {
    if (item.kind === 'wall') {
      const w = plan.walls.find((x) => x.id === item.id);
      const prefRoom =
        w && selectedRoomId && w.roomIds.includes(selectedRoomId) ? selectedRoomId : undefined;
      return {
        target: item,
        key: `w:${item.id}`,
        badge: 'Parete',
        label: w?.label || item.id,
        measure: w ? formatHumanMeasurement(getWallVisibleLengthM(w, prefRoom)) : null,
      };
    }
    if (item.kind === 'door') {
      const d = plan.doors.find((x) => x.id === item.id);
      return {
        target: item,
        key: `d:${item.id}`,
        badge: d?.isWindow ? 'Finestra' : d?.isFrenchDoor ? 'Vetrata' : 'Porta',
        label: d?.label || (d ? describeDoorKind(d) : item.id),
        measure: d ? formatHumanMeasurement(d.end - d.start) : null,
      };
    }
    const rm = item.roomId ? plan.rooms.find((r) => r.id === item.roomId) : null;
    const ob = (plan.openBoundaries || []).find(
      (x) =>
        x.id === item.id ||
        (item.roomId !== undefined &&
          x.roomIds.includes(item.roomId) &&
          x.polygonEdgeIndex === item.edgeIndex)
    );
    return {
      target: item,
      key: `e:${item.id}:${item.roomId ?? ''}:${item.edgeIndex ?? ''}`,
      badge: 'Confine',
      label: ob?.label || (rm && item.edgeIndex !== undefined ? `${rm.shortName} #${item.edgeIndex + 1}` : item.id),
      measure: ob ? formatHumanMeasurement(ob.length) : null,
    };
  });

  const stepM = round3(stepCm / 100);
  const blockedN = allowEditLocked ? [] : validateMove(0, -stepM);
  const blockedS = allowEditLocked ? [] : validateMove(0, stepM);
  const blockedW = allowEditLocked ? [] : validateMove(-stepM, 0);
  const blockedE = allowEditLocked ? [] : validateMove(stepM, 0);

  const parsedDx = parseCmInputValue(dxCmDraft);
  const parsedDy = parseCmInputValue(dyCmDraft);
  const isValidCustom = parsedDx !== null && parsedDy !== null && (Math.abs(parsedDx) >= 0.05 || Math.abs(parsedDy) >= 0.05);
  const customDxM = parsedDx !== null ? round3(parsedDx / 100) : 0;
  const customDyM = parsedDy !== null ? round3(parsedDy / 100) : 0;
  const customBlockedBy = isValidCustom && !allowEditLocked ? validateMove(customDxM, customDyM) : [];

  return (
    <section
      aria-label="Spostamento gruppo componenti"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Move className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              Gruppo ({multiSelection.length})
            </h2>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            Ctrl+click per aggiungere/rimuovere · Trascina il rombo
          </div>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="Annulla selezione multipla"
          className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-3">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Componenti selezionati
          </div>
          <div className="flex flex-wrap gap-1.5">
            {resolvedItems.map((entry) => (
              <span
                key={entry.key}
                className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/30 text-[11px] font-medium text-slate-800 dark:text-stone-100 max-w-full"
              >
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                  {entry.badge}
                </span>
                <span className="truncate">{entry.label}</span>
                {entry.measure && (
                  <span className="font-mono text-[10px] text-slate-500 dark:text-stone-400 shrink-0">
                    {entry.measure}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveItem(entry.target)}
                  aria-label={`Rimuovi ${entry.label}`}
                  className="p-0.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {canModify && (
          <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/[0.07]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-300">
                Sposta passo rapido
              </span>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10">
                {[0.5, 1, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStepCm(s)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors ${
                      stepCm === s
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    {s} cm
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={blockedW.length > 0}
                onClick={() => {
                  triggerHaptic('selection');
                  onMove(-stepM, 0);
                }}
                title={blockedW.length > 0 ? `Bloccato: ${blockedW.join(', ')}` : `Sposta a Ovest di ${stepCm} cm`}
                className="h-9 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>O</span>
              </button>
              <button
                type="button"
                disabled={blockedN.length > 0}
                onClick={() => {
                  triggerHaptic('selection');
                  onMove(0, -stepM);
                }}
                title={blockedN.length > 0 ? `Bloccato: ${blockedN.join(', ')}` : `Sposta a Nord di ${stepCm} cm`}
                className="h-9 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>N</span>
              </button>
              <button
                type="button"
                disabled={blockedS.length > 0}
                onClick={() => {
                  triggerHaptic('selection');
                  onMove(0, stepM);
                }}
                title={blockedS.length > 0 ? `Bloccato: ${blockedS.join(', ')}` : `Sposta a Sud di ${stepCm} cm`}
                className="h-9 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>S</span>
              </button>
              <button
                type="button"
                disabled={blockedE.length > 0}
                onClick={() => {
                  triggerHaptic('selection');
                  onMove(stepM, 0);
                }}
                title={blockedE.length > 0 ? `Bloccato: ${blockedE.join(', ')}` : `Sposta a Est di ${stepCm} cm`}
                className="h-9 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1"
              >
                <span>E</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isValidCustom || customBlockedBy.length > 0) return;
                triggerHaptic('success');
                onMove(customDxM, customDyM);
                setDxCmDraft('0');
                setDyCmDraft('0');
              }}
              className="space-y-2 pt-1"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-medium text-slate-500 dark:text-stone-400 block mb-0.5">
                    ΔX (+Est / -Ovest)
                  </label>
                  <div className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-950 flex items-center gap-1">
                    <input
                      type="number"
                      step={0.5}
                      value={dxCmDraft}
                      onChange={(e) => setDxCmDraft(e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-medium text-slate-500 dark:text-stone-400 block mb-0.5">
                    ΔY (+Sud / -Nord)
                  </label>
                  <div className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-950 flex items-center gap-1">
                    <input
                      type="number"
                      step={0.5}
                      value={dyCmDraft}
                      onChange={(e) => setDyCmDraft(e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>
              </div>

              {customBlockedBy.length > 0 && (
                <div className="rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 px-2.5 py-1.5 text-[11px] text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Bloccato da misura sicura: {customBlockedBy.join(', ')}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onClear}
                  className="min-h-[32px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-white/[0.06]"
                >
                  Annulla selezione
                </button>
                <button
                  type="submit"
                  disabled={!isValidCustom || customBlockedBy.length > 0}
                  className="min-h-[32px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Move className="w-3.5 h-3.5 shrink-0" />
                  <span>Sposta gruppo</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}

interface OpenBoundaryInspectorProps {
  plan: ResolvedFloorPlanState;
  customization: HouseFloorplanCustomization;
  room: ResolvedFloorPlanRoom;
  edgeIndex: number;
  boundary: ResolvedWallSegment;
  isEdgeLocked: boolean;
  allowEditLocked: boolean;
  canModify: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  inline?: boolean;
  onToggleEdgeLock: (roomId: FloorPlanRoomId, edgeIdx: number) => void;
  onRestoreOpenBoundary: (ob: ResolvedWallSegment) => void;
  onCommitResize: (targetM: number, lockAfter: boolean, chosenAnchor?: 'start' | 'end') => void;
  onEnableSafeEditMode: () => void;
  onDisableSafeEditMode: () => void;
  onClose: () => void;
}

function OpenBoundaryInspector({
  plan,
  customization,
  room,
  edgeIndex,
  boundary,
  isEdgeLocked,
  allowEditLocked,
  canModify,
  inputRef,
  inline = false,
  onToggleEdgeLock,
  onRestoreOpenBoundary,
  onCommitResize,
  onEnableSafeEditMode,
  onDisableSafeEditMode,
  onClose,
}: OpenBoundaryInspectorProps) {
  const [cmDraft, setCmDraft] = useState(() => formatCmInputValue(boundary.length));

  useEffect(() => {
    setCmDraft(formatCmInputValue(boundary.length));
  }, [boundary.length]);

  const isEdgeEditBlocked = isEdgeLocked && !allowEditLocked;

  if (isEdgeEditBlocked) {
    const lockedBody = (
      <>
        <div className={inline ? 'px-3 py-2' : 'p-3.5'}>
          <div className="text-[11px] text-slate-500 dark:text-stone-400">Lunghezza</div>
          <div className="text-sm sm:text-[15px] font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
            {formatHumanMeasurement(boundary.length)}
          </div>
        </div>
        {canModify && (
          <div className="px-3.5 py-2.5 bg-slate-100/70 dark:bg-white/[0.025] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-500" />
              <span className="truncate">Confine protetto</span>
            </span>
            <button
              type="button"
              onClick={onEnableSafeEditMode}
              title="Attiva modifica misure sicure"
              className="h-7 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <Unlock className="w-3 h-3 shrink-0" />
              <span>Sblocca modifica</span>
            </button>
          </div>
        )}
      </>
    );

    if (inline) {
      return (
        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] bg-white/80 dark:bg-transparent">
          {lockedBody}
        </div>
      );
    }

    return (
      <section
        aria-label="Misure confine aperto sicuro"
        className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
      >
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              {boundary.label || `Segmento #${edgeIndex + 1}`}
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Sicura</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli confine"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {lockedBody}
      </section>
    );
  }

  const parsedCm = parseCmInputValue(cmDraft);
  const curCm = Math.round(boundary.length * 1000) / 10;
  const isValidCm = parsedCm !== null && parsedCm >= 20 && parsedCm <= 2000;
  const hasLenChange = isValidCm && Math.abs(parsedCm! - curCm) >= 0.05;
  const obPreview =
    isValidCm && hasLenChange && !room.isOutdoor
      ? inspectEdgeResizeAdaptation(
          plan,
          room.id,
          edgeIndex,
          Math.max(0.2, round3(parsedCm! / 100)),
          'start',
          customization
        )
      : null;
  const chosenObAnchor =
    obPreview && obPreview.lockConflicts.length > 0 && obPreview.recommendedAnchor !== 'start'
      ? obPreview.recommendedAnchor
      : 'start';
  const isObBlocked =
    !allowEditLocked &&
    Boolean(obPreview && obPreview.lockConflicts.length > 0 && chosenObAnchor === 'start');

  const stepBaseCm = parsedCm !== null ? parsedCm : curCm;
  const minusCm = Math.max(20, Math.round((stepBaseCm - 0.5) * 10) / 10);
  const plusCm = Math.min(2000, Math.round((stepBaseCm + 0.5) * 10) / 10);
  const resolveObStepAnchor = (targetCmVal: number): 'start' | 'end' | null => {
    if (allowEditLocked || room.isOutdoor) return 'start';
    const p = inspectEdgeResizeAdaptation(
      plan,
      room.id,
      edgeIndex,
      Math.max(0.2, round3(targetCmVal / 100)),
      'start',
      customization
    );
    if (p.lockConflicts.length === 0) return 'start';
    return p.recommendedAnchor !== 'start' ? p.recommendedAnchor : null;
  };
  const minusObAnchor = minusCm < stepBaseCm ? resolveObStepAnchor(minusCm) : null;
  const plusObAnchor = plusCm > stepBaseCm ? resolveObStepAnchor(plusCm) : null;

  const editableBody = (
    <>
      {isEdgeLocked && allowEditLocked && canModify && (
        <div className="px-3 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200 inline-flex items-center gap-1">
            <Unlock className="w-3 h-3 shrink-0" />
            <span>Modalità misure sicure attiva</span>
          </span>
          <button
            type="button"
            onClick={onDisableSafeEditMode}
            className="px-2 py-0.5 rounded bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 dark:text-amber-200 text-[10px] font-semibold shrink-0"
          >
            Blocca
          </button>
        </div>
      )}

      {canModify && (
        <div className={inline ? 'px-3 py-2.5 space-y-2.5' : 'p-3.5 flex-1 flex flex-col justify-between gap-2.5'}>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-stone-300">
                Lunghezza
              </span>
              <div className="h-9 px-1 rounded-xl border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-950 inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={minusCm >= stepBaseCm || (!allowEditLocked && minusObAnchor === null)}
                  aria-label="Riduci di 0,5 cm"
                  onClick={() => {
                    if (minusCm >= stepBaseCm || (!allowEditLocked && minusObAnchor === null)) return;
                    setCmDraft(String(minusCm));
                    onCommitResize(Math.max(0.2, round3(minusCm / 100)), false, minusObAnchor ?? 'start');
                  }}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 disabled:opacity-35 inline-flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={inputRef}
                  type="number"
                  inputMode="decimal"
                  min={20}
                  max={2000}
                  step={0.5}
                  value={cmDraft}
                  onChange={(e) => setCmDraft(e.target.value)}
                  className="w-20 bg-transparent text-sm font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-xs font-semibold text-slate-400 pr-1">cm</span>
                <button
                  type="button"
                  disabled={plusCm <= stepBaseCm || (!allowEditLocked && plusObAnchor === null)}
                  aria-label="Aumenta di 0,5 cm"
                  onClick={() => {
                    if (plusCm <= stepBaseCm || (!allowEditLocked && plusObAnchor === null)) return;
                    setCmDraft(String(plusCm));
                    onCommitResize(Math.max(0.2, round3(plusCm / 100)), false, plusObAnchor ?? 'start');
                  }}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 disabled:opacity-35 inline-flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isObBlocked && obPreview && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 px-2.5 py-1.5 text-[11px] text-rose-900 dark:text-rose-200 flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Bloccata da misura sicura ({obPreview.lockConflicts.join(', ')})
                  </span>
                </span>
                {!allowEditLocked && (
                  <button
                    type="button"
                    onClick={onEnableSafeEditMode}
                    className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-semibold shrink-0"
                  >
                    Misure sicure
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {!isEdgeLocked && (
              <button
                type="button"
                disabled={!isValidCm || isObBlocked}
                onClick={() =>
                  onCommitResize(Math.max(0.2, round3(parsedCm! / 100)), true, chosenObAnchor)
                }
                className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Salva sicura</span>
              </button>
            )}
            <button
              type="button"
              disabled={!isValidCm || !hasLenChange || isObBlocked}
              onClick={() =>
                onCommitResize(Math.max(0.2, round3(parsedCm! / 100)), false, chosenObAnchor)
              }
              className="flex-1 h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Applica</span>
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (inline) {
    return (
      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] bg-white/80 dark:bg-transparent">
        {editableBody}
      </div>
    );
  }

  return (
    <section
      aria-label="Dettagli confine aperto"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
            {boundary.label || `Segmento #${edgeIndex + 1}`}
          </h2>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            Confine aperto · {room.shortName} ·{' '}
            <span className="tabular-nums">{formatHumanMeasurement(boundary.length)}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canModify && (
            <>
              <button
                type="button"
                onClick={() => onToggleEdgeLock(room.id, edgeIndex)}
                title={isEdgeLocked ? 'Sblocca confine' : 'Segna come sicura'}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 ${
                  isEdgeLocked
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
                }`}
              >
                {isEdgeLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onRestoreOpenBoundary(boundary)}
                className="h-8 px-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Parete</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli confine"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {editableBody}
    </section>
  );
}

interface DoorStandaloneInspectorProps {
  plan: ResolvedFloorPlanState;
  customization: HouseFloorplanCustomization;
  door: FloorDoorway;
  preferredRoomId?: FloorPlanRoomId | null;
  autoSafeDoorIds: string[];
  allowEditLocked: boolean;
  canModify: boolean;
  inline?: boolean;
  onToggleDoorLock: (doorId: string) => void;
  onApplyDoorAndSpalle: SimpleDoorMeasureEditorProps['onApply'];
  onToggleDoorFieldLock: (doorId: string, field: keyof DoorLockedFields) => void;
  onHideDoor?: (doorId: string) => void;
  onEnableSafeEditMode: () => void;
  onDisableSafeEditMode: () => void;
  onClose: () => void;
}

function DoorStandaloneInspector({
  plan,
  customization,
  door,
  preferredRoomId,
  autoSafeDoorIds,
  allowEditLocked,
  canModify,
  inline = false,
  onToggleDoorLock,
  onApplyDoorAndSpalle,
  onToggleDoorFieldLock,
  onHideDoor,
  onEnableSafeEditMode,
  onDisableSafeEditMode,
  onClose,
}: DoorStandaloneInspectorProps) {
  const widthM = round3(door.end - door.start);
  const doorH =
    door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1);
  const showDoorLeafThickness =
    !door.isWidePassage && !door.isFrenchDoor && !door.isWindow;
  const curLeafThickM = getDoorEffectiveLeafThicknessM(
    door,
    plan.defaultDoorLeafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M
  );
  const curFrameTopM =
    door.frameTopM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const curFrameSideM =
    door.frameSideM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const isDoorFullyLocked = Boolean(door.locked);
  const isDoorViewOnly = isDoorFullyLocked && !allowEditLocked;
  const adjacentIndoorRooms = useMemo(
    () => plan.rooms.filter((r) => !r.isOutdoor && isDoorOnRoomBoundary(door, r)),
    [door, plan.rooms]
  );
  const effectiveViewRoom = useMemo(() => {
    if (preferredRoomId) {
      const match = adjacentIndoorRooms.find((r) => r.id === preferredRoomId);
      if (match) return match;
    }
    return adjacentIndoorRooms[0] || null;
  }, [adjacentIndoorRooms, preferredRoomId]);
  const doorBounds = getDoorWallBounds(
    door,
    plan.rooms,
    plan.walls,
    plan,
    effectiveViewRoom?.id
  );
  const doorWallTotalM = Math.max(0.3, round3(doorBounds.max - doorBounds.min));
  const otherRoomDoorTotals = useMemo(() => {
    return adjacentIndoorRooms
      .filter((r) => r.id !== effectiveViewRoom?.id)
      .map((r) => {
        const b = getDoorWallBounds(door, plan.rooms, plan.walls, plan, r.id);
        return {
          roomId: r.id,
          label: r.shortName,
          totalM: Math.max(0.3, round3(b.max - b.min)),
        };
      })
      .filter((item) => Math.abs(item.totalM - doorWallTotalM) >= 0.015);
  }, [adjacentIndoorRooms, door, doorWallTotalM, effectiveViewRoom?.id, plan]);

  if (isDoorViewOnly) {
    const viewOnlyBody = (
      <>
        <div className={inline ? 'p-3 grid grid-cols-3 gap-x-3 gap-y-2' : 'p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-x-4 gap-y-3'}>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Larghezza
            </div>
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
              {formatHumanMeasurement(widthM)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Altezza
            </div>
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
              {formatHumanMeasurement(doorH)}
            </div>
          </div>
          {showDoorLeafThickness && (
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
                Spessore
              </div>
              <div className="text-xs sm:text-sm font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
                {formatHumanMeasurement(curLeafThickM)}
              </div>
            </div>
          )}
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Cornice lati
            </div>
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
              {formatHumanMeasurement(curFrameSideM)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Cornice sopra
            </div>
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
              {formatHumanMeasurement(curFrameTopM)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Parete totale
            </div>
            <div className="text-xs sm:text-sm font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
              {formatHumanMeasurement(doorWallTotalM)}
            </div>
          </div>
        </div>

        {otherRoomDoorTotals.length > 0 && (
          <div className="px-3.5 py-1.5 bg-slate-50/70 dark:bg-white/[0.02] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
            {otherRoomDoorTotals.map((item) => (
              <span key={item.roomId} className="whitespace-nowrap">
                Lato {item.label}:{' '}
                <strong className="font-mono font-semibold text-slate-700 dark:text-stone-200">
                  {formatHumanMeasurement(item.totalM)}
                </strong>
              </span>
            ))}
          </div>
        )}

        {canModify && (
          <div className="px-3.5 py-2.5 bg-slate-100/70 dark:bg-white/[0.025] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-500" />
              <span className="truncate">Apertura protetta</span>
            </span>
            <button
              type="button"
              onClick={onEnableSafeEditMode}
              title="Attiva modifica misure sicure"
              className="h-7 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <Unlock className="w-3 h-3 shrink-0" />
              <span>Sblocca modifica</span>
            </button>
          </div>
        )}
      </>
    );

    if (inline) {
      return (
        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] bg-white/80 dark:bg-transparent">
          {viewOnlyBody}
        </div>
      );
    }

    return (
      <section
        aria-label="Misure apertura sicura"
        className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
      >
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                {door.label || describeDoorKind(door)}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-stone-400 shrink-0">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Sicura</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli apertura"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {viewOnlyBody}
      </section>
    );
  }

  if (inline) {
    return (
      <div className="divide-y divide-sky-200/70 dark:divide-sky-500/20 bg-white/85 dark:bg-spesa-card/70">
        {isDoorFullyLocked && allowEditLocked && canModify && (
          <div className="px-3 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200 inline-flex items-center gap-1">
              <Unlock className="w-3 h-3 shrink-0" />
              <span>Modalità misure sicure attiva</span>
            </span>
            <button
              type="button"
              onClick={onDisableSafeEditMode}
              className="px-2 py-0.5 rounded bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 dark:text-amber-200 text-[10px] font-semibold shrink-0"
            >
              Blocca
            </button>
          </div>
        )}
        {canModify ? (
          <SimpleDoorMeasureEditor
            key={door.id}
            plan={plan}
            customization={customization}
            door={door}
            preferredRoomId={effectiveViewRoom?.id}
            allowEditLocked={allowEditLocked}
            canModify={canModify}
            onApply={onApplyDoorAndSpalle}
            onToggleFieldLock={onToggleDoorFieldLock}
            onEnableSafeEditMode={onEnableSafeEditMode}
          />
        ) : (
          <div className="p-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <div className="text-[10px] text-slate-500">Larghezza</div>
              <div className="font-bold tabular-nums">{formatHumanMeasurement(widthM)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Altezza</div>
              <div className="font-bold tabular-nums">{formatHumanMeasurement(doorH)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Parete totale</div>
              <div className="font-bold tabular-nums">{formatHumanMeasurement(doorWallTotalM)}</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const adjacentRooms = plan.rooms
    .filter((r) => isDoorOnRoomBoundary(door, r))
    .map((r) => r.shortName)
    .join(' · ');

  return (
    <section
      aria-label="Dettagli e modifica apertura"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              {door.label || describeDoorKind(door)}
            </h2>
            {(door.locked || door.lockedFields?.width) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-stone-400 shrink-0">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Sicura</span>
              </span>
            )}
            {!door.locked &&
              !door.lockedFields?.width &&
              autoSafeDoorIds.includes(door.id) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 dark:text-green-400 shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>Dedotta</span>
                </span>
              )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            {describeDoorKind(door)}
            {adjacentRooms ? ` · ${adjacentRooms}` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canModify && (
            <button
              type="button"
              onClick={() => onToggleDoorLock(door.id)}
              title={door.locked ? 'Sblocca apertura' : 'Segna come sicura'}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                door.locked
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
              }`}
            >
              {door.locked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline lg:hidden xl:inline">
                {door.locked ? 'Sicura' : 'Segna sicura'}
              </span>
            </button>
          )}

          {canModify &&
            onHideDoor &&
            (allowEditLocked ||
              !(
                door.locked ||
                (door.lockedFields && Object.values(door.lockedFields).some(Boolean))
              )) && (
              <button
                type="button"
                onClick={() => onHideDoor(door.id)}
                title="Rimuovi apertura"
                aria-label="Rimuovi apertura"
                className="w-8 h-8 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 inline-flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli apertura"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isDoorFullyLocked && allowEditLocked && canModify && (
        <div className="px-3.5 py-1.5 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200 inline-flex items-center gap-1">
            <Unlock className="w-3 h-3 shrink-0" />
            <span>Modalità misure sicure attiva</span>
          </span>
          <button
            type="button"
            onClick={onDisableSafeEditMode}
            className="px-2 py-0.5 rounded bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 dark:text-amber-200 text-[10px] font-semibold shrink-0"
          >
            Blocca
          </button>
        </div>
      )}

      {canModify && (
        <SimpleDoorMeasureEditor
          key={door.id}
          plan={plan}
          customization={customization}
          door={door}
          preferredRoomId={effectiveViewRoom?.id}
          allowEditLocked={allowEditLocked}
          canModify={canModify}
          onApply={onApplyDoorAndSpalle}
          onToggleFieldLock={onToggleDoorFieldLock}
          onEnableSafeEditMode={onEnableSafeEditMode}
        />
      )}
    </section>
  );
}

interface SimpleDoorMeasureEditorProps {
  plan: ResolvedFloorPlanState;
  customization: HouseFloorplanCustomization;
  door: FloorDoorway;
  preferredRoomId?: FloorPlanRoomId | null;
  allowEditLocked: boolean;
  canModify?: boolean;
  onApply: (options: {
    doorId: string;
    spallaBeforeM?: number;
    doorWidthM: number;
    spallaAfterM?: number;
    anchorSide?: 'start' | 'end';
    viewRoomId?: FloorPlanRoomId | null;
    moveCollinearWalls?: boolean;
    heightM?: number;
    frameTopM?: number;
    frameSideM?: number;
    leafThicknessM?: number;
    finishStyle?: DoorFinishStyle;
    locked?: boolean;
    lockedFields?: DoorLockedFields;
  }) => void;
  onToggleFieldLock: (doorId: string, field: keyof DoorLockedFields) => void;
  onEnableSafeEditMode?: () => void;
}

function SimpleDoorMeasureEditor({
  plan,
  door,
  preferredRoomId,
  allowEditLocked,
  onApply,
  onToggleFieldLock,
}: SimpleDoorMeasureEditorProps) {
  const curWidthM = Math.max(0.3, round3(door.end - door.start));
  const curHeightM = door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1);
  const curFrameTopM = door.frameTopM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const curFrameSideM = door.frameSideM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const curLeafThickM = getDoorEffectiveLeafThicknessM(
    door,
    plan.defaultDoorLeafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M
  );
  const curFinishStyle = getDoorDefaultFinishStyle(door);

  const [widthCmDraft, setWidthCmDraft] = useState(() => formatCmInputValue(curWidthM));
  const [heightMDraft, setHeightMDraft] = useState(() => String(curHeightM));
  const [frameTopCmDraft, setFrameTopCmDraft] = useState(() => formatCmInputValue(curFrameTopM));
  const [frameSideCmDraft, setFrameSideCmDraft] = useState(() => formatCmInputValue(curFrameSideM));
  const [leafThickCmDraft, setLeafThickCmDraft] = useState(() => formatCmInputValue(curLeafThickM));
  const [finishStyleDraft, setFinishStyleDraft] = useState<DoorFinishStyle>(curFinishStyle);

  useEffect(() => {
    setWidthCmDraft(formatCmInputValue(curWidthM));
    setHeightMDraft(String(curHeightM));
    setFrameTopCmDraft(formatCmInputValue(curFrameTopM));
    setFrameSideCmDraft(formatCmInputValue(curFrameSideM));
    setLeafThickCmDraft(formatCmInputValue(curLeafThickM));
    setFinishStyleDraft(curFinishStyle);
  }, [
    door.id,
    curWidthM,
    curHeightM,
    curFrameTopM,
    curFrameSideM,
    curLeafThickM,
    curFinishStyle,
  ]);

  const widthCm = parseCmInputValue(widthCmDraft);
  const parsedHeightM = Number(heightMDraft.replace(',', '.'));
  const frameTopCm = parseCmInputValue(frameTopCmDraft);
  const frameSideCm = parseCmInputValue(frameSideCmDraft);
  const leafThickCm = parseCmInputValue(leafThickCmDraft);

  const isValid =
    widthCm !== null &&
    widthCm >= 30 &&
    widthCm <= 1500 &&
    Number.isFinite(parsedHeightM) &&
    parsedHeightM >= 1.2 &&
    parsedHeightM <= 3.5 &&
    frameTopCm !== null &&
    frameTopCm >= 0 &&
    frameTopCm <= 40 &&
    frameSideCm !== null &&
    frameSideCm >= 0 &&
    frameSideCm <= 40 &&
    leafThickCm !== null &&
    leafThickCm >= 1.5 &&
    leafThickCm <= 15;

  const changedAny =
    isValid &&
    (Math.abs(widthCm! / 100 - curWidthM) >= 0.001 ||
      Math.abs(parsedHeightM - curHeightM) >= 0.005 ||
      Math.abs(frameTopCm! / 100 - curFrameTopM) >= 0.001 ||
      Math.abs(frameSideCm! / 100 - curFrameSideM) >= 0.001 ||
      Math.abs(leafThickCm! / 100 - curLeafThickM) >= 0.001 ||
      finishStyleDraft !== curFinishStyle);

  const widthLocked = Boolean(door.locked || isDoorFieldLocked(door, 'width'));
  const frameTopLocked = isDoorFieldLocked(door, 'frameTop');
  const frameSideLocked = isDoorFieldLocked(door, 'frameSide');
  const leafThickLocked = isDoorFieldLocked(door, 'leafThickness');
  const heightLocked = isDoorFieldLocked(door, 'height');
  const showLeafThickness = !door.isWidePassage && !door.isFrenchDoor && !door.isWindow;

  const applyWithOptions = (lockConfirmed: boolean) => {
    if (!isValid) return;
    onApply({
      doorId: door.id,
      doorWidthM: round3(widthCm! / 100),
      viewRoomId: preferredRoomId,
      heightM: round2(parsedHeightM),
      frameTopM: round3(frameTopCm! / 100),
      frameSideM: round3(frameSideCm! / 100),
      leafThicknessM: round3(leafThickCm! / 100),
      finishStyle: finishStyleDraft,
      ...(lockConfirmed
        ? {
            locked: true,
            lockedFields: {
              ...(door.lockedFields || {}),
              width: true,
            },
          }
        : {}),
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        applyWithOptions(false);
      }}
      className="flex-1 flex flex-col justify-between divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
        <div className={`px-3.5 py-2.5 ${widthLocked ? 'bg-emerald-50/45 dark:bg-emerald-950/15' : ''}`}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-medium text-slate-600 dark:text-stone-300">
              Lunghezza segmento
            </span>
            {widthLocked && !allowEditLocked ? (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                <Lock className="w-3 h-3" />
                <span>Sicura</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onToggleFieldLock(door.id, 'width')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-1 ${
                  widthLocked
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-stone-300'
                }`}
              >
                {widthLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                <span>{widthLocked ? 'Sicura' : 'Segna'}</span>
              </button>
            )}
          </div>
          <div className="flex items-baseline gap-1.5">
            <input
              type="number"
              inputMode="decimal"
              min={30}
              max={1500}
              step={0.5}
              disabled={widthLocked && !allowEditLocked}
              value={widthCmDraft}
              onChange={(e) => setWidthCmDraft(e.target.value)}
              className="w-full min-w-0 bg-transparent text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
            />
            <span className="text-xs text-slate-400 shrink-0">cm</span>
          </div>
        </div>

        <div className="px-3.5 py-2 grid grid-cols-2 gap-x-3 gap-y-2">
          <div>
            <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-stone-400">
              <span>Altezza</span>
              {heightLocked && <Lock className="w-2.5 h-2.5 text-emerald-600" />}
            </div>
            <div className="flex items-baseline gap-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={1.2}
                max={3.5}
                step={0.01}
                disabled={heightLocked && !allowEditLocked}
                value={heightMDraft}
                onChange={(e) => setHeightMDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">m</span>
            </div>
          </div>

          {showLeafThickness && (
            <div>
              <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-stone-400">
                <span>Spessore</span>
                {leafThickLocked && <Lock className="w-2.5 h-2.5 text-emerald-600" />}
              </div>
              <div className="flex items-baseline gap-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={1.5}
                  max={15}
                  step={0.5}
                  disabled={leafThickLocked && !allowEditLocked}
                  value={leafThickCmDraft}
                  onChange={(e) => setLeafThickCmDraft(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">cm</span>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-stone-400">
              <span>Cornice lati</span>
              {frameSideLocked && <Lock className="w-2.5 h-2.5 text-emerald-600" />}
            </div>
            <div className="flex items-baseline gap-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={40}
                step={0.5}
                disabled={frameSideLocked && !allowEditLocked}
                value={frameSideCmDraft}
                onChange={(e) => setFrameSideCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">cm</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-stone-400">
              <span>Cornice sopra</span>
              {frameTopLocked && <Lock className="w-2.5 h-2.5 text-emerald-600" />}
            </div>
            <div className="flex items-baseline gap-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={40}
                step={0.5}
                disabled={frameTopLocked && !allowEditLocked}
                value={frameTopCmDraft}
                onChange={(e) => setFrameTopCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">cm</span>
            </div>
          </div>

          <div className="col-span-2">
            <span className="text-[10.5px] text-slate-500 dark:text-stone-400 block">
              Finitura
            </span>
            <select
              aria-label="Finitura porta o cornice"
              value={finishStyleDraft}
              onChange={(e) => setFinishStyleDraft(e.target.value as DoorFinishStyle)}
              className="w-full bg-transparent text-xs font-semibold text-slate-900 dark:text-stone-100 focus:outline-none cursor-pointer"
            >
              <option value="white_silver">Bianca + argento</option>
              <option value="beige_brown">Beige marroncino</option>
              <option value="dark_slate">Antracite</option>
            </select>
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2.5 flex items-center gap-2 shrink-0">
        {!widthLocked && (
          <button
            type="button"
            disabled={!isValid}
            onClick={() => applyWithOptions(true)}
            className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Salva sicura</span>
          </button>
        )}
        <button
          type="submit"
          disabled={!isValid || !changedAny}
          className="flex-1 h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>Applica</span>
        </button>
      </div>
    </form>
  );
}

interface RoomDetailsInspectorProps {
  plan: ResolvedFloorPlanState;
  room: ResolvedFloorPlanRoom;
  roomWalls: ResolvedWallSegment[];
  roomOpenBoundaries: ResolvedWallSegment[];
  roomDoors: FloorDoorway[];
  lockedWallIds: string[];
  hiddenDoorIds?: string[];
  doorOverrides?: Record<string, DoorOverride>;
  customVerifiedMeasures?: VerifiedRoomMeasuresMap | null;
  isSheetLockedInDb?: boolean;
  selectedWall: ResolvedWallSegment | null;
  selectedDoor: FloorDoorway | null;
  activeOpenBoundary: ResolvedWallSegment | null;
  activeEdgeIndex: number | null;
  isWallSegmentLocked: (wall: ResolvedWallSegment) => boolean;
  allowEditLocked: boolean;
  canModify: boolean;
  externalLongPressRequest: { key: string; nonce: number } | null;
  onFocus3D: () => void;
  onClose: () => void;
  onSelectDoor: (doorId: string) => void;
  onSelectWall: (wallId: string) => void;
  onSelectOpenBoundary: (edgeIdx: number, boundaryId?: string | null) => void;
  onSelectVerifiedItem?: (item: EvaluatedTapeMeasureItem) => void;
  onOpenSchedaEditor?: () => void;
  onDeleteSchedaDraft?: () => void;
  onApplyWallMeasure: (
    wall: ResolvedWallSegment,
    targetCm: number,
    lockConfirmed: boolean,
    anchor: 'start' | 'end',
    allowDeducedOverride?: boolean
  ) => void;
  onApplyDoorSegmentLength: (
    doorId: string,
    targetCm: number,
    lockConfirmed: boolean,
    preferredRoomId?: FloorPlanRoomId | null
  ) => void;
  onCommitOpenBoundaryResize: (
    edgeIndex: number,
    targetM: number,
    lockAfter: boolean,
    chosenAnchor?: 'start' | 'end'
  ) => void;
  onToggleWallLock: (wall: ResolvedWallSegment) => void;
  onToggleDoorLock: (doorId: string) => void;
  onToggleEdgeLock: (roomId: FloorPlanRoomId, edgeIdx: number) => void;
  onHideWall?: (wallId: string) => void;
  onRestoreOpenBoundary?: (ob: ResolvedWallSegment) => void;
  onHideDoor?: (doorId: string) => void;
  onRestoreDoor?: (doorId: string) => void;
  onEnableSafeEditMode: () => void;
  onDisableSafeEditMode: () => void;
}

function getRoomPerimeterSortKey(
  polygon: readonly FloorPoint[],
  seg: { x1: number; y1: number; x2: number; y2: number } & Partial<ResolvedWallSegment>,
  roomId: FloorPlanRoomId
): number {
  const poly = ensureClockwisePolygon([...polygon]);
  if (poly.length < 3) return 0;
  const visSegs =
    'id' in seg && seg.id ? getWallVisibleSegments(seg as ResolvedWallSegment, roomId) : [];
  const targetSeg =
    visSegs.length > 0
      ? visSegs.reduce((best, s) =>
          Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > Math.hypot(best.x2 - best.x1, best.y2 - best.y1)
            ? s
            : best
        )
      : { x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2 };
  const mx = (targetSeg.x1 + targetSeg.x2) / 2;
  const my = (targetSeg.y1 + targetSeg.y2) / 2;
  const sdx = targetSeg.x2 - targetSeg.x1;
  const sdy = targetSeg.y2 - targetSeg.y1;
  const slen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / slen;
  const suy = sdy / slen;

  let bestIdx = 0;
  let bestScore = Infinity;
  let bestT = 0;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const elen = Math.hypot(edx, edy);
    if (elen < 0.02) continue;
    const eux = edx / elen;
    const euy = edy / elen;
    const align = Math.abs(sux * eux + suy * euy);
    const t = Math.max(0, Math.min(1, ((mx - a.x) * edx + (my - a.y) * edy) / (elen * elen)));
    const px = a.x + edx * t;
    const py = a.y + edy * t;
    const dist = Math.hypot(mx - px, my - py);
    const score = dist + (align < 0.7 ? 1.0 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
      bestT = t;
    }
  }
  return bestIdx + bestT * 0.99;
}

type MeasureRowEntry =
  | {
      itemKey: string;
      kind: 'wall';
      order: number;
      isVerified: boolean;
      isExact?: boolean;
      label: string;
      lengthM: number;
      expectedM?: number;
      isLocked: boolean;
      wall: ResolvedWallSegment | null;
      sortKey: number;
    }
  | {
      itemKey: string;
      kind: 'door';
      order: number;
      isVerified: boolean;
      isExact?: boolean;
      label: string;
      lengthM: number;
      expectedM?: number;
      isLocked: boolean;
      door: FloorDoorway | null;
      sortKey: number;
    }
  | {
      itemKey: string;
      kind: 'open';
      order: number;
      isVerified: boolean;
      isExact?: boolean;
      label: string;
      lengthM: number;
      expectedM?: number;
      isLocked: boolean;
      edgeIndex: number;
      boundary: ResolvedWallSegment | null;
      sortKey: number;
    };

function RoomDetailsInspector({
  plan,
  room,
  roomWalls,
  roomOpenBoundaries,
  roomDoors,
  lockedWallIds,
  hiddenDoorIds = [],
  doorOverrides,
  customVerifiedMeasures,
  isSheetLockedInDb = false,
  selectedWall,
  selectedDoor,
  activeOpenBoundary,
  activeEdgeIndex,
  isWallSegmentLocked,
  allowEditLocked,
  canModify,
  externalLongPressRequest,
  onFocus3D,
  onClose,
  onSelectDoor,
  onSelectWall,
  onSelectOpenBoundary,
  onSelectVerifiedItem,
  onOpenSchedaEditor,
  onDeleteSchedaDraft,
  onApplyWallMeasure,
  onApplyDoorSegmentLength,
  onCommitOpenBoundaryResize,
  onToggleWallLock,
  onToggleDoorLock,
  onToggleEdgeLock,
  onHideWall,
  onRestoreOpenBoundary,
  onHideDoor,
  onRestoreDoor,
  onEnableSafeEditMode,
  onDisableSafeEditMode,
}: RoomDetailsInspectorProps) {
  const listBodyRef = useRef<HTMLDivElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickKeyRef = useRef<string | null>(null);
  const prevLongPressNonceRef = useRef<number | null>(null);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [cmDraft, setCmDraft] = useState('');
  const [anchorSide, setAnchorSide] = useState<'start' | 'end'>('start');
  const [lockOnSave, setLockOnSave] = useState(false);

  const lockedWallSet = useMemo(() => new Set(lockedWallIds), [lockedWallIds]);

  const verifiedMeasures: EvaluatedTapeMeasureItem[] = useMemo(
    () => evaluateRoomVerifiedMeasures(plan, room.id, customVerifiedMeasures),
    [plan, room.id, customVerifiedMeasures]
  );

  const { verifiedRows, unverifiedRows, allRows } = useMemo(() => {
    const vRows: MeasureRowEntry[] = [];
    const coveredWallIds = new Set<string>();
    const coveredDoorIds = new Set<string>();
    const coveredOpenEdgeIndices = new Set<number>();

    for (const vm of verifiedMeasures) {
      if (vm.targetKind === 'door') {
        const targetDoorId = vm.resolvedTargetId || vm.targetId;
        const door =
          roomDoors.find((d) => d.id === targetDoorId) ||
          plan.doors.find((d) => d.id === targetDoorId) ||
          null;
        coveredDoorIds.add(targetDoorId);
        coveredDoorIds.add(vm.targetId);
        if (door) coveredDoorIds.add(door.id);
        vRows.push({
          itemKey: `door:${targetDoorId}`,
          kind: 'door',
          order: vm.order,
          isVerified: true,
          isExact: vm.isExact,
          label: vm.label,
          lengthM: vm.actualM ?? vm.expectedM,
          expectedM: vm.expectedM,
          isLocked: vm.isLocked,
          door,
          sortKey: vm.order,
        });
      } else if (vm.targetKind === 'open') {
        const targetObId = vm.resolvedTargetId || vm.targetId;
        const ob =
          roomOpenBoundaries.find((o) => o.id === targetObId) ||
          (plan.openBoundaries || []).find((o) => o.id === targetObId) ||
          null;
        const edgeIdx =
          ob !== null
            ? (ob.polygonEdgeIndex ?? findMatchingPolygonEdgeIndex(room.polygon, ob) ?? 0)
            : 0;
        coveredOpenEdgeIndices.add(edgeIdx);
        vRows.push({
          itemKey: `open:${edgeIdx}`,
          kind: 'open',
          order: vm.order,
          isVerified: true,
          isExact: vm.isExact,
          label: vm.label,
          lengthM: vm.actualM ?? vm.expectedM,
          expectedM: vm.expectedM,
          isLocked: vm.isLocked,
          edgeIndex: edgeIdx,
          boundary: ob,
          sortKey: vm.order,
        });
      } else {
        const targetWallId = vm.resolvedTargetId || vm.targetId;
        const wall =
          roomWalls.find((w) => w.id === targetWallId) ||
          plan.walls.find((w) => w.id === targetWallId) ||
          null;
        coveredWallIds.add(targetWallId);
        coveredWallIds.add(vm.targetId);
        if (wall) coveredWallIds.add(wall.id);
        vRows.push({
          itemKey: `wall:${wall?.id ?? targetWallId}`,
          kind: 'wall',
          order: vm.order,
          isVerified: true,
          isExact: vm.isExact,
          label: vm.label,
          lengthM: vm.actualM ?? vm.expectedM,
          expectedM: vm.expectedM,
          isLocked: vm.isLocked,
          wall,
          sortKey: vm.order,
        });
      }
    }

    const uRows: MeasureRowEntry[] = [];

    for (const w of roomWalls) {
      if (coveredWallIds.has(w.id)) continue;
      const lengthM = getWallVisibleLengthM(w, room.id);
      if (lengthM < 0.015) continue;
      const isLocked = isWallSegmentLocked(w) || lockedWallSet.has(w.id);
      uRows.push({
        itemKey: `wall:${w.id}`,
        kind: 'wall',
        order: 0,
        isVerified: false,
        label: w.label || w.id,
        lengthM,
        isLocked,
        wall: w,
        sortKey: getRoomPerimeterSortKey(room.polygon, w, room.id),
      });
    }

    for (const ob of roomOpenBoundaries) {
      const edgeIdx =
        ob.polygonEdgeIndex ?? findMatchingPolygonEdgeIndex(room.polygon, ob) ?? 0;
      const isHiddenWallBoundary = ob.id.startsWith('open_wall_');
      if (!isHiddenWallBoundary && coveredOpenEdgeIndices.has(edgeIdx)) continue;
      uRows.push({
        itemKey: isHiddenWallBoundary ? `open_wall:${ob.id}` : `open:${edgeIdx}`,
        kind: 'open',
        order: 0,
        isVerified: false,
        label: ob.label || `Confine #${edgeIdx + 1}`,
        lengthM: ob.length,
        isLocked: room.lockedEdges.includes(edgeIdx),
        edgeIndex: edgeIdx,
        boundary: ob,
        sortKey: getRoomPerimeterSortKey(room.polygon, ob, room.id),
      });
    }

    for (const d of roomDoors) {
      if (coveredDoorIds.has(d.id)) continue;
      const dCoords = {
        x1: d.orientation === 'h' ? d.start : d.pos,
        y1: d.orientation === 'v' ? d.start : d.pos,
        x2: d.orientation === 'h' ? d.end : d.pos,
        y2: d.orientation === 'v' ? d.end : d.pos,
      };
      uRows.push({
        itemKey: `door:${d.id}`,
        kind: 'door',
        order: 0,
        isVerified: false,
        label: d.label || describeDoorKind(d),
        lengthM: round3(d.end - d.start),
        isLocked: Boolean(d.locked || isDoorFieldLocked(d, 'width')),
        door: d,
        sortKey: getRoomPerimeterSortKey(room.polygon, dCoords, room.id) + 0.004,
      });
    }

    uRows.sort((a, b) => a.sortKey - b.sortKey);

    const numberedVerified = vRows.map((row, idx) => ({ ...row, order: idx + 1 }));
    const numberedUnverified = uRows.map((row, idx) => ({
      ...row,
      order: numberedVerified.length + idx + 1,
    }));

    return {
      verifiedRows: numberedVerified,
      unverifiedRows: numberedUnverified,
      allRows: [...numberedVerified, ...numberedUnverified],
    };
  }, [
    isWallSegmentLocked,
    lockedWallSet,
    plan.doors,
    plan.openBoundaries,
    plan.walls,
    room.id,
    room.lockedEdges,
    room.polygon,
    roomDoors,
    roomOpenBoundaries,
    roomWalls,
    verifiedMeasures,
  ]);

  const removedRoomDoors = useMemo(() => {
    if (!hiddenDoorIds || hiddenDoorIds.length === 0) return [];
    const hiddenSet = new Set(hiddenDoorIds);
    return FLOORPLAN_DOORS.filter((d) => {
      if (!hiddenSet.has(d.id)) return false;
      const ov = doorOverrides?.[d.id];
      const probeDoor: FloorDoorway = ov
        ? {
            ...d,
            ...(typeof ov.pos === 'number' && Number.isFinite(ov.pos) ? { pos: ov.pos } : {}),
            ...(Number.isFinite(ov.start) && Number.isFinite(ov.end)
              ? { start: ov.start, end: ov.end }
              : {}),
          }
        : d;
      return isDoorOnRoomBoundary(probeDoor, room) || isDoorOnRoomBoundary(d, room);
    });
  }, [doorOverrides, hiddenDoorIds, room]);

  // Reset inline editing when switching rooms
  useEffect(() => {
    setEditingKey(null);
  }, [room.id]);

  // Open inline editor when user long-presses a segment directly on the 2D/3D map
  useEffect(() => {
    if (!externalLongPressRequest) return;
    if (prevLongPressNonceRef.current === externalLongPressRequest.nonce) return;
    prevLongPressNonceRef.current = externalLongPressRequest.nonce;
    const match = allRows.find((r) => r.itemKey === externalLongPressRequest.key);
    if (!match || !canModify) return;
    setEditingKey(match.itemKey);
    setCmDraft(formatCmInputValue(match.lengthM));
    setAnchorSide('start');
    setLockOnSave(match.isLocked);
  }, [allRows, canModify, externalLongPressRequest]);

  // Focus input automatically when row enters editable state
  useEffect(() => {
    if (!editingKey) return;
    const row = allRows.find((r) => r.itemKey === editingKey);
    if (!row || (row.isLocked && !allowEditLocked)) return;
    const t = window.setTimeout(() => {
      inlineInputRef.current?.focus();
      inlineInputRef.current?.select();
    }, 30);
    return () => window.clearTimeout(t);
  }, [allowEditLocked, editingKey, allRows]);

  // Clean up any active long-press timer on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const selectRowTarget = (row: MeasureRowEntry) => {
    triggerHaptic('selection');
    if (row.kind === 'door' && row.door) {
      onSelectDoor(row.door.id);
    } else if (row.kind === 'wall' && row.wall) {
      onSelectWall(row.wall.id);
    } else if (row.kind === 'open') {
      onSelectOpenBoundary(row.edgeIndex, row.boundary?.id ?? null);
    }
  };

  const openInlineEditor = (row: MeasureRowEntry) => {
    if (!canModify) return;
    triggerHaptic('medium');
    selectRowTarget(row);
    setEditingKey(row.itemKey);
    setCmDraft(formatCmInputValue(row.lengthM));
    setAnchorSide('start');
    setLockOnSave(row.isLocked);
  };

  const hasAnyLockedRow = allRows.some((r) => r.isLocked);
  const verifiedExactCount = verifiedMeasures.filter((m) => m.isExact).length;

  const isRowSelected = (row: MeasureRowEntry): boolean => {
    if (row.kind === 'wall') return Boolean(selectedWall && row.wall && selectedWall.id === row.wall.id);
    if (row.kind === 'door') return Boolean(selectedDoor && row.door && selectedDoor.id === row.door.id);
    return Boolean(
      !selectedWall &&
        !selectedDoor &&
        activeOpenBoundary &&
        (row.boundary ? activeOpenBoundary.id === row.boundary.id : activeEdgeIndex === row.edgeIndex)
    );
  };

  const handlePadlockClick = (row: MeasureRowEntry) => {
    if (!canModify) return;
    if (row.isLocked && !allowEditLocked) {
      openInlineEditor(row);
      return;
    }
    triggerHaptic('selection');
    if (row.kind === 'wall' && row.wall) {
      onToggleWallLock(row.wall);
    } else if (row.kind === 'door' && row.door) {
      onToggleDoorLock(row.door.id);
    } else if (row.kind === 'open') {
      onToggleEdgeLock(room.id, row.edgeIndex);
    }
  };

  const renderMeasureRow = (row: MeasureRowEntry) => {
    const selected = isRowSelected(row);
    const isEditing = editingKey === row.itemKey;
    const isBlockedByLock = row.isLocked && !allowEditLocked;
    const isSpecMismatch = Boolean(row.isVerified && row.isExact === false);
    const isRowGreen = !isSpecMismatch && Boolean(row.isLocked || (row.isVerified && row.isExact));
    const canTogglePadlock =
      canModify &&
      (row.kind === 'open' ||
        (row.kind === 'wall' && Boolean(row.wall)) ||
        (row.kind === 'door' && Boolean(row.door)));
    const parsedCm = parseCmInputValue(cmDraft);
    const isDoor = row.kind === 'door';
    const isValidEdit =
      parsedCm !== null &&
      (isDoor ? parsedCm >= 30 && parsedCm <= 1500 : parsedCm >= 5 && parsedCm <= 2000);

    let anchorLabels: { startLabel: string; endLabel: string } | null = null;
    if (isEditing && !isDoor && row.kind === 'wall' && row.wall) {
      anchorLabels = {
        startLabel: row.wall.orientation === 'h' ? 'Fissa sx' : 'Fissa N',
        endLabel: row.wall.orientation === 'h' ? 'Fissa dx' : 'Fissa S',
      };
    } else if (isEditing && row.kind === 'open') {
      anchorLabels = describePolygonEdgeAnchorLabels(room.polygon, row.edgeIndex);
    }

    const rowSurfaceClass = isSpecMismatch
      ? selected
        ? 'bg-fuchsia-100/85 dark:bg-fuchsia-500/20 border-l-2 border-l-fuchsia-600'
        : 'bg-fuchsia-50/75 hover:bg-fuchsia-100/60 dark:bg-fuchsia-950/25 dark:hover:bg-fuchsia-500/15 border-l-2 border-l-fuchsia-500'
      : isRowGreen
        ? selected
          ? 'bg-emerald-100/80 dark:bg-emerald-500/20'
          : 'bg-emerald-50/55 hover:bg-emerald-100/50 dark:bg-emerald-950/20 dark:hover:bg-emerald-500/12'
        : selected
          ? 'bg-slate-100/90 dark:bg-white/[0.07]'
          : 'bg-white hover:bg-slate-50 dark:bg-transparent dark:hover:bg-white/[0.03]';

    const valueColorClass = isSpecMismatch
      ? 'text-fuchsia-800 dark:text-fuchsia-300'
      : isRowGreen
        ? 'text-emerald-800 dark:text-emerald-300'
        : 'text-slate-800 dark:text-stone-100';

    const orderColorClass = isSpecMismatch
      ? 'text-fuchsia-700 dark:text-fuchsia-300'
      : isRowGreen
        ? 'text-emerald-700/80 dark:text-emerald-400/85'
        : 'text-slate-400 dark:text-stone-500';

    const padlockTitle = !canModify
      ? row.isLocked
        ? 'Misura sicura'
        : 'Misura non bloccata'
      : row.isLocked
        ? allowEditLocked
          ? 'Sblocca misura sicura'
          : 'Misura sicura · attiva modalità sicura per sbloccare'
        : 'Clicca per impostare come sicura';

    const canDeleteDoor = Boolean(
      canModify &&
        onHideDoor &&
        row.kind === 'door' &&
        row.door &&
        (allowEditLocked ||
          !(
            row.isLocked ||
            row.door.locked ||
            (row.door.lockedFields && Object.values(row.door.lockedFields).some(Boolean))
          ))
    );
    const canDeleteWall = Boolean(
      canModify &&
        onHideWall &&
        row.kind === 'wall' &&
        row.wall &&
        (allowEditLocked || !row.isLocked)
    );
    const canRestoreWall = Boolean(
      canModify &&
        onRestoreOpenBoundary &&
        row.kind === 'open' &&
        row.boundary &&
        row.boundary.id.startsWith('open_wall_') &&
        (allowEditLocked || !row.isLocked)
    );

    if (isEditing && canModify) {
      return (
        <div
          key={row.itemKey}
          className={`px-3.5 py-2.5 space-y-2 ${
            isSpecMismatch
              ? 'bg-amber-50/75 dark:bg-amber-950/25'
              : isRowGreen
                ? 'bg-emerald-50/75 dark:bg-emerald-950/25'
                : 'bg-slate-50/90 dark:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`font-mono text-[10.5px] font-semibold tabular-nums shrink-0 ${orderColorClass}`}>
                #{row.order}
              </span>
              {row.isLocked ? (
                <Lock className={`w-3.5 h-3.5 shrink-0 ${isRowGreen ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-stone-400'}`} />
              ) : (
                <Unlock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
              )}
              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                {row.label}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {canDeleteDoor && row.kind === 'door' && row.door && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingKey(null);
                    onHideDoor?.(row.door!.id);
                  }}
                  title="Rimuovi apertura"
                  aria-label="Rimuovi apertura"
                  className="w-6 h-6 rounded-md text-rose-600 hover:bg-rose-100/80 dark:text-rose-400 dark:hover:bg-rose-500/15 inline-flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              {canDeleteWall && row.kind === 'wall' && row.wall && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingKey(null);
                    onHideWall?.(row.wall!.id);
                  }}
                  title="Rimuovi parete"
                  aria-label="Rimuovi parete"
                  className="w-6 h-6 rounded-md text-rose-600 hover:bg-rose-100/80 dark:text-rose-400 dark:hover:bg-rose-500/15 inline-flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              {canRestoreWall && row.kind === 'open' && row.boundary && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingKey(null);
                    onRestoreOpenBoundary?.(row.boundary!);
                  }}
                  title="Ripristina parete"
                  aria-label="Ripristina parete"
                  className="w-6 h-6 rounded-md text-indigo-600 hover:bg-indigo-100/80 dark:text-indigo-400 dark:hover:bg-indigo-500/15 inline-flex items-center justify-center shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                aria-label="Annulla modifica"
                className="w-6 h-6 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {isBlockedByLock ? (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 leading-snug">
                Misura sicura · attiva la modalità sicura per modificarla
              </span>
              <button
                type="button"
                onClick={() => {
                  onEnableSafeEditMode();
                  setCmDraft(formatCmInputValue(row.lengthM));
                }}
                className="h-7 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors"
              >
                <Unlock className="w-3 h-3 shrink-0" />
                <span>Attiva modalità sicura</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isValidEdit || parsedCm === null) return;
                if (row.kind === 'door' && row.door) {
                  onApplyDoorSegmentLength(row.door.id, parsedCm, lockOnSave, room.id);
                } else if (row.kind === 'wall' && row.wall) {
                  onApplyWallMeasure(row.wall, parsedCm, lockOnSave, anchorSide, true);
                } else if (row.kind === 'open') {
                  onCommitOpenBoundaryResize(
                    row.edgeIndex,
                    round3(parsedCm / 100),
                    lockOnSave,
                    anchorSide
                  );
                }
                setEditingKey(null);
              }}
              className="space-y-2"
            >
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-indigo-500/30">
                  <input
                    ref={inlineInputRef}
                    type="number"
                    inputMode="decimal"
                    min={isDoor ? 30 : 5}
                    max={isDoor ? 1500 : 2000}
                    step={0.5}
                    value={cmDraft}
                    onChange={(e) => setCmDraft(e.target.value)}
                    aria-label={`Misura ${row.label} in centimetri`}
                    className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">cm</span>
                </div>
                <button
                  type="submit"
                  disabled={!isValidEdit}
                  className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Applica</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                {anchorLabels ? (
                  <div className="inline-flex items-center rounded-md bg-slate-200/70 dark:bg-white/[0.08] p-0.5">
                    <button
                      type="button"
                      onClick={() => setAnchorSide('start')}
                      className={`px-2 py-0.5 rounded font-medium transition-colors ${
                        anchorSide === 'start'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {anchorLabels.startLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnchorSide('end')}
                      className={`px-2 py-0.5 rounded font-medium transition-colors ${
                        anchorSide === 'end'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      {anchorLabels.endLabel}
                    </button>
                  </div>
                ) : (
                  <span className="text-[10.5px] text-slate-400 dark:text-stone-500">
                    Solo lunghezza segmento
                  </span>
                )}

                {!row.isLocked && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-stone-300 select-none">
                    <input
                      type="checkbox"
                      checked={lockOnSave}
                      onChange={(e) => setLockOnSave(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Segna sicura</span>
                  </label>
                )}
              </div>
            </form>
          )}
        </div>
      );
    }

    return (
      <div
        key={row.itemKey}
        role="button"
        tabIndex={0}
        onPointerDown={(e) => {
          if (!canModify) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          clearLongPressTimer();
          pointerStartRef.current = { x: e.clientX, y: e.clientY };
          longPressTimerRef.current = window.setTimeout(() => {
            longPressTimerRef.current = null;
            suppressClickKeyRef.current = row.itemKey;
            openInlineEditor(row);
          }, 450);
        }}
        onPointerMove={(e) => {
          if (!pointerStartRef.current || longPressTimerRef.current === null) return;
          const dist = Math.hypot(
            e.clientX - pointerStartRef.current.x,
            e.clientY - pointerStartRef.current.y
          );
          if (dist > 8) {
            clearLongPressTimer();
          }
        }}
        onPointerUp={clearLongPressTimer}
        onPointerCancel={clearLongPressTimer}
        onPointerLeave={clearLongPressTimer}
        onContextMenu={(e) => {
          if (canModify) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (e.key === 'F2' && canModify) {
            e.preventDefault();
            openInlineEditor(row);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectRowTarget(row);
          }
        }}
        onClick={() => {
          if (suppressClickKeyRef.current === row.itemKey) {
            suppressClickKeyRef.current = null;
            return;
          }
          selectRowTarget(row);
        }}
        title={canModify ? 'Tocca per evidenziare · Tieni premuto per modificare' : undefined}
        className={`w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs select-none cursor-pointer transition-colors ${rowSurfaceClass}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span className={`font-mono text-[10.5px] font-semibold tabular-nums shrink-0 min-w-[20px] ${orderColorClass}`}>
            #{row.order}
          </span>
          <button
            type="button"
            disabled={!canTogglePadlock}
            title={padlockTitle}
            aria-label={padlockTitle}
            onPointerDown={(e) => {
              e.stopPropagation();
              clearLongPressTimer();
            }}
            onClick={(e) => {
              e.stopPropagation();
              handlePadlockClick(row);
            }}
            className={`w-6 h-6 -ml-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors ${
              row.isLocked
                ? isSpecMismatch
                  ? 'text-amber-700 hover:bg-amber-200/50 dark:text-amber-400 dark:hover:bg-amber-500/20'
                  : 'text-emerald-700 hover:bg-emerald-200/50 dark:text-emerald-400 dark:hover:bg-emerald-500/20'
                : canTogglePadlock
                  ? 'text-slate-400 hover:text-emerald-700 hover:bg-emerald-100/70 dark:text-stone-500 dark:hover:text-emerald-300 dark:hover:bg-emerald-500/15'
                  : 'text-slate-300 dark:text-stone-600 cursor-default'
            }`}
          >
            {row.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <span
            className={`truncate font-medium ${
              isRowGreen || row.isVerified
                ? 'text-slate-900 dark:text-stone-100'
                : 'text-slate-700 dark:text-stone-200'
            }`}
          >
            {row.label}
          </span>
        </span>

        <span className={`flex items-center gap-1.5 shrink-0 font-mono text-xs font-semibold tabular-nums ${valueColorClass}`}>
          <span>
            {formatHumanMeasurement(row.isVerified && row.expectedM !== undefined ? row.expectedM : row.lengthM)}
          </span>
          {isRowGreen && (
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          {isSpecMismatch && row.lengthM !== undefined && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-fuchsia-700 dark:text-fuchsia-300">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>mappa {formatHumanMeasurement(row.lengthM)}</span>
            </span>
          )}
          {canDeleteDoor && row.kind === 'door' && row.door && (
            <button
              type="button"
              title="Rimuovi apertura non sicura"
              aria-label={`Rimuovi ${row.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                clearLongPressTimer();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onHideDoor?.(row.door!.id);
              }}
              className={`w-6 h-6 -mr-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors ${
                selected
                  ? 'text-rose-600 bg-rose-50 hover:bg-rose-100 dark:text-rose-400 dark:bg-rose-500/15 dark:hover:bg-rose-500/25'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-stone-500 dark:hover:text-rose-300 dark:hover:bg-rose-500/15'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          {canDeleteWall && row.kind === 'wall' && row.wall && (
            <button
              type="button"
              title={row.isLocked ? 'Rimuovi parete' : 'Rimuovi parete non sicura'}
              aria-label={`Rimuovi ${row.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                clearLongPressTimer();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onHideWall?.(row.wall!.id);
              }}
              className={`w-6 h-6 -mr-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors ${
                selected
                  ? 'text-rose-600 bg-rose-50 hover:bg-rose-100 dark:text-rose-400 dark:bg-rose-500/15 dark:hover:bg-rose-500/25'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-stone-500 dark:hover:text-rose-300 dark:hover:bg-rose-500/15'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          {canRestoreWall && row.kind === 'open' && row.boundary && (
            <button
              type="button"
              title="Ripristina parete rimossa"
              aria-label={`Ripristina ${row.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                clearLongPressTimer();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onRestoreOpenBoundary?.(row.boundary!);
              }}
              className={`w-6 h-6 -mr-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors ${
                selected
                  ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-400 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25'
                  : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:text-stone-500 dark:hover:text-indigo-300 dark:hover:bg-indigo-500/15'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </span>
      </div>
    );
  };

  return (
    <section
      aria-label="Misure stanza"
      className="flex flex-col h-full divide-y divide-slate-200/75 dark:divide-white/[0.07]"
    >
      {/* Compact Room Header */}
      <div className="px-3.5 py-2.5 shrink-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            {room.name}
          </h2>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            {room.isOutdoor ? 'Spazio esterno' : 'Ambiente interno'} · {allRows.length}{' '}
            {allRows.length === 1 ? 'segmento' : 'segmenti'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canModify && hasAnyLockedRow && (
            <button
              type="button"
              onClick={allowEditLocked ? onDisableSafeEditMode : onEnableSafeEditMode}
              title={allowEditLocked ? 'Disattiva modalità sicura' : 'Attiva modalità sicura'}
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                allowEditLocked
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] text-slate-600 dark:text-stone-300 hover:bg-slate-50'
              }`}
            >
              {allowEditLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              <span className="hidden sm:inline">{allowEditLocked ? 'Sicura attiva' : 'Sicura'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onFocus3D}
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-100/90 hover:bg-slate-200/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-stone-100 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>3D</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Deseleziona stanza"
            className="w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Single Section: Misure reali col metro */}
      <div ref={listBodyRef} className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between px-0.5 gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5">
            <Ruler className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Misure reali col metro</span>
          </span>
        {verifiedRows.length > 0 && (
            <span
              className={`text-[10.5px] font-mono font-semibold tabular-nums ${
                verifiedExactCount === verifiedRows.length
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-fuchsia-700 dark:text-fuchsia-300'
              }`}
            >
              {verifiedExactCount}/{verifiedRows.length} OK
            </span>
          )}
        </div>

        {allRows.length > 0 ? (
          <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] overflow-hidden divide-y divide-slate-200/75 dark:divide-white/[0.07]">
            {verifiedRows.map(renderMeasureRow)}
            {unverifiedRows.map(renderMeasureRow)}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
            Nessun segmento rilevato per questa stanza.
          </p>
        )}

        {canModify && allRows.length > 0 && (
          <p className="text-[11px] text-slate-400 dark:text-stone-500 px-0.5 leading-snug">
            Tieni premuta una voce per modificare la misura.
          </p>
        )}

        {removedRoomDoors.length > 0 && (
          <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.025] px-3 py-2 space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Aperture rimosse
            </div>
            {removedRoomDoors.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-stone-300"
              >
                <span className="truncate font-medium">{d.label || describeDoorKind(d)}</span>
                {canModify && onRestoreDoor && (
                  <button
                    type="button"
                    onClick={() => onRestoreDoor(d.id)}
                    className="h-6 px-2 rounded-md border border-slate-200 dark:border-white/15 bg-white hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Ripristina</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {verifiedMeasures.length > 0 ? (
          <div className="pt-1">
            <SchedaMetroCard
              room={room}
              items={verifiedMeasures}
              isLockedInDb={isSheetLockedInDb}
              canModify={canModify}
              showOpenRoomAction={false}
              selectedWallId={selectedWall?.id ?? null}
              selectedDoorId={selectedDoor?.id ?? null}
              selectedOpenBoundaryId={activeOpenBoundary?.id ?? null}
              onSelectItem={onSelectVerifiedItem}
              onEditDraft={onOpenSchedaEditor}
              onDeleteDraft={onDeleteSchedaDraft}
            />
          </div>
        ) : (
          canModify &&
          onOpenSchedaEditor &&
          !isSheetLockedInDb && (
            <button
              type="button"
              onClick={onOpenSchedaEditor}
              className="w-full h-9 px-3 rounded-xl border border-dashed border-emerald-400/70 dark:border-emerald-500/40 bg-emerald-50/50 hover:bg-emerald-100/60 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Aggiungi scheda metro {room.shortName}</span>
            </button>
          )
        )}
      </div>
    </section>
  );
}

interface FurnitureInspectorProps {
  furniture: FloorFurnitureItem;
  roomName: string | null;
  researches: ProductResearchRecord[];
  canModify: boolean;
  isCustom: boolean;
  hasOverride: boolean;
  onUpdate: (
    patch: Partial<Omit<FurnitureOverride, 'linkedProductId'>> & {
      linkedProductId?: string | null;
    }
  ) => void;
  onReset: () => void;
  onDelete: () => void;
  onOpenProductResearch?: (researchId: string) => void;
  onClose: () => void;
}

function FurnitureInspector({
  furniture,
  roomName,
  researches,
  canModify,
  isCustom,
  hasOverride,
  onUpdate,
  onReset,
  onDelete,
  onOpenProductResearch,
  onClose,
}: FurnitureInspectorProps) {
  const rotDeg = normalizeFurnitureRotationDeg(furniture.rotationDeg ?? 0);
  const [rotDraft, setRotDraft] = useState(() => String(Math.round(rotDeg)));
  const [wCmDraft, setWCmDraft] = useState(() => formatCmInputValue(furniture.w));
  const [hCmDraft, setHCmDraft] = useState(() => formatCmInputValue(furniture.h));

  useEffect(() => {
    setRotDraft(String(Math.round(rotDeg)));
  }, [rotDeg]);

  useEffect(() => {
    setWCmDraft(formatCmInputValue(furniture.w));
    setHCmDraft(formatCmInputValue(furniture.h));
  }, [furniture.w, furniture.h]);

  const linkedProduct = useMemo(
    () =>
      furniture.linkedProductId
        ? researches.find((r) => r.id === furniture.linkedProductId) || null
        : null,
    [furniture.linkedProductId, researches]
  );

  const sortedResearches = useMemo(() => {
    return [...researches].sort((a, b) => {
      const aFurn = a.category === 'casa_arredo' ? 0 : 1;
      const bFurn = b.category === 'casa_arredo' ? 0 : 1;
      if (aFurn !== bFurn) return aFurn - bFurn;
      return a.title.localeCompare(b.title, 'it');
    });
  }, [researches]);

  const commitSizeDrafts = () => {
    const wCm = parseCmInputValue(wCmDraft);
    const hCm = parseCmInputValue(hCmDraft);
    const patch: Partial<FurnitureOverride> = {};
    if (wCm !== null && wCm >= 20 && wCm <= 600 && Math.abs(wCm / 100 - furniture.w) >= 0.005) {
      patch.w = round2(wCm / 100);
    }
    if (hCm !== null && hCm >= 20 && hCm <= 600 && Math.abs(hCm / 100 - furniture.h) >= 0.005) {
      patch.h = round2(hCm / 100);
    }
    if (Object.keys(patch).length > 0) {
      triggerHaptic('selection');
      onUpdate(patch);
    }
  };

  return (
    <section
      aria-label="Dettagli arredo"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Armchair className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              {furniture.label}
            </h2>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
            {describeFurnitureKind(furniture.kind)}
            {roomName ? ` · ${roomName}` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canModify && !isCustom && hasOverride && (
            <button
              type="button"
              onClick={onReset}
              title="Ripristina posizione e impostazioni originali"
              aria-label="Ripristina arredo"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-stone-300 inline-flex items-center justify-center shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          {canModify && isCustom && (
            <button
              type="button"
              onClick={onDelete}
              title="Elimina arredo"
              aria-label="Elimina arredo"
              className="w-8 h-8 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 inline-flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli arredo"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
        {/* Dimensions & Angle */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Larghezza
            </div>
            {canModify ? (
              <div className="flex items-baseline gap-0.5 border-b border-slate-200 dark:border-white/15 pb-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={20}
                  max={600}
                  step={1}
                  aria-label="Larghezza arredo in cm"
                  value={wCmDraft}
                  onChange={(e) => setWCmDraft(e.target.value)}
                  onBlur={commitSizeDrafts}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitSizeDrafts();
                    }
                  }}
                  className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">cm</span>
              </div>
            ) : (
              <div className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatHumanMeasurement(furniture.w)}
              </div>
            )}
          </div>

          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Profondità
            </div>
            {canModify ? (
              <div className="flex items-baseline gap-0.5 border-b border-slate-200 dark:border-white/15 pb-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={20}
                  max={600}
                  step={1}
                  aria-label="Profondità arredo in cm"
                  value={hCmDraft}
                  onChange={(e) => setHCmDraft(e.target.value)}
                  onBlur={commitSizeDrafts}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitSizeDrafts();
                    }
                  }}
                  className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">cm</span>
              </div>
            ) : (
              <div className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatHumanMeasurement(furniture.h)}
              </div>
            )}
          </div>

          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Rotazione
            </div>
            {canModify ? (
              <div className="flex items-baseline gap-0.5 border-b border-slate-200 dark:border-white/15 pb-0.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={359}
                  step={5}
                  aria-label="Angolo di rotazione"
                  value={rotDraft}
                  onChange={(e) => setRotDraft(e.target.value)}
                  onBlur={() => {
                    const v = Number(rotDraft);
                    if (Number.isFinite(v)) {
                      onUpdate({ rotationDeg: normalizeFurnitureRotationDeg(v) });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const v = Number(rotDraft);
                      if (Number.isFinite(v)) {
                        onUpdate({ rotationDeg: normalizeFurnitureRotationDeg(v) });
                      }
                    }
                  }}
                  className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">°</span>
              </div>
            ) : (
              <div className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {Math.round(rotDeg)}°
              </div>
            )}
          </div>
        </div>

        {/* Quick Rotation Steps & Color */}
        {canModify && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1">
              {[
                { label: '-90°', delta: -90 },
                { label: '-15°', delta: -15 },
                { label: '+15°', delta: 15 },
                { label: '+90°', delta: 90 },
              ].map((step) => (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onUpdate({ rotationDeg: normalizeFurnitureRotationDeg(rotDeg + step.delta) });
                  }}
                  className="h-7 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[11px] font-semibold tabular-nums text-slate-700 dark:text-stone-200 inline-flex items-center gap-0.5"
                >
                  <RotateCw
                    className={`w-3 h-3 shrink-0 ${step.delta < 0 ? '-scale-x-100' : ''}`}
                  />
                  <span>{step.label}</span>
                </button>
              ))}
            </div>

            <label
              title="Colore arredo"
              className="h-7 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.05] inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-stone-300 cursor-pointer"
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-white/25 shrink-0"
                style={{ backgroundColor: furniture.color || '#18181b' }}
              />
              <span>Colore</span>
              <input
                type="color"
                value={furniture.color || '#18181b'}
                onChange={(e) => onUpdate({ color: e.target.value })}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* Linked Product from Pagina Prodotti */}
        <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.07] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Prodotto collegato</span>
            </span>
            {linkedProduct && canModify && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onUpdate({ linkedProductId: null });
                }}
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Scollega
              </button>
            )}
          </div>

          {canModify && researches.length > 0 && (
            <select
              aria-label="Collega un prodotto della pagina Prodotti"
              value={furniture.linkedProductId || ''}
              onChange={(e) => {
                triggerHaptic('selection');
                onUpdate({ linkedProductId: e.target.value || null });
              }}
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-stone-100 focus:outline-none focus:border-indigo-500"
            >
              <option value="">Nessun prodotto collegato</option>
              {sortedResearches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                  {item.store ? ` (${item.store})` : ''}
                </option>
              ))}
            </select>
          )}

          {linkedProduct ? (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.04] p-2 flex items-center gap-2.5">
              {linkedProduct.imageUrl && (
                <img
                  src={linkedProduct.imageUrl}
                  alt={linkedProduct.title}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 line-clamp-1">
                  {linkedProduct.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                  {linkedProduct.store}
                  {typeof (linkedProduct.paidPriceEur ?? linkedProduct.priceEur) === 'number'
                    ? ` · ${formatEuroIt((linkedProduct.paidPriceEur ?? linkedProduct.priceEur)!)}`
                    : ''}
                </div>
              </div>
              {onOpenProductResearch && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onOpenProductResearch(linkedProduct.id);
                  }}
                  className="h-7 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Apri</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 dark:text-stone-500">
              {researches.length > 0
                ? 'Seleziona un prodotto sopra oppure sposta e ruota l’arredo in 2D e 3D.'
                : 'Trascina per spostare o usa la maniglia davanti per ruotare in 2D e 3D.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

interface SchedaMetroCardProps {
  room: Pick<ResolvedFloorPlanRoom, 'id' | 'name' | 'shortName'>;
  items: EvaluatedTapeMeasureItem[];
  isLockedInDb: boolean;
  canModify: boolean;
  showOpenRoomAction: boolean;
  selectedWallId?: string | null;
  selectedDoorId?: string | null;
  selectedOpenBoundaryId?: string | null;
  onOpenRoom?: () => void;
  onSelectItem?: (item: EvaluatedTapeMeasureItem) => void;
  onEditDraft?: () => void;
  onDeleteDraft?: () => void;
}

function SchedaMetroCard({
  room,
  items,
  isLockedInDb,
  canModify,
  showOpenRoomAction,
  selectedWallId = null,
  selectedDoorId = null,
  selectedOpenBoundaryId = null,
  onOpenRoom,
  onSelectItem,
  onEditDraft,
  onDeleteDraft,
}: SchedaMetroCardProps) {
  if (items.length === 0) return null;
  const exactCount = items.filter((it) => it.isExact).length;
  const mismatchCount = items.length - exactCount;
  const allOk = mismatchCount === 0;
  const badgeText = `${exactCount}/${items.length} OK`;

  const isItemSelected = (item: EvaluatedTapeMeasureItem): boolean => {
    const targetId = item.resolvedTargetId || item.targetId;
    if (item.targetKind === 'wall') {
      return Boolean(
        selectedWallId && (selectedWallId === targetId || selectedWallId === item.targetId)
      );
    }
    if (item.targetKind === 'door') {
      return Boolean(
        selectedDoorId && (selectedDoorId === targetId || selectedDoorId === item.targetId)
      );
    }
    return Boolean(
      !selectedWallId &&
        !selectedDoorId &&
        selectedOpenBoundaryId &&
        (selectedOpenBoundaryId === targetId || selectedOpenBoundaryId === item.targetId)
    );
  };

  return (
    <div
      className={`rounded-xl border p-2.5 space-y-2 ${
        allOk
          ? 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02]'
          : 'border-fuchsia-300/85 dark:border-fuchsia-500/40 bg-fuchsia-50/55 dark:bg-fuchsia-950/20'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Ruler
            className={`w-3.5 h-3.5 shrink-0 ${
              allOk
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-fuchsia-600 dark:text-fuchsia-400'
            }`}
          />
          <span className="text-[11px] font-semibold text-slate-800 dark:text-stone-100 truncate">
            Metro {room.shortName}
          </span>
          {isLockedInDb ? (
            <span
              title="Scheda salvata e bloccata su DB: misure permanenti"
              className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-slate-500 dark:text-stone-400 shrink-0"
            >
              <Lock className="w-2.5 h-2.5 shrink-0" />
              <span>Fissa</span>
            </span>
          ) : (
            <span className="text-[9.5px] font-semibold text-indigo-600 dark:text-indigo-300 shrink-0">
              Bozza
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canModify && !isLockedInDb && onEditDraft && (
            <button
              type="button"
              onClick={onEditDraft}
              title="Modifica bozza scheda"
              aria-label={`Modifica bozza scheda ${room.shortName}`}
              className="w-6 h-6 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-stone-400 dark:hover:text-indigo-300 dark:hover:bg-indigo-500/15 inline-flex items-center justify-center"
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
          {canModify && !isLockedInDb && onDeleteDraft && (
            <button
              type="button"
              onClick={onDeleteDraft}
              title="Elimina bozza scheda"
              aria-label={`Elimina bozza scheda ${room.shortName}`}
              className="w-6 h-6 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-stone-400 dark:hover:text-rose-300 dark:hover:bg-rose-500/15 inline-flex items-center justify-center"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
          {showOpenRoomAction && onOpenRoom ? (
            <button
              type="button"
              onClick={onOpenRoom}
              className={`text-[10.5px] font-semibold tabular-nums shrink-0 hover:underline ${
                allOk
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-fuchsia-700 dark:text-fuchsia-300'
              }`}
            >
              {badgeText} · Apri
            </button>
          ) : (
            <span
              className={`text-[10.5px] font-semibold tabular-nums shrink-0 ${
                allOk
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-fuchsia-700 dark:text-fuchsia-300'
              }`}
            >
              {badgeText}
            </span>
          )}
        </div>
      </div>

      {/* Compact sequential strip with clickable mismatch indicators */}
      <div className="flex flex-wrap items-center gap-1 text-[10.5px] font-mono tabular-nums leading-relaxed">
        {items.map((item) => {
          const valText = formatCompactSchedaMeasure(item.expectedM);
          const actualText =
            item.actualM !== null ? formatCompactSchedaMeasure(item.actualM) : '—';
          const isMismatch = !item.isExact;
          const selected = isItemSelected(item);
          return (
            <button
              key={item.id}
              type="button"
              disabled={!onSelectItem}
              aria-pressed={selected}
              onClick={() => onSelectItem?.(item)}
              title={
                isMismatch
                  ? `${item.label} · Scheda: ${formatHumanMeasurement(item.expectedM)} · Mappa: ${
                      item.actualM !== null ? formatHumanMeasurement(item.actualM) : 'assente'
                    }`
                  : `${item.label} · ${formatHumanMeasurement(item.expectedM)} (corrisponde)`
              }
              className={`px-1.5 py-0.5 rounded-md border inline-flex items-center gap-1 transition-all ${
                onSelectItem ? 'cursor-pointer' : 'cursor-default'
              } ${
                selected
                  ? isMismatch
                    ? 'border-fuchsia-600 dark:border-fuchsia-400 bg-fuchsia-200 dark:bg-fuchsia-500/40 text-fuchsia-950 dark:text-white font-bold ring-2 ring-fuchsia-500/75 dark:ring-fuchsia-400/80 shadow-xs'
                    : 'border-indigo-500 dark:border-indigo-400 bg-indigo-100 dark:bg-indigo-500/35 text-indigo-950 dark:text-white font-bold ring-2 ring-indigo-500/75 dark:ring-indigo-400/80 shadow-xs'
                  : isMismatch
                    ? 'border-fuchsia-400/90 dark:border-fuchsia-500/60 bg-fuchsia-100/90 hover:bg-fuchsia-200/80 dark:bg-fuchsia-500/25 dark:hover:bg-fuchsia-500/35 text-fuchsia-950 dark:text-fuchsia-100 font-bold'
                    : 'border-slate-200/80 dark:border-white/[0.08] bg-white/80 hover:bg-white dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-700 dark:text-stone-200'
              }`}
            >
              <span>{valText}</span>
              {isMismatch && (
                <span className="text-[9.5px] font-semibold text-fuchsia-700 dark:text-fuchsia-200">
                  ≠{actualText}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {mismatchCount > 0 && (
        <div className="rounded-lg border border-fuchsia-300/75 dark:border-fuchsia-500/35 bg-white/80 dark:bg-fuchsia-950/35 px-2 py-1.5 space-y-1">
          <div className="flex items-center gap-1 text-[10.5px] font-semibold text-fuchsia-800 dark:text-fuchsia-200">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>
              {mismatchCount === 1
                ? '1 misura non corrisponde alla mappa'
                : `${mismatchCount} misure non corrispondono alla mappa`}
            </span>
          </div>
          <div className="space-y-0.5">
            {items
              .filter((it) => !it.isExact)
              .map((it) => (
                <button
                  key={`mm_${it.id}`}
                  type="button"
                  disabled={!onSelectItem}
                  onClick={() => onSelectItem?.(it)}
                  className={`w-full text-left flex items-center justify-between gap-2 text-[10.5px] py-0.5 px-1 rounded hover:underline text-fuchsia-900 dark:text-fuchsia-100 ${
                    isItemSelected(it) ? 'bg-fuchsia-200/70 dark:bg-fuchsia-500/30 font-bold' : ''
                  }`}
                >
                  <span className="truncate font-medium">
                    #{it.order} {it.label}
                  </span>
                  <span className="font-mono font-bold tabular-nums shrink-0">
                    Metro {formatHumanMeasurement(it.expectedM)} · Mappa{' '}
                    {it.actualM !== null ? formatHumanMeasurement(it.actualM) : '—'}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface SchedaDraftCandidate {
  key: string;
  targetKind: 'wall' | 'door' | 'open';
  targetId: string;
  defaultLabel: string;
  mapLengthM: number;
  sortKey: number;
  selected: boolean;
  label: string;
  cmInput: string;
}

interface SchedaMetroEditorProps {
  plan: ResolvedFloorPlanState;
  initialRoomId: FloorPlanRoomId;
  availableRoomIds: FloorPlanRoomId[];
  existingMeasures?: VerifiedRoomMeasuresMap | null;
  isWallSegmentLocked: (wall: ResolvedWallSegment) => boolean;
  onSave: (roomId: FloorPlanRoomId, specs: VerifiedTapeMeasureSpec[]) => void;
  onCancel: () => void;
}

function buildSchedaCandidatesForRoom(
  plan: ResolvedFloorPlanState,
  roomId: FloorPlanRoomId,
  existingSpecs?: VerifiedTapeMeasureSpec[]
): SchedaDraftCandidate[] {
  const room = plan.rooms.find((r) => r.id === roomId);
  if (!room) return [];

  const raw: Omit<SchedaDraftCandidate, 'selected' | 'label' | 'cmInput'>[] = [];

  const roomWalls = plan.walls.filter(
    (w) =>
      w.roomIds.includes(roomId) &&
      getWallVisibleLengthM(w, roomId) >= 0.015 &&
      (!room.isCustomized || w.id.startsWith('w_custom') || doesWallLieOnRoomPolygon(w, room))
  );
  for (const w of roomWalls) {
    raw.push({
      key: `wall:${w.id}`,
      targetKind: 'wall',
      targetId: w.id,
      defaultLabel: getWallDisplayLabel(w, roomId),
      mapLengthM: getWallVisibleLengthM(w, roomId),
      sortKey: getRoomPerimeterSortKey(room.polygon, w, roomId),
    });
  }

  const roomObs = (plan.openBoundaries || []).filter(
    (ob) => ob.roomIds.includes(roomId) && ob.length >= 0.015
  );
  for (const ob of roomObs) {
    raw.push({
      key: `open:${ob.id}`,
      targetKind: 'open',
      targetId: ob.id,
      defaultLabel: ob.label || `Confine aperto ${room.shortName}`,
      mapLengthM: round3(ob.length),
      sortKey: getRoomPerimeterSortKey(room.polygon, ob, roomId),
    });
  }

  const roomDoors = plan.doors.filter((d) => isDoorOnRoomBoundary(d, room));
  for (const d of roomDoors) {
    const dCoords = {
      x1: d.orientation === 'h' ? d.start : d.pos,
      y1: d.orientation === 'v' ? d.start : d.pos,
      x2: d.orientation === 'h' ? d.end : d.pos,
      y2: d.orientation === 'v' ? d.end : d.pos,
    };
    raw.push({
      key: `door:${d.id}`,
      targetKind: 'door',
      targetId: d.id,
      defaultLabel: d.label || `${describeDoorKind(d)} (luce)`,
      mapLengthM: round3(d.end - d.start),
      sortKey: getRoomPerimeterSortKey(room.polygon, dCoords, roomId) + 0.004,
    });
  }

  raw.sort((a, b) => a.sortKey - b.sortKey);

  if (existingSpecs && existingSpecs.length > 0) {
    const ordered: SchedaDraftCandidate[] = [];
    const usedKeys = new Set<string>();

    for (const spec of [...existingSpecs].sort((a, b) => a.order - b.order)) {
      const match =
        raw.find((r) => r.targetKind === spec.targetKind && r.targetId === spec.targetId) ||
        raw.find(
          (r) =>
            r.targetKind === spec.targetKind &&
            r.defaultLabel.toLowerCase() === spec.label.toLowerCase()
        ) ||
        null;
      if (match) {
        usedKeys.add(match.key);
        ordered.push({
          ...match,
          selected: true,
          label: spec.label,
          cmInput: formatCmInputValue(spec.expectedM),
        });
      } else {
        const key = `${spec.targetKind}:${spec.targetId}`;
        usedKeys.add(key);
        ordered.push({
          key,
          targetKind: spec.targetKind,
          targetId: spec.targetId,
          defaultLabel: spec.label,
          mapLengthM: spec.expectedM,
          sortKey: 999,
          selected: true,
          label: spec.label,
          cmInput: formatCmInputValue(spec.expectedM),
        });
      }
    }

    for (const item of raw) {
      if (usedKeys.has(item.key)) continue;
      ordered.push({
        ...item,
        selected: false,
        label: item.defaultLabel,
        cmInput: '',
      });
    }
    return ordered;
  }

  return raw.map((item) => ({
    ...item,
    selected: true,
    label: item.defaultLabel,
    cmInput: '',
  }));
}

function SchedaMetroEditor({
  plan,
  initialRoomId,
  availableRoomIds,
  existingMeasures,
  onSave,
  onCancel,
}: SchedaMetroEditorProps) {
  const [roomId, setRoomId] = useState<FloorPlanRoomId>(initialRoomId);
  const [candidates, setCandidates] = useState<SchedaDraftCandidate[]>(() =>
    buildSchedaCandidatesForRoom(plan, initialRoomId, existingMeasures?.[initialRoomId])
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleRoomChange = (nextRoomId: FloorPlanRoomId) => {
    setRoomId(nextRoomId);
    setCandidates(buildSchedaCandidatesForRoom(plan, nextRoomId, existingMeasures?.[nextRoomId]));
    setFormError(null);
  };

  const selectedCount = candidates.filter((c) => c.selected).length;
  const roomObj = plan.rooms.find((r) => r.id === roomId) || null;
  const roomOptions = availableRoomIds.includes(roomId)
    ? availableRoomIds
    : [roomId, ...availableRoomIds];

  const handleFillAllFromMap = () => {
    triggerHaptic('selection');
    setFormError(null);
    setCandidates((prev) =>
      prev.map((c) =>
        c.selected && !c.cmInput.trim()
          ? { ...c, cmInput: formatCmInputValue(c.mapLengthM) }
          : c
      )
    );
  };

  const moveCandidate = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= candidates.length) return;
    triggerHaptic('selection');
    setCandidates((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = candidates.filter((c) => c.selected);
    if (chosen.length === 0) {
      setFormError('Seleziona almeno un segmento da misurare col metro.');
      return;
    }

    const specs: VerifiedTapeMeasureSpec[] = [];
    for (let i = 0; i < chosen.length; i++) {
      const c = chosen[i];
      const cm = parseCmInputValue(c.cmInput);
      if (cm === null || cm <= 0 || cm > 2500) {
        setFormError(`Inserisci una misura valida in cm per «${c.label || c.defaultLabel}».`);
        return;
      }
      specs.push({
        id: `tm_${roomId}_${i + 1}`,
        order: i + 1,
        targetKind: c.targetKind,
        targetId: c.targetId,
        label: (c.label || c.defaultLabel).trim().slice(0, 72),
        expectedM: round3(cm / 100),
      });
    }

    setFormError(null);
    onSave(roomId, specs);
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Nuova scheda metro stanza"
      className="flex flex-col h-full divide-y divide-slate-200/70 dark:divide-white/[0.07]"
    >
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Ruler className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
              Scheda metro
            </h2>
            <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
              {roomObj?.name || roomId} · {selectedCount} selezionati
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Chiudi editor scheda metro"
          className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
        <div className="space-y-1">
          <label
            htmlFor="scheda-room-select"
            className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 block"
          >
            Stanza
          </label>
          <select
            id="scheda-room-select"
            value={roomId}
            onChange={(e) => handleRoomChange(e.target.value as FloorPlanRoomId)}
            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
          >
            {roomOptions.map((id) => {
              const rm = plan.rooms.find((r) => r.id === id);
              return (
                <option key={id} value={id}>
                  {rm?.name || id}
                </option>
              );
            })}
          </select>
        </div>

        <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/85 dark:bg-amber-950/30 px-2.5 py-2 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            Dopo «Salva su DB», le misure della scheda diventano definitive e non potranno più essere modificate.
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Misure rilevate (cm)
          </span>
          <button
            type="button"
            onClick={handleFillAllFromMap}
            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Compila vuoti da mappa
          </button>
        </div>

        <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] divide-y divide-slate-200/70 dark:divide-white/[0.06] overflow-hidden">
          {candidates.map((cand, idx) => (
            <div
              key={cand.key}
              className={`px-2.5 py-2 space-y-1.5 ${
                cand.selected
                  ? 'bg-white dark:bg-transparent'
                  : 'bg-slate-50/70 dark:bg-white/[0.02] opacity-65'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cand.selected}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormError(null);
                      setCandidates((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, selected: checked } : row))
                      );
                    }}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                  />
                  <input
                    type="text"
                    value={cand.label}
                    maxLength={72}
                    disabled={!cand.selected}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCandidates((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, label: val } : row))
                      );
                    }}
                    aria-label={`Etichetta ${cand.defaultLabel}`}
                    className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-stone-100 focus:outline-none truncate"
                  />
                </label>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveCandidate(idx, -1)}
                    aria-label="Sposta su"
                    className="w-6 h-6 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 inline-flex items-center justify-center"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === candidates.length - 1}
                    onClick={() => moveCandidate(idx, 1)}
                    aria-label="Sposta giù"
                    className="w-6 h-6 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 inline-flex items-center justify-center"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {cand.selected && (
                <div className="flex items-center gap-2 pl-6">
                  <div className="flex-1 flex items-center gap-1 h-8 px-2 rounded-lg border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-950 focus-within:ring-2 focus-within:ring-emerald-500/30">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={1}
                      max={2500}
                      step="any"
                      placeholder={formatCmInputValue(cand.mapLengthM)}
                      value={cand.cmInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormError(null);
                        setCandidates((prev) =>
                          prev.map((row, rIdx) => (rIdx === idx ? { ...row, cmInput: val } : row))
                        );
                      }}
                      aria-label={`Misura metro in cm per ${cand.label}`}
                      className="w-full min-w-0 bg-transparent text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[10.5px] text-slate-400 shrink-0">cm</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setCandidates((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx
                            ? { ...row, cmInput: formatCmInputValue(cand.mapLengthM) }
                            : row
                        )
                      );
                    }}
                    title={`Usa misura attuale mappa (${formatHumanMeasurement(cand.mapLengthM)})`}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[10.5px] font-mono font-semibold text-slate-600 dark:text-stone-300 shrink-0 whitespace-nowrap"
                  >
                    ={formatCmInputValue(cand.mapLengthM)}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {formError && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 text-[11px] font-medium text-rose-800 dark:text-rose-200">
            {formError}
          </div>
        )}
      </div>

      <div className="px-3.5 py-2.5 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-stone-200"
        >
          Annulla
        </button>
        <button
          type="submit"
          disabled={selectedCount === 0}
          className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>Salva bozza scheda</span>
        </button>
      </div>
    </form>
  );
}
