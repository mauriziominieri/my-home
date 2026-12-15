import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Armchair,
  Box,
  Check,
  Compass,
  Crosshair,
  Lock,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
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
import { HomeArticleRecord, HomeSystemConfig, NavSection } from '../types/home';
import {
  DEFAULT_DOOR_LEAF_THICKNESS_M,
  DEFAULT_VETRATA_CORNICE_M,
  DoorFinishStyle,
  DoorLockedFields,
  DoorOverride,
  DoorWallAdaptationPreview,
  EdgeResizeAdaptationPreview,
  FLOORPLAN_CEILING_HEIGHT_M,
  FloorDoorway,
  FloorPlanRoomId,
  FloorPoint,
  HouseFloorplanCustomization,
  ResolvedFloorPlanRoom,
  ResolvedFloorPlanState,
  ResolvedWallSegment,
  applyDoorAndSpalleAdaptation,
  describeDoorKind,
  describePolygonEdgeAnchorLabels,
  findAdjacentDoorForWall,
  findDoorRoomAndEdge,
  findMatchingPolygonEdgeIndex,
  formatCentimeters,
  formatMeters,
  getDefaultFloorplanCustomization,
  getDoorDefaultFinishStyle,
  getDoorEffectiveLeafThicknessM,
  getDoorWallBounds,
  getPolygonEdgeNormal,
  getPolygonEdgeSubSegments,
  getWallThicknessM,
  inspectDoorWallAdaptation,
  inspectEdgeResizeAdaptation,
  isDoorFieldLocked,
  isDoorOnRoomBoundary,
  parseFloorplanCustomizationFromArticles,
  readLocalFloorplanCustomization,
  resizePolygonEdgeLength,
  resizeRoomEdgeWithPropagation,
  resolveFloorPlanState,
  round2,
  round3,
  sanitizeFloorplanCustomization,
  writeLocalFloorplanCustomization,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';
import { HouseMap2D, Map2DToolMode } from './HouseMap2D';
import { HouseMap3D } from './HouseMap3D';
import { SwipeableSheet } from './SwipeableSheet';

type MapViewMode = '2d' | '3d' | 'split';

interface HouseMapViewProps {
  homeConfig?: Omit<HomeSystemConfig, 'ownerId'> | HomeSystemConfig;
  articles?: HomeArticleRecord[];
  articlesLoaded?: boolean;
  onNavigate?: (section: NavSection) => void;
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

  const [wallCmDraft, setWallCmDraft] = useState('');
  const [edgeAnchor, setEdgeAnchor] = useState<'start' | 'end'>('start');
  const [spallaAnchor, setSpallaAnchor] = useState<'start' | 'end'>('start');
  const [toolMode, setToolMode] = useState<Map2DToolMode>('select');

  const [showFurniture, setShowFurniture] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [desktopSettingsOpen, setDesktopSettingsOpen] = useState(false);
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
    if (JSON.stringify(prev) === restoredJson) return;

    triggerHaptic('selection');
    setUndoStack((stack) => [...stack.slice(-29), prev]);
    dirtyInSessionRef.current = false;
    setOptimisticSavedJson(null);
    setJustSavedDb(false);
    setDbSaveError(null);
    customizationRef.current = restored;
    setCustomization(restored);
    writeLocalFloorplanCustomization(restored);
    if (cloudCustomizationJson) {
      writeSyncedFloorplanHash(cloudCustomizationJson);
    }
    setSelectedWallId(null);
    setSelectedDoorId(null);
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

  const selectedRoom = useMemo(
    () => (selectedRoomId ? plan.rooms.find((r) => r.id === selectedRoomId) || null : null),
    [plan.rooms, selectedRoomId]
  );

  const selectedWall = useMemo(
    () => (selectedWallId ? plan.walls.find((w) => w.id === selectedWallId) || null : null),
    [plan.walls, selectedWallId]
  );

  const selectedWallAdjacentDoor = useMemo(
    () => (selectedWall ? findAdjacentDoorForWall(selectedWall, plan.doors) : null),
    [plan.doors, selectedWall]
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

  // Pick the room matching the clicked wall whose polygon edge length is closest to the wall length
  const activeEditableRoom = useMemo<ResolvedFloorPlanRoom | null>(() => {
    if (selectedWall && selectedWall.roomIds.length > 0) {
      let bestRoom: ResolvedFloorPlanRoom | null = null;
      let bestDiff = Infinity;
      for (const rId of selectedWall.roomIds) {
        const rm = plan.rooms.find((r) => r.id === rId);
        if (!rm) continue;
        const ei = findMatchingPolygonEdgeIndex(rm.polygon, selectedWall);
        if (ei !== null) {
          const edgeLen = getPolygonEdgeNormal(rm.polygon, ei).length;
          const diff = Math.abs(edgeLen - selectedWall.length) + (rId === selectedRoomId ? -0.005 : 0);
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

  useEffect(() => {
    if (selectedWall) {
      setWallCmDraft(formatCmInputValue(selectedWall.length));
      if (selectedWallAdjacentDoor) {
        setSpallaAnchor(selectedWallAdjacentDoor.side === 'before' ? 'end' : 'start');
      } else {
        setEdgeAnchor('start');
      }
      return;
    }
    if (activeOpenBoundary) {
      setWallCmDraft(formatCmInputValue(activeOpenBoundary.length));
      setEdgeAnchor('start');
      return;
    }
    setWallCmDraft('');
  }, [activeOpenBoundary, selectedWall, selectedWallAdjacentDoor]);

  function handleSelectRoom(roomId: FloorPlanRoomId | null) {
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedDoorId(null);
    setSelectedEdgeIndex(null);
    setSelectedCustomSegmentId(null);
    if (!roomId && toolMode === 'edit_room') {
      setToolMode('select');
    }
  }

  function handleSelectWall(wallId: string | null) {
    setSelectedWallId(wallId);
    setSelectedDoorId(null);
    if (!wallId) {
      setSelectedEdgeIndex(null);
      return;
    }
    setSelectedCustomSegmentId(null);
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall || wall.roomIds.length === 0) return;

    let preferredRoomId =
      selectedRoomId && wall.roomIds.includes(selectedRoomId)
        ? selectedRoomId
        : wall.roomIds[0];
    let bestDiff = Infinity;
    for (const rId of wall.roomIds) {
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
      if (ei !== null) {
        const diff = Math.abs(getPolygonEdgeNormal(rm.polygon, ei).length - wall.length);
        if (diff < bestDiff) {
          bestDiff = diff;
          preferredRoomId = rId;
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
    setSelectedDoorId(doorId);
    if (!doorId) return;
    setSelectedWallId(null);
    setSelectedCustomSegmentId(null);
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
    const loc = findDoorRoomAndEdge(door, plan.rooms, selectedRoomId);
    if (loc) {
      setSelectedRoomId(loc.room.id);
      setSelectedEdgeIndex(loc.edgeIndex);
    }
  }

  function handleLongPressWall(wallId: string) {
    handleSelectWall(wallId);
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
    window.setTimeout(() => {
      wallInputRef.current?.focus();
      wallInputRef.current?.select();
    }, 60);
  }

  function handleUpdateRoomPolygon(roomId: FloorPlanRoomId, polygon: FloorPoint[]) {
    if (!canModify) return;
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
    triggerHaptic('selection');
    const adj = findAdjacentDoorForWall(wall, plan.doors);
    const currentlyLocked = isWallSegmentLocked(wall);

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
      const curWallLocks = prev.lockedWallIds || [];
      const nextWallLocks = currentlyLocked
        ? curWallLocks.filter((id) => id !== wall.id)
        : Array.from(new Set([...curWallLocks, wall.id]));

      const nextRoomOverrides = { ...prev.roomOverrides };
      if (activeEditableRoom && activeEdgeIndex !== null) {
        const edgeLen = getPolygonEdgeNormal(activeEditableRoom.polygon, activeEdgeIndex).length;
        if (Math.abs(edgeLen - wall.length) < 0.25) {
          const curEdges = nextRoomOverrides[activeEditableRoom.id]?.lockedEdges || [];
          const nextEdges = currentlyLocked
            ? curEdges.filter((idx) => idx !== activeEdgeIndex)
            : Array.from(new Set([...curEdges, activeEdgeIndex])).sort((a, b) => a - b);
          nextRoomOverrides[activeEditableRoom.id] = {
            ...nextRoomOverrides[activeEditableRoom.id],
            lockedEdges: nextEdges.length > 0 ? nextEdges : undefined,
          };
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
    lockConfirmed: boolean
  ) {
    if (!canModify) return;
    const safeCm = Math.max(0, Math.min(2000, Math.round(targetCm * 10) / 10));
    const targetM = round3(safeCm / 100);
    triggerHaptic('success');

    const adj = findAdjacentDoorForWall(wall, plan.doors);
    if (adj) {
      const bounds = getDoorWallBounds(adj.door, plan.rooms, plan.walls);
      const doorW = Math.max(0.3, round3(adj.door.end - adj.door.start));
      const oppSpallaM = Math.max(
        0,
        round3(adj.side === 'before' ? bounds.max - adj.door.end : adj.door.start - bounds.min)
      );
      const spBeforeM = adj.side === 'before' ? targetM : oppSpallaM;
      const spAfterM = adj.side === 'after' ? targetM : oppSpallaM;
      const newTotalM = round3(spBeforeM + doorW + spAfterM);
      const preview = inspectDoorWallAdaptation(plan, adj.door, newTotalM, spallaAnchor);
      const chosenAnchor =
        preview.lockConflicts.length > 0 && preview.recommendedAnchorSide !== spallaAnchor
          ? preview.recommendedAnchorSide
          : spallaAnchor;
      const spField: keyof DoorLockedFields =
        adj.side === 'before' ? 'spallaBefore' : 'spallaAfter';

      let remappedWallId: string | null = wall.id;
      commitCustomization((prev) => {
        const nextLockedFields: DoorLockedFields | undefined = lockConfirmed
          ? { ...(adj.door.lockedFields || {}), [spField]: true }
          : adj.door.lockedFields;
        const adapted = applyDoorAndSpalleAdaptation(prev, plan, {
          doorId: adj.door.id,
          spallaBeforeM: spBeforeM,
          doorWidthM: doorW,
          spallaAfterM: spAfterM,
          anchorSide: chosenAnchor,
          ...(nextLockedFields ? { lockedFields: nextLockedFields } : {}),
        });
        if (!adapted) return prev;
        const nextPlan = resolveFloorPlanState(adapted);
        const matched = findMatchingWallAfterUpdate(nextPlan, wall, activeEditableRoom?.id);
        remappedWallId = matched?.id || null;
        if (!lockConfirmed || !matched) return adapted;
        return {
          ...adapted,
          lockedWallIds: Array.from(new Set([...(adapted.lockedWallIds || []), matched.id])),
        };
      });
      if (remappedWallId) {
        setSelectedWallId(remappedWallId);
      }
      return;
    }

    if (activeEditableRoom && activeEdgeIndex !== null) {
      const curEdgeLen = getPolygonEdgeNormal(activeEditableRoom.polygon, activeEdgeIndex).length;
      const clampedWallM = Math.max(0.2, targetM);
      const targetEdgeM =
        Math.abs(curEdgeLen - wall.length) < 0.025
          ? clampedWallM
          : Math.max(0.2, round3(curEdgeLen + (clampedWallM - wall.length)));

      const adaptPreview = inspectEdgeResizeAdaptation(
        plan,
        activeEditableRoom.id,
        activeEdgeIndex,
        targetEdgeM,
        edgeAnchor
      );
      const chosenAnchor =
        adaptPreview.lockConflicts.length > 0 && adaptPreview.recommendedAnchor !== edgeAnchor
          ? adaptPreview.recommendedAnchor
          : edgeAnchor;

      let remappedWallId: string | null = wall.id;
      commitCustomization((prev) => {
        const resized = !activeEditableRoom.isOutdoor
          ? resizeRoomEdgeWithPropagation(prev, plan, {
              roomId: activeEditableRoom.id,
              edgeIndex: activeEdgeIndex,
              targetLengthM: targetEdgeM,
              anchor: chosenAnchor,
              syncTouchingWalls: true,
            })
          : {
              ...prev,
              roomOverrides: {
                ...prev.roomOverrides,
                [activeEditableRoom.id]: {
                  ...prev.roomOverrides[activeEditableRoom.id],
                  polygon: resizePolygonEdgeLength(
                    activeEditableRoom.polygon,
                    activeEdgeIndex,
                    targetEdgeM,
                    chosenAnchor
                  ),
                  rects: undefined,
                },
              },
            };
        if (!resized) return prev;

        let nextCfg = resized;
        if (lockConfirmed) {
          const curEdges = nextCfg.roomOverrides[activeEditableRoom.id]?.lockedEdges || [];
          const nextEdges = Array.from(new Set([...curEdges, activeEdgeIndex])).sort((a, b) => a - b);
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

        const nextPlan = resolveFloorPlanState(nextCfg);
        const matched = findMatchingWallAfterUpdate(nextPlan, wall, activeEditableRoom.id);
        remappedWallId = matched?.id || null;
        if (!lockConfirmed || !matched) return nextCfg;
        return {
          ...nextCfg,
          lockedWallIds: Array.from(new Set([...(nextCfg.lockedWallIds || []), matched.id])),
        };
      });
      if (remappedWallId) {
        setSelectedWallId(remappedWallId);
      }
    }
  }

  function handleApplyDoorAndSpalle(options: {
    doorId: string;
    spallaBeforeM: number;
    doorWidthM: number;
    spallaAfterM: number;
    anchorSide: 'start' | 'end';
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
    triggerHaptic('success');
    commitCustomization((prev) => {
      const updated = applyDoorAndSpalleAdaptation(prev, plan, options);
      return updated ?? prev;
    });
  }

  function handleToggleDoorFieldLock(doorId: string, field: keyof DoorLockedFields) {
    if (!canModify) return;
    const door = plan.doors.find((d) => d.id === doorId);
    if (!door) return;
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

  function handleResetDoor(doorId: string) {
    if (!canModify) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      if (!prev.doorOverrides || !prev.doorOverrides[doorId]) return prev;
      const nextDoors = { ...prev.doorOverrides };
      delete nextDoors[doorId];
      return {
        ...prev,
        doorOverrides: Object.keys(nextDoors).length > 0 ? nextDoors : undefined,
      };
    });
  }

  function handleHideWallSegment(wallId: string) {
    if (!canModify) return;
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall) return;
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

    commitCustomization((prev) => {
      const existing = prev.hiddenWallIds || [];
      if (existing.includes(wallId)) return prev;
      return {
        ...prev,
        hiddenWallIds: [...existing, wallId],
      };
    });

    setSelectedWallId(null);
    if (targetRoom) {
      setSelectedRoomId(targetRoom.id);
    }
    setSelectedEdgeIndex(matchedEdgeIdx);
  }

  function handleRestoreOpenBoundary(ob: ResolvedWallSegment) {
    if (!canModify) return;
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
    const adj = findAdjacentDoorForWall(wall, plan.doors);
    if (adj) {
      return isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter');
    }
    for (const rId of wall.roomIds) {
      const rm = plan.rooms.find((r) => r.id === rId);
      if (!rm || rm.lockedEdges.length === 0) continue;
      const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
      if (ei !== null && rm.lockedEdges.includes(ei)) {
        const edgeLen = getPolygonEdgeNormal(rm.polygon, ei).length;
        if (Math.abs(edgeLen - wall.length) < 0.25) return true;
      }
    }
    return false;
  }

  const hasAnyCustomization =
    Math.abs(customization.ceilingHeight - FLOORPLAN_CEILING_HEIGHT_M) > 0.01 ||
    Object.keys(customization.roomOverrides).length > 0 ||
    Object.keys(customization.doorOverrides || {}).length > 0 ||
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
          )}
        </div>

        {canModify && hasAnyCustomization && (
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

  return (
    <div className="space-y-3">
      {typeof document !== 'undefined' && mobileSettingsPortalNode
        ? createPortal(mobileSettingsPortalNode, document.body)
        : null}

      {/* Minimal Top Bar: Title — View Switcher — Save / Undo / Settings */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-stone-100 whitespace-nowrap">
            Mappa Casa
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Modalità vista mappa"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setViewMode('2d');
              }}
              aria-pressed={viewMode === '2d'}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '2d'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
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
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === '3d'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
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
              className={`hidden lg:inline-flex min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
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
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{savingToDb ? 'Salvataggio...' : 'Salva su DB'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestoreFromDb()}
                disabled={savingToDb}
                title="Ripristina la versione salvata su DB"
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Ripristina</span>
              </button>
            </>
          )}

          {!readOnly && onSaveFloorplanCustomization && !hasPendingDbChanges && justSavedDb && (
            <span className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Salvato</span>
            </span>
          )}

          {/* Compact Settings Button (Mobile sheet / Desktop popover) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMobileSettingsOpen(true);
            }}
            aria-label="Opzioni Mappa"
            className="md:hidden relative w-10 h-10 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 inline-flex items-center justify-center shrink-0"
          >
            <Settings className="w-4 h-4 shrink-0" />
            {activeLayerCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center">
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
              className="relative w-10 h-[38px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-white/[0.06] text-slate-700 dark:text-stone-200 inline-flex items-center justify-center shrink-0"
            >
              <Settings className="w-4 h-4 shrink-0" />
              {activeLayerCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center">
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
                  <div className="px-3 py-2 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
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
                )}

                {canModify && hasAnyCustomization && (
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

      {/* Main 2D / 3D Canvas Viewport */}
      <div
        className={`grid gap-4 ${
          viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {(viewMode === '2d' || viewMode === 'split') && (
          <section
            aria-label="Mappa 2D"
            className={`rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card overflow-hidden shadow-xs flex flex-col ${
              viewMode === 'split'
                ? 'lg:col-span-5 h-[48vh] min-h-[320px] sm:h-[540px] lg:h-[640px]'
                : 'h-[52vh] min-h-[340px] sm:h-[58vh] sm:min-h-[460px] lg:h-[66vh] max-h-[780px]'
            }`}
          >
            <div className="flex-1 min-h-0">
              <HouseMap2D
                plan={plan}
                selectedRoomId={selectedRoomId}
                selectedWallId={selectedWallId}
                selectedDoorId={selectedDoorId}
                onSelectRoom={handleSelectRoom}
                onSelectWall={handleSelectWall}
                onSelectDoor={handleSelectDoor}
                selectedEdgeIndex={selectedEdgeIndex}
                onSelectEdge={(edgeIdx) => {
                  setSelectedDoorId(null);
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
                onUpdateRoomPolygon={handleUpdateRoomPolygon}
                onLongPressWall={handleLongPressWall}
                onLongPressEdge={handleLongPressEdge}
                onSaveCustomSegment={handleSaveCustomSegment}
                selectedCustomSegmentId={selectedCustomSegmentId}
                onSelectCustomSegment={(id) => {
                  setSelectedDoorId(null);
                  setSelectedCustomSegmentId(id);
                }}
              />
            </div>
          </section>
        )}

        {(viewMode === '3d' || viewMode === 'split') && (
          <section
            aria-label="Mappa 3D"
            className={`rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card overflow-hidden shadow-xs flex flex-col ${
              viewMode === 'split'
                ? 'lg:col-span-7 h-[48vh] min-h-[320px] sm:h-[540px] lg:h-[640px]'
                : 'h-[52vh] min-h-[340px] sm:h-[58vh] sm:min-h-[460px] lg:h-[66vh] max-h-[780px]'
            }`}
          >
            <div className="flex-1 min-h-0">
              <HouseMap3D
                plan={plan}
                selectedRoomId={selectedRoomId}
                selectedWallId={selectedWallId}
                selectedDoorId={selectedDoorId}
                selectedEdgeIndex={activeEdgeIndex}
                onSelectRoom={handleSelectRoom}
                onSelectWall={handleSelectWall}
                onSelectDoor={handleSelectDoor}
                onSelectEdge={(roomId, edgeIdx) => {
                  setSelectedDoorId(null);
                  setSelectedRoomId(roomId);
                  setSelectedWallId(null);
                  setSelectedCustomSegmentId(null);
                  setSelectedEdgeIndex(edgeIdx);
                }}
                showFurniture={showFurniture}
                showLabels={showLabels}
                showMeasurements={showMeasurements}
                isDark={isDark}
                readOnly={!canModify}
                canQuickEditSegments={canModify}
                onUpdateRoomPolygon={handleUpdateRoomPolygon}
                onLongPressWall={handleLongPressWall}
                focusRequest={focusRequest}
              />
            </div>
          </section>
        )}
      </div>

      {/* Single Clean Segment Inspector & Direct Measurement Editor */}
      {selectedWall ? (
        (() => {
          const wallLocked = isWallSegmentLocked(selectedWall);
          const adj = selectedWallAdjacentDoor;
          const roomNames = selectedWall.roomIds
            .map((rId) => plan.rooms.find((r) => r.id === rId)?.shortName)
            .filter(Boolean)
            .join(' / ');
          const parsedCm = parseCmInputValue(wallCmDraft);
          const curCm = Math.round(selectedWall.length * 1000) / 10;
          const isValidCm =
            parsedCm !== null &&
            parsedCm >= (adj ? 0 : 20) &&
            parsedCm <= 2000;
          const deltaCm = isValidCm ? Math.round((parsedCm! - curCm) * 10) / 10 : 0;
          const hasLenChange = isValidCm && Math.abs(deltaCm) >= 0.05;

          const bounds = adj ? getDoorWallBounds(adj.door, plan.rooms, plan.walls) : null;
          const doorW = adj ? Math.max(0.3, round3(adj.door.end - adj.door.start)) : 0;
          const oppSpallaM =
            adj && bounds
              ? Math.max(
                  0,
                  round3(adj.side === 'before' ? bounds.max - adj.door.end : adj.door.start - bounds.min)
                )
              : 0;

          const spallaPreview =
            adj && isValidCm
              ? inspectDoorWallAdaptation(
                  plan,
                  adj.door,
                  round3(parsedCm! / 100 + doorW + oppSpallaM),
                  spallaAnchor
                )
              : null;

          const edgeLen =
            !adj && activeEditableRoom && activeEdgeIndex !== null
              ? getPolygonEdgeNormal(activeEditableRoom.polygon, activeEdgeIndex).length
              : 0;
          const edgeTargetM =
            !adj && isValidCm && activeEditableRoom && activeEdgeIndex !== null
              ? Math.abs(edgeLen - selectedWall.length) < 0.025
                ? Math.max(0.2, round3(parsedCm! / 100))
                : Math.max(0.2, round3(edgeLen + (parsedCm! / 100 - selectedWall.length)))
              : 0;
          const edgePreview: EdgeResizeAdaptationPreview | null =
            !adj && isValidCm && activeEditableRoom && activeEdgeIndex !== null && !activeEditableRoom.isOutdoor
              ? inspectEdgeResizeAdaptation(
                  plan,
                  activeEditableRoom.id,
                  activeEdgeIndex,
                  edgeTargetM,
                  edgeAnchor
                )
              : null;

          const activeAnchor = adj ? spallaAnchor : edgeAnchor;
          const setActiveAnchor = adj ? setSpallaAnchor : setEdgeAnchor;
          const activeLockConflicts = adj
            ? spallaPreview?.lockConflicts || []
            : edgePreview?.lockConflicts || [];
          const recommendedAnchor = adj
            ? spallaPreview?.recommendedAnchorSide ?? spallaAnchor
            : edgePreview?.recommendedAnchor ?? edgeAnchor;
          const adaptedRoomsList = adj
            ? spallaPreview?.localRoomNames || []
            : edgePreview?.adjacentRoomNames || [];

          const anchorStartLabel =
            adj
              ? adj.door.orientation === 'h'
                ? 'Fermo sx (Ovest)'
                : 'Fermo Nord'
              : activeEditableRoom && activeEdgeIndex !== null
                ? `Fermo: ${describePolygonEdgeAnchorLabels(activeEditableRoom.polygon, activeEdgeIndex).startLabel}`
                : 'Fermo inizio';
          const anchorEndLabel =
            adj
              ? adj.door.orientation === 'h'
                ? 'Fermo dx (Est)'
                : 'Fermo Sud'
              : activeEditableRoom && activeEdgeIndex !== null
                ? `Fermo: ${describePolygonEdgeAnchorLabels(activeEditableRoom.polygon, activeEdgeIndex).endLabel}`
                : 'Fermo fine';

          const edgeParts =
            activeEditableRoom && activeEdgeIndex !== null
              ? getPolygonEdgeSubSegments(
                  activeEditableRoom,
                  activeEdgeIndex,
                  plan.walls.filter((w) => w.roomIds.includes(activeEditableRoom.id)),
                  (plan.openBoundaries || []).filter((ob) =>
                    ob.roomIds.includes(activeEditableRoom.id)
                  ),
                  plan.doors.filter((d) => isDoorOnRoomBoundary(d, activeEditableRoom))
                )
              : [];

          return (
            <section
              aria-label="Dettagli e modifica segmento"
              className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3 sm:p-4 shadow-xs space-y-2.5"
            >
              {/* Compact Header + Inline Characteristics */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                      {selectedWall.label || 'Segmento parete'}
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-stone-400">
                      {selectedWall.kind === 'parapet'
                        ? 'Parapetto'
                        : selectedWall.exterior
                          ? 'Perimetrale'
                          : 'Interna'}
                      {roomNames ? ` · ${roomNames}` : ''}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        wallLocked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      · {wallLocked ? 'Sicura' : 'Libera'}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-stone-300 font-mono tabular-nums">
                    <span>
                      Lung.{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCentimeters(selectedWall.length)}
                      </strong>{' '}
                      <span className="text-slate-400">({formatMeters(selectedWall.length)})</span>
                    </span>
                    <span>H {formatMeters(selectedWall.heightM)}</span>
                    <span>Sp. {formatCentimeters(getWallThicknessM(selectedWall))}</span>
                    <span>{selectedWall.orientation === 'h' ? 'Est–Ovest' : 'Nord–Sud'}</span>
                    {adj ? (
                      <button
                        type="button"
                        onClick={() => handleSelectDoor(adj.door.id)}
                        className="font-sans font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Adiacente: {adj.door.label || 'Apertura'} ({formatCentimeters(doorW)})
                      </button>
                    ) : (
                      <span>Continua {formatMeters(selectedWall.continuousLength)}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleWallLock(selectedWall)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          wallLocked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
                        }`}
                      >
                        {wallLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{wallLocked ? 'Sicura' : 'Segna sicura'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleHideWallSegment(selectedWall.id)}
                        title="Elimina parete fisica mantenendo il perimetro"
                        className="min-h-[34px] px-2.5 py-1 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Elimina</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSelectedWallId(null);
                      setSelectedEdgeIndex(null);
                    }}
                    aria-label="Chiudi dettagli segmento"
                    className="w-8 h-8 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Direct Tape-Measure Input & Adaptation */}
              {canModify && (adj || (activeEditableRoom && activeEdgeIndex !== null)) && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!isValidCm) return;
                    handleApplyWallSegmentMeasure(selectedWall, parsedCm!, false);
                  }}
                  className="pt-2 border-t border-slate-100 dark:border-white/[0.07] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="wall-cm-input"
                        className="text-xs font-semibold text-slate-600 dark:text-stone-300 whitespace-nowrap"
                      >
                        Misura reale:
                      </label>
                      <div className="h-9 px-1 rounded-xl border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-950 inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Riduci di 0,5 cm"
                          onClick={() => {
                            const next = Math.max(
                              adj ? 0 : 20,
                              Math.round(((parsedCm ?? curCm) - 0.5) * 10) / 10
                            );
                            setWallCmDraft(String(next));
                          }}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 inline-flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          ref={wallInputRef}
                          id="wall-cm-input"
                          type="number"
                          inputMode="decimal"
                          min={adj ? 0 : 20}
                          max={2000}
                          step={0.5}
                          value={wallCmDraft}
                          onChange={(e) => setWallCmDraft(e.target.value)}
                          className="w-20 bg-transparent text-sm font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white focus:outline-none"
                        />
                        <span className="text-xs font-semibold text-slate-400 pr-1">cm</span>
                        <button
                          type="button"
                          aria-label="Aumenta di 0,5 cm"
                          onClick={() => {
                            const next = Math.min(
                              2000,
                              Math.round(((parsedCm ?? curCm) + 0.5) * 10) / 10
                            );
                            setWallCmDraft(String(next));
                          }}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-stone-200 inline-flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!isValidCm}
                        onClick={() => {
                          if (!isValidCm) return;
                          handleApplyWallSegmentMeasure(selectedWall, parsedCm!, true);
                        }}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Imposta sicura e applica</span>
                      </button>

                      <button
                        type="submit"
                        disabled={!isValidCm || !hasLenChange}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Applica</span>
                      </button>
                    </div>
                  </div>

                  {/* Adaptation direction & lock conflict info (only when changing length) */}
                  {hasLenChange && (
                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-stone-300">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-slate-500 dark:text-stone-400">Lato fermo:</span>
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => setActiveAnchor('start')}
                            className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                              activeAnchor === 'start'
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-stone-300'
                            }`}
                          >
                            {anchorStartLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveAnchor('end')}
                            className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
                              activeAnchor === 'end'
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-stone-300'
                            }`}
                          >
                            {anchorEndLabel}
                          </button>
                        </div>

                        {adaptedRoomsList.length > 0 && activeLockConflicts.length === 0 && (
                          <span>
                            Si adegua:{' '}
                            <strong className="text-slate-900 dark:text-white">
                              {adaptedRoomsList.join(', ')}
                            </strong>
                          </span>
                        )}
                      </div>

                      {activeLockConflicts.length > 0 && (
                        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 px-2.5 py-1.5 text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {recommendedAnchor !== activeAnchor
                                ? `Lato bloccato (${activeLockConflicts.join(', ')}): verrà adattato il lato libero.`
                                : `Entrambi i lati hanno misure sicure (${activeLockConflicts.join(', ')}). Sblocca un tratto adiacente se vuoi evitare sovrapposizioni.`}
                            </span>
                          </span>
                          {recommendedAnchor !== activeAnchor && (
                            <button
                              type="button"
                              onClick={() => setActiveAnchor(recommendedAnchor)}
                              className="px-2 py-0.5 rounded-lg bg-amber-600 text-white font-semibold shrink-0"
                            >
                              Usa lato libero
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              )}

              {/* Quick Sibling Segment Hopping */}
              {edgeParts.length > 1 && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-stone-400 mr-0.5">
                    Sulla stessa parete:
                  </span>
                  {edgeParts.map((part) => {
                    const isCur = part.kind === 'wall' && part.id === selectedWall.id;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          if (part.kind === 'door') handleSelectDoor(part.id);
                          else if (part.kind === 'wall') handleSelectWall(part.id);
                        }}
                        className={`px-2 py-0.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                          isCur
                            ? 'bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400 dark:text-amber-200'
                            : part.kind === 'door'
                              ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900 dark:bg-sky-500/15 dark:border-sky-500/30 dark:text-sky-200'
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/10 dark:text-stone-200'
                        }`}
                      >
                        <span className="truncate max-w-[130px]">{part.label}</span>
                        <span className="font-mono font-bold tabular-nums">
                          {formatCentimeters(part.lengthM)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()
      ) : selectedDoor ? (
        (() => {
          const widthM = round3(selectedDoor.end - selectedDoor.start);
          const doorH =
            selectedDoor.heightM ??
            (selectedDoor.isFrenchDoor ? 2.4 : selectedDoor.isWindow ? 2.25 : 2.1);
          const lintelHeightM = Math.max(
            0,
            round2((plan.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M) - doorH)
          );
          const doorBounds = getDoorWallBounds(selectedDoor, plan.rooms, plan.walls);
          const wallSpanM = round3(doorBounds.max - doorBounds.min);
          const adjacentRooms = plan.rooms
            .filter((r) => isDoorOnRoomBoundary(selectedDoor, r))
            .map((r) => r.shortName)
            .join(' · ');
          const isCustomizedDoor = Boolean(customization.doorOverrides?.[selectedDoor.id]);
          const isAnyLocked = Boolean(
            selectedDoor.locked ||
              (selectedDoor.lockedFields &&
                Object.values(selectedDoor.lockedFields).some(Boolean))
          );
          const loc = findDoorRoomAndEdge(selectedDoor, plan.rooms, selectedRoomId);
          const edgeParts = loc
            ? getPolygonEdgeSubSegments(
                loc.room,
                loc.edgeIndex,
                plan.walls.filter((w) => w.roomIds.includes(loc.room.id)),
                (plan.openBoundaries || []).filter((ob) => ob.roomIds.includes(loc.room.id)),
                plan.doors.filter((d) => isDoorOnRoomBoundary(d, loc.room))
              )
            : [];

          return (
            <section
              aria-label="Dettagli e modifica apertura"
              className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3 sm:p-4 shadow-xs space-y-2.5"
            >
              {/* Single Tight Header with Inline Specs (no redundant 4-box summary strip) */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                      {selectedDoor.label || describeDoorKind(selectedDoor)}
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-stone-400">
                      {describeDoorKind(selectedDoor)}
                      {adjacentRooms ? ` · ${adjacentRooms}` : ''}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        isAnyLocked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      ·{' '}
                      {selectedDoor.locked
                        ? 'Tutta sicura'
                        : isAnyLocked
                          ? 'Parz. sicura'
                          : 'Libera'}
                    </span>
                  </div>

                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                    <span>Parete {formatCentimeters(wallSpanM)}</span>
                    <span>
                      {lintelHeightM > 0.04
                        ? `Sopraporta ${formatCentimeters(widthM)} × ${formatCentimeters(lintelHeightM)}`
                        : 'Fino al soffitto'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canModify && (
                    <button
                      type="button"
                      onClick={() => handleToggleDoorLock(selectedDoor.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        selectedDoor.locked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
                      }`}
                    >
                      {selectedDoor.locked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                      <span>{selectedDoor.locked ? 'Sicura' : 'Segna sicura'}</span>
                    </button>
                  )}

                  {canModify && isCustomizedDoor && (
                    <button
                      type="button"
                      onClick={() => handleResetDoor(selectedDoor.id)}
                      title="Ripristina misure originali"
                      className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Ripristina</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSelectedDoorId(null);
                    }}
                    aria-label="Chiudi dettagli apertura"
                    className="w-8 h-8 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {canModify && (
                <SimpleDoorMeasureEditor
                  plan={plan}
                  door={selectedDoor}
                  onApply={handleApplyDoorAndSpalle}
                  onToggleFieldLock={handleToggleDoorFieldLock}
                />
              )}

              {edgeParts.length > 1 && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-stone-400 mr-0.5">
                    Sulla stessa parete:
                  </span>
                  {edgeParts.map((part) => {
                    const isCur = part.kind === 'door' && part.id === selectedDoor.id;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          if (part.kind === 'door') handleSelectDoor(part.id);
                          else if (part.kind === 'wall') handleSelectWall(part.id);
                        }}
                        className={`px-2 py-0.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                          isCur
                            ? 'bg-sky-100 border-sky-400 text-sky-900 dark:bg-sky-500/20 dark:border-sky-400 dark:text-sky-100'
                            : part.kind === 'door'
                              ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-sky-200'
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/10 dark:text-stone-200'
                        }`}
                      >
                        <span className="truncate max-w-[130px]">{part.label}</span>
                        <span className="font-mono font-bold tabular-nums">
                          {formatCentimeters(part.lengthM)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()
      ) : activeOpenBoundary && selectedRoom && activeEdgeIndex !== null ? (
        (() => {
          const isEdgeLocked = selectedRoom.lockedEdges.includes(activeEdgeIndex);
          const parsedCm = parseCmInputValue(wallCmDraft);
          const curCm = Math.round(activeOpenBoundary.length * 1000) / 10;
          const isValidCm = parsedCm !== null && parsedCm >= 20 && parsedCm <= 2000;
          const hasLenChange = isValidCm && Math.abs(parsedCm! - curCm) >= 0.05;

          const applyOpenEdgeResize = (lockAfter: boolean) => {
            if (!canModify || !isValidCm) return;
            const targetM = Math.max(0.2, round3(parsedCm! / 100));
            triggerHaptic('success');
            commitCustomization((prev) => {
              const resized = !selectedRoom.isOutdoor
                ? resizeRoomEdgeWithPropagation(prev, plan, {
                    roomId: selectedRoom.id,
                    edgeIndex: activeEdgeIndex,
                    targetLengthM: targetM,
                    anchor: edgeAnchor,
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
                          edgeAnchor
                        ),
                        rects: undefined,
                      },
                    },
                  };
              if (!resized) return prev;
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
          };

          return (
            <section
              aria-label="Dettagli confine aperto"
              className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3 sm:p-4 shadow-xs space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                      {activeOpenBoundary.label || `Segmento #${activeEdgeIndex + 1}`}
                    </h2>
                    <span className="text-xs text-violet-700 dark:text-violet-300 font-medium">
                      Confine aperto · {selectedRoom.name}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-stone-400">
                      · {formatCentimeters(activeOpenBoundary.length)} ({formatMeters(activeOpenBoundary.length)})
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleEdgeLock(selectedRoom.id, activeEdgeIndex)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                          isEdgeLocked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-white/[0.05] dark:border-white/15 dark:text-stone-200'
                        }`}
                      >
                        {isEdgeLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{isEdgeLocked ? 'Sicura' : 'Segna sicura'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRestoreOpenBoundary(activeOpenBoundary)}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Ripristina parete</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedEdgeIndex(null)}
                    aria-label="Chiudi dettagli confine"
                    className="w-8 h-8 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white inline-flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {canModify && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                  <div className="h-9 px-2 rounded-xl border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-slate-950 inline-flex items-center gap-1">
                    <input
                      ref={wallInputRef}
                      type="number"
                      inputMode="decimal"
                      min={20}
                      max={2000}
                      step={0.5}
                      value={wallCmDraft}
                      onChange={(e) => setWallCmDraft(e.target.value)}
                      className="w-20 bg-transparent text-sm font-mono font-bold tabular-nums text-center text-slate-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-slate-400">cm</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!isValidCm}
                      onClick={() => applyOpenEdgeResize(true)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Imposta sicura e applica</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isValidCm || !hasLenChange}
                      onClick={() => applyOpenEdgeResize(false)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Applica</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })()
      ) : selectedCustomSegment ? (
        (() => {
          const dx = Math.abs(selectedCustomSegment.x2 - selectedCustomSegment.x1);
          const dy = Math.abs(selectedCustomSegment.y2 - selectedCustomSegment.y1);
          const len = Math.hypot(dx, dy);
          return (
            <section
              aria-label="Dettagli misura righello"
              className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5">
                <Ruler className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Righello · ΔX {formatMeters(dx)} · ΔY {formatMeters(dy)}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                    {selectedCustomSegment.label}:{' '}
                    <span className="font-mono tabular-nums">
                      {formatCentimeters(len)} ({formatMeters(len)})
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {canModify && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomSegment(selectedCustomSegment.id)}
                    className="min-h-[34px] px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Elimina</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCustomSegmentId(null)}
                  aria-label="Chiudi misura"
                  className="w-8 h-8 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </section>
          );
        })()
      ) : (
        <div className="px-1 py-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-stone-400">
          <span>
            {selectedRoom
              ? `${selectedRoom.name} (${selectedRoom.areaSqm.toFixed(1).replace('.', ',')} m²) · Clicca un segmento o un'apertura in 2D/3D per modificarla e fissarla come sicura.`
              : "Clicca un segmento di parete o un'apertura sulla mappa 2D o 3D per modificarne le misure."}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {selectedRoom && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  if (viewMode === '2d') setViewMode('3d');
                  setFocusRequest({ roomId: selectedRoom.id, nonce: Date.now() });
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Centra {selectedRoom.shortName} in 3D</span>
              </button>
            )}

            {plan.customSegments.map((seg) => {
              const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setSelectedCustomSegmentId(seg.id)}
                  className="px-2 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-medium inline-flex items-center gap-1"
                >
                  <span>{seg.label}:</span>
                  <span className="font-mono font-bold">{formatCentimeters(len)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface SimpleDoorMeasureEditorProps {
  plan: ResolvedFloorPlanState;
  door: FloorDoorway;
  onApply: (options: {
    doorId: string;
    spallaBeforeM: number;
    doorWidthM: number;
    spallaAfterM: number;
    anchorSide: 'start' | 'end';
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
}

function SimpleDoorMeasureEditor({
  plan,
  door,
  onApply,
  onToggleFieldLock,
}: SimpleDoorMeasureEditorProps) {
  const bounds = useMemo(
    () => getDoorWallBounds(door, plan.rooms, plan.walls),
    [door, plan.rooms, plan.walls]
  );
  const curBeforeM = Math.max(0, round3(door.start - bounds.min));
  const curWidthM = Math.max(0.3, round3(door.end - door.start));
  const curAfterM = Math.max(0, round3(bounds.max - door.end));
  const curTotalM = Math.max(0.3, round3(bounds.max - bounds.min));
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
    if (!isValid) return null;
    return inspectDoorWallAdaptation(plan, door, newTotalM, anchorSide);
  }, [anchorSide, door, isValid, newTotalM, plan]);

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

  const beforeLabel = door.orientation === 'h' ? 'Spalla sx' : 'Spalla Nord';
  const afterLabel = door.orientation === 'h' ? 'Spalla dx' : 'Spalla Sud';
  const startAnchorLabel = door.orientation === 'h' ? 'Fermo sx' : 'Fermo Nord';
  const endAnchorLabel = door.orientation === 'h' ? 'Fermo dx' : 'Fermo Sud';

  const safeSumCm = Math.max(1, (beforeCm ?? curBeforeM * 100) + (widthCm ?? curWidthM * 100) + (afterCm ?? curAfterM * 100));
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
      className="pt-2 border-t border-slate-100 dark:border-white/[0.07] space-y-2"
    >
      {/* Unified 3-part Wall Split Strip [ Spalla sx | Apertura | Spalla dx ] */}
      <div className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50/75 dark:bg-slate-950/70 overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-white/10">
          <div
            className={`px-2 sm:px-3 py-1.5 transition-colors ${
              beforeLocked ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 truncate">
                {beforeLabel}
              </span>
              <button
                type="button"
                onClick={() => onToggleFieldLock(door.id, 'spallaBefore')}
                aria-label={`${beforeLabel}: ${beforeLocked ? 'Sicura' : 'Libera'}`}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0 ${
                  beforeLocked
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:bg-white/10'
                }`}
              >
                {beforeLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                <span className="hidden sm:inline">{beforeLocked ? 'Sicura' : 'Libera'}</span>
              </button>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={1500}
                step={0.5}
                value={beforeCmDraft}
                onChange={(e) => setBeforeCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm sm:text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[11px] text-slate-400 shrink-0">cm</span>
            </div>
          </div>

          <div
            className={`px-2 sm:px-3 py-1.5 transition-colors ${
              widthLocked ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : 'bg-sky-50/40 dark:bg-sky-950/20'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 truncate">
                Larghezza
              </span>
              <button
                type="button"
                onClick={() => onToggleFieldLock(door.id, 'width')}
                aria-label={`Larghezza: ${widthLocked ? 'Sicura' : 'Libera'}`}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0 ${
                  widthLocked
                    ? 'bg-emerald-600 text-white'
                    : 'text-sky-700 hover:bg-sky-200/60 dark:text-sky-300 dark:hover:bg-white/10'
                }`}
              >
                {widthLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                <span className="hidden sm:inline">{widthLocked ? 'Sicura' : 'Libera'}</span>
              </button>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={30}
                max={1500}
                step={0.5}
                value={widthCmDraft}
                onChange={(e) => setWidthCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm sm:text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[11px] text-slate-400 shrink-0">cm</span>
            </div>
          </div>

          <div
            className={`px-2 sm:px-3 py-1.5 transition-colors ${
              afterLocked ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-stone-300 truncate">
                {afterLabel}
              </span>
              <button
                type="button"
                onClick={() => onToggleFieldLock(door.id, 'spallaAfter')}
                aria-label={`${afterLabel}: ${afterLocked ? 'Sicura' : 'Libera'}`}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0 ${
                  afterLocked
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 hover:bg-slate-200/70 dark:text-stone-400 dark:hover:bg-white/10'
                }`}
              >
                {afterLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                <span className="hidden sm:inline">{afterLocked ? 'Sicura' : 'Libera'}</span>
              </button>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={1500}
                step={0.5}
                value={afterCmDraft}
                onChange={(e) => setAfterCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm sm:text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[11px] text-slate-400 shrink-0">cm</span>
            </div>
          </div>
        </div>

        {/* Slim proportional wall-split bar */}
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
      </div>

      {/* Compact Technical Spec Bar (zero empty columns, no nested boxes) */}
      <div
        className={`grid grid-cols-2 ${
          showLeafThickness ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
        } gap-1.5`}
      >
        {showLeafThickness && (
          <div className="px-2.5 py-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50/75 dark:bg-slate-950/70">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
              <span className="truncate">Spessore anta</span>
              <button
                type="button"
                onClick={() => onToggleFieldLock(door.id, 'leafThickness')}
                aria-label="Blocca spessore anta"
                className={`p-0.5 rounded ${
                  leafThickLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {leafThickLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
              </button>
            </div>
            <div className="flex items-baseline gap-1">
              <input
                type="number"
                inputMode="decimal"
                min={1.5}
                max={15}
                step={0.5}
                value={leafThickCmDraft}
                onChange={(e) => setLeafThickCmDraft(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
              />
              <span className="text-[11px] text-slate-400">cm</span>
            </div>
          </div>
        )}

        <div className="px-2.5 py-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50/75 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
            <span className="truncate">Cornice lati</span>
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
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={40}
              step={0.5}
              value={frameSideCmDraft}
              onChange={(e) => setFrameSideCmDraft(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
            />
            <span className="text-[11px] text-slate-400">cm</span>
          </div>
        </div>

        <div className="px-2.5 py-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50/75 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
            <span className="truncate">Cornice sopra</span>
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
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={40}
              step={0.5}
              value={frameTopCmDraft}
              onChange={(e) => setFrameTopCmDraft(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
            />
            <span className="text-[11px] text-slate-400">cm</span>
          </div>
        </div>

        <div className="px-2.5 py-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50/75 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-stone-400">
            <span className="truncate">Altezza</span>
            <button
              type="button"
              onClick={() => onToggleFieldLock(door.id, 'height')}
              aria-label="Blocca altezza apertura"
              className={`p-0.5 rounded ${
                heightLocked ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {heightLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
            </button>
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              inputMode="decimal"
              min={1.2}
              max={3.5}
              step={0.01}
              value={heightMDraft}
              onChange={(e) => setHeightMDraft(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none"
            />
            <span className="text-[11px] text-slate-400">m</span>
          </div>
        </div>

        <div
          className={`px-2.5 py-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50/75 dark:bg-slate-950/70 ${
            showLeafThickness ? 'col-span-2 sm:col-span-1' : 'col-span-2 sm:col-span-1'
          }`}
        >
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

      {/* Adaptation Feedback when wall length changes */}
      {wallChanges && preview && (
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-stone-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500 dark:text-stone-400">Lato fermo:</span>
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
              {preview.localRoomNames.length > 0 && preview.lockConflicts.length === 0 && (
                <span>
                  Si adegua:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {preview.localRoomNames.join(', ')}
                  </strong>
                </span>
              )}
            </div>

            {canKeepWallFixedOnSpalle && (
              <button
                type="button"
                onClick={handleKeepWallFixedAdjustSpalle}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.05] text-xs font-semibold text-slate-700 dark:text-stone-200"
              >
                Tieni parete fissa (adatta spalle libere)
              </button>
            )}
          </div>

          {preview.lockConflicts.length > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35 px-2.5 py-1.5 text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {preview.recommendedAnchorSide !== anchorSide
                    ? `Lato bloccato (${preview.lockConflicts.join(', ')}): verrà adattato il lato libero.`
                    : `Entrambi i lati hanno misure sicure (${preview.lockConflicts.join(', ')}).`}
                </span>
              </span>
              {preview.recommendedAnchorSide !== anchorSide && (
                <button
                  type="button"
                  onClick={() => setAnchorSide(preview.recommendedAnchorSide)}
                  className="px-2 py-0.5 rounded-lg bg-amber-600 text-white font-semibold shrink-0"
                >
                  Usa lato libero
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-stone-400">
          Totale parete: <strong className="text-slate-800 dark:text-stone-200">{formatCentimeters(newTotalM)}</strong> ({formatMeters(newTotalM)})
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!isValid}
            onClick={() => applyWithOptions(true)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Imposta sicura e applica</span>
          </button>
          <button
            type="submit"
            disabled={!isValid || !changedAny}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Applica</span>
          </button>
        </div>
      </div>
    </form>
  );
}
