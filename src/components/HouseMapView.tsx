import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Armchair,
  ArrowLeft,
  Bot,
  Box,
  Check,
  Compass,
  Crosshair,
  Eye,
  Layers,
  Map as MapIcon,
  MousePointer,
  Package,
  PencilRuler,
  Plus,
  RotateCcw,
  Ruler,
  Save,
  Scissors,
  Settings,
  SplitSquareHorizontal,
  Tag,
  Thermometer,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { HomeArticleRecord, HomeSystemConfig, NavSection } from '../types/home';
import {
  FLOORPLAN_CEILING_HEIGHT_M,
  FLOORPLAN_FURNITURE,
  FLOORPLAN_NO_GO_ZONES,
  FloorPlanRoomId,
  FloorPoint,
  HouseFloorplanCustomization,
  ResolvedFloorPlanRoom,
  SELECTED_ROOM_HIGHLIGHT,
  SnackDividerConfig,
  TerraceEdgeRun,
  TerraceRunItem,
  applyTerraceEdgeRun,
  describePolygonEdgeAnchorLabels,
  describePolygonEdgeSide,
  findMatchingPolygonEdgeIndex,
  formatCentimeters,
  formatMeters,
  formatMetersAsMCm,
  formatTerraceSequenceText,
  getDefaultFloorplanCustomization,
  getPolygonEdgeNormal,
  offsetPolygonEdge,
  parseFloorplanCustomizationFromArticles,
  parseTerraceSequenceText,
  readLocalFloorplanCustomization,
  rectsToPolygon,
  removePolygonVertex,
  resizePolygonEdgeLength,
  resolveFloorPlanState,
  round2,
  sanitizeFloorplanCustomization,
  splitPolygonEdge,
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

export function HouseMapView({
  homeConfig,
  articles = [],
  articlesLoaded = false,
  onNavigate,
  readOnly = false,
  onSaveFloorplanCustomization,
}: HouseMapViewProps) {
  const [viewMode, setViewMode] = useState<MapViewMode>(getInitialViewMode);
  const [editMode, setEditMode] = useState(false);
  const [savingToDb, setSavingToDb] = useState(false);
  const [justSavedDb, setJustSavedDb] = useState(false);

  const [selectedRoomId, setSelectedRoomId] = useState<FloorPlanRoomId | null>('soggiorno');
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedEdgeIndex, setSelectedEdgeIndex] = useState<number | null>(null);
  const [edgeLengthDraft, setEdgeLengthDraft] = useState('');
  const [edgeAnchor, setEdgeAnchor] = useState<'start' | 'end'>('start');
  const [splitDistanceDraft, setSplitDistanceDraft] = useState('');
  const [selectedCustomSegmentId, setSelectedCustomSegmentId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useState<Map2DToolMode>('select');
  const [editingRoomPanelOpen, setEditingRoomPanelOpen] = useState(false);

  const [showFurniture, setShowFurniture] = useState(false); // Hidden by default (includes robot & no-go zones)
  const [showLabels, setShowLabels] = useState(false); // Hidden by default per user request
  const [showMeasurements, setShowMeasurements] = useState(false); // Hidden by default per user request
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [segmentResizeModal, setSegmentResizeModal] = useState<{
    roomId: FloorPlanRoomId;
    edgeIndex: number;
    wallLabel?: string;
  } | null>(null);
  const [segmentMetersDraft, setSegmentMetersDraft] = useState('0');
  const [segmentCmDraft, setSegmentCmDraft] = useState('0');
  const [segmentAnchorDraft, setSegmentAnchorDraft] = useState<'start' | 'end'>('start');
  const [focusRequest, setFocusRequest] = useState<{
    roomId: FloorPlanRoomId;
    nonce: number;
  } | null>(null);
  const [isDark, setIsDark] = useState<boolean>(readIsDarkMode);

  const canModify = !readOnly && editMode;

  const cloudCustomization = useMemo(
    () => parseFloorplanCustomizationFromArticles(articles),
    [articles]
  );

  const [customization, setCustomization] = useState<HouseFloorplanCustomization>(() => {
    return cloudCustomization || readLocalFloorplanCustomization();
  });
  const [undoStack, setUndoStack] = useState<HouseFloorplanCustomization[]>([]);

  const customizationRef = useRef<HouseFloorplanCustomization>(customization);
  customizationRef.current = customization;
  const undoStackRef = useRef<HouseFloorplanCustomization[]>(undoStack);
  undoStackRef.current = undoStack;
  const lastSerializedRef = useRef<string>(JSON.stringify(customization));
  const cloudSyncTimerRef = useRef<number | null>(null);
  const hasAutoSeededCloudRef = useRef(false);
  const onSaveRef = useRef(onSaveFloorplanCustomization);
  onSaveRef.current = onSaveFloorplanCustomization;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // Sync inbound cloud customization updates when Firestore snapshot arrives
  useEffect(() => {
    if (!cloudCustomization) return;
    const incomingJson = JSON.stringify(cloudCustomization);
    if (incomingJson !== lastSerializedRef.current) {
      lastSerializedRef.current = incomingJson;
      customizationRef.current = cloudCustomization;
      writeLocalFloorplanCustomization(cloudCustomization);
      setCustomization(cloudCustomization);
    }
  }, [cloudCustomization]);

  // Seed initial/current floorplan state to Firestore DB once if no cloud record exists yet
  useEffect(() => {
    if (
      readOnly ||
      !articlesLoaded ||
      !onSaveFloorplanCustomization ||
      cloudCustomization !== null ||
      hasAutoSeededCloudRef.current
    ) {
      return;
    }
    hasAutoSeededCloudRef.current = true;
    void onSaveFloorplanCustomization(customizationRef.current);
  }, [articlesLoaded, cloudCustomization, onSaveFloorplanCustomization, readOnly]);

  function flushPendingCloudSync() {
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    if (!readOnlyRef.current && onSaveRef.current) {
      void onSaveRef.current(customizationRef.current);
    }
  }

  function scheduleCloudSync(next: HouseFloorplanCustomization) {
    if (!readOnly && onSaveFloorplanCustomization) {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      cloudSyncTimerRef.current = window.setTimeout(() => {
        cloudSyncTimerRef.current = null;
        void onSaveFloorplanCustomization(next);
      }, 1100);
    }
  }

  async function handleSaveNowToDb() {
    if (readOnly || !onSaveFloorplanCustomization || savingToDb) return;
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    setSavingToDb(true);
    try {
      await onSaveFloorplanCustomization(customizationRef.current);
      triggerHaptic('success');
      setJustSavedDb(true);
      window.setTimeout(() => setJustSavedDb(false), 2000);
    } finally {
      setSavingToDb(false);
    }
  }

  function commitCustomization(
    updater: (prev: HouseFloorplanCustomization) => HouseFloorplanCustomization
  ) {
    const prev = customizationRef.current;
    const next = sanitizeFloorplanCustomization(updater(prev));
    const prevJson = JSON.stringify(prev);
    const nextJson = JSON.stringify(next);
    if (nextJson === prevJson) return;

    setUndoStack((stack) => [...stack.slice(-29), prev]);
    lastSerializedRef.current = nextJson;
    customizationRef.current = next;
    setCustomization(next);
    writeLocalFloorplanCustomization(next);
    scheduleCloudSync(next);
  }

  function handleUndo() {
    if (readOnly || undoStackRef.current.length === 0) return;
    const prevSnapshot = undoStackRef.current[undoStackRef.current.length - 1];
    const restored = sanitizeFloorplanCustomization(prevSnapshot);
    const restoredJson = JSON.stringify(restored);

    triggerHaptic('selection');
    setUndoStack((stack) => stack.slice(0, -1));
    lastSerializedRef.current = restoredJson;
    customizationRef.current = restored;
    setCustomization(restored);
    writeLocalFloorplanCustomization(restored);
    scheduleCloudSync(restored);
  }

  const handleUndoRef = useRef(handleUndo);
  handleUndoRef.current = handleUndo;

  useEffect(() => {
    if (readOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;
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
      if (undoStackRef.current.length === 0) return;
      e.preventDefault();
      handleUndoRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly]);

  useEffect(() => {
    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
        if (!readOnlyRef.current && onSaveRef.current) {
          void onSaveRef.current(customizationRef.current);
        }
      }
    };
  }, []);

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
    if (!segmentResizeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSegmentResizeModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [segmentResizeModal]);

  const plan = useMemo(() => resolveFloorPlanState(customization), [customization]);

  const selectedRoom = useMemo(
    () => plan.rooms.find((r) => r.id === selectedRoomId) || null,
    [plan.rooms, selectedRoomId]
  );

  const selectedWall = useMemo(
    () => plan.walls.find((w) => w.id === selectedWallId) || null,
    [plan.walls, selectedWallId]
  );

  const selectedCustomSegment = useMemo(
    () => plan.customSegments.find((s) => s.id === selectedCustomSegmentId) || null,
    [plan.customSegments, selectedCustomSegmentId]
  );

  const selectedRoomWalls = useMemo(() => {
    if (!selectedRoom) return [];
    return plan.walls.filter((w) => w.roomIds.includes(selectedRoom.id));
  }, [plan.walls, selectedRoom]);

  const selectedRoomDoors = useMemo(() => {
    if (!selectedRoom) return [];
    const tol = 0.2;
    return plan.doors.filter((d) =>
      selectedRoom.rects.some((r) => {
        if (d.orientation === 'v') {
          const touchesX = Math.abs(d.pos - r.x) < tol || Math.abs(d.pos - (r.x + r.w)) < tol;
          const overlapsY = d.end > r.y - tol && d.start < r.y + r.h + tol;
          return touchesX && overlapsY;
        }
        const touchesY = Math.abs(d.pos - r.y) < tol || Math.abs(d.pos - (r.y + r.h)) < tol;
        const overlapsX = d.end > r.x - tol && d.start < r.x + r.w + tol;
        return touchesY && overlapsX;
      })
    );
  }, [plan.doors, selectedRoom]);

  const roomFurnitureCount = useMemo(() => {
    if (!selectedRoom) return 0;
    return FLOORPLAN_FURNITURE.filter((f) => f.roomId === selectedRoom.id).length;
  }, [selectedRoom]);

  const matchedArticles = useMemo(() => {
    if (!selectedRoom || articles.length === 0) return [];
    const keys = selectedRoom.articleRoomKeys.map((k) => k.toLowerCase());
    return articles.filter((art) => {
      const r = (art.room || '').trim().toLowerCase();
      if (!r || r.startsWith('__')) return false;
      return keys.some((k) => r === k || r.includes(k));
    });
  }, [articles, selectedRoom]);

  const targetTemp = useMemo(() => {
    if (!selectedRoom || !homeConfig) return null;
    if (selectedRoom.climateZone === 'giorno') return homeConfig.zoneLivingTarget;
    if (selectedRoom.climateZone === 'notte') return homeConfig.zoneBedroomTarget;
    return null;
  }, [homeConfig, selectedRoom]);

  // Active edge context (prefers currently selected room when a shared wall is clicked)
  const activeEditableRoom = useMemo<ResolvedFloorPlanRoom | null>(() => {
    if (selectedWall && selectedWall.roomIds.length > 0) {
      const preferredId =
        selectedRoomId && selectedWall.roomIds.includes(selectedRoomId)
          ? selectedRoomId
          : selectedWall.roomIds[0];
      return plan.rooms.find((r) => r.id === preferredId) || selectedRoom;
    }
    return selectedRoom;
  }, [plan.rooms, selectedRoom, selectedRoomId, selectedWall]);

  const activeEdgeIndex = useMemo<number | null>(() => {
    if (selectedWall && activeEditableRoom) {
      const matched = findMatchingPolygonEdgeIndex(activeEditableRoom.polygon, selectedWall);
      if (matched !== null) return matched;
      if (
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

  useEffect(() => {
    if (!activeEditableRoom || activeEdgeIndex === null) {
      setEdgeLengthDraft('');
      setSplitDistanceDraft('');
      return;
    }
    const { length } = getPolygonEdgeNormal(activeEditableRoom.polygon, activeEdgeIndex);
    setEdgeLengthDraft(length.toFixed(2));
    setSplitDistanceDraft((length / 2).toFixed(2));
  }, [activeEditableRoom, activeEdgeIndex]);

  function openSegmentResizeEditor(
    room: ResolvedFloorPlanRoom,
    edgeIdx: number,
    wallLabel?: string
  ) {
    if (readOnly || edgeIdx < 0 || edgeIdx >= room.polygon.length) return;
    const { length } = getPolygonEdgeNormal(room.polygon, edgeIdx);
    const totalCm = Math.max(20, Math.round(length * 100));
    setSegmentMetersDraft(String(Math.floor(totalCm / 100)));
    setSegmentCmDraft(String(totalCm % 100).padStart(2, '0'));
    setSegmentAnchorDraft('start');
    setSegmentResizeModal({
      roomId: room.id,
      edgeIndex: edgeIdx,
      wallLabel,
    });
  }

  function handleLongPressWall(wallId: string) {
    if (readOnly) return;
    const wall = plan.walls.find((w) => w.id === wallId);
    if (!wall || wall.roomIds.length === 0) return;

    const preferredRoomId =
      selectedRoomId && wall.roomIds.includes(selectedRoomId) ? selectedRoomId : wall.roomIds[0];
    const room = plan.rooms.find((r) => r.id === preferredRoomId);
    if (!room) return;

    const edgeIdx =
      findMatchingPolygonEdgeIndex(room.polygon, wall) ??
      (wall.polygonEdgeIndex !== undefined && wall.polygonEdgeIndex < room.polygon.length
        ? wall.polygonEdgeIndex
        : 0);

    setSelectedRoomId(room.id);
    setSelectedWallId(wall.id);
    setSelectedEdgeIndex(edgeIdx);
    setSelectedCustomSegmentId(null);
    openSegmentResizeEditor(room, edgeIdx, wall.label);
  }

  function handleLongPressEdge(roomId: FloorPlanRoomId, edgeIdx: number) {
    if (readOnly) return;
    const room = plan.rooms.find((r) => r.id === roomId);
    if (!room || edgeIdx < 0 || edgeIdx >= room.polygon.length) return;
    setSelectedRoomId(room.id);
    setSelectedWallId(null);
    setSelectedEdgeIndex(edgeIdx);
    setSelectedCustomSegmentId(null);
    openSegmentResizeEditor(room, edgeIdx);
  }

  function handleSelectRoom(roomId: FloorPlanRoomId | null) {
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedEdgeIndex(roomId ? 0 : null);
    setSelectedCustomSegmentId(null);
    if (!roomId) {
      setEditingRoomPanelOpen(false);
      if (toolMode === 'edit_room') setToolMode('select');
    }
  }

  function handleSelectWall(wallId: string | null) {
    setSelectedWallId(wallId);
    if (wallId) {
      setSelectedCustomSegmentId(null);
    }
  }

  function handleToggleEditRoom(roomId: FloorPlanRoomId, edgeIdx?: number) {
    triggerHaptic('selection');
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    setSelectedCustomSegmentId(null);
    const nextOpen =
      typeof edgeIdx === 'number'
        ? true
        : !(editingRoomPanelOpen && selectedRoomId === roomId);
    setEditingRoomPanelOpen(nextOpen);
    setToolMode(nextOpen ? 'edit_room' : 'select');
    if (nextOpen) {
      setSelectedEdgeIndex(typeof edgeIdx === 'number' ? edgeIdx : 0);
      if (viewMode === '3d') {
        setViewMode('2d');
      }
    }
  }

  function handleFocusRoom3D(roomId: FloorPlanRoomId) {
    triggerHaptic('selection');
    setSelectedRoomId(roomId);
    setSelectedWallId(null);
    if (viewMode === '2d') {
      setViewMode('3d');
    }
    setFocusRequest({ roomId, nonce: Date.now() });
  }

  function handleUpdateRoomPolygon(roomId: FloorPlanRoomId, polygon: FloorPoint[]) {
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

  function handleUpdateRoomMeta(
    roomId: FloorPlanRoomId,
    patch: { name?: string; shortName?: string; ceilingHeight?: number }
  ) {
    commitCustomization((prev) => ({
      ...prev,
      roomOverrides: {
        ...prev.roomOverrides,
        [roomId]: {
          ...prev.roomOverrides[roomId],
          ...patch,
        },
      },
    }));
  }

  function handleResetRoom(roomId: FloorPlanRoomId) {
    triggerHaptic('selection');
    setSelectedEdgeIndex(0);
    commitCustomization((prev) => {
      const nextOverrides = { ...prev.roomOverrides };
      delete nextOverrides[roomId];
      return {
        ...prev,
        roomOverrides: nextOverrides,
      };
    });
  }

  function handleExtendKitchenToSnack() {
    triggerHaptic('success');
    // Extend Cucina upward into the living room area up to y = 11.40 (piano snack boundary)
    const snackY = 11.4;
    const extendedPolygon = rectsToPolygon([
      { x: 6.15, y: 13.4, w: 1.6, h: 1.95 },
      { x: 5.55, y: snackY, w: 2.2, h: 2.0 },
    ]);
    commitCustomization((prev) => ({
      ...prev,
      roomOverrides: {
        ...prev.roomOverrides,
        cucina: {
          ...prev.roomOverrides.cucina,
          polygon: extendedPolygon,
          rects: undefined,
        },
      },
      snackDivider: {
        x1: 5.55,
        y1: snackY,
        x2: 7.75,
        y2: snackY,
        label: 'Piano snack',
      },
    }));
  }

  function handleUpdateSnackDivider(next: SnackDividerConfig | null) {
    commitCustomization((prev) => ({
      ...prev,
      snackDivider: next,
    }));
  }

  function handleSaveCustomSegment(seg: {
    label: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }) {
    const id = `seg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    commitCustomization((prev) => ({
      ...prev,
      customSegments: [...prev.customSegments, { id, ...seg }],
    }));
    setSelectedCustomSegmentId(id);
    setToolMode('select');
  }

  function handleDeleteCustomSegment(id: string) {
    triggerHaptic('selection');
    commitCustomization((prev) => ({
      ...prev,
      customSegments: prev.customSegments.filter((s) => s.id !== id),
    }));
    if (selectedCustomSegmentId === id) {
      setSelectedCustomSegmentId(null);
    }
  }

  function handleApplyTerraceEdgeRun(
    roomId: FloorPlanRoomId,
    edgeIdx: number,
    items: TerraceRunItem[],
    anchor: 'start' | 'end'
  ) {
    if (!canModify || items.length === 0) return;
    triggerHaptic('success');
    commitCustomization((prev) => {
      const baseRoom = plan.rooms.find((r) => r.id === roomId);
      const curPoly = prev.roomOverrides[roomId]?.polygon ?? baseRoom?.polygon ?? [];
      const nextPoly =
        curPoly.length >= 3 ? applyTerraceEdgeRun(curPoly, edgeIdx, items, anchor) : curPoly;
      const prevRuns = prev.roomOverrides[roomId]?.edgeRuns || [];
      const nextRuns: TerraceEdgeRun[] = [
        ...prevRuns.filter((r) => r.edgeIndex !== edgeIdx),
        { edgeIndex: edgeIdx, anchor, items },
      ];
      return {
        ...prev,
        roomOverrides: {
          ...prev.roomOverrides,
          [roomId]: {
            ...prev.roomOverrides[roomId],
            ...(nextPoly.length >= 3 ? { polygon: nextPoly, rects: undefined } : {}),
            edgeRuns: nextRuns,
          },
        },
      };
    });
  }

  function handleClearTerraceEdgeRun(roomId: FloorPlanRoomId, edgeIdx: number) {
    if (!canModify) return;
    triggerHaptic('selection');
    commitCustomization((prev) => {
      const curOv = prev.roomOverrides[roomId];
      if (!curOv?.edgeRuns) return prev;
      const nextRuns = curOv.edgeRuns.filter((r) => r.edgeIndex !== edgeIdx);
      return {
        ...prev,
        roomOverrides: {
          ...prev.roomOverrides,
          [roomId]: {
            ...curOv,
            edgeRuns: nextRuns.length > 0 ? nextRuns : undefined,
          },
        },
      };
    });
  }

  const hasAnyCustomization =
    Math.abs(customization.ceilingHeight - FLOORPLAN_CEILING_HEIGHT_M) > 0.01 ||
    Object.keys(customization.roomOverrides).length > 0 ||
    customization.customSegments.length > 0 ||
    customization.snackDivider !== null;

  const mobileActiveSettingsCount =
    (showMeasurements ? 1 : 0) +
    (showLabels ? 1 : 0) +
    (showFurniture ? 1 : 0) +
    (editMode ? 1 : 0);

  const segmentModalRoom = useMemo(
    () =>
      segmentResizeModal
        ? plan.rooms.find((r) => r.id === segmentResizeModal.roomId) || null
        : null,
    [plan.rooms, segmentResizeModal]
  );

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
            Impostazioni Mappa
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(showMeasurements || showLabels || showFurniture || editMode) && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowMeasurements(false);
                setShowLabels(false);
                setShowFurniture(false);
                if (editMode) {
                  setEditMode(false);
                  setEditingRoomPanelOpen(false);
                  if (toolMode === 'edit_room') setToolMode('select');
                  flushPendingCloudSync();
                }
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileSettingsOpen(false)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
        {/* Sezione 1: Vista e Strumenti */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Vista e Strumenti
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            <div className="px-3.5 py-3 space-y-2">
              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Modalità vista
              </div>
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                role="group"
                aria-label="Modalità vista mappa"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setViewMode('2d');
                  }}
                  aria-pressed={viewMode === '2d'}
                  className={`min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                    viewMode === '2d'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <MapIcon className="w-4 h-4 shrink-0" />
                  <span>Planimetria 2D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setViewMode('3d');
                  }}
                  aria-pressed={viewMode === '3d'}
                  className={`min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                    viewMode === '3d'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Box className="w-4 h-4 shrink-0" />
                  <span>Modello 3D</span>
                </button>
              </div>
            </div>

            {(viewMode === '2d' || viewMode === 'split') && (
              <div className="px-3.5 py-3 space-y-2">
                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Strumento 2D
                </div>
                <div
                  className={`grid gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl ${
                    canModify ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setToolMode('select');
                      setEditingRoomPanelOpen(false);
                    }}
                    className={`min-h-[38px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                      toolMode === 'select'
                        ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-slate-900 shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    <MousePointer className="w-3.5 h-3.5 shrink-0" />
                    <span>Seleziona</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setToolMode('measure');
                      setEditingRoomPanelOpen(false);
                      setMobileSettingsOpen(false);
                    }}
                    className={`min-h-[38px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                      toolMode === 'measure'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5 shrink-0" />
                    <span>Righello</span>
                  </button>
                  {canModify && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setToolMode('edit_room');
                        setEditingRoomPanelOpen(true);
                        if (selectedEdgeIndex === null) setSelectedEdgeIndex(0);
                        setMobileSettingsOpen(false);
                      }}
                      className={`min-h-[38px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                        toolMode === 'edit_room'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <PencilRuler className="w-3.5 h-3.5 shrink-0" />
                      <span>Bordi</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {!readOnly && (
              <div className="min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Altezza casa (m)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Soffitto standard delle stanze interne
                  </div>
                </div>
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
                  className="w-20 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card font-mono text-sm font-bold text-slate-900 dark:text-stone-100 text-center shrink-0"
                />
              </div>
            )}
          </div>
        </div>

        {/* Sezione 2: Livelli mappa */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Livelli mappa
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            <button
              type="button"
              role="switch"
              aria-checked={showMeasurements}
              onClick={() => {
                triggerHaptic('selection');
                setShowMeasurements((v) => !v);
              }}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    showMeasurements
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Ruler className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Misure
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Lunghezze pareti, tratti e misure salvate
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  showMeasurements
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-slate-300 dark:bg-spesa-control'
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
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    showLabels
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Tag className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Etichette
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Nomi delle stanze e delle terrazze
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  showLabels
                    ? 'bg-indigo-600 dark:bg-indigo-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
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
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    showFurniture
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Armchair className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Arredi, Robottino &amp; Zone
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Mobili, base di ricarica e zone vietate
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  showFurniture
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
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
          </div>
        </div>

        {/* Sezione 3: Modifiche & Database */}
        {!readOnly && (
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
              Modifiche e salvataggio
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
              <button
                type="button"
                role="switch"
                aria-checked={editMode}
                onClick={() => {
                  triggerHaptic('selection');
                  if (editMode) {
                    setEditMode(false);
                    setEditingRoomPanelOpen(false);
                    if (toolMode === 'edit_room') setToolMode('select');
                    flushPendingCloudSync();
                  } else {
                    setEditMode(true);
                  }
                }}
                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      editMode
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    <PencilRuler className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                      Modalità modifica completa
                    </div>
                    <div className="text-xs text-slate-500 dark:text-stone-400">
                      Trascina bordi 2D/3D, definisci stanze e colonne
                    </div>
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                    editMode
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-slate-300 dark:bg-spesa-control'
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      editMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {onSaveFloorplanCustomization && (
                <button
                  type="button"
                  disabled={savingToDb}
                  onClick={() => {
                    void handleSaveNowToDb();
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      {justSavedDb ? (
                        <Check className="w-[18px] h-[18px]" />
                      ) : (
                        <Save className="w-[18px] h-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        {justSavedDb
                          ? 'Mappa salvata su DB'
                          : savingToDb
                            ? 'Salvataggio in corso...'
                            : 'Salva mappa su DB'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Sincronizza subito modifiche e misure sul cloud
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {undoStack.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleUndo()}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Undo2 className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Annulla ultima modifica
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        {undoStack.length}{' '}
                        {undoStack.length === 1 ? 'modifica annullabile' : 'modifiche annullabili'}
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {hasAnyCustomization && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    commitCustomization(() => getDefaultFloorplanCustomization());
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <RotateCcw className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                        Ripristina mappa predefinita
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Annullabile subito con “Annulla ultima modifica”
                      </div>
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  return (
    <div className="space-y-4">
      {typeof document !== 'undefined' && mobileSettingsPortalNode
        ? createPortal(mobileSettingsPortalNode, document.body)
        : null}

      {/* Page Header & Controls */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-3 sm:p-4 shadow-xs space-y-2.5 sm:space-y-3">
        {/* Compact Smartphone Header (matches Spesa mobile pattern) */}
        <div className="flex md:hidden items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Compass className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                Mappa Casa
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                ~{plan.totalInteriorSqm.toFixed(0)} m² int · H {formatMeters(plan.ceilingHeight)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && undoStack.length > 0 && (
              <button
                type="button"
                onClick={() => handleUndo()}
                aria-label="Annulla ultima modifica"
                className="w-10 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-amber-600 dark:text-amber-400 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            )}

            <div
              role="group"
              aria-label="Vista mappa"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('2d');
                }}
                aria-pressed={viewMode === '2d'}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === '2d'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                2D
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('3d');
                }}
                aria-pressed={viewMode === '3d'}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === '3d'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300'
                }`}
              >
                3D
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setMobileSettingsOpen(true);
              }}
              aria-label="Impostazioni Mappa"
              className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
            >
              <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
              {mobileActiveSettingsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 dark:bg-indigo-500 text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
                  {mobileActiveSettingsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
                Mappa Casa &amp; Misure
              </h1>
              <p className="text-xs text-slate-500 dark:text-stone-400 truncate">
                {plan.rooms.length} ambienti · Interni ~{plan.totalInteriorSqm.toFixed(1).replace('.', ',')} m² · Terrazze ~{plan.totalOutdoorSqm.toFixed(1).replace('.', ',')} m² · H {formatMeters(plan.ceilingHeight)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Segmented Control */}
            <div
              role="group"
              aria-label="Modalità visualizzazione mappa"
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode('2d');
                }}
                aria-pressed={viewMode === '2d'}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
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
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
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
                className={`hidden lg:inline-flex min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-stone-100 shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <SplitSquareHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Affiancate</span>
              </button>
            </div>

            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    if (editMode) {
                      setEditMode(false);
                      setEditingRoomPanelOpen(false);
                      if (toolMode === 'edit_room') setToolMode('select');
                      flushPendingCloudSync();
                    } else {
                      setEditMode(true);
                    }
                  }}
                  aria-pressed={editMode}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    editMode
                      ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                  }`}
                >
                  {editMode ? (
                    <>
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Torna a visualizzazione</span>
                    </>
                  ) : (
                    <>
                      <PencilRuler className="w-3.5 h-3.5 shrink-0" />
                      <span>Modalità modifica</span>
                    </>
                  )}
                </button>

                {canModify && onSaveFloorplanCustomization && (
                  <button
                    type="button"
                    onClick={() => void handleSaveNowToDb()}
                    disabled={savingToDb}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {justSavedDb ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Salvato</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5 shrink-0" />
                        <span>{savingToDb ? 'Salvataggio...' : 'Salva su DB'}</span>
                      </>
                    )}
                  </button>
                )}

                {undoStack.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleUndo()}
                    title="Annulla ultima modifica (Ctrl+Z)"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Annulla</span>
                    <span className="hidden sm:inline text-[10px] font-mono opacity-65">Ctrl+Z</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Layer Toggles (Desktop only; mobile lives in Impostazioni) & Quick Room Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
          <div className="hidden md:flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 mr-1">
              <Layers className="w-3 h-3" />
              <span>Livelli</span>
            </span>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowMeasurements((v) => !v);
              }}
              aria-pressed={showMeasurements}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showMeasurements
                  ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/30'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Ruler className="w-3.5 h-3.5 shrink-0" />
              <span>Misure</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowLabels((v) => !v);
              }}
              aria-pressed={showLabels}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showLabels
                  ? 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border border-indigo-500/25'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>Etichette</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShowFurniture((v) => !v);
              }}
              aria-pressed={showFurniture}
              title="Mostra o nasconde mobili, robottino lavapavimenti e zone vietate"
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showFurniture
                  ? 'bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-stone-400 border border-transparent'
              }`}
            >
              <Armchair className="w-3.5 h-3.5 shrink-0" />
              <span>Arredi</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                handleSelectRoom(null);
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedRoomId === null && !selectedWallId
                  ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.1]'
              }`}
            >
              Tutte
            </button>
            {plan.rooms.map((room) => {
              const active = selectedRoomId === room.id && !selectedWallId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    handleSelectRoom(active ? null : room.id);
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs dark:bg-blue-500 dark:text-white'
                      : room.isOutdoor
                        ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.1]'
                  }`}
                >
                  {room.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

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
                ? 'lg:col-span-5 h-[540px] lg:h-[640px]'
                : 'h-[64vh] min-h-[480px] max-h-[780px]'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2 min-w-0">
                <MapIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  Planimetria 2D &amp; Misure
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                {canModify
                  ? 'Tocca o tieni premuto un segmento per ridimensionarlo'
                  : !readOnly
                    ? 'Tieni premuto un segmento per cambiare la misura'
                    : 'Tocca pareti per i dettagli'}
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <HouseMap2D
                plan={plan}
                selectedRoomId={selectedRoomId}
                selectedWallId={selectedWallId}
                onSelectRoom={handleSelectRoom}
                onSelectWall={handleSelectWall}
                selectedEdgeIndex={selectedEdgeIndex}
                onSelectEdge={(edgeIdx) => {
                  setSelectedEdgeIndex(edgeIdx);
                  setSelectedWallId(null);
                }}
                toolMode={toolMode}
                onChangeToolMode={(mode) => {
                  setToolMode(mode);
                  if (mode === 'edit_room') {
                    setEditingRoomPanelOpen(true);
                    if (selectedEdgeIndex === null) setSelectedEdgeIndex(0);
                  } else {
                    setEditingRoomPanelOpen(false);
                  }
                }}
                showFurniture={showFurniture}
                showLabels={showLabels}
                showMeasurements={showMeasurements}
                isDark={isDark}
                readOnly={!canModify}
                canQuickEditSegments={!readOnly}
                onUpdateRoomPolygon={handleUpdateRoomPolygon}
                onLongPressWall={handleLongPressWall}
                onLongPressEdge={handleLongPressEdge}
                onSaveCustomSegment={handleSaveCustomSegment}
                selectedCustomSegmentId={selectedCustomSegmentId}
                onSelectCustomSegment={setSelectedCustomSegmentId}
              />
            </div>
          </section>
        )}

        {(viewMode === '3d' || viewMode === 'split') && (
          <section
            aria-label="Mappa 3D"
            className={`rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card overflow-hidden shadow-xs flex flex-col ${
              viewMode === 'split'
                ? 'lg:col-span-7 h-[540px] lg:h-[640px]'
                : 'h-[64vh] min-h-[480px] max-h-[780px]'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2 min-w-0">
                <Box className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                  Modello 3D ({formatMeters(plan.ceilingHeight)})
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                {canModify
                  ? 'Clicca o tieni premuto un segmento · Ctrl+Z annulla'
                  : !readOnly
                    ? 'Tieni premuto un segmento per cambiare la misura'
                    : 'Ruota e zooma per leggere tutte le misure'}
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <HouseMap3D
                plan={plan}
                selectedRoomId={selectedRoomId}
                selectedWallId={selectedWallId}
                onSelectRoom={handleSelectRoom}
                onSelectWall={handleSelectWall}
                showFurniture={showFurniture}
                showLabels={showLabels}
                showMeasurements={showMeasurements}
                isDark={isDark}
                readOnly={!canModify}
                canQuickEditSegments={!readOnly}
                onUpdateRoomPolygon={handleUpdateRoomPolygon}
                onLongPressWall={handleLongPressWall}
                focusRequest={focusRequest}
              />
            </div>
          </section>
        )}
      </div>

      {/* Contextual Inspector: Wall / Custom Segment / Room / Home Overview */}
      <div className="rounded-2xl border border-stone-200/90 dark:border-white/[0.08] bg-white dark:bg-spesa-card p-4 shadow-xs space-y-4">
        {selectedWall ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {selectedWall.kind === 'parapet'
                    ? 'Parapetto terrazza'
                    : selectedWall.exterior
                      ? 'Parete perimetrale'
                      : 'Parete interna'}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                  {selectedWall.label || 'Segmento parete'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedWallId(null);
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Torna alla stanza</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 px-3 py-2">
                <div className="text-[11px] text-amber-800 dark:text-amber-300">Lunghezza segmento</div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {formatMeters(selectedWall.length)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {formatCentimeters(selectedWall.length)}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {selectedWall.continuousSpanCount > 1 ? 'Parete continua (incl. varchi)' : 'Sviluppo linea'}
                </div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {formatMeters(selectedWall.continuousLength)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {formatCentimeters(selectedWall.continuousLength)}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Altezza</div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {formatMeters(selectedWall.heightM)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {selectedWall.orientation === 'h' ? 'Asse Est–Ovest' : 'Asse Nord–Sud'}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Superficie netta</div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {(selectedWall.length * selectedWall.heightM).toFixed(2).replace('.', ',')} m²
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {selectedWall.kind === 'parapet' ? 'Parapetto' : 'Parete piena'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500 dark:text-stone-400 font-medium">Ambienti adiacenti:</span>
                {selectedWall.roomIds.map((rId) => {
                  const rm = plan.rooms.find((r) => r.id === rId);
                  if (!rm) return null;
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => handleSelectRoom(rId)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-800 dark:text-stone-100 font-semibold"
                    >
                      {rm.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {!readOnly && activeEditableRoom && activeEdgeIndex !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      openSegmentResizeEditor(
                        activeEditableRoom,
                        activeEdgeIndex,
                        selectedWall.label
                      )
                    }
                    className="min-h-[32px] px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Modifica misura segmento</span>
                  </button>
                )}

                {canModify && activeEditableRoom && activeEdgeIndex !== null && (
                  <button
                    type="button"
                    onClick={() => handleToggleEditRoom(activeEditableRoom.id, activeEdgeIndex)}
                    className="min-h-[32px] px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <PencilRuler className="w-3.5 h-3.5" />
                    <span>Modifica in 2D con maniglia</span>
                  </button>
                )}
              </div>
            </div>

            {/* Direct Single-Segment Resize / Offset / Split when clicking any terrace parapet or room edge */}
            {canModify &&
              activeEditableRoom &&
              activeEdgeIndex !== null && (() => {
                const poly = activeEditableRoom.polygon;
                const { nx, ny, length } = getPolygonEdgeNormal(poly, activeEdgeIndex);
                const sideName = describePolygonEdgeSide(nx, ny);
                const { startLabel, endLabel } = describePolygonEdgeAnchorLabels(poly, activeEdgeIndex);
                const applyLen = (nextLen: number) => {
                  triggerHaptic('selection');
                  const updated = resizePolygonEdgeLength(poly, activeEdgeIndex, nextLen, edgeAnchor);
                  handleUpdateRoomPolygon(activeEditableRoom.id, updated);
                  setSelectedWallId(null);
                  setSelectedRoomId(activeEditableRoom.id);
                  setSelectedEdgeIndex(Math.min(activeEdgeIndex, updated.length - 1));
                  setEditingRoomPanelOpen(true);
                  setToolMode('edit_room');
                };
                const applyOffset = (delta: number) => {
                  triggerHaptic('selection');
                  const updated = offsetPolygonEdge(poly, activeEdgeIndex, delta);
                  handleUpdateRoomPolygon(activeEditableRoom.id, updated);
                  setSelectedWallId(null);
                  setSelectedRoomId(activeEditableRoom.id);
                  setSelectedEdgeIndex(Math.min(activeEdgeIndex, updated.length - 1));
                  setEditingRoomPanelOpen(true);
                  setToolMode('edit_room');
                };
                const applySplit = () => {
                  triggerHaptic('success');
                  const parsed = Number(splitDistanceDraft.replace(',', '.'));
                  const updated = splitPolygonEdge(
                    poly,
                    activeEdgeIndex,
                    Number.isFinite(parsed) && parsed >= 0.15 ? parsed : undefined
                  );
                  handleUpdateRoomPolygon(activeEditableRoom.id, updated);
                  setSelectedWallId(null);
                  setSelectedRoomId(activeEditableRoom.id);
                  setSelectedEdgeIndex(activeEdgeIndex);
                  setEditingRoomPanelOpen(true);
                  setToolMode('edit_room');
                };

                return (
                  <div className="rounded-2xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/55 dark:bg-amber-950/20 p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-stone-100">
                          Ridimensiona solo questo segmento (#{activeEdgeIndex + 1} · Lato {sideName})
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-stone-400">
                          Puoi cambiarne la lunghezza, spostare questo lato dentro/fuori, oppure dividerlo in 2 tratti indipendenti.
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-800 dark:text-amber-200">
                        Bordo: {formatMeters(length)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {/* Lunghezza */}
                      <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 p-2.5 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                          Lunghezza segmento (m)
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0.2}
                            step={0.05}
                            value={edgeLengthDraft}
                            onChange={(e) => setEdgeLengthDraft(e.target.value)}
                            className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const v = Number(edgeLengthDraft.replace(',', '.'));
                              if (Number.isFinite(v) && v >= 0.2) applyLen(v);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                          >
                            Applica
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {[-0.5, -0.1, 0.1, 0.5].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => applyLen(Math.max(0.2, round2(length + d)))}
                              className="h-7 px-2 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-[11px] font-mono font-semibold"
                            >
                              {d > 0 ? `+${Math.round(d * 100)}` : Math.round(d * 100)} cm
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="text-slate-500 dark:text-stone-400">Tieni fermo:</span>
                          <button
                            type="button"
                            onClick={() => setEdgeAnchor('start')}
                            className={`px-2 py-0.5 rounded font-semibold ${
                              edgeAnchor === 'start'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-stone-300'
                            }`}
                          >
                            {startLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEdgeAnchor('end')}
                            className={`px-2 py-0.5 rounded font-semibold ${
                              edgeAnchor === 'end'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-stone-300'
                            }`}
                          >
                            {endLabel}
                          </button>
                        </div>
                      </div>

                      {/* Sposta lato (profondità) */}
                      <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 p-2.5 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                          Sposta solo questo lato (dentro / fuori)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => applyOffset(-0.5)}
                            className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold"
                          >
                            Rientra 50 cm
                          </button>
                          <button
                            type="button"
                            onClick={() => applyOffset(0.5)}
                            className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold"
                          >
                            Sporgi 50 cm
                          </button>
                          <button
                            type="button"
                            onClick={() => applyOffset(-0.1)}
                            className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold"
                          >
                            Rientra 10 cm
                          </button>
                          <button
                            type="button"
                            onClick={() => applyOffset(0.1)}
                            className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold"
                          >
                            Sporgi 10 cm
                          </button>
                        </div>
                      </div>

                      {/* Dividi segmento */}
                      <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 p-2.5 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                          Dividi questo lato in 2 tratti
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-stone-400">
                          Utile se vuoi accorciare o sporgere solo metà terrazza creando un gradino.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0.15}
                            max={Math.max(0.2, round2(length - 0.15))}
                            step={0.05}
                            disabled={length < 0.4}
                            value={splitDistanceDraft}
                            onChange={(e) => setSplitDistanceDraft(e.target.value)}
                            className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                          />
                          <button
                            type="button"
                            disabled={length < 0.4}
                            onClick={applySplit}
                            className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            <span>Dividi in 2</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {activeEditableRoom.isOutdoor && (
                      <TerraceSequenceEditor
                        room={activeEditableRoom}
                        edgeIndex={activeEdgeIndex}
                        onSelectEdgeIndex={(idx) => setSelectedEdgeIndex(idx)}
                        existingRun={customization.roomOverrides[activeEditableRoom.id]?.edgeRuns?.find(
                          (r) => r.edgeIndex === activeEdgeIndex
                        )}
                        anchor={edgeAnchor}
                        onChangeAnchor={setEdgeAnchor}
                        onApplyRun={(edgeIdx, items, anc) =>
                          handleApplyTerraceEdgeRun(activeEditableRoom.id, edgeIdx, items, anc)
                        }
                        onClearRun={(edgeIdx) => handleClearTerraceEdgeRun(activeEditableRoom.id, edgeIdx)}
                      />
                    )}
                  </div>
                );
              })()}
          </div>
        ) : selectedCustomSegment ? (
          <div className="space-y-3">
            {(() => {
              const dx = Math.abs(selectedCustomSegment.x2 - selectedCustomSegment.x1);
              const dy = Math.abs(selectedCustomSegment.y2 - selectedCustomSegment.y1);
              const len = Math.hypot(dx, dy);
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Ruler className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                        Misura salvata: {selectedCustomSegment.label}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {canModify && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomSegment(selectedCustomSegment.id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Elimina</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedCustomSegmentId(null)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200"
                      >
                        Chiudi
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 px-3 py-2">
                      <div className="text-emerald-800 dark:text-emerald-300">Lunghezza totale</div>
                      <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                        {formatMeters(len)} ({formatCentimeters(len)})
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2">
                      <div className="text-slate-500 dark:text-stone-400">Distanza Est–Ovest (ΔX)</div>
                      <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                        {formatMeters(dx)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2">
                      <div className="text-slate-500 dark:text-stone-400">Distanza Nord–Sud (ΔY)</div>
                      <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
                        {formatMeters(dy)}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        ) : selectedRoom ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-sm mt-1 shrink-0 ring-2 ring-blue-500/30"
                  style={{ backgroundColor: SELECTED_ROOM_HIGHLIGHT.fillLight }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100">
                      {selectedRoom.name}
                    </h2>
                    {selectedRoom.isCustomized && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                        Personalizzata
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-stone-400">
                    {selectedRoom.zone} · Ingombro {selectedRoom.dimensionsLabel} ·{' '}
                    <span className="font-semibold text-slate-700 dark:text-stone-200">
                      {selectedRoom.areaSqm.toFixed(1).replace('.', ',')} m²
                    </span>
                    {!selectedRoom.isOutdoor
                      ? ` · H ${formatMeters(selectedRoom.ceilingHeight)} (${selectedRoom.volumeMc.toFixed(1).replace('.', ',')} m³)`
                      : ' · Esterno'}
                    {roomFurnitureCount > 0 ? ` · ${roomFurnitureCount} arredi` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {targetTemp !== null && (
                  <button
                    type="button"
                    onClick={() => onNavigate?.('domotica')}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Thermometer className="w-3.5 h-3.5 shrink-0" />
                    <span>Target {targetTemp.toFixed(1).replace('.', ',')} °C</span>
                  </button>
                )}

                {canModify && (
                  <button
                    type="button"
                    onClick={() => handleToggleEditRoom(selectedRoom.id)}
                    aria-pressed={editingRoomPanelOpen}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      editingRoomPanelOpen
                        ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-stone-100'
                    }`}
                  >
                    <PencilRuler className="w-3.5 h-3.5 shrink-0" />
                    <span>{editingRoomPanelOpen ? 'Chiudi definizione' : 'Definisci stanza'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleFocusRoom3D(selectedRoom.id)}
                  className="min-h-[34px] px-3 py-1 rounded-xl bg-brand-600 hover:bg-brand-700 text-white dark:bg-brand-400 dark:hover:bg-brand-300 dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>Centra in 3D</span>
                </button>
              </div>
            </div>

            {/* Room Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Superficie netta</div>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                  {selectedRoom.areaSqm.toFixed(1).replace('.', ',')} m²
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">Perimetro</div>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                  {formatMeters(selectedRoom.perimeterM)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {selectedRoom.isOutdoor ? 'Parapetto' : 'Altezza soffitto'}
                </div>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                  {selectedRoom.isOutdoor ? '1,05 m' : formatMeters(selectedRoom.ceilingHeight)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] px-3 py-2">
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  {selectedRoom.isOutdoor ? 'Esposizione' : 'Volume'}
                </div>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                  {selectedRoom.isOutdoor
                    ? selectedRoom.id === 'terrazza_ovest'
                      ? 'Ovest'
                      : 'Est'
                    : `${selectedRoom.volumeMc.toFixed(1).replace('.', ',')} m³`}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
              {selectedRoom.description}
            </p>

            {/* Terrace Columns Summary (always visible in View Mode & Edit Mode) */}
            {selectedRoom.isOutdoor &&
              plan.columns.some((c) => c.roomId === selectedRoom.id) && (
                <div className="rounded-xl bg-stone-50 dark:bg-white/[0.04] border border-stone-200 dark:border-white/[0.08] p-2.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                    Colonne su {selectedRoom.shortName}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {plan.columns
                      .filter((c) => c.roomId === selectedRoom.id)
                      .map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            setSelectedWallId(null);
                            setSelectedEdgeIndex(col.edgeIndex);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-stone-200 hover:border-amber-400 transition-colors"
                        >
                          {col.label}:{' '}
                          <span className="font-mono font-bold">
                            {formatCentimeters(col.widthM)} × {formatCentimeters(col.depthM)}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

            {/* Sequential Terrace Tratti & Colonne Builder (readily available whenever editing a terrace) */}
            {canModify && selectedRoom.isOutdoor && !editingRoomPanelOpen && (
              <TerraceSequenceEditor
                room={selectedRoom}
                edgeIndex={
                  activeEdgeIndex !== null && activeEdgeIndex < selectedRoom.polygon.length
                    ? activeEdgeIndex
                    : 0
                }
                onSelectEdgeIndex={(idx) => setSelectedEdgeIndex(idx)}
                existingRun={customization.roomOverrides[selectedRoom.id]?.edgeRuns?.find(
                  (r) =>
                    r.edgeIndex ===
                    (activeEdgeIndex !== null && activeEdgeIndex < selectedRoom.polygon.length
                      ? activeEdgeIndex
                      : 0)
                )}
                anchor={edgeAnchor}
                onChangeAnchor={setEdgeAnchor}
                onApplyRun={(edgeIdx, items, anc) =>
                  handleApplyTerraceEdgeRun(selectedRoom.id, edgeIdx, items, anc)
                }
                onClearRun={(edgeIdx) => handleClearTerraceEdgeRun(selectedRoom.id, edgeIdx)}
              />
            )}

            {/* Definisci stanza interactive editor */}
            {editingRoomPanelOpen && canModify && (
              <div className="rounded-2xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-stone-100">
                      Definisci geometria e limiti di {selectedRoom.name}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-stone-400">
                      Trascina i bordi arancioni sulla planimetria 2D oppure inserisci le misure esatte in metri.
                    </p>
                  </div>

                  {selectedRoom.isCustomized && (
                    <button
                      type="button"
                      onClick={() => handleResetRoom(selectedRoom.id)}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Ripristina predefinita</span>
                    </button>
                  )}
                </div>

                {/* Quick kitchen piano snack helper */}
                {(selectedRoom.id === 'cucina' || selectedRoom.id === 'soggiorno') && (
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/70 border border-violet-200 dark:border-violet-500/30 p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-700 dark:text-stone-200">
                      <span className="font-bold text-violet-700 dark:text-violet-300">Piano snack:</span>{' '}
                      puoi estendere la cucina nel soggiorno fino al bancone snack e fissarne la linea.
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleExtendKitchenToSnack}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
                      >
                        Estendi Cucina fino al piano snack
                      </button>
                      {plan.snackDivider && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSnackDivider(null)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-stone-200"
                        >
                          Rimuovi linea snack
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {plan.snackDivider &&
                  (selectedRoom.id === 'cucina' || selectedRoom.id === 'soggiorno') && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 p-2.5 text-xs">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-stone-400 block">Etichetta linea</span>
                        <input
                          type="text"
                          value={plan.snackDivider.label}
                          onChange={(e) =>
                            handleUpdateSnackDivider({
                              ...plan.snackDivider!,
                              label: e.target.value,
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-stone-400 block">Da X (m)</span>
                        <input
                          type="number"
                          step={0.05}
                          value={plan.snackDivider.x1}
                          onChange={(e) =>
                            handleUpdateSnackDivider({
                              ...plan.snackDivider!,
                              x1: round2(Number(e.target.value) || 0),
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-stone-400 block">A X (m)</span>
                        <input
                          type="number"
                          step={0.05}
                          value={plan.snackDivider.x2}
                          onChange={(e) =>
                            handleUpdateSnackDivider({
                              ...plan.snackDivider!,
                              x2: round2(Number(e.target.value) || 0),
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-500 dark:text-stone-400 block">Posizione Y (m)</span>
                        <input
                          type="number"
                          step={0.05}
                          value={plan.snackDivider.y1}
                          onChange={(e) => {
                            const val = round2(Number(e.target.value) || 0);
                            handleUpdateSnackDivider({
                              ...plan.snackDivider!,
                              y1: val,
                              y2: val,
                            });
                          }}
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                      </label>
                      <div className="flex items-end">
                        <div className="h-8 px-2 rounded-lg bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-200 font-mono text-xs font-bold flex items-center w-full justify-center">
                          Lung. {formatMeters(Math.hypot(plan.snackDivider.x2 - plan.snackDivider.x1, plan.snackDivider.y2 - plan.snackDivider.y1))}
                        </div>
                      </div>
                    </div>
                  )}

                {/* Room Name + Ceiling Height */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-stone-300 block">
                      Nome stanza
                    </span>
                    <input
                      type="text"
                      value={selectedRoom.name}
                      onChange={(e) => handleUpdateRoomMeta(selectedRoom.id, { name: e.target.value })}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-stone-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-stone-300 block">
                      Etichetta breve
                    </span>
                    <input
                      type="text"
                      value={selectedRoom.shortName}
                      onChange={(e) => handleUpdateRoomMeta(selectedRoom.id, { shortName: e.target.value })}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-stone-100"
                    />
                  </label>
                  {!selectedRoom.isOutdoor && (
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-stone-300 block">
                        Altezza soffitto (m)
                      </span>
                      <input
                        type="number"
                        min={1.8}
                        max={5}
                        step={0.05}
                        value={selectedRoom.ceilingHeight}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 1.8 && v <= 5) {
                            handleUpdateRoomMeta(selectedRoom.id, { ceilingHeight: round2(v) });
                          }
                        }}
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-stone-100"
                      />
                    </label>
                  )}
                </div>

                {/* Contorno e Singoli Segmenti Editor */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Singoli segmenti del contorno ({selectedRoom.polygon.length} lati · clicca un segmento per modificarlo)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                    {selectedRoom.polygon.map((_, edgeIdx) => {
                      const { nx, ny, length } = getPolygonEdgeNormal(selectedRoom.polygon, edgeIdx);
                      const sideName = describePolygonEdgeSide(nx, ny);
                      const isEdgeSel = selectedEdgeIndex === edgeIdx;
                      return (
                        <button
                          key={edgeIdx}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            setSelectedEdgeIndex(edgeIdx);
                          }}
                          className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                            isEdgeSel
                              ? 'bg-amber-600 text-white border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                              : 'bg-white/90 hover:bg-amber-50 dark:bg-slate-900/70 dark:hover:bg-amber-500/15 border-slate-200 dark:border-white/10 text-slate-800 dark:text-stone-100'
                          }`}
                        >
                          <span className="text-xs font-semibold truncate">
                            #{edgeIdx + 1} · {sideName}
                          </span>
                          <span className="text-xs font-mono font-bold shrink-0">
                            {formatMeters(length)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeEdgeIndex !== null &&
                    activeEdgeIndex < selectedRoom.polygon.length &&
                    (() => {
                      const poly = selectedRoom.polygon;
                      const { nx, ny, length } = getPolygonEdgeNormal(poly, activeEdgeIndex);
                      const sideName = describePolygonEdgeSide(nx, ny);
                      const { startLabel, endLabel } = describePolygonEdgeAnchorLabels(poly, activeEdgeIndex);

                      const applyLen = (nextLen: number) => {
                        triggerHaptic('selection');
                        const updated = resizePolygonEdgeLength(poly, activeEdgeIndex, nextLen, edgeAnchor);
                        handleUpdateRoomPolygon(selectedRoom.id, updated);
                        setSelectedEdgeIndex(Math.min(activeEdgeIndex, updated.length - 1));
                      };

                      const applyOffset = (delta: number) => {
                        triggerHaptic('selection');
                        const updated = offsetPolygonEdge(poly, activeEdgeIndex, delta);
                        handleUpdateRoomPolygon(selectedRoom.id, updated);
                        setSelectedEdgeIndex(Math.min(activeEdgeIndex, updated.length - 1));
                      };

                      const applySplit = () => {
                        triggerHaptic('success');
                        const parsed = Number(splitDistanceDraft.replace(',', '.'));
                        const updated = splitPolygonEdge(
                          poly,
                          activeEdgeIndex,
                          Number.isFinite(parsed) && parsed >= 0.15 ? parsed : undefined
                        );
                        handleUpdateRoomPolygon(selectedRoom.id, updated);
                        setSelectedEdgeIndex(activeEdgeIndex);
                      };

                      return (
                        <div className="rounded-xl bg-white/95 dark:bg-slate-900/80 border border-amber-300/80 dark:border-amber-500/30 p-3 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                              Segmento #{activeEdgeIndex + 1} (Lato {sideName}) ·{' '}
                              <span className="font-mono text-amber-700 dark:text-amber-300">
                                {formatMeters(length)} ({formatCentimeters(length)})
                              </span>
                            </div>
                            {poly.length > 4 && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  const updated = removePolygonVertex(poly, activeEdgeIndex);
                                  handleUpdateRoomPolygon(selectedRoom.id, updated);
                                  setSelectedEdgeIndex(Math.max(0, Math.min(activeEdgeIndex, updated.length - 1)));
                                }}
                                className="h-7 px-2 rounded-lg bg-slate-100 hover:bg-rose-100 dark:bg-white/[0.08] text-[11px] font-semibold text-slate-700 dark:text-stone-200"
                              >
                                Unisci con lato precedente
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {/* Resize Length */}
                            <div className="rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-2.5 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                                Ridimensiona lunghezza (m)
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0.2}
                                  step={0.05}
                                  value={edgeLengthDraft}
                                  onChange={(e) => setEdgeLengthDraft(e.target.value)}
                                  className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const v = Number(edgeLengthDraft.replace(',', '.'));
                                    if (Number.isFinite(v) && v >= 0.2) applyLen(v);
                                  }}
                                  className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                                >
                                  Applica
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {[-0.5, -0.1, 0.1, 0.5].map((d) => (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() => applyLen(Math.max(0.2, round2(length + d)))}
                                    className="h-7 px-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-[11px] font-mono font-semibold"
                                  >
                                    {d > 0 ? `+${Math.round(d * 100)}` : Math.round(d * 100)} cm
                                  </button>
                                ))}
                              </div>
                              <div className="flex flex-wrap items-center gap-1 text-[10px]">
                                <span className="text-slate-500 dark:text-stone-400">Tieni fermo:</span>
                                <button
                                  type="button"
                                  onClick={() => setEdgeAnchor('start')}
                                  className={`px-2 py-0.5 rounded font-semibold ${
                                    edgeAnchor === 'start'
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300'
                                  }`}
                                >
                                  {startLabel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEdgeAnchor('end')}
                                  className={`px-2 py-0.5 rounded font-semibold ${
                                    edgeAnchor === 'end'
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300'
                                  }`}
                                >
                                  {endLabel}
                                </button>
                              </div>
                            </div>

                            {/* Shift this single edge in/out */}
                            <div className="rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-2.5 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                                Sposta solo questo lato (dentro / fuori)
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => applyOffset(-0.5)}
                                  className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                                >
                                  Rientra 50 cm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => applyOffset(0.5)}
                                  className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                                >
                                  Sporgi 50 cm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => applyOffset(-0.1)}
                                  className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                                >
                                  Rientra 10 cm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => applyOffset(0.1)}
                                  className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                                >
                                  Sporgi 10 cm
                                </button>
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-stone-400">
                                Dopo aver diviso un lato lungo, sposta solo un tratto per fare un gradino a 90°.
                              </p>
                            </div>

                            {/* Split segment in 2 */}
                            <div className="rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-2.5 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-700 dark:text-stone-200">
                                Dividi questo segmento in 2
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-stone-400">
                                Taglia il segmento alla distanza (m) dall’inizio per modificare solo una parte.
                              </p>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0.15}
                                  max={Math.max(0.2, round2(length - 0.15))}
                                  step={0.05}
                                  disabled={length < 0.4}
                                  value={splitDistanceDraft}
                                  onChange={(e) => setSplitDistanceDraft(e.target.value)}
                                  className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-mono"
                                />
                                <button
                                  type="button"
                                  disabled={length < 0.4}
                                  onClick={applySplit}
                                  className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  <Scissors className="w-3.5 h-3.5" />
                                  <span>Dividi in 2</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                </div>

                {selectedRoom.isOutdoor && (
                  <TerraceSequenceEditor
                    room={selectedRoom}
                    edgeIndex={
                      activeEdgeIndex !== null && activeEdgeIndex < selectedRoom.polygon.length
                        ? activeEdgeIndex
                        : 0
                    }
                    onSelectEdgeIndex={(idx) => setSelectedEdgeIndex(idx)}
                    existingRun={customization.roomOverrides[selectedRoom.id]?.edgeRuns?.find(
                      (r) =>
                        r.edgeIndex ===
                        (activeEdgeIndex !== null && activeEdgeIndex < selectedRoom.polygon.length
                          ? activeEdgeIndex
                          : 0)
                    )}
                    anchor={edgeAnchor}
                    onChangeAnchor={setEdgeAnchor}
                    onApplyRun={(edgeIdx, items, anc) =>
                      handleApplyTerraceEdgeRun(selectedRoom.id, edgeIdx, items, anc)
                    }
                    onClearRun={(edgeIdx) => handleClearTerraceEdgeRun(selectedRoom.id, edgeIdx)}
                  />
                )}
              </div>
            )}

            {/* Clickable Wall & Opening Measurements List for Selected Room */}
            {selectedRoomWalls.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Pareti e segmenti di {selectedRoom.shortName} (clicca per evidenziare)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {selectedRoomWalls.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        handleSelectWall(w.id);
                      }}
                      className="text-left px-3 py-2 rounded-xl bg-slate-50 hover:bg-amber-50 dark:bg-white/[0.04] dark:hover:bg-amber-500/15 border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-stone-200 truncate">
                        {w.label || 'Segmento'}
                      </span>
                      <span className="text-xs font-bold font-mono text-slate-900 dark:text-white shrink-0">
                        {formatMeters(w.length)}
                      </span>
                    </button>
                  ))}
                  {selectedRoomDoors.map((d) => (
                    <div
                      key={d.id}
                      className="px-3 py-2 rounded-xl bg-sky-50/60 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-sky-900 dark:text-sky-200 truncate">
                        {d.label || 'Apertura'}
                      </span>
                      <span className="text-xs font-bold font-mono text-sky-900 dark:text-sky-100 shrink-0">
                        {formatMeters(d.end - d.start)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedRoom.id === 'soggiorno' && (
              <div className="rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>Robottino lavapavimenti:</span>
                </span>
                <span>
                  Base di ricarica vicino all’ingresso del corridoio ·{' '}
                  {FLOORPLAN_NO_GO_ZONES.length} zone vietate configurate
                </span>
              </div>
            )}

            {matchedArticles.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  <span>Dispositivi e articoli registrati ({matchedArticles.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchedArticles.map((art) => (
                    <span
                      key={art.id}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-stone-200"
                    >
                      {art.brand ? `${art.brand} ` : ''}
                      {art.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-stone-300">
                Tocca o clicca una <strong>parete</strong> per leggerne la lunghezza esatta, usa il{' '}
                <strong>Righello</strong> in 2D per qualsiasi segmento, oppure seleziona un ambiente o una terrazza.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canModify && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-stone-200">
                    <span>Altezza casa (m):</span>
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
                      className="w-16 h-7 px-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 font-mono text-xs"
                    />
                  </label>
                )}
                {canModify && hasAnyCustomization && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      commitCustomization(() => getDefaultFloorplanCustomization());
                    }}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ripristina mappa</span>
                  </button>
                )}
              </div>
            </div>

            {plan.customSegments.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  Misure personalizzate ({plan.customSegments.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {plan.customSegments.map((seg) => {
                    const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
                    return (
                      <div
                        key={seg.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCustomSegmentId(seg.id)}
                          className="font-semibold text-emerald-900 dark:text-emerald-200"
                        >
                          {seg.label}: <span className="font-mono">{formatMeters(len)}</span>
                        </button>
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomSegment(seg.id)}
                            aria-label={`Elimina misura ${seg.label}`}
                            className="text-emerald-700 hover:text-rose-600 dark:text-emerald-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Long-Press Segment Dimension Resize Modal (2D & 3D) */}
      {segmentResizeModal &&
        segmentModalRoom &&
        segmentResizeModal.edgeIndex < segmentModalRoom.polygon.length &&
        (() => {
          const edgeIdx = segmentResizeModal.edgeIndex;
          const poly = segmentModalRoom.polygon;
          const { nx, ny, length } = getPolygonEdgeNormal(poly, edgeIdx);
          const sideName = describePolygonEdgeSide(nx, ny);
          const { startLabel, endLabel } = describePolygonEdgeAnchorLabels(poly, edgeIdx);

          const syncDraftFromMeters = (meters: number) => {
            const totalCm = Math.max(20, Math.round(meters * 100));
            setSegmentMetersDraft(String(Math.floor(totalCm / 100)));
            setSegmentCmDraft(String(totalCm % 100).padStart(2, '0'));
          };

          const applyLengthMeters = (nextLen: number, closeAfter = false) => {
            const safeLen = Math.max(0.2, round2(nextLen));
            triggerHaptic('success');
            const updated = resizePolygonEdgeLength(poly, edgeIdx, safeLen, segmentAnchorDraft);
            handleUpdateRoomPolygon(segmentModalRoom.id, updated);
            setSelectedRoomId(segmentModalRoom.id);
            setSelectedWallId(null);
            setSelectedEdgeIndex(Math.min(edgeIdx, updated.length - 1));
            if (closeAfter) {
              setSegmentResizeModal(null);
            } else {
              syncDraftFromMeters(safeLen);
            }
          };

          const applyOffsetMeters = (delta: number) => {
            triggerHaptic('selection');
            const updated = offsetPolygonEdge(poly, edgeIdx, delta);
            handleUpdateRoomPolygon(segmentModalRoom.id, updated);
            setSelectedRoomId(segmentModalRoom.id);
            setSelectedWallId(null);
            setSelectedEdgeIndex(Math.min(edgeIdx, updated.length - 1));
          };

          const applySplit = () => {
            if (length < 0.4) return;
            triggerHaptic('success');
            const updated = splitPolygonEdge(poly, edgeIdx);
            handleUpdateRoomPolygon(segmentModalRoom.id, updated);
            setSelectedRoomId(segmentModalRoom.id);
            setSelectedWallId(null);
            setSelectedEdgeIndex(edgeIdx);
            const halfLen = getPolygonEdgeNormal(updated, edgeIdx).length;
            syncDraftFromMeters(halfLen);
          };

          const mVal = Math.max(0, Math.min(30, Math.floor(Number(segmentMetersDraft) || 0)));
          const cmVal = Math.max(0, Math.min(99, Math.round(Number(segmentCmDraft) || 0)));
          const previewLen = round2(mVal + cmVal / 100);

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Modifica misura segmento ${segmentModalRoom.name}`}
              onClick={() => setSegmentResizeModal(null)}
              className="fixed inset-0 z-[85] bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-spesa-card border-t sm:border border-slate-200 dark:border-spesa-border-strong shadow-2xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4"
              >
                <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mt-2.5 sm:hidden" />

                <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {segmentModalRoom.name} · Lato {sideName} (#{edgeIdx + 1})
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                      {segmentResizeModal.wallLabel || `Modifica lunghezza segmento`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-stone-400">
                      Misura attuale:{' '}
                      <span className="font-mono font-bold text-slate-800 dark:text-stone-100">
                        {formatMeters(length)} ({formatCentimeters(length)})
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSegmentResizeModal(null)}
                    aria-label="Chiudi modifica segmento"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-stone-400 dark:hover:text-white dark:hover:bg-white/10 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 space-y-4">
                  {/* Metri + Centimetri inputs */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
                      Nuova dimensione del segmento
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          Metri
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={30}
                          step={1}
                          value={segmentMetersDraft}
                          onChange={(e) => setSegmentMetersDraft(e.target.value)}
                          className="w-20 h-9 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-base font-mono font-bold text-right text-slate-900 dark:text-stone-100"
                        />
                      </label>
                      <label className="rounded-xl bg-slate-50 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          Centimetri
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          step={1}
                          value={segmentCmDraft}
                          onChange={(e) => setSegmentCmDraft(e.target.value)}
                          className="w-20 h-9 px-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-base font-mono font-bold text-right text-slate-900 dark:text-stone-100"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[-0.5, -0.1, 0.1, 0.5].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => applyLengthMeters(Math.max(0.2, length + d))}
                          className="min-h-[36px] px-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-xs font-mono font-bold text-slate-800 dark:text-stone-100"
                        >
                          {d > 0 ? `+${Math.round(d * 100)}` : Math.round(d * 100)} cm
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Anchor point */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
                      Direzione espansione (tieni fermo un estremo)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSegmentAnchorDraft('start');
                        }}
                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          segmentAnchorDraft === 'start'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-700 dark:text-stone-300'
                        }`}
                      >
                        Fermo: {startLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSegmentAnchorDraft('end');
                        }}
                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          segmentAnchorDraft === 'end'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-700 dark:text-stone-300'
                        }`}
                      >
                        Fermo: {endLabel}
                      </button>
                    </div>
                  </div>

                  {/* Perpendicular offset & split */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
                      Sposta lato (profondità) o dividi
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyOffsetMeters(-0.1)}
                        className="min-h-[36px] px-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] text-xs font-semibold text-slate-700 dark:text-stone-200"
                      >
                        Rientra 10 cm
                      </button>
                      <button
                        type="button"
                        onClick={() => applyOffsetMeters(0.1)}
                        className="min-h-[36px] px-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] text-xs font-semibold text-slate-700 dark:text-stone-200"
                      >
                        Sporgi 10 cm
                      </button>
                      <button
                        type="button"
                        onClick={() => applyOffsetMeters(-0.5)}
                        className="min-h-[36px] px-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] text-xs font-semibold text-slate-700 dark:text-stone-200"
                      >
                        Rientra 50 cm
                      </button>
                      <button
                        type="button"
                        onClick={() => applyOffsetMeters(0.5)}
                        className="min-h-[36px] px-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.04] text-xs font-semibold text-slate-700 dark:text-stone-200"
                      >
                        Sporgi 50 cm
                      </button>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-spesa-border">
                    <div className="flex items-center gap-1.5">
                      {length >= 0.4 && (
                        <button
                          type="button"
                          onClick={applySplit}
                          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.05] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <span>Dividi in 2</span>
                        </button>
                      )}
                      {undoStack.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleUndo()}
                          className="min-h-[40px] px-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Annulla</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={previewLen < 0.2}
                      onClick={() => applyLengthMeters(previewLen, true)}
                      className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>Applica ({formatMeters(Math.max(0.2, previewLen))})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}

interface TerraceSequenceEditorProps {
  room: ResolvedFloorPlanRoom;
  edgeIndex: number;
  onSelectEdgeIndex: (edgeIdx: number) => void;
  existingRun?: TerraceEdgeRun;
  anchor: 'start' | 'end';
  onChangeAnchor: (anchor: 'start' | 'end') => void;
  onApplyRun: (edgeIdx: number, items: TerraceRunItem[], anchor: 'start' | 'end') => void;
  onClearRun: (edgeIdx: number) => void;
}

function TerraceSequenceEditor({
  room,
  edgeIndex,
  onSelectEdgeIndex,
  existingRun,
  anchor,
  onChangeAnchor,
  onApplyRun,
  onClearRun,
}: TerraceSequenceEditorProps) {
  const safeEdgeIdx =
    edgeIndex >= 0 && edgeIndex < room.polygon.length ? edgeIndex : 0;
  const { nx, ny, length } = getPolygonEdgeNormal(room.polygon, safeEdgeIdx);
  const sideName = describePolygonEdgeSide(nx, ny);
  const { startLabel, endLabel } = describePolygonEdgeAnchorLabels(
    room.polygon,
    safeEdgeIdx
  );

  const [itemsDraft, setItemsDraft] = useState<TerraceRunItem[]>(() =>
    existingRun?.items?.length
      ? existingRun.items.map((it) => ({ ...it }))
      : [{ kind: 'segment', lengthM: round2(length) }]
  );
  const [textDraft, setTextDraft] = useState<string>(() =>
    existingRun?.items?.length
      ? formatTerraceSequenceText(existingRun.items)
      : formatMetersAsMCm(length)
  );
  const [parseError, setParseError] = useState<string | null>(null);

  const syncKey = `${room.id}:${safeEdgeIdx}:${JSON.stringify(existingRun?.items || [])}:${length}`;
  const lastSyncKeyRef = useRef(syncKey);

  useEffect(() => {
    if (lastSyncKeyRef.current === syncKey) return;
    lastSyncKeyRef.current = syncKey;
    const nextItems = existingRun?.items?.length
      ? existingRun.items.map((it) => ({ ...it }))
      : [{ kind: 'segment' as const, lengthM: round2(length) }];
    setItemsDraft(nextItems);
    setTextDraft(formatTerraceSequenceText(nextItems));
    setParseError(null);
  }, [existingRun, length, syncKey]);

  const totalRunM = round2(
    itemsDraft.reduce((acc, it) => acc + Math.max(0.05, it.lengthM), 0)
  );

  const updateItemLengthFromMCm = (idx: number, nextM: number, nextCm: number) => {
    const safeM = Math.max(0, Math.min(30, Math.floor(nextM || 0)));
    const safeCm = Math.max(0, Math.min(99, Math.round(nextCm || 0)));
    const nextLen = Math.max(0.05, round2(safeM + safeCm / 100));
    setItemsDraft((prev) => {
      const updated = prev.map((it, i) => (i === idx ? { ...it, lengthM: nextLen } : it));
      setTextDraft(formatTerraceSequenceText(updated));
      return updated;
    });
  };

  const handleParseText = (applyImmediately: boolean) => {
    const res = parseTerraceSequenceText(textDraft);
    if (res.error || res.items.length === 0) {
      setParseError(res.error || 'Sequenza non valida.');
      return;
    }
    setParseError(null);
    setItemsDraft(res.items);
    setTextDraft(formatTerraceSequenceText(res.items));
    if (applyImmediately) {
      onApplyRun(safeEdgeIdx, res.items, anchor);
    } else {
      triggerHaptic('selection');
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-300/80 dark:border-indigo-500/35 bg-indigo-50/55 dark:bg-indigo-950/25 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-stone-100">
            Sequenza tratti e colonne · {room.shortName}
          </h3>
          <p className="text-[11px] text-slate-600 dark:text-stone-400">
            Scrivi o componi in ordine tratti (m e cm) e colonne lungo un lato della terrazza per aggiornare disegno e quote.
          </p>
        </div>
        {existingRun && existingRun.items.length > 0 && (
          <button
            type="button"
            onClick={() => onClearRun(safeEdgeIdx)}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
          >
            Rimuovi colonne lato #{safeEdgeIdx + 1}
          </button>
        )}
      </div>

      {/* Selector for which polygon edge of the terrace */}
      <div className="flex flex-wrap items-center gap-1.5">
        {room.polygon.map((_, idx) => {
          const edgeInfo = getPolygonEdgeNormal(room.polygon, idx);
          const eSide = describePolygonEdgeSide(edgeInfo.nx, edgeInfo.ny);
          const isSel = idx === safeEdgeIdx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onSelectEdgeIndex(idx);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                isSel
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-white/90 dark:bg-slate-900/80 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-white/10'
              }`}
            >
              #{idx + 1} · {eSide} ({formatMeters(edgeInfo.length)})
            </button>
          );
        })}
      </div>

      {/* Natural Language Sequence Input */}
      <div className="rounded-xl bg-white/90 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-stone-200">
            Scrivi sequenza per Lato #{safeEdgeIdx + 1} ({sideName})
          </span>
          <span className="text-slate-500 dark:text-stone-400">
            Es: 2m 40cm, colonna 35cm, 3m 10cm, colonna 35cm, 2m 80cm
          </span>
        </div>
        <textarea
          rows={2}
          value={textDraft}
          onChange={(e) => {
            setTextDraft(e.target.value);
            if (parseError) setParseError(null);
          }}
          placeholder="es. 2m 40cm, colonna 35cm, 3m 10cm, colonna 35cm, 2m 80cm"
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-stone-100"
        />
        {parseError && (
          <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {parseError}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleParseText(false)}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-stone-200"
          >
            Carica nei blocchi
          </button>
          <button
            type="button"
            onClick={() => handleParseText(true)}
            className="min-h-[32px] px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Costruisci disegno da testo</span>
          </button>
        </div>
      </div>

      {/* Visual Blocks Editor (m + cm & Columns) */}
      <div className="space-y-1.5">
        {itemsDraft.map((item, idx) => {
          const totalCm = Math.max(5, Math.round(item.lengthM * 100));
          const mVal = Math.floor(totalCm / 100);
          const cmVal = totalCm % 100;
          const depthCm = Math.round(
            (item.depthM ?? Math.min(0.6, Math.max(0.22, item.lengthM))) * 100
          );
          const isCol = item.kind === 'column';

          return (
            <div
              key={idx}
              className={`rounded-xl border px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 ${
                isCol
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/30'
                  : 'bg-white/90 dark:bg-slate-900/75 border-slate-200 dark:border-white/10'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                    isCol
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-800 dark:bg-white/15 dark:text-stone-100'
                  }`}
                >
                  {isCol ? 'Colonna' : 'Tratto'} #{idx + 1}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <label className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={1}
                    value={mVal}
                    onChange={(e) => updateItemLengthFromMCm(idx, Number(e.target.value), cmVal)}
                    className="w-14 h-7 px-1.5 rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <span className="text-slate-500 dark:text-stone-400">m</span>
                </label>

                <label className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={99}
                    step={1}
                    value={cmVal}
                    onChange={(e) => updateItemLengthFromMCm(idx, mVal, Number(e.target.value))}
                    className="w-14 h-7 px-1.5 rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <span className="text-slate-500 dark:text-stone-400">cm</span>
                </label>

                {isCol && (
                  <label className="inline-flex items-center gap-1 ml-1">
                    <span className="text-[11px] text-slate-500 dark:text-stone-400">prof.</span>
                    <input
                      type="number"
                      min={10}
                      max={200}
                      step={5}
                      value={depthCm}
                      onChange={(e) => {
                        const dCm = Math.max(10, Math.min(200, Number(e.target.value) || 30));
                        setItemsDraft((prev) => {
                          const updated = prev.map((it, i) =>
                            i === idx ? { ...it, depthM: round2(dCm / 100) } : it
                          );
                          setTextDraft(formatTerraceSequenceText(updated));
                          return updated;
                        });
                      }}
                      className="w-14 h-7 px-1.5 rounded-md border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 font-mono text-xs"
                    />
                    <span className="text-slate-500 dark:text-stone-400">cm</span>
                  </label>
                )}

                {itemsDraft.length > 1 && (
                  <button
                    type="button"
                    aria-label="Rimuovi elemento"
                    onClick={() => {
                      setItemsDraft((prev) => {
                        const updated = prev.filter((_, i) => i !== idx);
                        setTextDraft(formatTerraceSequenceText(updated));
                        return updated;
                      });
                    }}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add items & Apply */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setItemsDraft((prev) => {
                const updated = [...prev, { kind: 'segment' as const, lengthM: 2.0 }];
                setTextDraft(formatTerraceSequenceText(updated));
                return updated;
              });
            }}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aggiungi tratto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setItemsDraft((prev) => {
                const updated = [
                  ...prev,
                  { kind: 'column' as const, lengthM: 0.35, depthM: 0.35 },
                ];
                setTextDraft(formatTerraceSequenceText(updated));
                return updated;
              });
            }}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/20 text-xs font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aggiungi colonna</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-slate-500 dark:text-stone-400">Tieni fermo:</span>
          <button
            type="button"
            onClick={() => onChangeAnchor('start')}
            className={`px-2 py-0.5 rounded font-semibold ${
              anchor === 'start'
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300'
            }`}
          >
            {startLabel}
          </button>
          <button
            type="button"
            onClick={() => onChangeAnchor('end')}
            className={`px-2 py-0.5 rounded font-semibold ${
              anchor === 'end'
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-stone-300'
            }`}
          >
            {endLabel}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-200/70 dark:border-indigo-500/20">
        <div className="text-xs font-semibold text-slate-700 dark:text-stone-200">
          Totale lato #{safeEdgeIdx + 1}:{' '}
          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
            {formatMeters(totalRunM)} ({formatCentimeters(totalRunM)})
          </span>
        </div>

        <button
          type="button"
          onClick={() => onApplyRun(safeEdgeIdx, itemsDraft, anchor)}
          className="min-h-[34px] px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Applica sequenza e costruisci</span>
        </button>
      </div>
    </div>
  );
}
