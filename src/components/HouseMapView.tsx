import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AlertCircle,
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
  DoorWallAdaptationPreview,
  EXTERIOR_WALL_THICKNESS_M,
  EdgeResizeAdaptationPreview,
  EvaluatedTapeMeasureItem,
  FLOORPLAN_CEILING_HEIGHT_M,
  FLOORPLAN_FURNITURE,
  FloorDoorway,
  FloorFurnitureItem,
  FloorFurnitureKind,
  FloorPlanRoomId,
  FloorPoint,
  FurnitureOverride,
  HouseFloorplanCustomization,
  INTERIOR_WALL_THICKNESS_M,
  MultiSelectTarget,
  ResolvedFloorPlanRoom,
  ResolvedFloorPlanState,
  ResolvedWallSegment,
  USER_VERIFIED_ROOM_MEASURES,
  applyDoorAndSpalleAdaptation,
  buildWallMeasureEditCandidate,
  computeDeducedSafeWalls,
  describeDoorKind,
  describeFurnitureKind,
  describePolygonEdgeAnchorLabels,
  describeWallFaceDirection,
  diagnoseDeducedWallChange,
  doesWallMatchRoomEdgeForLock,
  ensureClockwisePolygon,
  evaluateRoomVerifiedMeasures,
  findAdjacentDoorSpallaForWall,
  findDoorRoomAndEdge,
  findExtendedRoomDoorForWall,
  findMatchingPolygonEdgeIndex,
  formatHumanMeasurement,
  getDefaultFloorplanCustomization,
  getDoorDefaultFinishStyle,
  getDoorEffectiveLeafThicknessM,
  getDoorWallBounds,
  getPolygonEdgeNormal,
  getWallThicknessM,
  getWallVisibleLengthM,
  getWallVisibleSegments,
  inspectDoorWallAdaptation,
  inspectEdgeResizeAdaptation,
  inspectWallMeasureEdit,
  isDoorFieldLocked,
  isDoorOnRoomBoundary,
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

  const [customization, setCustomization] = useState<HouseFloorplanCustomization>(() => {
    return cloudCustomization || readLocalFloorplanCustomization();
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
    const snapshot = sanitizeFloorplanCustomization(customizationRef.current);
    const snapshotJson = JSON.stringify(snapshot);
    setSavingToDb(true);
    setDbSaveError(null);
    try {
      await onSaveFloorplanCustomization(snapshot);
      dirtyInSessionRef.current = false;
      customizationRef.current = snapshot;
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
    } catch {
      setDbSaveError('Salvataggio su DB non riuscito. Riprova tra poco.');
    } finally {
      setSavingToDb(false);
    }
  }

  function handleRestoreFromDb() {
    if (readOnly) return;
    const restored = sanitizeFloorplanCustomization(dbBaseline);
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
  }

  function commitCustomization(
    updater: (prev: HouseFloorplanCustomization) => HouseFloorplanCustomization
  ) {
    const prev = customizationRef.current;
    const next = sanitizeFloorplanCustomization(updater(prev));
    if (JSON.stringify(next) === JSON.stringify(prev)) return;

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
    const restored = sanitizeFloorplanCustomization(prevSnapshot);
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
      commitCustomization((prev) => ({
        ...prev,
        interiorWallThicknessM:
          Math.abs(meters - INTERIOR_WALL_THICKNESS_M) < 0.001 ? undefined : meters,
      }));
    } else {
      if (parsed < 8 || parsed > 80) return;
      const meters = round3(parsed / 100);
      commitCustomization((prev) => ({
        ...prev,
        exteriorWallThicknessM:
          Math.abs(meters - EXTERIOR_WALL_THICKNESS_M) < 0.001 ? undefined : meters,
      }));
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
    return (
      (plan.openBoundaries || []).find(
        (ob) =>
          ob.roomIds.includes(selectedRoom.id) &&
          (ob.polygonEdgeIndex === activeEdgeIndex ||
            findMatchingPolygonEdgeIndex(selectedRoom.polygon, ob) === activeEdgeIndex)
      ) || null
    );
  }, [activeEdgeIndex, plan.openBoundaries, selectedDoor, selectedRoom, selectedWall]);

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
    setMultiSelection([]);
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    setSelectedFurnitureId(null);
    if (!roomId && toolMode === 'edit_room') {
      setToolMode('select');
    }
  }

  function handleSelectWall(wallId: string | null, preferredRoomOverride?: FloorPlanRoomId | null) {
    setMultiSelection([]);
    setSelectedWallId(wallId);
    setSelectedDoorId(null);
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
    setMultiSelection([]);
    setSelectedDoorId(doorId);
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
    setMultiSelection([]);
    setSelectedFurnitureId(furnitureId);
    if (!furnitureId) return;
    setSelectedRoomId(null);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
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

  function handleLongPressWall(wallId: string) {
    handleSelectWall(wallId);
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

  function handleApplyDoorAndSpalle(options: {
    doorId: string;
    spallaBeforeM: number;
    doorWidthM: number;
    spallaAfterM: number;
    anchorSide: 'start' | 'end';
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
    if (door?.locked && !allowEditLocked) return;
    let didApply = false;
    commitCustomization((prev) => {
      const updated = applyDoorAndSpalleAdaptation(prev, plan, options);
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
    if (door.locked && !allowEditLocked) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const prevOv = prev.doorOverrides?.[doorId];
      const nextLocked = !prevOv?.locked;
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
            ...(prevOv?.lockedFields ? { lockedFields: prevOv.lockedFields } : {}),
          },
        },
      };
    });
  }

  function handleHideWallSegment(wallId: string) {
    if (!canModify) return;
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall) return;
    if (isWallSegmentLocked(wall) && !allowEditLocked) return;
    triggerHaptic('selection');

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
    commitCustomization((prev) => {
      const existing = prev.hiddenWallIds || [];
      if (existing.includes(wallId)) return prev;
      const nextCfg: HouseFloorplanCustomization = {
        ...prev,
        hiddenWallIds: [...existing, wallId],
      };
      if (!allowEditLocked && validateCustomizationPreservesLocks(plan, nextCfg).length > 0) {
        return prev;
      }
      didHide = true;
      return nextCfg;
    });

    if (!didHide) return;
    setSelectedWallId(null);
    if (targetRoom) {
      setSelectedRoomId(targetRoom.id);
    }
    setSelectedEdgeIndex(matchedEdgeIdx);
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
    (customization.lockedWallIds?.length || 0) > 0 ||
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
              commitCustomization(() => getDefaultFloorplanCustomization());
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

    if (selectedRoom) {
      const roomWalls = plan.walls.filter(
        (w) =>
          w.roomIds.includes(selectedRoom.id) &&
          getWallVisibleLengthM(w, selectedRoom.id) >= 0.015
      );
      const roomOpenBoundaries = (plan.openBoundaries || []).filter(
        (ob) => ob.roomIds.includes(selectedRoom.id) && ob.length >= 0.015
      );
      const roomDoors = plan.doors.filter((d) => isDoorOnRoomBoundary(d, selectedRoom));
      const roomFurniture = showFurniture
        ? plan.furniture.filter((f) => f.roomId === selectedRoom.id)
        : [];
      const roomDeducedWalls = deducedSafe.wallsByRoom[selectedRoom.id] || [];
      return (
        <RoomDetailsInspector
          plan={plan}
          customization={customization}
          room={selectedRoom}
          roomWalls={roomWalls}
          roomOpenBoundaries={roomOpenBoundaries}
          roomDoors={roomDoors}
          roomFurniture={roomFurniture}
          lockedWallIds={plan.lockedWallIds || []}
          deducedSafeWalls={roomDeducedWalls}
          autoSafeWallIds={deducedSafe.autoSafeWallIds}
          autoSafeDoorIds={deducedSafe.autoSafeDoorIds}
          deducedConflictNotice={
            deducedConflictNotice &&
            (!deducedConflictNotice.roomId || deducedConflictNotice.roomId === selectedRoom.id)
              ? deducedConflictNotice
              : null
          }
          selectedWall={selectedWall}
          selectedWallAdjacentDoor={selectedWallAdjacentDoor}
          activeEditableRoom={activeEditableRoom}
          activeEdgeIndex={activeEdgeIndex}
          selectedDoor={selectedDoor}
          activeOpenBoundary={activeOpenBoundary}
          isWallSegmentLocked={isWallSegmentLocked}
          allowEditLocked={allowEditLocked}
          showFurniture={showFurniture}
          canModify={canModify}
          wallInputRef={wallInputRef}
          researches={researches}
          onFocus3D={() => {
            triggerHaptic('selection');
            if (viewMode === '2d') setViewMode('3d');
            setFocusRequest({ roomId: selectedRoom.id, nonce: Date.now() });
          }}
          onClose={() => handleSelectRoom(null)}
          onSelectDoor={handleSelectDoor}
          onClearDoorSelection={() => {
            triggerHaptic('selection');
            setSelectedDoorId(null);
          }}
          onSelectWall={handleSelectWall}
          onClearWallSelection={() => {
            triggerHaptic('selection');
            setSelectedWallId(null);
            setSelectedEdgeIndex(null);
          }}
          onSelectOpenBoundary={(edgeIdx) => {
            triggerHaptic('selection');
            setMultiSelection([]);
            setSelectedDoorId(null);
            setSelectedFurnitureId(null);
            setSelectedCustomSegmentId(null);
            setSelectedWallId(null);
            setSelectedEdgeIndex(edgeIdx);
          }}
          onClearOpenBoundarySelection={() => {
            triggerHaptic('selection');
            setSelectedEdgeIndex(null);
          }}
          onApplyWallMeasure={handleApplyWallSegmentMeasure}
          onToggleWallLock={handleToggleWallLock}
          onHideWall={handleHideWallSegment}
          onApplyDoorAndSpalle={handleApplyDoorAndSpalle}
          onToggleDoorLock={handleToggleDoorLock}
          onToggleDoorFieldLock={handleToggleDoorFieldLock}
          onToggleEdgeLock={handleToggleEdgeLock}
          onRestoreOpenBoundary={handleRestoreOpenBoundary}
          onCommitOpenBoundaryResize={(targetM, lockAfter, chosenAnchor = 'start') => {
            if (activeEdgeIndex === null) return;
            let didApply = false;
            commitCustomization((prev) => {
              const resized = !selectedRoom.isOutdoor
                ? resizeRoomEdgeWithPropagation(prev, plan, {
                    roomId: selectedRoom.id,
                    edgeIndex: activeEdgeIndex,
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
                          activeEdgeIndex,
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
              const nextEdges = Array.from(new Set([...curEdges, activeEdgeIndex])).sort(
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
          onEnableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(true);
          }}
          onDisableSafeEditMode={() => {
            triggerHaptic('selection');
            setAllowEditLocked(false);
          }}
          onConfirmDeducedWalls={handleConfirmDeducedWalls}
          onInspectConflictTarget={handleInspectConflictTarget}
          onDismissDeducedConflictNotice={() => setDeducedConflictNotice(null)}
          onSelectFurniture={(fId) => {
            triggerHaptic('selection');
            handleSelectFurniture(fId);
          }}
          onAddFurniture={(opts) => handleAddCustomFurniture(opts)}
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

    const allDeducedWalls = Array.from(
      new Map(
        Object.values(deducedSafe.wallsByRoom)
          .flat()
          .filter((w): w is ResolvedWallSegment => Boolean(w))
          .map((w) => [w.id, w])
      ).values()
    );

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
              Seleziona una parete, porta o stanza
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
          {allDeducedWalls.length > 0 && (
            <div className="rounded-xl border border-green-500/25 bg-green-50/70 dark:bg-green-950/20 px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-green-800 dark:text-green-300 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{allDeducedWalls.length} pareti dedotte</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
                  Apri una stanza o clicca per verificare
                </div>
              </div>
              {canModify && (
                <button
                  type="button"
                  onClick={() => handleConfirmDeducedWalls(allDeducedWalls)}
                  className="h-7 px-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[11px] font-semibold inline-flex items-center justify-center shrink-0 whitespace-nowrap transition-colors"
                >
                  Conferma
                </button>
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            {plan.rooms.map((rm) => {
              const roomAutoCount = deducedSafe.wallsByRoom[rm.id]?.length || 0;
              const verifiedItems = evaluateRoomVerifiedMeasures(plan, rm.id);
              const verifiedExactCount = verifiedItems.filter((it) => it.isExact).length;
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
                    {verifiedItems.length > 0 && (
                      <span
                        className={`block text-[10px] font-medium ${
                          verifiedExactCount === verifiedItems.length
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        Metro: {verifiedExactCount}/{verifiedItems.length} verificati
                      </span>
                    )}
                    {roomAutoCount > 0 && (
                      <span className="block text-[10px] font-medium text-green-700 dark:text-green-400">
                        {roomAutoCount} {roomAutoCount === 1 ? 'misura dedotta' : 'misure dedotte'}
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

          {USER_VERIFIED_ROOM_MEASURES.camera_maurizio &&
            (() => {
              const maurizioVerified = evaluateRoomVerifiedMeasures(plan, 'camera_maurizio');
              const maurizioExactCount = maurizioVerified.filter((m) => m.isExact).length;
              const allOk = maurizioExactCount === maurizioVerified.length;
              return (
                <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold text-slate-800 dark:text-stone-200 inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Ruler className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">Metro Camera Maurizio</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        handleSelectRoom('camera_maurizio');
                      }}
                      className={`text-[10.5px] font-semibold tabular-nums shrink-0 hover:underline ${
                        allOk
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {maurizioExactCount}/{maurizioVerified.length} OK · Apri
                    </button>
                  </div>
                  <div className="text-[10.5px] font-mono tabular-nums text-slate-600 dark:text-stone-300 leading-relaxed">
                    61 · 19 · 81,5 · 10 · 2,43 · 1,505 · 1,415 · 68,5
                  </div>
                </div>
              );
            })()}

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
                      commitCustomization(() => getDefaultFloorplanCustomization());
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
            selectedRoom && (selectedWall || selectedDoor || activeOpenBoundary)
              ? 'h-[320px] sm:h-[300px]'
              : 'h-[238px] sm:h-[228px]'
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
              {wall.label || 'Segmento parete'}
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
              {wall.label || 'Segmento parete'}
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
    spallaBeforeM: number;
    doorWidthM: number;
    spallaAfterM: number;
    anchorSide: 'start' | 'end';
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
  customization,
  door,
  preferredRoomId,
  allowEditLocked,
  canModify = true,
  onApply,
  onToggleFieldLock,
  onEnableSafeEditMode,
}: SimpleDoorMeasureEditorProps) {
  const adjacentIndoorRooms = useMemo(
    () => plan.rooms.filter((r) => !r.isOutdoor && isDoorOnRoomBoundary(door, r)),
    [door, plan.rooms]
  );
  const effectiveViewRoomId = useMemo(() => {
    if (preferredRoomId && adjacentIndoorRooms.some((r) => r.id === preferredRoomId)) {
      return preferredRoomId;
    }
    return adjacentIndoorRooms[0]?.id ?? null;
  }, [adjacentIndoorRooms, preferredRoomId]);
  const bounds = useMemo(
    () => getDoorWallBounds(door, plan.rooms, plan.walls, plan, effectiveViewRoomId),
    [door, effectiveViewRoomId, plan]
  );
  const curBeforeM = Math.max(0, round3(door.start - bounds.min));
  const curWidthM = Math.max(0.3, round3(door.end - door.start));
  const curAfterM = Math.max(0, round3(bounds.max - door.end));
  const curTotalM = Math.max(0.3, round3(bounds.max - bounds.min));
  const otherRoomTotals = useMemo(() => {
    return adjacentIndoorRooms
      .filter((r) => r.id !== effectiveViewRoomId)
      .map((r) => {
        const b = getDoorWallBounds(door, plan.rooms, plan.walls, plan, r.id);
        return {
          roomId: r.id,
          label: r.shortName,
          totalM: Math.max(0.3, round3(b.max - b.min)),
        };
      })
      .filter((item) => Math.abs(item.totalM - curTotalM) >= 0.015);
  }, [adjacentIndoorRooms, curTotalM, door, effectiveViewRoomId, plan]);
  const curHeightM = door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1);
  const curFrameTopM = door.frameTopM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const curFrameSideM = door.frameSideM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
  const curLeafThickM = getDoorEffectiveLeafThicknessM(
    door,
    plan.defaultDoorLeafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M
  );
  const curFinishStyle = getDoorDefaultFinishStyle(door);

  const [beforeCmDraft, setBeforeCmDraft] = useState(() => formatCmInputValue(curBeforeM));
  const [widthCmDraft, setWidthCmDraft] = useState(() => formatCmInputValue(curWidthM));
  const [afterCmDraft, setAfterCmDraft] = useState(() => formatCmInputValue(curAfterM));
  const [heightMDraft, setHeightMDraft] = useState(() => String(curHeightM));
  const [frameTopCmDraft, setFrameTopCmDraft] = useState(() => formatCmInputValue(curFrameTopM));
  const [frameSideCmDraft, setFrameSideCmDraft] = useState(() => formatCmInputValue(curFrameSideM));
  const [leafThickCmDraft, setLeafThickCmDraft] = useState(() => formatCmInputValue(curLeafThickM));
  const [finishStyleDraft, setFinishStyleDraft] = useState<DoorFinishStyle>(curFinishStyle);
  const [anchorSide, setAnchorSide] = useState<'start' | 'end'>('start');

  useEffect(() => {
    setBeforeCmDraft(formatCmInputValue(curBeforeM));
    setWidthCmDraft(formatCmInputValue(curWidthM));
    setAfterCmDraft(formatCmInputValue(curAfterM));
    setHeightMDraft(String(curHeightM));
    setFrameTopCmDraft(formatCmInputValue(curFrameTopM));
    setFrameSideCmDraft(formatCmInputValue(curFrameSideM));
    setLeafThickCmDraft(formatCmInputValue(curLeafThickM));
    setFinishStyleDraft(curFinishStyle);
  }, [
    door.id,
    curBeforeM,
    curWidthM,
    curAfterM,
    curHeightM,
    curFrameTopM,
    curFrameSideM,
    curLeafThickM,
    curFinishStyle,
  ]);

  const beforeCm = parseCmInputValue(beforeCmDraft);
  const widthCm = parseCmInputValue(widthCmDraft);
  const afterCm = parseCmInputValue(afterCmDraft);
  const parsedHeightM = Number(heightMDraft.replace(',', '.'));
  const frameTopCm = parseCmInputValue(frameTopCmDraft);
  const frameSideCm = parseCmInputValue(frameSideCmDraft);
  const leafThickCm = parseCmInputValue(leafThickCmDraft);

  const isValid =
    beforeCm !== null &&
    beforeCm >= 0 &&
    beforeCm <= 1500 &&
    widthCm !== null &&
    widthCm >= 30 &&
    widthCm <= 1500 &&
    afterCm !== null &&
    afterCm >= 0 &&
    afterCm <= 1500 &&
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

  const newTotalM = isValid ? round3((beforeCm! + widthCm! + afterCm!) / 100) : curTotalM;
  const deltaM = round3(newTotalM - curTotalM);
  const wallChanges = isValid && Math.abs(deltaM) >= 0.002;
  const changedAny =
    isValid &&
    (Math.abs(beforeCm! / 100 - curBeforeM) >= 0.001 ||
      Math.abs(widthCm! / 100 - curWidthM) >= 0.001 ||
      Math.abs(afterCm! / 100 - curAfterM) >= 0.001 ||
      Math.abs(parsedHeightM - curHeightM) >= 0.005 ||
      Math.abs(frameTopCm! / 100 - curFrameTopM) >= 0.001 ||
      Math.abs(frameSideCm! / 100 - curFrameSideM) >= 0.001 ||
      Math.abs(leafThickCm! / 100 - curLeafThickM) >= 0.001 ||
      finishStyleDraft !== curFinishStyle);

  const preview: DoorWallAdaptationPreview | null = useMemo(() => {
    if (!isValid || !wallChanges) return null;
    return inspectDoorWallAdaptation(
      plan,
      door,
      newTotalM,
      anchorSide,
      customization,
      effectiveViewRoomId
    );
  }, [anchorSide, customization, door, effectiveViewRoomId, isValid, newTotalM, plan, wallChanges]);

  const isDoorWallBlocked =
    !allowEditLocked &&
    Boolean(preview && preview.lockConflicts.length > 0 && preview.recommendedAnchorSide === anchorSide);

  const beforeLocked = isDoorFieldLocked(door, 'spallaBefore');
  const widthLocked = isDoorFieldLocked(door, 'width');
  const afterLocked = isDoorFieldLocked(door, 'spallaAfter');
  const frameTopLocked = isDoorFieldLocked(door, 'frameTop');
  const frameSideLocked = isDoorFieldLocked(door, 'frameSide');
  const leafThickLocked = isDoorFieldLocked(door, 'leafThickness');
  const heightLocked = isDoorFieldLocked(door, 'height');
  const showLeafThickness = !door.isWidePassage && !door.isFrenchDoor && !door.isWindow;

  const canKeepWallFixedOnSpalle =
    wallChanges && (!beforeLocked || !afterLocked) && curTotalM * 100 - widthCm! >= 0;

  const handleKeepWallFixedAdjustSpalle = () => {
    if (!isValid) return;
    const totalCm = round2(curTotalM * 100);
    const remCm = Math.max(0, round2(totalCm - widthCm!));
    if (!beforeLocked && !afterLocked) {
      const sum = (beforeCm ?? 0) + (afterCm ?? 0);
      const nextB =
        sum > 0.2
          ? Math.round(((beforeCm! / sum) * remCm) * 10) / 10
          : Math.round((remCm / 2) * 10) / 10;
      const nextA = Math.max(0, Math.round((remCm - nextB) * 10) / 10);
      setBeforeCmDraft(String(nextB));
      setAfterCmDraft(String(nextA));
    } else if (beforeLocked && !afterLocked) {
      setAfterCmDraft(String(Math.max(0, Math.round((remCm - beforeCm!) * 10) / 10)));
    } else if (!beforeLocked && afterLocked) {
      setBeforeCmDraft(String(Math.max(0, Math.round((remCm - afterCm!) * 10) / 10)));
    }
    triggerHaptic('selection');
  };

  const beforeLabel = door.orientation === 'h' ? 'Spalla sx' : 'Spalla N';
  const afterLabel = door.orientation === 'h' ? 'Spalla dx' : 'Spalla S';
  const startAnchorLabel = door.orientation === 'h' ? 'Sinistra' : 'Nord';
  const endAnchorLabel = door.orientation === 'h' ? 'Destra' : 'Sud';

  const safeSumCm = Math.max(
    1,
    (beforeCm ?? curBeforeM * 100) + (widthCm ?? curWidthM * 100) + (afterCm ?? curAfterM * 100)
  );
  const beforePct = Math.max(0, ((beforeCm ?? curBeforeM * 100) / safeSumCm) * 100);
  const widthPct = Math.max(0, ((widthCm ?? curWidthM * 100) / safeSumCm) * 100);
  const afterPct = Math.max(0, 100 - beforePct - widthPct);

  const applyWithOptions = (lockConfirmed: boolean) => {
    if (!isValid) return;
    const chosenAnchor =
      preview && preview.lockConflicts.length > 0 && preview.recommendedAnchorSide !== anchorSide
        ? preview.recommendedAnchorSide
        : anchorSide;
    onApply({
      doorId: door.id,
      spallaBeforeM: round3(beforeCm! / 100),
      doorWidthM: round3(widthCm! / 100),
      spallaAfterM: round3(afterCm! / 100),
      anchorSide: chosenAnchor,
      viewRoomId: effectiveViewRoomId,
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
              spallaBefore: true,
              width: true,
              spallaAfter: true,
              frameTop: frameTopCm! > 0 || undefined,
              frameSide: frameSideCm! > 0 || undefined,
              leafThickness: showLeafThickness ? true : undefined,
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
        {/* Unified 3-part Wall Split Strip */}
        <div>
          <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-white/10">
            <div className={`px-2.5 py-1.5 ${beforeLocked ? 'bg-emerald-50/45 dark:bg-emerald-950/15' : ''}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate">
                  {beforeLabel}
                </span>
                {beforeLocked && !allowEditLocked ? (
                  <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label={`${beforeLabel}: Sicura`} />
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFieldLock(door.id, 'spallaBefore')}
                    aria-label={`${beforeLabel}: ${beforeLocked ? 'Sicura' : 'Libera'}`}
                    className={`p-0.5 rounded ${
                      beforeLocked
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                    }`}
                  >
                    {beforeLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                  </button>
                )}
              </div>
              <div className="flex items-baseline gap-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={1500}
                  step={0.5}
                  disabled={beforeLocked && !allowEditLocked}
                  value={beforeCmDraft}
                  onChange={(e) => setBeforeCmDraft(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
                />
                <span className="text-[10px] text-slate-400 shrink-0">cm</span>
              </div>
            </div>

            <div className={`px-2.5 py-1.5 ${widthLocked ? 'bg-emerald-50/45 dark:bg-emerald-950/15' : 'bg-sky-50/35 dark:bg-sky-950/15'}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 truncate">
                  Larghezza
                </span>
                {widthLocked && !allowEditLocked ? (
                  <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Larghezza: Sicura" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFieldLock(door.id, 'width')}
                    aria-label={`Larghezza: ${widthLocked ? 'Sicura' : 'Libera'}`}
                    className={`p-0.5 rounded ${
                      widthLocked
                        ? 'bg-emerald-600 text-white'
                        : 'text-sky-600 hover:text-sky-800 dark:text-sky-300'
                    }`}
                  >
                    {widthLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                  </button>
                )}
              </div>
              <div className="flex items-baseline gap-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={30}
                  max={1500}
                  step={0.5}
                  disabled={widthLocked && !allowEditLocked}
                  value={widthCmDraft}
                  onChange={(e) => setWidthCmDraft(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
                />
                <span className="text-[10px] text-slate-400 shrink-0">cm</span>
              </div>
            </div>

            <div className={`px-2.5 py-1.5 ${afterLocked ? 'bg-emerald-50/45 dark:bg-emerald-950/15' : ''}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate">
                  {afterLabel}
                </span>
                {afterLocked && !allowEditLocked ? (
                  <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label={`${afterLabel}: Sicura`} />
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFieldLock(door.id, 'spallaAfter')}
                    aria-label={`${afterLabel}: ${afterLocked ? 'Sicura' : 'Libera'}`}
                    className={`p-0.5 rounded ${
                      afterLocked
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                    }`}
                  >
                    {afterLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                  </button>
                )}
              </div>
              <div className="flex items-baseline gap-0.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={1500}
                  step={0.5}
                  disabled={afterLocked && !allowEditLocked}
                  value={afterCmDraft}
                  onChange={(e) => setAfterCmDraft(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
                />
                <span className="text-[10px] text-slate-400 shrink-0">cm</span>
              </div>
            </div>
          </div>

          <div className="flex h-1 w-full bg-slate-200 dark:bg-white/10" aria-hidden="true">
            <div
              className={beforeLocked ? 'bg-emerald-500' : 'bg-amber-500/80'}
              style={{ width: `${beforePct}%` }}
            />
            <div className="bg-sky-500" style={{ width: `${widthPct}%` }} />
            <div
              className={afterLocked ? 'bg-emerald-500' : 'bg-amber-500/80'}
              style={{ width: `${afterPct}%` }}
            />
          </div>

          <div className="px-3 py-1 bg-slate-50/80 dark:bg-white/[0.03] flex items-center justify-between gap-2 text-[11px] border-t border-slate-200/60 dark:border-white/[0.06]">
            <span className="font-medium text-slate-500 dark:text-stone-400">
              Parete totale
              {otherRoomTotals.length > 0 && (
                <span className="ml-1.5 font-normal text-slate-400 dark:text-stone-500">
                  ({otherRoomTotals.map((t) => `Lato ${t.label}: ${formatHumanMeasurement(t.totalM)}`).join(' · ')})
                </span>
              )}
            </span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
              {formatHumanMeasurement(newTotalM)}
            </span>
          </div>
        </div>

        {/* Hairline Technical Specifications Grid */}
        <div className="px-3 py-1.5 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-2 gap-x-3 gap-y-1.5">
          {showLeafThickness && (
            <div>
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
                <span className="truncate">Spessore</span>
                {leafThickLocked && !allowEditLocked ? (
                  <Lock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Spessore: Sicura" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFieldLock(door.id, 'leafThickness')}
                    aria-label="Blocca spessore"
                    className={`p-0.5 rounded ${
                      leafThickLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {leafThickLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                  </button>
                )}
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
                  className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
                />
                <span className="text-[10px] text-slate-400">cm</span>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
              <span className="truncate">Altezza</span>
              {heightLocked && !allowEditLocked ? (
                <Lock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Altezza: Sicura" />
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleFieldLock(door.id, 'height')}
                  aria-label="Blocca altezza"
                  className={`p-0.5 rounded ${
                    heightLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {heightLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                </button>
              )}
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
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
              />
              <span className="text-[10px] text-slate-400">m</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
              <span className="truncate">Cornice lati</span>
              {frameSideLocked && !allowEditLocked ? (
                <Lock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Cornice lati: Sicura" />
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleFieldLock(door.id, 'frameSide')}
                  aria-label="Blocca cornice laterale"
                  className={`p-0.5 rounded ${
                    frameSideLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {frameSideLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                </button>
              )}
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
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
              />
              <span className="text-[10px] text-slate-400">cm</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
              <span className="truncate">Cornice sopra</span>
              {frameTopLocked && !allowEditLocked ? (
                <Lock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-label="Cornice sopra: Sicura" />
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleFieldLock(door.id, 'frameTop')}
                  aria-label="Blocca cornice superiore"
                  className={`p-0.5 rounded ${
                    frameTopLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {frameTopLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                </button>
              )}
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
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none disabled:opacity-75"
              />
              <span className="text-[10px] text-slate-400">cm</span>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 lg:col-span-2">
            <span className="text-[11px] text-slate-500 dark:text-stone-400 block truncate">
              Finitura
            </span>
            <select
              aria-label="Finitura porta o cornice"
              value={finishStyleDraft}
              onChange={(e) => setFinishStyleDraft(e.target.value as DoorFinishStyle)}
              className="w-full bg-transparent text-xs sm:text-sm font-semibold text-slate-900 dark:text-stone-100 focus:outline-none cursor-pointer"
            >
              <option value="white_silver">Bianca + argento</option>
              <option value="beige_brown">Beige marroncino</option>
              <option value="dark_slate">Antracite</option>
            </select>
          </div>
        </div>

        {/* Adaptation Controls (shown strictly when user changes total wall span) */}
        {wallChanges && preview && (
          <div className="px-3 py-2 space-y-1.5 text-xs text-slate-600 dark:text-stone-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-stone-400">Lato fisso</span>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setAnchorSide('start')}
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                      anchorSide === 'start'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    {startAnchorLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnchorSide('end')}
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                      anchorSide === 'end'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    {endAnchorLabel}
                  </button>
                </div>
              </div>

              {canKeepWallFixedOnSpalle && (
                <button
                  type="button"
                  onClick={handleKeepWallFixedAdjustSpalle}
                  className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.05] text-[11px] font-semibold text-slate-700 dark:text-stone-200"
                >
                  Adatta spalle
                </button>
              )}
            </div>

            {preview.lockConflicts.length > 0 && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 px-2.5 py-1 text-[11px] text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Lato bloccato ({preview.lockConflicts.join(', ')})</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {preview.recommendedAnchorSide !== anchorSide && (
                    <button
                      type="button"
                      onClick={() => setAnchorSide(preview.recommendedAnchorSide)}
                      className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold shrink-0"
                    >
                      Adatta libero
                    </button>
                  )}
                  {!allowEditLocked && canModify && onEnableSafeEditMode && (
                    <button
                      type="button"
                      onClick={onEnableSafeEditMode}
                      className="px-2 py-0.5 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold shrink-0"
                    >
                      Misure sicure
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {!allowEditLocked &&
          canModify &&
          onEnableSafeEditMode &&
          (beforeLocked ||
            widthLocked ||
            afterLocked ||
            frameTopLocked ||
            frameSideLocked ||
            leafThickLocked ||
            heightLocked) && (
            <div className="px-3 py-2 bg-slate-100/70 dark:bg-white/[0.025] flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-stone-400 inline-flex items-center gap-1.5 min-w-0 font-medium">
                <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-500" />
                <span className="truncate">Campi protetti</span>
              </span>
              <button
                type="button"
                onClick={onEnableSafeEditMode}
                className="h-7 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors"
              >
                <Unlock className="w-3 h-3 shrink-0" />
                <span>Sblocca modifica</span>
              </button>
            </div>
          )}
      </div>

      {/* Compact Actions Bar */}
      <div className="px-3.5 py-2.5 flex items-center gap-2 shrink-0">
        {!door.locked && (
          <button
            type="button"
            disabled={!isValid || isDoorWallBlocked}
            onClick={() => applyWithOptions(true)}
            className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Salva sicura</span>
          </button>
        )}
        <button
          type="submit"
          disabled={!isValid || !changedAny || isDoorWallBlocked}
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
  customization: HouseFloorplanCustomization;
  room: ResolvedFloorPlanRoom;
  roomWalls: ResolvedWallSegment[];
  roomOpenBoundaries: ResolvedWallSegment[];
  roomDoors: FloorDoorway[];
  roomFurniture: FloorFurnitureItem[];
  lockedWallIds: string[];
  deducedSafeWalls: ResolvedWallSegment[];
  autoSafeWallIds: string[];
  autoSafeDoorIds: string[];
  deducedConflictNotice: DeducedConflictNotice | null;
  selectedWall: ResolvedWallSegment | null;
  selectedWallAdjacentDoor: { door: FloorDoorway; side: 'before' | 'after' } | null;
  activeEditableRoom: ResolvedFloorPlanRoom | null;
  activeEdgeIndex: number | null;
  selectedDoor: FloorDoorway | null;
  activeOpenBoundary: ResolvedWallSegment | null;
  isWallSegmentLocked: (wall: ResolvedWallSegment) => boolean;
  allowEditLocked: boolean;
  showFurniture: boolean;
  canModify: boolean;
  wallInputRef: React.RefObject<HTMLInputElement | null>;
  researches: ProductResearchRecord[];
  onFocus3D: () => void;
  onClose: () => void;
  onSelectDoor: (doorId: string) => void;
  onClearDoorSelection: () => void;
  onSelectWall: (wallId: string) => void;
  onClearWallSelection: () => void;
  onSelectOpenBoundary: (edgeIdx: number) => void;
  onClearOpenBoundarySelection: () => void;
  onApplyWallMeasure: (
    wall: ResolvedWallSegment,
    targetCm: number,
    lockConfirmed: boolean,
    anchor: 'start' | 'end',
    allowDeducedOverride?: boolean
  ) => void;
  onToggleWallLock: (wall: ResolvedWallSegment) => void;
  onHideWall: (wallId: string) => void;
  onApplyDoorAndSpalle: SimpleDoorMeasureEditorProps['onApply'];
  onToggleDoorLock: (doorId: string) => void;
  onToggleDoorFieldLock: (doorId: string, field: keyof DoorLockedFields) => void;
  onToggleEdgeLock: (roomId: FloorPlanRoomId, edgeIdx: number) => void;
  onRestoreOpenBoundary: (ob: ResolvedWallSegment) => void;
  onCommitOpenBoundaryResize: (
    targetM: number,
    lockAfter: boolean,
    chosenAnchor?: 'start' | 'end'
  ) => void;
  onEnableSafeEditMode: () => void;
  onDisableSafeEditMode: () => void;
  onConfirmDeducedWalls: (walls: ResolvedWallSegment[]) => void;
  onInspectConflictTarget: (item: DeducedWallConflictItem, enableSafeEdit?: boolean) => void;
  onDismissDeducedConflictNotice: () => void;
  onSelectFurniture: (furnitureId: string) => void;
  onAddFurniture: (options: {
    roomId: FloorPlanRoomId;
    kind: FloorFurnitureKind;
    label: string;
    w: number;
    h: number;
    color?: string;
    linkedProductId?: string;
  }) => void;
}

function getRoomPerimeterSortKey(
  polygon: readonly FloorPoint[],
  seg: ResolvedWallSegment,
  roomId: FloorPlanRoomId
): number {
  const poly = ensureClockwisePolygon([...polygon]);
  if (poly.length < 3) return 0;
  const visSegs = getWallVisibleSegments(seg, roomId);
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

const CUSTOM_FURNITURE_KIND_OPTIONS: { value: FloorFurnitureKind; label: string; w: number; h: number }[] = [
  { value: 'desk', label: 'Scrivania', w: 1.2, h: 0.6 },
  { value: 'coffee_table', label: 'Tavolo', w: 1.0, h: 0.6 },
  { value: 'shelf', label: 'Libreria / Scaffale', w: 1.2, h: 0.4 },
  { value: 'sofa_2', label: 'Divano', w: 1.5, h: 0.85 },
  { value: 'double_bed', label: 'Letto', w: 2.0, h: 1.6 },
  { value: 'nightstand', label: 'Comodino', w: 0.52, h: 0.44 },
];

function RoomDetailsInspector({
  plan,
  customization,
  room,
  roomWalls,
  roomOpenBoundaries,
  roomDoors,
  roomFurniture,
  lockedWallIds,
  deducedSafeWalls,
  autoSafeWallIds,
  autoSafeDoorIds,
  deducedConflictNotice,
  selectedWall,
  selectedWallAdjacentDoor,
  activeEditableRoom,
  activeEdgeIndex,
  selectedDoor,
  activeOpenBoundary,
  isWallSegmentLocked,
  allowEditLocked,
  showFurniture,
  canModify,
  wallInputRef,
  researches,
  onFocus3D,
  onClose,
  onSelectDoor,
  onClearDoorSelection,
  onSelectWall,
  onClearWallSelection,
  onSelectOpenBoundary,
  onClearOpenBoundarySelection,
  onApplyWallMeasure,
  onToggleWallLock,
  onHideWall,
  onApplyDoorAndSpalle,
  onToggleDoorLock,
  onToggleDoorFieldLock,
  onToggleEdgeLock,
  onRestoreOpenBoundary,
  onCommitOpenBoundaryResize,
  onEnableSafeEditMode,
  onDisableSafeEditMode,
  onConfirmDeducedWalls,
  onInspectConflictTarget,
  onDismissDeducedConflictNotice,
  onSelectFurniture,
  onAddFurniture,
}: RoomDetailsInspectorProps) {
  const [addingOpen, setAddingOpen] = useState(false);
  const [draftKind, setDraftKind] = useState<FloorFurnitureKind>('desk');
  const [draftLabel, setDraftLabel] = useState('Scrivania');
  const [draftWidthCm, setDraftWidthCm] = useState('120');
  const [draftDepthCm, setDraftDepthCm] = useState('60');
  const [draftColor, setDraftColor] = useState('#18181b');
  const [draftProductId, setDraftProductId] = useState('');
  const listBodyRef = useRef<HTMLDivElement | null>(null);
  const selectedItemCardRef = useRef<HTMLDivElement | null>(null);
  const hasActiveSegmentSelection = Boolean(selectedWall || selectedDoor || activeOpenBoundary);

  useEffect(() => {
    if (!selectedWall?.id && !selectedDoor?.id && !activeOpenBoundary?.id) return;
    const scrollToSelected = () => {
      const container = listBodyRef.current;
      const card = selectedItemCardRef.current;
      if (!container || !card) return;
      const containerRect = container.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const targetTop = Math.max(0, cardRect.top - containerRect.top + container.scrollTop - 8);
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
    };
    const raf = window.requestAnimationFrame(scrollToSelected);
    const timer = window.setTimeout(scrollToSelected, 90);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [room.id, selectedWall?.id, selectedDoor?.id, activeOpenBoundary?.id]);

  const lockedWallSet = useMemo(() => new Set(lockedWallIds), [lockedWallIds]);
  const deducedSafeSet = useMemo(
    () => new Set(deducedSafeWalls.map((w) => w.id)),
    [deducedSafeWalls]
  );
  const autoSafeWallIdSet = useMemo(() => new Set(autoSafeWallIds), [autoSafeWallIds]);
  const autoSafeDoorSet = useMemo(() => new Set(autoSafeDoorIds), [autoSafeDoorIds]);

  const orderedSegments = useMemo(() => {
    const items: (
      | {
          kind: 'wall';
          seg: ResolvedWallSegment;
          lengthM: number;
          sortKey: number;
        }
      | {
          kind: 'open';
          seg: ResolvedWallSegment;
          edgeIndex: number;
          lengthM: number;
          sortKey: number;
        }
    )[] = [];

    for (const w of roomWalls) {
      const lengthM = getWallVisibleLengthM(w, room.id);
      if (lengthM < 0.015) continue;
      items.push({
        kind: 'wall',
        seg: w,
        lengthM,
        sortKey: getRoomPerimeterSortKey(room.polygon, w, room.id),
      });
    }
    for (const ob of roomOpenBoundaries) {
      const edgeIdx =
        ob.polygonEdgeIndex ?? findMatchingPolygonEdgeIndex(room.polygon, ob) ?? 0;
      items.push({
        kind: 'open',
        seg: ob,
        edgeIndex: edgeIdx,
        lengthM: ob.length,
        sortKey: getRoomPerimeterSortKey(room.polygon, ob, room.id),
      });
    }
    return items.sort((a, b) => a.sortKey - b.sortKey);
  }, [room.id, room.polygon, roomOpenBoundaries, roomWalls]);

  const verifiedMeasures: EvaluatedTapeMeasureItem[] = useMemo(
    () => evaluateRoomVerifiedMeasures(plan, room.id),
    [plan, room.id]
  );
  const verifiedExactCount = verifiedMeasures.filter((m) => m.isExact).length;

  return (
    <section
      aria-label="Dettagli stanza"
      className="flex flex-col h-full divide-y divide-slate-200/75 dark:divide-white/[0.07]"
    >
      {/* Room Header */}
      <div className="px-3.5 py-3 shrink-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            {room.name}
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onFocus3D}
              className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-100/90 hover:bg-slate-200/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-stone-100 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Inquadra 3D</span>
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
        <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
          {room.isOutdoor ? 'Spazio esterno' : 'Ambiente interno'} · {orderedSegments.length}{' '}
          {orderedSegments.length === 1 ? 'lato' : 'lati'}
          {roomDoors.length > 0
            ? ` · ${roomDoors.length} ${roomDoors.length === 1 ? 'apertura' : 'aperture'}`
            : ''}
        </div>
      </div>

      {/* Room KPI Strip */}
      <div className="grid grid-cols-3 divide-x divide-slate-200/75 dark:divide-white/[0.07] shrink-0 bg-slate-50/50 dark:bg-white/[0.015]">
        <div className="px-3.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Superficie
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
            {room.areaSqm.toFixed(1).replace('.', ',')} m²
          </div>
        </div>
        <div className="px-3.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Perimetro
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
            {formatHumanMeasurement(room.perimeterM)}
          </div>
        </div>
        <div className="px-3.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-stone-400">
            Soffitto
          </div>
          <div className="text-xs sm:text-[13px] font-mono font-bold tabular-nums leading-snug text-slate-900 dark:text-white">
            {formatHumanMeasurement(room.ceilingHeight)}
          </div>
        </div>
      </div>

      {/* Scrollable Segment Sheet Body */}
      <div ref={listBodyRef} className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3.5">
        {deducedConflictNotice && deducedConflictNotice.causalItems.length > 0 && (
          <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/85 dark:bg-amber-950/30 p-3 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0 text-[11px] font-semibold text-amber-950 dark:text-amber-100 leading-snug">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Verifica misure dopo modifica di {deducedConflictNotice.wallLabel} (
                  <span className="font-mono tabular-nums">
                    {deducedConflictNotice.deltaCm > 0 ? '+' : '-'}
                    {formatHumanMeasurement(Math.abs(deducedConflictNotice.deltaCm) / 100)}
                  </span>
                  )
                </span>
              </div>
              <button
                type="button"
                onClick={onDismissDeducedConflictNotice}
                aria-label="Chiudi avviso verifica pareti"
                className="p-0.5 rounded text-amber-700 hover:text-amber-950 dark:text-amber-300 dark:hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 leading-snug">
              Se la misura dedotta non tornava, controlla bene queste pareti/aperture vincolate:
            </p>
            <div className="divide-y divide-amber-200/70 dark:divide-amber-500/20 border-t border-amber-200/70 dark:border-amber-500/20">
              {deducedConflictNotice.causalItems.map((item) => (
                <div key={item.key} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 truncate text-amber-950 dark:text-amber-100">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-800/80 dark:text-amber-300/80">
                      {' '}
                      · {item.measureLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectConflictTarget(item, true)}
                    className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Controlla</span>
                    <ArrowRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {deducedSafeWalls.length > 0 && (
          <div className="rounded-xl border border-green-500/25 bg-green-50/70 dark:bg-green-950/20 px-3 py-2.5 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-green-800 dark:text-green-300 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {deducedSafeWalls.length}{' '}
                  {deducedSafeWalls.length === 1 ? 'misura dedotta' : 'misure dedotte'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5">
                Calcolate dai vincoli · modificabili se errate
              </div>
            </div>
            {canModify && (
              <button
                type="button"
                onClick={() => onConfirmDeducedWalls(deducedSafeWalls)}
                className="h-7 px-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[11px] font-semibold inline-flex items-center justify-center shrink-0 whitespace-nowrap transition-colors"
              >
                Conferma dedotte
              </button>
            )}
          </div>
        )}

        {verifiedMeasures.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 inline-flex items-center gap-1">
                <Ruler className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Misure reali col metro</span>
              </span>
              <span
                className={`text-[10.5px] font-mono font-semibold tabular-nums ${
                  verifiedExactCount === verifiedMeasures.length
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {verifiedExactCount}/{verifiedMeasures.length}{' '}
                {verifiedExactCount === verifiedMeasures.length ? 'esatte' : 'da verificare'}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-500/25 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/15 divide-y divide-emerald-200/60 dark:divide-emerald-500/15 overflow-hidden">
              {verifiedMeasures.map((vm) => {
                const isSelectedTarget =
                  (vm.targetKind === 'wall' && selectedWall?.id === vm.targetId) ||
                  (vm.targetKind === 'door' && selectedDoor?.id === vm.targetId);
                return (
                  <button
                    key={vm.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      if (vm.targetKind === 'door') {
                        onSelectDoor(vm.targetId);
                      } else {
                        onSelectWall(vm.targetId);
                      }
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                      isSelectedTarget
                        ? 'bg-emerald-100/80 dark:bg-emerald-500/20'
                        : 'hover:bg-emerald-100/45 dark:hover:bg-emerald-500/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10.5px] font-semibold text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                        #{vm.order}
                      </span>
                      {vm.isLocked ? (
                        <Lock className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Unlock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span className="truncate font-medium text-slate-800 dark:text-stone-100">
                        {vm.label}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] font-semibold tabular-nums">
                      <span
                        className={
                          vm.isExact
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-amber-800 dark:text-amber-300'
                        }
                      >
                        {formatHumanMeasurement(vm.expectedM)}
                      </span>
                      {vm.isExact ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <span className="text-[10px] text-amber-700 dark:text-amber-300">
                          (mappa {vm.actualM !== null ? formatHumanMeasurement(vm.actualM) : '—'})
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {orderedSegments.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-400">
                Pareti e lati ({orderedSegments.length})
              </span>
              <span className="text-[10px] font-medium text-slate-400 dark:text-stone-500 tabular-nums">
                Luce interna
              </span>
            </div>
            <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-white/[0.015] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
              {orderedSegments.map((entry) => {
                if (entry.kind === 'wall') {
                  const w = entry.seg;
                  const isLocked = isWallSegmentLocked(w) || lockedWallSet.has(w.id);
                  const isAutoSafe =
                    !isLocked && (deducedSafeSet.has(w.id) || autoSafeWallIdSet.has(w.id));
                  const isSelected = selectedWall?.id === w.id;
                  const compactMeas = formatHumanMeasurement(entry.lengthM);
                  const wallThickCmLabel = formatHumanMeasurement(getWallThicknessM(w, plan));
                  const wallTypeLabel =
                    w.kind === 'parapet'
                      ? 'Parapetto'
                      : w.exterior
                        ? 'Esterna'
                        : 'Interna';

                  if (isSelected && selectedWall) {
                    return (
                      <div
                        key={`w:${w.id}`}
                        ref={selectedItemCardRef}
                        className="relative z-10 bg-slate-50/90 dark:bg-white/[0.035] overflow-hidden"
                      >
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 bg-slate-100/80 dark:bg-white/[0.05] border-b border-slate-200/75 dark:border-white/[0.08]">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-slate-900 dark:text-white">
                              <span className="w-4 flex items-center justify-center shrink-0">
                                {isLocked ? (
                                  <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                                ) : isAutoSafe ? (
                                  <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                                ) : (
                                  <AlertCircle className="w-3.5 h-3.5 text-red-500 dark:text-red-400" />
                                )}
                              </span>
                              <span className="leading-snug break-words">{w.label || w.id}</span>
                            </div>
                            <div
                              className={`text-[11px] truncate mt-0.5 pl-6 ${
                                isAutoSafe
                                  ? 'text-green-700 dark:text-green-400'
                                  : !isLocked
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-slate-500 dark:text-stone-400'
                              }`}
                            >
                              {isLocked ? 'Sicura' : isAutoSafe ? 'Dedotta' : 'Non sicura'} ·{' '}
                              {wallTypeLabel} · {wallThickCmLabel}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {canModify && (!isLocked || allowEditLocked) && (
                              <button
                                type="button"
                                onClick={() => onToggleWallLock(selectedWall)}
                                title={isLocked ? 'Sblocca parete' : 'Segna come sicura'}
                                className={`h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                                  isLocked
                                    ? 'bg-slate-700 border-slate-700 text-white dark:bg-white/15 dark:border-white/20'
                                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 dark:bg-white/[0.08] dark:border-white/15 dark:text-stone-200'
                                }`}
                              >
                                {isLocked ? (
                                  <Lock className="w-3 h-3 shrink-0" />
                                ) : (
                                  <Unlock className="w-3 h-3 shrink-0" />
                                )}
                                <span>{isLocked ? 'Sicura' : 'Segna'}</span>
                              </button>
                            )}
                            {canModify && (
                              <button
                                type="button"
                                onClick={() => onHideWall(w.id)}
                                title="Elimina parete"
                                aria-label="Elimina parete"
                                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-white/10 bg-white/80 hover:bg-rose-50 hover:border-rose-200 dark:bg-white/[0.04] dark:hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-300 inline-flex items-center justify-center shrink-0 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onClearWallSelection}
                              aria-label="Chiudi modifica parete"
                              className="w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <WallSegmentInspector
                          key={selectedWall.id}
                          plan={plan}
                          customization={customization}
                          wall={selectedWall}
                          adjacentDoor={selectedWallAdjacentDoor}
                          displayRoom={room}
                          activeEditableRoom={activeEditableRoom}
                          activeEdgeIndex={activeEdgeIndex}
                          wallLocked={isLocked}
                          isAutoSafe={isAutoSafe}
                          allowEditLocked={allowEditLocked}
                          canModify={canModify}
                          inputRef={wallInputRef}
                          inline
                          onApply={onApplyWallMeasure}
                          onToggleLock={onToggleWallLock}
                          onConfirmAutoSafe={(wallObj) => onConfirmDeducedWalls([wallObj])}
                          onInspectConflictTarget={onInspectConflictTarget}
                          onEnableSafeEditMode={onEnableSafeEditMode}
                          onDisableSafeEditMode={onDisableSafeEditMode}
                          onHide={onHideWall}
                          onClose={onClearWallSelection}
                        />
                      </div>
                    );
                  }

                  return (
                    <button
                      key={`w:${w.id}`}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onSelectWall(w.id);
                      }}
                      className={`group w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.035] transition-colors ${
                        hasActiveSegmentSelection ? 'opacity-70 hover:opacity-100' : ''
                      }`}
                    >
                      <span className="flex items-start gap-2 min-w-0">
                        <span className="mt-0.5 shrink-0 w-4 flex items-center justify-center">
                          {isLocked ? (
                            <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                          ) : isAutoSafe ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-red-500 dark:text-red-400" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-slate-900 dark:text-stone-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 leading-snug break-words">
                            {w.label || w.id}
                          </span>
                          <span
                            className={`block text-[10.5px] truncate mt-0.5 ${
                              isAutoSafe
                                ? 'text-green-700 dark:text-green-400'
                                : !isLocked
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-slate-400 dark:text-stone-400'
                            }`}
                          >
                            {isLocked
                              ? `Sicura · ${wallTypeLabel} ${wallThickCmLabel}`
                              : isAutoSafe
                                ? `Dedotta · ${wallTypeLabel} ${wallThickCmLabel}`
                                : `Non sicura · ${wallTypeLabel} ${wallThickCmLabel}`}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                          isLocked
                            ? 'text-slate-700 dark:text-stone-200'
                            : isAutoSafe
                              ? 'text-green-700 dark:text-green-300'
                              : 'text-red-700 dark:text-red-300'
                        }`}
                      >
                        {compactMeas}
                      </span>
                    </button>
                  );
                }

                const ob = entry.seg;
                const isEdgeLocked = room.lockedEdges.includes(entry.edgeIndex);
                const isSelectedOpen = Boolean(
                  !selectedWall &&
                    !selectedDoor &&
                    activeOpenBoundary &&
                    (activeOpenBoundary.id === ob.id || activeEdgeIndex === entry.edgeIndex)
                );
                const compactMeas = formatHumanMeasurement(entry.lengthM);

                if (isSelectedOpen && activeOpenBoundary) {
                  return (
                    <div
                      key={`ob:${ob.id}`}
                      ref={selectedItemCardRef}
                      className="relative z-10 bg-slate-50/90 dark:bg-white/[0.035] overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 bg-slate-100/80 dark:bg-white/[0.05] border-b border-slate-200/75 dark:border-white/[0.08]">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-slate-900 dark:text-white">
                            <span className="w-4 flex items-center justify-center shrink-0">
                              {isEdgeLocked ? (
                                <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                              ) : (
                                <SplitSquareHorizontal className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
                              )}
                            </span>
                            <span className="leading-snug break-words">
                              {ob.label || `Segmento #${entry.edgeIndex + 1}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums mt-0.5 pl-6">
                            Confine aperto ·{' '}
                            <span className="font-mono font-semibold">{compactMeas}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canModify && (!isEdgeLocked || allowEditLocked) && (
                            <button
                              type="button"
                              onClick={() => onToggleEdgeLock(room.id, entry.edgeIndex)}
                              title={isEdgeLocked ? 'Sblocca confine' : 'Segna come sicura'}
                              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                                isEdgeLocked
                                  ? 'bg-slate-700 border-slate-700 text-white dark:bg-white/15 dark:border-white/20'
                                  : 'bg-white border-slate-200 text-slate-700 dark:bg-white/[0.08] dark:border-white/15 dark:text-stone-200'
                              }`}
                            >
                              {isEdgeLocked ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : (
                                <Unlock className="w-3 h-3 shrink-0" />
                              )}
                            </button>
                          )}
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => onRestoreOpenBoundary(activeOpenBoundary)}
                              className="h-7 px-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3 h-3 shrink-0" />
                              <span>Parete</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onClearOpenBoundarySelection}
                            aria-label="Chiudi modifica confine"
                            className="w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <OpenBoundaryInspector
                        key={`${room.id}_${entry.edgeIndex}_${activeOpenBoundary.id}`}
                        plan={plan}
                        customization={customization}
                        room={room}
                        edgeIndex={entry.edgeIndex}
                        boundary={activeOpenBoundary}
                        isEdgeLocked={isEdgeLocked}
                        allowEditLocked={allowEditLocked}
                        canModify={canModify}
                        inputRef={wallInputRef}
                        inline
                        onToggleEdgeLock={onToggleEdgeLock}
                        onRestoreOpenBoundary={onRestoreOpenBoundary}
                        onCommitResize={onCommitOpenBoundaryResize}
                        onEnableSafeEditMode={onEnableSafeEditMode}
                        onDisableSafeEditMode={onDisableSafeEditMode}
                        onClose={onClearOpenBoundarySelection}
                      />
                    </div>
                  );
                }

                return (
                  <button
                    key={`ob:${ob.id}`}
                    type="button"
                    onClick={() => onSelectOpenBoundary(entry.edgeIndex)}
                    className={`group w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.035] transition-colors ${
                      hasActiveSegmentSelection ? 'opacity-70 hover:opacity-100' : ''
                    }`}
                  >
                    <span className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5 shrink-0 w-4 flex items-center justify-center">
                        {isEdgeLocked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                        ) : (
                          <SplitSquareHorizontal className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-slate-900 dark:text-stone-100 group-hover:text-violet-600 dark:group-hover:text-violet-400 leading-snug break-words">
                          {ob.label || 'Confine aperto'}
                        </span>
                        <span className="block text-[10.5px] text-violet-600 dark:text-violet-400 mt-0.5">
                          Confine aperto
                        </span>
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-stone-200 whitespace-nowrap shrink-0">
                      {compactMeas}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {roomDoors.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-400">
              Porte e aperture ({roomDoors.length})
            </div>
            <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-white/[0.015] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
              {roomDoors.map((d) => {
                const doorLenM = d.end - d.start;
                const isLocked = Boolean(d.locked || d.lockedFields?.width);
                const isAutoSafe = !isLocked && autoSafeDoorSet.has(d.id);
                const isSelected = selectedDoor?.id === d.id;
                const compactMeas = formatHumanMeasurement(doorLenM);
                const doorHeightMeas = formatHumanMeasurement(
                  d.heightM ?? (d.isFrenchDoor ? 2.4 : d.isWindow ? 2.25 : 2.1)
                );

                if (isSelected && selectedDoor) {
                  return (
                    <div
                      key={d.id}
                      ref={selectedItemCardRef}
                      className="relative z-10 bg-slate-50/90 dark:bg-white/[0.035] overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 bg-slate-100/80 dark:bg-white/[0.05] border-b border-slate-200/75 dark:border-white/[0.08]">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-slate-900 dark:text-white">
                            <span className="w-4 flex items-center justify-center shrink-0">
                              {isLocked ? (
                                <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                              ) : isAutoSafe ? (
                                <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                              ) : (
                                <Compass className="w-3.5 h-3.5 text-sky-500/80 dark:text-sky-400/80" />
                              )}
                            </span>
                            <span className="leading-snug break-words">
                              {d.label || describeDoorKind(d)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums mt-0.5 pl-6">
                            {describeDoorKind(d)} · H {doorHeightMeas}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canModify && (!selectedDoor.locked || allowEditLocked) && (
                            <button
                              type="button"
                              onClick={() => onToggleDoorLock(selectedDoor.id)}
                              title={selectedDoor.locked ? 'Sblocca apertura' : 'Segna come sicura'}
                              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                                selectedDoor.locked
                                  ? 'bg-slate-700 border-slate-700 text-white dark:bg-white/15 dark:border-white/20'
                                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 dark:bg-white/[0.08] dark:border-white/15 dark:text-stone-200'
                              }`}
                            >
                              {selectedDoor.locked ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : (
                                <Unlock className="w-3 h-3 shrink-0" />
                              )}
                              <span>{selectedDoor.locked ? 'Sicura' : 'Segna'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onClearDoorSelection}
                            aria-label="Chiudi modifica apertura"
                            className="w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <DoorStandaloneInspector
                        key={selectedDoor.id}
                        plan={plan}
                        customization={customization}
                        door={selectedDoor}
                        preferredRoomId={room.id}
                        autoSafeDoorIds={autoSafeDoorIds}
                        allowEditLocked={allowEditLocked}
                        canModify={canModify}
                        inline
                        onToggleDoorLock={onToggleDoorLock}
                        onApplyDoorAndSpalle={onApplyDoorAndSpalle}
                        onToggleDoorFieldLock={onToggleDoorFieldLock}
                        onEnableSafeEditMode={onEnableSafeEditMode}
                        onDisableSafeEditMode={onDisableSafeEditMode}
                        onClose={onClearDoorSelection}
                      />
                    </div>
                  );
                }

                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onSelectDoor(d.id);
                    }}
                    className={`group w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.035] transition-colors ${
                      hasActiveSegmentSelection ? 'opacity-70 hover:opacity-100' : ''
                    }`}
                  >
                    <span className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5 shrink-0 w-4 flex items-center justify-center">
                        {isLocked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500" />
                        ) : isAutoSafe ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                        ) : (
                          <Compass className="w-3.5 h-3.5 text-sky-500/75 dark:text-sky-400/75" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-slate-900 dark:text-stone-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 leading-snug break-words">
                          {d.label || describeDoorKind(d)}
                        </span>
                        <span className="block text-[10.5px] text-slate-400 dark:text-stone-400 tabular-nums mt-0.5">
                          {describeDoorKind(d)} · H {doorHeightMeas}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        isAutoSafe
                          ? 'text-green-700 dark:text-green-300'
                          : 'text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {compactMeas}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showFurniture && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                Arredi ({roomFurniture.length})
              </span>
              {canModify && !addingOpen && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setAddingOpen(true);
                  }}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aggiungi arredo</span>
                </button>
              )}
            </div>

            {addingOpen && canModify && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const wCm = parseCmInputValue(draftWidthCm) ?? 120;
                  const hCm = parseCmInputValue(draftDepthCm) ?? 60;
                  onAddFurniture({
                    roomId: room.id,
                    kind: draftKind,
                    label: draftLabel,
                    w: Math.max(20, wCm) / 100,
                    h: Math.max(20, hCm) / 100,
                    color: draftColor,
                    linkedProductId: draftProductId || undefined,
                  });
                  setAddingOpen(false);
                }}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-2.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-stone-200">Nuovo arredo</span>
                  <button
                    type="button"
                    onClick={() => setAddingOpen(false)}
                    aria-label="Annulla aggiunta"
                    className="p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={draftKind}
                    onChange={(e) => {
                      const nextK = e.target.value as FloorFurnitureKind;
                      setDraftKind(nextK);
                      const preset = CUSTOM_FURNITURE_KIND_OPTIONS.find((o) => o.value === nextK);
                      if (preset) {
                        setDraftLabel(preset.label);
                        setDraftWidthCm(String(Math.round(preset.w * 100)));
                        setDraftDepthCm(String(Math.round(preset.h * 100)));
                      }
                    }}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-stone-100"
                  >
                    {CUSTOM_FURNITURE_KIND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    placeholder="Nome arredo"
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-stone-100"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <div className="flex items-center gap-1 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900">
                    <span className="text-[10px] text-slate-400">L</span>
                    <input
                      type="number"
                      min={20}
                      max={600}
                      step={1}
                      value={draftWidthCm}
                      onChange={(e) => setDraftWidthCm(e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900">
                    <span className="text-[10px] text-slate-400">P</span>
                    <input
                      type="number"
                      min={20}
                      max={600}
                      step={1}
                      value={draftDepthCm}
                      onChange={(e) => setDraftDepthCm(e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <label className="h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 inline-flex items-center justify-between gap-1 cursor-pointer">
                    <span className="text-[10px] text-slate-500">Colore</span>
                    <input
                      type="color"
                      value={draftColor}
                      onChange={(e) => setDraftColor(e.target.value)}
                      className="w-5 h-5 border-0 p-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
                {researches.length > 0 && (
                  <select
                    value={draftProductId}
                    onChange={(e) => setDraftProductId(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-stone-100"
                  >
                    <option value="">Collega a un prodotto (opzionale)</option>
                    {researches.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="submit"
                  className="w-full h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Inserisci in stanza</span>
                </button>
              </form>
            )}

            {roomFurniture.length > 0 && (
              <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-white/[0.015] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
                {roomFurniture.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSelectFurniture(f.id)}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/[0.035] transition-colors"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-stone-200 inline-flex items-center gap-2 min-w-0">
                      <Armchair className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{f.label}</span>
                      {f.linkedProductId && (
                        <Link2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-600 dark:text-stone-300 shrink-0">
                      {Math.round(f.w * 100)}×{Math.round(f.h * 100)}cm
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {orderedSegments.length === 0 &&
          roomDoors.length === 0 &&
          roomFurniture.length === 0 &&
          deducedSafeWalls.length === 0 && (
            <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
              Tocca un segmento di parete o un’apertura in 2D o 3D per ispezionarne le misure.
            </p>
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
