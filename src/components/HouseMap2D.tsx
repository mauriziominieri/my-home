import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minus,
  MousePointer,
  PencilRuler,
  Plus,
  RotateCcw,
  Ruler,
  X,
} from 'lucide-react';
import {
  DEFAULT_DOOR_LEAF_THICKNESS_M,
  DEFAULT_VETRATA_CORNICE_M,
  FLOORPLAN_NO_GO_ZONES,
  FLOORPLAN_ROBOT_DOCK,
  FLOORPLAN_ROBOT_POSITION,
  FLOORPLAN_RUG,
  FloorPlanRoomId,
  FloorPoint,
  FurnitureOverride,
  MultiSelectTarget,
  ResolvedFloorPlanState,
  SELECTED_ROOM_HIGHLIGHT,
  describeDoorKind,
  formatCentimeters,
  formatMeters,
  getDoorDefaultFinishStyle,
  getDoorEffectiveLeafThicknessM,
  getPolygonEdgeNormal,
  getWallDisplayLabel,
  getWallThicknessM,
  getWallVisibleLengthM,
  getWallVisibleSegments,
  isDoorOnRoomBoundary,
  movePolygonVertex,
  normalizeFurnitureRotationDeg,
  offsetPolygonEdge,
  resolveWallClickRoom,
  resolveWallFaceFromPoint,
  round2,
  snapMetric,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';

export type Map2DToolMode = 'select' | 'measure' | 'edit_room';

interface HouseMap2DProps {
  plan: ResolvedFloorPlanState;
  selectedRoomId: FloorPlanRoomId | null;
  selectedWallId: string | null;
  selectedDoorId?: string | null;
  selectedFurnitureId?: string | null;
  multiSelection?: MultiSelectTarget[];
  onSelectRoom: (roomId: FloorPlanRoomId | null) => void;
  onSelectWall: (wallId: string | null, preferredRoomId?: FloorPlanRoomId | null) => void;
  onSelectDoor?: (doorId: string | null) => void;
  onSelectFurniture?: (furnitureId: string | null) => void;
  onCtrlSelectTarget?: (target: MultiSelectTarget) => void;
  selectedEdgeIndex?: number | null;
  onSelectEdge?: (edgeIdx: number | null) => void;
  toolMode: Map2DToolMode;
  onChangeToolMode: (mode: Map2DToolMode) => void;
  showFurniture: boolean;
  showLabels: boolean;
  showMeasurements: boolean;
  isDark?: boolean;
  readOnly?: boolean;
  canQuickEditSegments?: boolean;
  allowEditLocked?: boolean;
  autoSafeWallIds?: string[];
  autoSafeDoorIds?: string[];
  validateRoomPolygonChange?: (roomId: FloorPlanRoomId, polygon: FloorPoint[]) => string[];
  onUpdateRoomPolygon?: (roomId: FloorPlanRoomId, polygon: FloorPoint[]) => void;
  onMoveMultiSelection?: (dx: number, dy: number) => void;
  validateMoveMultiSelection?: (dx: number, dy: number) => string[];
  onUpdateFurniture?: (furnitureId: string, patch: Partial<FurnitureOverride>) => void;
  onLongPressWall?: (wallId: string, preferredRoomId?: FloorPlanRoomId | null) => void;
  onLongPressEdge?: (roomId: FloorPlanRoomId, edgeIdx: number) => void;
  onSaveCustomSegment?: (seg: { label: string; x1: number; y1: number; x2: number; y2: number }) => void;
  selectedCustomSegmentId?: string | null;
  onSelectCustomSegment?: (id: string | null) => void;
}

type PolyDragState =
  | {
      kind: 'edge';
      pointerId: number;
      roomId: FloorPlanRoomId;
      edgeIndex: number;
      startSvg: { x: number; y: number };
      origPolygon: FloorPoint[];
      nx: number;
      ny: number;
      moved: boolean;
    }
  | {
      kind: 'vertex';
      pointerId: number;
      roomId: FloorPlanRoomId;
      vertexIndex: number;
      origPolygon: FloorPoint[];
      moved: boolean;
    };

type FurnitureDragState =
  | {
      kind: 'move';
      pointerId: number;
      furnitureId: string;
      startSvg: { x: number; y: number };
      origX: number;
      origY: number;
      w: number;
      h: number;
      rotationDeg: number;
      moved: boolean;
    }
  | {
      kind: 'rotate';
      pointerId: number;
      furnitureId: string;
      x: number;
      y: number;
      cx: number;
      cy: number;
      origRotDeg: number;
      moved: boolean;
    };

export function HouseMap2D({
  plan,
  selectedRoomId,
  selectedWallId,
  selectedDoorId = null,
  selectedFurnitureId = null,
  multiSelection = [],
  onSelectRoom,
  onSelectWall,
  onSelectDoor,
  onSelectFurniture,
  onCtrlSelectTarget,
  selectedEdgeIndex = null,
  onSelectEdge,
  toolMode,
  onChangeToolMode,
  showFurniture,
  showLabels,
  showMeasurements,
  isDark = false,
  readOnly = false,
  canQuickEditSegments = !readOnly,
  allowEditLocked = false,
  autoSafeWallIds = [],
  autoSafeDoorIds = [],
  validateRoomPolygonChange,
  onUpdateRoomPolygon,
  onMoveMultiSelection,
  validateMoveMultiSelection,
  onUpdateFurniture,
  onLongPressWall,
  onLongPressEdge,
  onSaveCustomSegment,
  selectedCustomSegmentId,
  onSelectCustomSegment,
}: HouseMap2DProps) {
  const autoSafeWallSet = useMemo(() => new Set(autoSafeWallIds), [autoSafeWallIds]);
  const autoSafeDoorSet = useMemo(() => new Set(autoSafeDoorIds), [autoSafeDoorIds]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [holdingWallId, setHoldingWallId] = useState<string | null>(null);

  // Ruler measurement state
  const [measureA, setMeasureA] = useState<{ x: number; y: number } | null>(null);
  const [measureB, setMeasureB] = useState<{ x: number; y: number } | null>(null);
  const [hoverSvgPt, setHoverSvgPt] = useState<{ x: number; y: number; snapped: boolean } | null>(null);
  const [segmentLabelDraft, setSegmentLabelDraft] = useState('');

  const polyDragRef = useRef<PolyDragState | null>(null);
  const [polyDragPreview, setPolyDragPreview] = useState<{
    roomId: FloorPlanRoomId;
    polygon: FloorPoint[];
    deltaMeters?: number;
    blockedBy?: string[];
  } | null>(null);

  const furnitureDragRef = useRef<FurnitureDragState | null>(null);
  const [furnitureDragPreview, setFurnitureDragPreview] = useState<{
    id: string;
    x: number;
    y: number;
    rotationDeg: number;
  } | null>(null);

  const multiDragRef = useRef<{
    pointerId: number;
    startSvg: { x: number; y: number };
    moved: boolean;
  } | null>(null);
  const [multiDragPreview, setMultiDragPreview] = useState<{
    dx: number;
    dy: number;
    blockedBy?: string[];
  } | null>(null);

  const longPressRef = useRef<{
    timerId: number;
    glowTimerId: number;
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  } | null>(null);

  function clearWallLongPress() {
    const lp = longPressRef.current;
    if (lp) {
      window.clearTimeout(lp.timerId);
      window.clearTimeout(lp.glowTimerId);
      longPressRef.current = null;
    }
    setHoldingWallId(null);
  }

  function startSegmentLongPress(
    e: React.PointerEvent<SVGElement>,
    holdId: string,
    onTrigger: () => void
  ) {
    if (!canQuickEditSegments) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearWallLongPress();
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const glowTimerId = window.setTimeout(() => {
      setHoldingWallId(holdId);
    }, 110);
    const timerId = window.setTimeout(() => {
      longPressRef.current = null;
      setHoldingWallId(null);
      if (dragRef.current && dragRef.current.pointerId === pointerId) {
        dragRef.current.active = false;
      }
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 450);
      triggerHaptic('selection');
      onTrigger();
    }, 460);
    longPressRef.current = { timerId, glowTimerId, pointerId, startX, startY };
  }

  const PAD_LEFT = 1.55;
  const PAD_RIGHT = 1.55;
  const PAD_TOP = 1.68;
  const PAD_BOTTOM = 1.55;
  const vbX = plan.bounds.minX - PAD_LEFT;
  const vbY = plan.bounds.minY - PAD_TOP;
  const vbW = plan.bounds.width + PAD_LEFT + PAD_RIGHT;
  const vbH = plan.bounds.height + PAD_TOP + PAD_BOTTOM;

  const snapTargets = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    const xs = new Set<number>();
    const ys = new Set<number>();
    for (const w of plan.walls) {
      pts.push({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
      xs.add(round2(w.x1));
      xs.add(round2(w.x2));
      ys.add(round2(w.y1));
      ys.add(round2(w.y2));
    }
    for (const d of plan.doors) {
      if (d.orientation === 'v') {
        pts.push({ x: d.pos, y: d.start }, { x: d.pos, y: d.end });
      } else {
        pts.push({ x: d.start, y: d.pos }, { x: d.end, y: d.pos });
      }
    }
    if (plan.snackDivider) {
      pts.push(
        { x: plan.snackDivider.x1, y: plan.snackDivider.y1 },
        { x: plan.snackDivider.x2, y: plan.snackDivider.y2 }
      );
      ys.add(round2(plan.snackDivider.y1));
      ys.add(round2(plan.snackDivider.y2));
    }
    return { pts, xs: Array.from(xs), ys: Array.from(ys) };
  }, [plan.doors, plan.snackDivider, plan.walls]);

  function clientToSvgPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }

  function snapSvgPoint(raw: { x: number; y: number }): { x: number; y: number; snapped: boolean } {
    // Magnetic snap to wall/door endpoints within 0.24 m
    let bestPt: { x: number; y: number } | null = null;
    let bestDist = 0.24;
    for (const p of snapTargets.pts) {
      const d = Math.hypot(p.x - raw.x, p.y - raw.y);
      if (d < bestDist) {
        bestDist = d;
        bestPt = p;
      }
    }
    if (bestPt) {
      return { x: round2(bestPt.x), y: round2(bestPt.y), snapped: true };
    }
    // Snap X and Y to nearby wall line within 0.14 m, else 0.01 m (1 cm) metric grid
    let sx = snapMetric(raw.x, 0.01);
    let sy = snapMetric(raw.y, 0.01);
    let snappedLine = false;
    for (const gx of snapTargets.xs) {
      if (Math.abs(gx - raw.x) < 0.12) {
        sx = gx;
        snappedLine = true;
        break;
      }
    }
    for (const gy of snapTargets.ys) {
      if (Math.abs(gy - raw.y) < 0.12) {
        sy = gy;
        snappedLine = true;
        break;
      }
    }
    return { x: round2(sx), y: round2(sy), snapped: snappedLine };
  }

  function snapAxis(val: number, candidates: number[]): number {
    for (const c of candidates) {
      if (Math.abs(c - val) < 0.11) return round2(c);
    }
    return round2(snapMetric(val, 0.01));
  }

  const clampZoom = (val: number) => Math.min(12, Math.max(0.7, Math.round(val * 100) / 100));

  function handleResetView() {
    triggerHaptic('selection');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button, input, label')) return;
    if (polyDragRef.current || furnitureDragRef.current || multiDragRef.current) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const lp = longPressRef.current;
    if (lp && lp.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - lp.startX, e.clientY - lp.startY) > 8) {
        clearWallLongPress();
      }
    }

    // Handle multi-selection group drag first
    const mDrag = multiDragRef.current;
    if (mDrag && mDrag.pointerId === e.pointerId) {
      const svgPt = clientToSvgPoint(e.clientX, e.clientY);
      if (!svgPt) return;
      let dx = snapMetric(svgPt.x - mDrag.startSvg.x, 0.001);
      let dy = snapMetric(svgPt.y - mDrag.startSvg.y, 0.001);
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      if (Math.hypot(dx, dy) > 0.002) mDrag.moved = true;
      const blockedBy =
        !allowEditLocked && validateMoveMultiSelection
          ? validateMoveMultiSelection(dx, dy)
          : [];
      setMultiDragPreview({
        dx,
        dy,
        blockedBy: blockedBy.length > 0 ? blockedBy : undefined,
      });
      return;
    }

    // Handle furniture drag or rotation next
    const fDrag = furnitureDragRef.current;
    if (fDrag && fDrag.pointerId === e.pointerId) {
      const svgPt = clientToSvgPoint(e.clientX, e.clientY);
      if (!svgPt) return;

      if (fDrag.kind === 'move') {
        const dx = svgPt.x - fDrag.startSvg.x;
        const dy = svgPt.y - fDrag.startSvg.y;
        if (Math.hypot(dx, dy) > 0.015) fDrag.moved = true;
        const nextX = round2(snapMetric(fDrag.origX + dx, 0.01));
        const nextY = round2(snapMetric(fDrag.origY + dy, 0.01));
        setFurnitureDragPreview({
          id: fDrag.furnitureId,
          x: nextX,
          y: nextY,
          rotationDeg: fDrag.rotationDeg,
        });
        return;
      }

      // Rotate around center (0° points toward +y / south)
      const rawDeg = (Math.atan2(-(svgPt.x - fDrag.cx), svgPt.y - fDrag.cy) * 180) / Math.PI;
      let snappedDeg = normalizeFurnitureRotationDeg(Math.round(rawDeg / 5) * 5);
      for (const cardinal of [0, 90, 180, 270, 360]) {
        if (Math.abs(((rawDeg % 360) + 360) % 360 - cardinal) < 4) {
          snappedDeg = cardinal === 360 ? 0 : cardinal;
          break;
        }
      }
      if (Math.abs(snappedDeg - fDrag.origRotDeg) >= 1) {
        fDrag.moved = true;
      }
      setFurnitureDragPreview({
        id: fDrag.furnitureId,
        x: fDrag.x,
        y: fDrag.y,
        rotationDeg: snappedDeg,
      });
      return;
    }

    // Handle single-segment edge or corner vertex drag first
    const pDrag = polyDragRef.current;
    if (pDrag && pDrag.pointerId === e.pointerId) {
      const svgPt = clientToSvgPoint(e.clientX, e.clientY);
      if (!svgPt) return;

      if (pDrag.kind === 'edge') {
        const dx = svgPt.x - pDrag.startSvg.x;
        const dy = svgPt.y - pDrag.startSvg.y;
        const rawDelta = dx * pDrag.nx + dy * pDrag.ny;
        if (Math.abs(rawDelta) > 0.002) pDrag.moved = true;

        const origEdgeStart = pDrag.origPolygon[pDrag.edgeIndex];
        let snappedDelta = snapMetric(rawDelta, 0.001);

        // Snap axis-aligned edges against nearby walls/corners
        if (Math.abs(pDrag.nx) > 0.99) {
          const targetX = origEdgeStart.x + pDrag.nx * rawDelta;
          let snappedX = snapMetric(targetX, 0.001);
          for (const c of snapTargets.xs) {
            if (Math.abs(c - targetX) < 0.08) {
              snappedX = Math.round(c * 1000) / 1000;
              break;
            }
          }
          snappedDelta = Math.round((snappedX - origEdgeStart.x) * pDrag.nx * 1000) / 1000;
        } else if (Math.abs(pDrag.ny) > 0.99) {
          const targetY = origEdgeStart.y + pDrag.ny * rawDelta;
          let snappedY = snapMetric(targetY, 0.001);
          for (const c of snapTargets.ys) {
            if (Math.abs(c - targetY) < 0.08) {
              snappedY = Math.round(c * 1000) / 1000;
              break;
            }
          }
          snappedDelta = Math.round((snappedY - origEdgeStart.y) * pDrag.ny * 1000) / 1000;
        }

        const nextPoly = offsetPolygonEdge(pDrag.origPolygon, pDrag.edgeIndex, snappedDelta);
        const blockedBy =
          !allowEditLocked && validateRoomPolygonChange
            ? validateRoomPolygonChange(pDrag.roomId, nextPoly)
            : [];
        setPolyDragPreview({
          roomId: pDrag.roomId,
          polygon: nextPoly,
          deltaMeters: snappedDelta,
          blockedBy: blockedBy.length > 0 ? blockedBy : undefined,
        });
        return;
      }

      // Corner vertex drag: snap to nearby wall lines and adjacent polygon vertices (keeps orthogonal walls easy!)
      pDrag.moved = true;
      const n = pDrag.origPolygon.length;
      const prevPt = pDrag.origPolygon[(pDrag.vertexIndex - 1 + n) % n];
      const nextPt = pDrag.origPolygon[(pDrag.vertexIndex + 1) % n];
      const candidateXs = [...snapTargets.xs, prevPt.x, nextPt.x];
      const candidateYs = [...snapTargets.ys, prevPt.y, nextPt.y];
      const snappedPt = {
        x: snapAxis(svgPt.x, candidateXs),
        y: snapAxis(svgPt.y, candidateYs),
      };
      const nextPoly = movePolygonVertex(pDrag.origPolygon, pDrag.vertexIndex, snappedPt);
      const blockedBy =
        !allowEditLocked && validateRoomPolygonChange
          ? validateRoomPolygonChange(pDrag.roomId, nextPoly)
          : [];
      setPolyDragPreview({
        roomId: pDrag.roomId,
        polygon: nextPoly,
        blockedBy: blockedBy.length > 0 ? blockedBy : undefined,
      });
      return;
    }

    if (toolMode === 'measure') {
      const rawPt = clientToSvgPoint(e.clientX, e.clientY);
      if (rawPt) {
        const snapped = snapSvgPoint(rawPt);
        setHoverSvgPt(snapped);
      }
    }

    const d = dragRef.current;
    if (!d || !d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) {
      d.moved = true;
    }
    if (d.moved) {
      setPan({ x: d.origPanX + dx, y: d.origPanY + dy });
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    clearWallLongPress();
    const mDrag = multiDragRef.current;
    if (mDrag && mDrag.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (
        e.type !== 'pointercancel' &&
        mDrag.moved &&
        multiDragPreview &&
        onMoveMultiSelection &&
        !(multiDragPreview.blockedBy && multiDragPreview.blockedBy.length > 0) &&
        (Math.abs(multiDragPreview.dx) >= 0.0005 || Math.abs(multiDragPreview.dy) >= 0.0005)
      ) {
        onMoveMultiSelection(multiDragPreview.dx, multiDragPreview.dy);
      }
      multiDragRef.current = null;
      setMultiDragPreview(null);
      return;
    }

    const fDrag = furnitureDragRef.current;
    if (fDrag && fDrag.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (
        e.type !== 'pointercancel' &&
        fDrag.moved &&
        furnitureDragPreview &&
        onUpdateFurniture
      ) {
        triggerHaptic('success');
        if (fDrag.kind === 'move') {
          onUpdateFurniture(fDrag.furnitureId, {
            x: furnitureDragPreview.x,
            y: furnitureDragPreview.y,
          });
        } else {
          onUpdateFurniture(fDrag.furnitureId, {
            rotationDeg: furnitureDragPreview.rotationDeg,
          });
        }
      }
      furnitureDragRef.current = null;
      setFurnitureDragPreview(null);
      return;
    }

    const pDrag = polyDragRef.current;
    if (pDrag && pDrag.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (
        pDrag.moved &&
        polyDragPreview &&
        onUpdateRoomPolygon &&
        !(polyDragPreview.blockedBy && polyDragPreview.blockedBy.length > 0)
      ) {
        onUpdateRoomPolygon(pDrag.roomId, polyDragPreview.polygon);
      }
      polyDragRef.current = null;
      setPolyDragPreview(null);
      return;
    }

    const d = dragRef.current;
    if (d && d.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        dragRef.current = null;
      }, 0);
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((prev) => clampZoom(prev * factor));
  }

  function handleSvgClick(e: React.MouseEvent<SVGSVGElement>) {
    if (dragRef.current?.moved) return;

    if (toolMode === 'measure') {
      const rawPt = clientToSvgPoint(e.clientX, e.clientY);
      if (!rawPt) return;
      const snapped = snapSvgPoint(rawPt);
      triggerHaptic('selection');
      if (!measureA || (measureA && measureB)) {
        setMeasureA({ x: snapped.x, y: snapped.y });
        setMeasureB(null);
        setSegmentLabelDraft('');
      } else {
        setMeasureB({ x: snapped.x, y: snapped.y });
      }
      return;
    }

    if (e.target === e.currentTarget) {
      onSelectWall(null);
      onSelectDoor?.(null);
      onSelectFurniture?.(null);
      onSelectCustomSegment?.(null);
      onSelectRoom(null);
    }
  }

  const pianoKeys = useMemo(() => Array.from({ length: 14 }, (_, i) => i), []);

  const activeMeasureEnd = measureB || (measureA && hoverSvgPt ? { x: hoverSvgPt.x, y: hoverSvgPt.y } : null);
  const measureDx = measureA && activeMeasureEnd ? round2(activeMeasureEnd.x - measureA.x) : 0;
  const measureDy = measureA && activeMeasureEnd ? round2(activeMeasureEnd.y - measureA.y) : 0;
  const measureLen = measureA && activeMeasureEnd ? round2(Math.hypot(measureDx, measureDy)) : 0;

  const selectedRoomObj = useMemo(
    () => plan.rooms.find((r) => r.id === selectedRoomId) || null,
    [plan.rooms, selectedRoomId]
  );

  const selectedDoorObj = useMemo(
    () => (selectedDoorId ? plan.doors.find((d) => d.id === selectedDoorId) || null : null),
    [plan.doors, selectedDoorId]
  );

  const multiWallIdSet = useMemo(
    () => new Set(multiSelection.filter((m) => m.kind === 'wall').map((m) => m.id)),
    [multiSelection]
  );
  const multiDoorIdSet = useMemo(
    () => new Set(multiSelection.filter((m) => m.kind === 'door').map((m) => m.id)),
    [multiSelection]
  );
  const multiSelectionCentroid = useMemo(() => {
    if (multiSelection.length === 0) return null;
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (const item of multiSelection) {
      if (item.kind === 'wall') {
        const w = plan.walls.find((x) => x.id === item.id);
        if (w) {
          sumX += w.midX;
          sumY += w.midY;
          count++;
        }
      } else if (item.kind === 'door') {
        const d = plan.doors.find((x) => x.id === item.id);
        if (d) {
          const midSpan = (d.start + d.end) / 2;
          sumX += d.orientation === 'h' ? midSpan : d.pos;
          sumY += d.orientation === 'v' ? midSpan : d.pos;
          count++;
        }
      } else if (item.kind === 'edge') {
        const ob = (plan.openBoundaries || []).find(
          (x) =>
            x.id === item.id ||
            (item.roomId &&
              item.edgeIndex !== undefined &&
              x.roomIds.includes(item.roomId) &&
              x.polygonEdgeIndex === item.edgeIndex)
        );
        if (ob) {
          sumX += ob.midX;
          sumY += ob.midY;
          count++;
        } else if (item.roomId && item.edgeIndex !== undefined) {
          const rm = plan.rooms.find((r) => r.id === item.roomId);
          if (rm && rm.polygon[item.edgeIndex]) {
            const a = rm.polygon[item.edgeIndex];
            const b = rm.polygon[(item.edgeIndex + 1) % rm.polygon.length];
            sumX += (a.x + b.x) / 2;
            sumY += (a.y + b.y) / 2;
            count++;
          }
        }
      }
    }
    return count > 0 ? { x: sumX / count, y: sumY / count } : null;
  }, [multiSelection, plan.doors, plan.openBoundaries, plan.rooms, plan.walls]);

  // Dimension label placement: show all selected room segments (walls, openBoundaries) + terrace parapets + main walls >= 0.85 m
  const dimensionWalls = useMemo(() => {
    const openMeas = (plan.openBoundaries || []).filter(
      (ob) => selectedRoomId && ob.roomIds.includes(selectedRoomId) && ob.length >= 0.015
    );
    if (!showMeasurements) {
      const selWalls = plan.walls.filter(
        (w) =>
          w.id === selectedWallId ||
          multiWallIdSet.has(w.id) ||
          (selectedRoomId &&
            w.roomIds.includes(selectedRoomId) &&
            getWallVisibleLengthM(w, selectedRoomId) >= 0.015)
      );
      return [...selWalls, ...openMeas];
    }
    const baseWalls = plan.walls.filter((w) => {
      if (w.id === selectedWallId || multiWallIdSet.has(w.id)) return true;
      if (w.kind === 'parapet') return w.length >= 0.15;
      if (selectedRoomId && w.roomIds.includes(selectedRoomId)) {
        return getWallVisibleLengthM(w, selectedRoomId) >= 0.015;
      }
      if (selectedDoorObj) {
        const sameLine =
          w.orientation === selectedDoorObj.orientation &&
          Math.abs(
            (w.orientation === 'v' ? w.x1 : w.y1) - selectedDoorObj.pos
          ) < 0.12;
        if (sameLine) {
          const wMin = w.orientation === 'v' ? Math.min(w.y1, w.y2) : Math.min(w.x1, w.x2);
          const wMax = w.orientation === 'v' ? Math.max(w.y1, w.y2) : Math.max(w.x1, w.x2);
          if (Math.abs(wMax - selectedDoorObj.start) < 0.15 || Math.abs(wMin - selectedDoorObj.end) < 0.15) {
            return w.length >= 0.02;
          }
        }
      }
      return w.length >= 0.85;
    });
    return [...baseWalls, ...openMeas];
  }, [multiWallIdSet, plan.openBoundaries, plan.walls, selectedDoorObj, selectedRoomId, selectedWallId, showMeasurements]);

  const hitScale = zoom > 2.2 ? Math.max(0.35, 2.2 / zoom) : 1;

  const wallCornerCaps = useMemo(() => {
    const hWalls: { wall: (typeof plan.walls)[number]; thick: number; pts: { x: number; y: number }[] }[] = [];
    const vWalls: { wall: (typeof plan.walls)[number]; thick: number; pts: { x: number; y: number }[] }[] = [];
    for (const w of plan.walls) {
      if (w.kind === 'parapet') continue;
      const isH = Math.abs(w.y1 - w.y2) < 0.015;
      const isV = Math.abs(w.x1 - w.x2) < 0.015;
      if (!isH && !isV) continue;
      const thick = getWallThicknessM(w, plan);
      const entry = {
        wall: w,
        thick,
        pts: [
          { x: w.x1, y: w.y1 },
          { x: w.x2, y: w.y2 },
        ],
      };
      if (isH) hWalls.push(entry);
      else vWalls.push(entry);
    }

    const baseFill = (w: (typeof plan.walls)[number]) => {
      const isLocked = Boolean(plan.lockedWallIds?.includes(w.id));
      const isAutoSafe = !isLocked && autoSafeWallSet.has(w.id);
      const isAdj = selectedRoomId ? w.roomIds.includes(selectedRoomId) : false;
      if (isLocked) {
        if (isAdj) return isDark ? '#93c5fd' : '#1d4ed8';
        return isDark ? '#e2e8f0' : '#1e293b';
      }
      if (isAutoSafe) {
        return isDark ? '#22c55e' : '#16a34a';
      }
      return isDark ? '#f87171' : '#dc2626';
    };

    const caps: { key: string; x: number; y: number; w: number; h: number; fill: string }[] = [];
    const seen = new Set<string>();
    for (const hw of hWalls) {
      for (const hp of hw.pts) {
        for (const vw of vWalls) {
          for (const vp of vw.pts) {
            if (Math.hypot(hp.x - vp.x, hp.y - vp.y) >= 0.02) continue;
            const cx = (hp.x + vp.x) / 2;
            const cy = (hp.y + vp.y) / 2;
            const key = `${Math.round(cx * 100)}_${Math.round(cy * 100)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const hSel = selectedWallId === hw.wall.id || multiWallIdSet.has(hw.wall.id) || holdingWallId === hw.wall.id;
            const vSel = selectedWallId === vw.wall.id || multiWallIdSet.has(vw.wall.id) || holdingWallId === vw.wall.id;
            const refWall = hSel && !vSel ? vw.wall : !hSel && vSel ? hw.wall : hw.wall.exterior ? hw.wall : vw.wall;
            caps.push({
              key,
              x: cx - vw.thick / 2,
              y: cy - hw.thick / 2,
              w: vw.thick,
              h: hw.thick,
              fill: baseFill(refWall),
            });
          }
        }
      }
    }
    return caps;
  }, [autoSafeWallSet, holdingWallId, isDark, multiWallIdSet, plan.lockedWallIds, plan.walls, selectedRoomId, selectedWallId]);

  return (
    <div className="relative w-full h-full min-h-0 sm:min-h-[520px] flex flex-col overflow-hidden bg-slate-50 dark:bg-[#14171c] select-none">
      {/* Measure Mode HUD Banner */}
      {toolMode === 'measure' && (
        <div className="shrink-0 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-700/40 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2 min-w-0">
            <Ruler className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {!measureA ? (
              <span>Tocca il punto iniziale <strong>A</strong> sulla piantina (aggancio automatico agli spigoli).</span>
            ) : !measureB ? (
              <span>
                Punto A fissato · Muovi e tocca il punto finale <strong>B</strong>
                {measureLen > 0 ? (
                  <>
                    {' '}
                    · <strong className="font-mono">{formatMeters(measureLen)}</strong> ({formatCentimeters(measureLen)})
                  </>
                ) : null}
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-1.5">
                <strong>Segmento: {formatMeters(measureLen)}</strong>
                <span className="text-emerald-700 dark:text-emerald-300">
                  ({formatCentimeters(measureLen)} · ΔX {formatMeters(Math.abs(measureDx))} · ΔY{' '}
                  {formatMeters(Math.abs(measureDy))})
                </span>
              </span>
            )}
          </div>

          {measureA && measureB && !readOnly && onSaveCustomSegment && measureLen >= 0.05 && (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={segmentLabelDraft}
                onChange={(e) => setSegmentLabelDraft(e.target.value)}
                placeholder="Nome misura (es. Piano snack)"
                className="h-7 px-2 rounded-lg border border-emerald-300 dark:border-emerald-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-stone-100 w-44"
              />
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success');
                  onSaveCustomSegment({
                    label: segmentLabelDraft.trim() || `Misura ${plan.customSegments.length + 1}`,
                    x1: measureA.x,
                    y1: measureA.y,
                    x2: measureB.x,
                    y2: measureB.y,
                  });
                  setMeasureA(null);
                  setMeasureB(null);
                  setSegmentLabelDraft('');
                }}
                className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Salva misura</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMeasureA(null);
                  setMeasureB(null);
                  setSegmentLabelDraft('');
                }}
                aria-label="Nuova misura"
                className="h-7 w-7 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-stone-300 inline-flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {measureA && !measureB && (
            <button
              type="button"
              onClick={() => setMeasureA(null)}
              className="h-7 px-2 rounded-lg bg-white/80 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-stone-200"
            >
              Annulla A
            </button>
          )}
        </div>
      )}

      {toolMode === 'edit_room' && selectedRoomObj && (
        <div className="shrink-0 px-3 py-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-700/40 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2">
            <PencilRuler className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Modifica <strong>{selectedRoomObj.name}</strong>: tocca un singolo segmento per ridimensionarlo/dividerlo oppure trascina una maniglia (5 cm).
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onChangeToolMode('select');
            }}
            className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Fine</span>
          </button>
        </div>
      )}

      {/* 2D Interactive Canvas */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`relative flex-1 min-h-0 overflow-hidden touch-none flex items-center justify-center p-1 sm:p-4 ${
          toolMode === 'measure'
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {(() => {
          const hasUnsafeWalls = plan.walls.some(
            (w) => !plan.lockedWallIds?.includes(w.id) && !autoSafeWallSet.has(w.id)
          );
          const hasDeduced = autoSafeWallSet.size > 0 || autoSafeDoorSet.size > 0;
          if (!hasUnsafeWalls && !hasDeduced) return null;
          return (
            <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-wrap items-center gap-2 rounded-lg bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-white/10 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-stone-200 shadow-xs">
              {hasUnsafeWalls && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600 dark:bg-red-400 inline-block" />
                  <span>Non sicure</span>
                </span>
              )}
              {hasDeduced && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-green-600 dark:bg-green-400 inline-block" />
                  <span>Dedotte</span>
                </span>
              )}
            </div>
          );
        })()}

        {(polyDragPreview?.blockedBy?.length || multiDragPreview?.blockedBy?.length) ? (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 rounded-lg bg-rose-600 text-white px-2.5 py-1 text-[11px] font-semibold shadow-sm max-w-[90%] truncate">
            Bloccato da misura sicura: {(multiDragPreview?.blockedBy || polyDragPreview?.blockedBy || []).join(', ')}
          </div>
        ) : null}

        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-75 ease-out will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            className="w-full h-full max-h-full max-w-full drop-shadow-sm [-webkit-touch-callout:none]"
            role="img"
            aria-label="Planimetria 2D interattiva della casa con misure e terrazze"
            onContextMenu={(e) => e.preventDefault()}
            onClick={handleSvgClick}
          >
            <defs>
              <pattern
                id="rug-checker-pattern"
                width="0.22"
                height="0.22"
                patternUnits="userSpaceOnUse"
              >
                <rect width="0.22" height="0.22" fill={isDark ? '#3b4280' : '#8b9af5'} fillOpacity="0.32" />
                <rect width="0.11" height="0.11" fill={isDark ? '#6474d9' : '#4f46e5'} fillOpacity="0.26" />
                <rect x="0.11" y="0.11" width="0.11" height="0.11" fill={isDark ? '#6474d9' : '#4f46e5'} fillOpacity="0.26" />
              </pattern>

              <pattern
                id="terrace-tile-pattern"
                width="0.6"
                height="0.6"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 0.6 0 L 0 0 0 0.6"
                  fill="none"
                  stroke={isDark ? '#fbbf24' : '#92400e'}
                  strokeOpacity={isDark ? '0.2' : '0.18'}
                  strokeWidth="0.025"
                />
              </pattern>

              <pattern
                id="nogo-hatch-pattern"
                width="0.28"
                height="0.28"
                patternTransform="rotate(40)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="0.28" height="0.28" fill="#ef4444" fillOpacity="0.14" />
                <line x1="0" y1="0" x2="0" y2="0.28" stroke="#ef4444" strokeWidth="0.065" strokeOpacity="0.72" />
              </pattern>

              <pattern
                id="blueprint-grid-pattern"
                width="1"
                height="1"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 1 0 L 0 0 0 1"
                  fill="none"
                  stroke={isDark ? '#ffffff' : '#0f172a'}
                  strokeOpacity={isDark ? '0.05' : '0.045'}
                  strokeWidth="0.02"
                />
              </pattern>
            </defs>

            {/* Subtle 1-meter architectural grid */}
            <rect
              x={vbX}
              y={vbY}
              width={vbW}
              height={vbH}
              fill="url(#blueprint-grid-pattern)"
              pointerEvents="none"
            />

            {/* Room Floor Polygons */}
            {plan.rooms.map((room) => {
              const isSelected = selectedRoomId === room.id;
              const baseFill = isDark ? room.fill2dDark : room.fill2d;
              const fill = isSelected
                ? isDark
                  ? SELECTED_ROOM_HIGHLIGHT.fillDark
                  : SELECTED_ROOM_HIGHLIGHT.fillLight
                : baseFill;
              const fillOpacity = isSelected
                ? isDark
                  ? 0.65
                  : 0.78
                : isDark
                  ? 0.36
                  : 0.78;
              const selectedStroke = isDark
                ? SELECTED_ROOM_HIGHLIGHT.strokeDark
                : SELECTED_ROOM_HIGHLIGHT.strokeLight;

              const activePolygon =
                polyDragPreview && polyDragPreview.roomId === room.id
                  ? polyDragPreview.polygon
                  : room.polygon;
              const polyAttr = activePolygon.map((p) => `${p.x},${p.y}`).join(' ');
              const useClippedRects =
                room.id === 'soggiorno' &&
                room.isOrthogonal &&
                !(polyDragPreview && polyDragPreview.roomId === room.id);

              return (
                <g
                  key={room.id}
                  className={toolMode === 'measure' ? 'cursor-crosshair' : 'cursor-pointer transition-opacity'}
                  onClick={(e) => {
                    if (toolMode === 'measure') return;
                    if (suppressNextClickRef.current) {
                      suppressNextClickRef.current = false;
                      e.stopPropagation();
                      return;
                    }
                    e.stopPropagation();
                    if (dragRef.current?.moved) return;
                    triggerHaptic('selection');
                    onSelectWall(null);
                    onSelectCustomSegment?.(null);
                    onSelectRoom(isSelected && toolMode === 'select' ? null : room.id);
                  }}
                >
                  {useClippedRects ? (
                    room.clippedRects.map((rect, idx) => (
                      <rect
                        key={`${room.id}-r-${idx}`}
                        x={rect.x}
                        y={rect.y}
                        width={rect.w}
                        height={rect.h}
                        fill={fill}
                        fillOpacity={fillOpacity}
                      />
                    ))
                  ) : (
                    <>
                      <polygon
                        points={polyAttr}
                        fill={fill}
                        fillOpacity={fillOpacity}
                      />
                      {room.isOutdoor && (
                        <polygon
                          points={polyAttr}
                          fill="url(#terrace-tile-pattern)"
                          pointerEvents="none"
                        />
                      )}
                    </>
                  )}
                  {isSelected && (
                    <polygon
                      points={polyAttr}
                      fill="none"
                      stroke={selectedStroke}
                      strokeWidth={0.11}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}

            {/* Living Room Checkered Rug */}
            {showFurniture && (
              <rect
                x={FLOORPLAN_RUG.x}
                y={FLOORPLAN_RUG.y}
                width={FLOORPLAN_RUG.w}
                height={FLOORPLAN_RUG.h}
                rx={0.08}
                fill="url(#rug-checker-pattern)"
                stroke={isDark ? '#818cf8' : '#4338ca'}
                strokeOpacity={0.35}
                strokeWidth={0.025}
                pointerEvents="none"
              />
            )}

            {/* Furniture Vectors (Draggable & Rotatable when showFurniture is active) */}
            {showFurniture &&
              plan.furniture.map((baseItem) => {
                const live =
                  furnitureDragPreview && furnitureDragPreview.id === baseItem.id
                    ? furnitureDragPreview
                    : null;
                const item = live
                  ? { ...baseItem, x: live.x, y: live.y, rotationDeg: live.rotationDeg }
                  : baseItem;
                const rotDeg = normalizeFurnitureRotationDeg(item.rotationDeg ?? 0);
                const cx = item.x + item.w / 2;
                const cy = item.y + item.h / 2;
                const isFurnitureSelected = selectedFurnitureId === item.id;
                const canInteractiveFurn = toolMode !== 'measure';
                const canDragFurn =
                  canInteractiveFurn &&
                  !readOnly &&
                  canQuickEditSegments &&
                  Boolean(onUpdateFurniture);

                const furnFill = item.color || (isDark ? '#e2e8f0' : '#ffffff');
                const furnStroke = isFurnitureSelected
                  ? '#0ea5e9'
                  : isDark
                    ? '#64748b'
                    : '#475569';
                const furnMuted = isDark ? '#cbd5e1' : '#e2e8f0';

                const renderVector = () => {
                  switch (item.kind) {
                    case 'desk': {
                      const deskFill = item.color || '#18181b';
                      const deskBorder = isFurnitureSelected
                        ? '#38bdf8'
                        : isDark
                          ? '#94a3b8'
                          : '#09090b';
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.04}
                            fill={deskFill}
                            fillOpacity={0.94}
                            stroke={deskBorder}
                            strokeWidth={isFurnitureSelected ? 0.045 : 0.032}
                          />
                          {/* Inner desk mat & back cable grommet for clear front/back orientation */}
                          <rect
                            x={item.x + item.w * 0.16}
                            y={item.y + item.h * 0.24}
                            width={item.w * 0.68}
                            height={item.h * 0.62}
                            rx={0.03}
                            fill="#ffffff"
                            fillOpacity={0.07}
                            stroke="#94a3b8"
                            strokeOpacity={0.35}
                            strokeWidth={0.014}
                          />
                          <circle
                            cx={item.x + item.w * 0.5}
                            cy={item.y + 0.08}
                            r={0.032}
                            fill="#64748b"
                            fillOpacity={0.75}
                          />
                        </>
                      );
                    }

                    case 'double_bed': {
                      const bedFrameColor = item.color || (isDark ? '#d4cbc0' : '#dfd7cc');
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.14}
                            fill={bedFrameColor}
                            fillOpacity={0.78}
                            stroke={furnStroke}
                            strokeWidth={0.035}
                          />
                          <rect
                            x={item.x + 0.09}
                            y={item.y + 0.09}
                            width={Math.max(0.2, item.w - 0.24)}
                            height={Math.max(0.2, item.h - 0.18)}
                            rx={0.05}
                            fill={isDark ? '#f8fafc' : '#ffffff'}
                            fillOpacity={0.86}
                            stroke={furnStroke}
                            strokeOpacity={0.45}
                            strokeWidth={0.018}
                          />
                          <rect
                            x={item.x + item.w - 0.17}
                            y={item.y + 0.03}
                            width={0.14}
                            height={item.h - 0.06}
                            rx={0.06}
                            fill={bedFrameColor}
                            stroke={furnStroke}
                            strokeWidth={0.028}
                          />
                          <rect
                            x={item.x + item.w - 0.62}
                            y={item.y + 0.18}
                            width={0.38}
                            height={Math.max(0.2, item.h * 0.34)}
                            rx={0.08}
                            fill={furnFill}
                            stroke={furnStroke}
                            strokeWidth={0.022}
                          />
                          <rect
                            x={item.x + item.w - 0.62}
                            y={item.y + item.h - 0.18 - Math.max(0.2, item.h * 0.34)}
                            width={0.38}
                            height={Math.max(0.2, item.h * 0.34)}
                            rx={0.08}
                            fill={furnFill}
                            stroke={furnStroke}
                            strokeWidth={0.022}
                          />
                          <line
                            x1={item.x + item.w - 0.78}
                            y1={item.y + 0.1}
                            x2={item.x + item.w - 0.78}
                            y2={item.y + item.h - 0.1}
                            stroke={furnStroke}
                            strokeWidth={0.02}
                            strokeOpacity={0.55}
                          />
                        </>
                      );
                    }

                    case 'nightstand': {
                      const nsColor = item.color || (isDark ? '#c2bcb4' : '#d6d0c8');
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.03}
                            fill={nsColor}
                            fillOpacity={0.92}
                            stroke={furnStroke}
                            strokeWidth={0.028}
                          />
                          <rect
                            x={item.x + 0.035}
                            y={item.y + 0.035}
                            width={Math.max(0.08, item.w - 0.07)}
                            height={Math.max(0.08, item.h - 0.07)}
                            rx={0.015}
                            fill="#6e6963"
                            fillOpacity={0.36}
                            stroke={furnStroke}
                            strokeOpacity={0.45}
                            strokeWidth={0.014}
                          />
                        </>
                      );
                    }

                    case 'sofa_l':
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={0.92}
                            height={item.h - 0.88}
                            rx={0.1}
                            fill={furnFill}
                            fillOpacity={0.62}
                            stroke={furnStroke}
                            strokeWidth={0.035}
                          />
                          <rect
                            x={item.x}
                            y={item.y + item.h - 0.92}
                            width={item.w}
                            height={0.92}
                            rx={0.1}
                            fill={furnFill}
                            fillOpacity={0.68}
                            stroke={furnStroke}
                            strokeWidth={0.035}
                          />
                          <rect
                            x={item.x + 0.04}
                            y={item.y + item.h - 0.24}
                            width={item.w - 0.08}
                            height={0.2}
                            rx={0.05}
                            fill={furnMuted}
                            fillOpacity={0.55}
                            stroke={furnStroke}
                            strokeWidth={0.02}
                          />
                          <rect
                            x={item.x + 0.04}
                            y={item.y + 0.04}
                            width={0.2}
                            height={item.h - 0.12}
                            rx={0.05}
                            fill={furnMuted}
                            fillOpacity={0.55}
                            stroke={furnStroke}
                            strokeWidth={0.02}
                          />
                        </>
                      );

                    case 'sofa_2':
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.08}
                            fill={furnFill}
                            fillOpacity={0.62}
                            stroke={furnStroke}
                            strokeWidth={0.032}
                          />
                          <line
                            x1={item.x + item.w / 2}
                            y1={item.y + 0.06}
                            x2={item.x + item.w / 2}
                            y2={item.y + item.h - 0.18}
                            stroke={furnStroke}
                            strokeWidth={0.02}
                            strokeOpacity={0.5}
                          />
                          <rect
                            x={item.x + 0.06}
                            y={item.y + item.h - 0.2}
                            width={item.w - 0.12}
                            height={0.16}
                            rx={0.04}
                            fill={furnMuted}
                            stroke={furnStroke}
                            strokeWidth={0.02}
                          />
                        </>
                      );

                    case 'piano':
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.06}
                            fill={furnFill}
                            fillOpacity={0.88}
                            stroke={furnStroke}
                            strokeWidth={0.035}
                          />
                          <rect
                            x={item.x + 0.08}
                            y={item.y + 0.08}
                            width={item.w - 0.16}
                            height={item.h * 0.44}
                            rx={0.02}
                            fill="#1e293b"
                            fillOpacity={0.12}
                          />
                          {pianoKeys.map((kIdx) => {
                            const kw = (item.w - 0.2) / pianoKeys.length;
                            const kx = item.x + 0.1 + kIdx * kw;
                            const hasSharp = kIdx % 7 !== 2 && kIdx % 7 !== 6 && kIdx < pianoKeys.length - 1;
                            return (
                              <g key={kIdx}>
                                <rect
                                  x={kx}
                                  y={item.y + 0.08}
                                  width={kw}
                                  height={item.h - 0.16}
                                  fill="#ffffff"
                                  stroke="#334155"
                                  strokeWidth={0.015}
                                />
                                {hasSharp && (
                                  <rect
                                    x={kx + kw * 0.65}
                                    y={item.y + 0.08}
                                    width={kw * 0.62}
                                    height={(item.h - 0.16) * 0.58}
                                    fill="#0f172a"
                                  />
                                )}
                              </g>
                            );
                          })}
                        </>
                      );

                    case 'desk_lamp':
                      return (
                        <>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            rx={0.06}
                            fill={furnFill}
                            fillOpacity={0.62}
                            stroke={furnStroke}
                            strokeWidth={0.03}
                          />
                          <circle
                            cx={item.x + 0.28}
                            cy={item.y + item.h * 0.48}
                            r={0.14}
                            fill="#fef3c7"
                            stroke={furnStroke}
                            strokeWidth={0.024}
                          />
                        </>
                      );

                    case 'toilet':
                      return (
                        <>
                          <rect
                            x={item.x + item.w - 0.24}
                            y={item.y + 0.04}
                            width={0.22}
                            height={item.h - 0.08}
                            rx={0.04}
                            fill={furnFill}
                            fillOpacity={0.8}
                            stroke={furnStroke}
                            strokeWidth={0.028}
                          />
                          <ellipse
                            cx={item.x + item.w * 0.38}
                            cy={item.y + item.h / 2}
                            rx={item.w * 0.32}
                            ry={item.h * 0.42}
                            fill={furnFill}
                            fillOpacity={0.8}
                            stroke={furnStroke}
                            strokeWidth={0.028}
                          />
                        </>
                      );

                    default:
                      return (
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          rx={0.06}
                          fill={furnFill}
                          fillOpacity={item.color ? 0.85 : 0.55}
                          stroke={furnStroke}
                          strokeWidth={0.028}
                        />
                      );
                  }
                };

                return (
                  <g
                    key={item.id}
                    transform={rotDeg !== 0 ? `rotate(${rotDeg} ${cx} ${cy})` : undefined}
                    opacity={live ? 0.88 : 0.95}
                    pointerEvents={canInteractiveFurn ? 'auto' : 'none'}
                    style={
                      canDragFurn
                        ? { cursor: live ? 'grabbing' : 'grab' }
                        : canInteractiveFurn
                          ? { cursor: 'pointer' }
                          : undefined
                    }
                    onPointerDown={(e) => {
                      if (!canInteractiveFurn) return;
                      if (e.pointerType === 'mouse' && e.button !== 0) return;
                      e.stopPropagation();
                      triggerHaptic('selection');
                      onSelectFurniture?.(item.id);
                      if (!canDragFurn) return;
                      const svgPt = clientToSvgPoint(e.clientX, e.clientY);
                      if (!svgPt) return;
                      viewportRef.current?.setPointerCapture?.(e.pointerId);
                      furnitureDragRef.current = {
                        kind: 'move',
                        pointerId: e.pointerId,
                        furnitureId: item.id,
                        startSvg: svgPt,
                        origX: item.x,
                        origY: item.y,
                        w: item.w,
                        h: item.h,
                        rotationDeg: rotDeg,
                        moved: false,
                      };
                    }}
                  >
                    <title>{`${item.label} (${formatCentimeters(item.w)} × ${formatCentimeters(item.h)})`}</title>
                    {/* Solid transparent hit target so even non-rectangular items grab cleanly */}
                    <rect
                      x={item.x}
                      y={item.y}
                      width={item.w}
                      height={item.h}
                      fill="transparent"
                    />
                    {renderVector()}

                    {item.linkedProductId && !isFurnitureSelected && (
                      <circle
                        cx={item.x + item.w - 0.08}
                        cy={item.y + 0.08}
                        r={0.045}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth={0.018}
                        pointerEvents="none"
                      />
                    )}

                    {isFurnitureSelected && (
                      <g>
                        <rect
                          x={item.x - 0.035}
                          y={item.y - 0.035}
                          width={item.w + 0.07}
                          height={item.h + 0.07}
                          rx={0.07}
                          fill="none"
                          stroke="#0ea5e9"
                          strokeWidth={0.045}
                          strokeDasharray="0.12 0.06"
                          pointerEvents="none"
                        />
                        {canDragFurn && (
                          <g
                            style={{ cursor: 'crosshair' }}
                            onPointerDown={(e) => {
                              if (e.pointerType === 'mouse' && e.button !== 0) return;
                              e.stopPropagation();
                              triggerHaptic('selection');
                              viewportRef.current?.setPointerCapture?.(e.pointerId);
                              furnitureDragRef.current = {
                                kind: 'rotate',
                                pointerId: e.pointerId,
                                furnitureId: item.id,
                                x: item.x,
                                y: item.y,
                                cx,
                                cy,
                                origRotDeg: rotDeg,
                                moved: false,
                              };
                            }}
                          >
                            <line
                              x1={cx}
                              y1={item.y + item.h + 0.035}
                              x2={cx}
                              y2={item.y + item.h + 0.28}
                              stroke="#0ea5e9"
                              strokeWidth={0.032}
                              pointerEvents="none"
                            />
                            <circle
                              cx={cx}
                              cy={item.y + item.h + 0.31}
                              r={0.18}
                              fill="transparent"
                            />
                            <circle
                              cx={cx}
                              cy={item.y + item.h + 0.31}
                              r={0.095}
                              fill="#0ea5e9"
                              stroke="#ffffff"
                              strokeWidth={0.03}
                            />
                          </g>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}

            {/* Piano Snack / Custom Kitchen Boundary Divider */}
            {plan.snackDivider && (
              <g pointerEvents="none">
                <line
                  x1={plan.snackDivider.x1}
                  y1={plan.snackDivider.y1}
                  x2={plan.snackDivider.x2}
                  y2={plan.snackDivider.y2}
                  stroke="#7c3aed"
                  strokeWidth={0.14}
                  strokeLinecap="round"
                  strokeOpacity={0.3}
                />
                <line
                  x1={plan.snackDivider.x1}
                  y1={plan.snackDivider.y1}
                  x2={plan.snackDivider.x2}
                  y2={plan.snackDivider.y2}
                  stroke={isDark ? '#c4b5fd' : '#6d28d9'}
                  strokeWidth={0.055}
                  strokeDasharray="0.16 0.08"
                />
                <text
                  x={(plan.snackDivider.x1 + plan.snackDivider.x2) / 2}
                  y={(plan.snackDivider.y1 + plan.snackDivider.y2) / 2 - 0.22}
                  textAnchor="middle"
                  fontSize={0.22}
                  fontWeight={700}
                  fill={isDark ? '#ddd6fe' : '#5b21b6'}
                  stroke={isDark ? '#0f172a' : '#ffffff'}
                  strokeWidth={0.07}
                  paintOrder="stroke"
                >
                  {plan.snackDivider.label} ({formatMeters(Math.hypot(plan.snackDivider.x2 - plan.snackDivider.x1, plan.snackDivider.y2 - plan.snackDivider.y1))})
                </text>
              </g>
            )}

            {/* Robot No-Go Zones + Charging Dock + Robot Unit (part of Arredi layer) */}
            {showFurniture && (
              <g pointerEvents="none">
                {FLOORPLAN_NO_GO_ZONES.map((zone) => (
                  <rect
                    key={zone.id}
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx={0.04}
                    fill="url(#nogo-hatch-pattern)"
                    stroke="#ef4444"
                    strokeWidth={0.045}
                  />
                ))}

                <rect
                  x={FLOORPLAN_ROBOT_DOCK.x}
                  y={FLOORPLAN_ROBOT_DOCK.y}
                  width={FLOORPLAN_ROBOT_DOCK.w}
                  height={FLOORPLAN_ROBOT_DOCK.h}
                  rx={0.08}
                  fill={isDark ? '#e2e8f0' : '#ffffff'}
                  stroke="#334155"
                  strokeWidth={0.035}
                />
                <rect
                  x={FLOORPLAN_ROBOT_DOCK.x + 0.08}
                  y={FLOORPLAN_ROBOT_DOCK.y + 0.05}
                  width={FLOORPLAN_ROBOT_DOCK.w - 0.16}
                  height={0.11}
                  rx={0.03}
                  fill="#0f172a"
                />

                <circle
                  cx={FLOORPLAN_ROBOT_POSITION.x}
                  cy={FLOORPLAN_ROBOT_POSITION.y}
                  r={FLOORPLAN_ROBOT_POSITION.radius}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={0.035}
                />
                <circle
                  cx={FLOORPLAN_ROBOT_POSITION.x}
                  cy={FLOORPLAN_ROBOT_POSITION.y}
                  r={0.075}
                  fill="#e2e8f0"
                  stroke="#475569"
                  strokeWidth={0.02}
                />
              </g>
            )}

            {/* Door Openings, Vetrate & Windows */}
            {plan.doors.map((door) => {
              const len = door.end - door.start;
              const isDoorSelected = selectedDoorId === door.id || multiDoorIdSet.has(door.id);
              const isDoorOnSelectedRoom = Boolean(
                selectedRoomObj && isDoorOnRoomBoundary(door, selectedRoomObj)
              );
              const isDoorMultiSelected = multiDoorIdSet.has(door.id);
              const isGlazed = Boolean(door.isFrenchDoor || door.isWindow);
              const finishStyle = getDoorDefaultFinishStyle(door);
              const leafThick = getDoorEffectiveLeafThicknessM(
                door,
                plan.defaultDoorLeafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M
              );
              const isDoorLocked = Boolean(door.locked || door.lockedFields?.width);
              const isDoorAutoSafe = !isDoorLocked && autoSafeDoorSet.has(door.id);
              const finishColor =
                finishStyle === 'beige_brown'
                  ? isDark
                    ? '#c2a384'
                    : '#a38568'
                  : finishStyle === 'white_silver'
                    ? isDark
                      ? '#f1f5f9'
                      : '#ffffff'
                    : isDark
                      ? '#94a3b8'
                      : '#334155';
              const strokeColor = isDoorSelected
                ? isDark
                  ? '#38bdf8'
                  : '#0284c7'
                : isDoorAutoSafe
                  ? isDark
                    ? '#22c55e'
                    : '#16a34a'
                  : door.isWindow
                    ? finishStyle === 'beige_brown'
                      ? isDark
                        ? '#c2a384'
                        : '#8b6f54'
                      : isDark
                        ? '#22d3ee'
                        : '#0284c7'
                    : door.isFrenchDoor
                      ? finishStyle === 'beige_brown'
                        ? isDark
                          ? '#c2a384'
                          : '#8b6f54'
                        : isDark
                          ? '#38bdf8'
                          : '#0284c7'
                      : isDark
                        ? '#94a3b8'
                        : '#64748b';
              const leafColor = isDoorSelected
                ? isDark
                  ? '#bae6fd'
                  : '#0369a1'
                : isDoorAutoSafe
                  ? isDark
                    ? '#4ade80'
                    : '#16a34a'
                  : isGlazed
                    ? isDark
                      ? '#7dd3fc'
                      : '#0284c7'
                    : finishStyle === 'white_silver'
                      ? isDark
                        ? '#e2e8f0'
                        : '#475569'
                      : finishColor;
              const wallSillColor =
                isDoorAutoSafe && !isDoorSelected
                  ? isDark
                    ? '#22c55e'
                    : '#16a34a'
                  : isDark
                    ? '#94a3b8'
                    : '#475569';
              const swingSide = door.swingSide ?? -1;
              const isDoubleHinged = Boolean(door.isFrenchDoor && !door.isSliding && !door.isWidePassage && len >= 1.05);
              const doorH = door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1);
              const frameTop = door.frameTopM ?? 0;
              const frameSide = door.frameSideM ?? 0;
              const visualFrameSide =
                door.frameSideM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0);
              const corniceFill = isDoorSelected
                ? isDark
                  ? '#38bdf8'
                  : '#0284c7'
                : isDoorAutoSafe
                  ? isDark
                    ? '#22c55e'
                    : '#16a34a'
                  : finishStyle === 'beige_brown'
                    ? isDark
                      ? '#b08f70'
                      : '#a38568'
                    : finishStyle === 'white_silver'
                      ? isDark
                        ? '#e2e8f0'
                        : '#f8fafc'
                      : isDark
                        ? '#64748b'
                        : '#475569';
              const corniceStroke =
                isDoorAutoSafe && !isDoorSelected
                  ? isDark
                    ? '#16a34a'
                    : '#15803d'
                  : finishStyle === 'beige_brown'
                    ? isDark
                      ? '#785f47'
                      : '#6b533d'
                    : '#64748b';
              const lockPrefix = isDoorLocked ? '🔒 ' : '';
              const doorTextLabel = isDoorSelected && (frameTop > 0 || frameSide > 0)
                ? `${lockPrefix}${formatMeters(len)} · H ${formatMeters(doorH)}${frameTop > 0 ? `+${formatCentimeters(frameTop)}` : ''}`
                : door.isFrenchDoor
                  ? `${lockPrefix}${formatMeters(len)} · H ${formatMeters(doorH)}`
                  : door.isWindow
                    ? `${lockPrefix}${formatMeters(len)} · Fin.`
                    : `${lockPrefix}${formatMeters(len)}`;
              const doorTooltip = `${door.label || describeDoorKind(door)}: L ${formatMeters(len)} (${formatCentimeters(len)}) · H ${formatMeters(doorH)}${!door.isWidePassage && !isGlazed ? ` · Anta ${formatCentimeters(leafThick)}` : ''}${frameTop > 0 ? ` (+${formatCentimeters(frameTop)} cornice = ${formatMeters(doorH + frameTop)})` : ''}${visualFrameSide > 0 ? ` · cornice lati ${formatCentimeters(visualFrameSide)}` : ''}${isDoorLocked ? ' · Misura sicura' : isDoorAutoSafe ? ' · Dedotta sicura' : ''}`;
              const matchedDoorWall = plan.walls.find(
                (w) =>
                  w.kind !== 'parapet' &&
                  w.orientation === door.orientation &&
                  Math.abs((w.orientation === 'v' ? w.x1 : w.y1) - door.pos) < 0.06
              );
              const doorWallThick = matchedDoorWall
                ? getWallThicknessM(matchedDoorWall, plan)
                : door.isWindow || door.isFrenchDoor || door.id === 'd_ingresso'
                  ? plan.exteriorWallThicknessM
                  : plan.interiorWallThicknessM;
              const winSillOffset = Math.max(0.045, doorWallThick / 2 - 0.004);
              const corniceBandThick = doorWallThick + 0.03;
              const corniceHalfThick = corniceBandThick / 2;

              if (door.orientation === 'v') {
                const leafLen = isDoubleHinged ? (len / 2) * 0.84 : len * 0.72;
                const arcTipX = door.pos + swingSide * leafLen * Math.sin(Math.PI / 3);
                const arcTipY = door.start + leafLen * Math.cos(Math.PI / 3);
                const swingSweep = swingSide > 0 ? 0 : 1;

                const arcTipY2 = door.end - leafLen * Math.cos(Math.PI / 3);
                const swingSweep2 = swingSide > 0 ? 1 : 0;

                const isSlideNorth = door.isSliding && door.slideDirection === 'north';
                const vPanelStart = isSlideNorth
                  ? door.start - len * 0.18
                  : door.end - len * 0.5;
                const vPanelEnd = vPanelStart + len * 0.68;
                const vArrowX = door.pos < 0.25 ? door.pos + 0.16 : door.pos - 0.14;
                const vArrowStartY = isSlideNorth ? door.end - 0.12 : door.start + 0.12;
                const vArrowEndY = isSlideNorth ? door.start + 0.08 : door.end - 0.08;
                const vArrowHeadDy = isSlideNorth ? 0.09 : -0.09;

                return (
                  <g key={door.id}>
                    {(isDoorSelected || isDoorAutoSafe) && (
                      <line
                        x1={door.pos}
                        y1={door.start}
                        x2={door.pos}
                        y2={door.end}
                        stroke={
                          isDoorSelected
                            ? isDoorMultiSelected
                              ? '#f59e0b'
                              : '#0ea5e9'
                            : isDark
                              ? '#22c55e'
                              : '#16a34a'
                        }
                        strokeOpacity={isDoorSelected ? 0.38 : 0.28}
                        strokeWidth={isDoorSelected ? 0.3 : 0.26}
                        strokeLinecap="round"
                        pointerEvents="none"
                      />
                    )}
                    <g pointerEvents="none">
                      {door.isWindow ? (
                        <>
                          <line
                            x1={door.pos - winSillOffset}
                            y1={door.start}
                            x2={door.pos - winSillOffset}
                            y2={door.end}
                            stroke={wallSillColor}
                            strokeWidth={0.024}
                          />
                          <line
                            x1={door.pos + winSillOffset}
                            y1={door.start}
                            x2={door.pos + winSillOffset}
                            y2={door.end}
                            stroke={wallSillColor}
                            strokeWidth={0.024}
                          />
                          <line
                            x1={door.pos - 0.028}
                            y1={door.start}
                            x2={door.pos - 0.028}
                            y2={door.end}
                            stroke={strokeColor}
                            strokeWidth={0.036}
                          />
                          <line
                            x1={door.pos + 0.028}
                            y1={door.start}
                            x2={door.pos + 0.028}
                            y2={door.end}
                            stroke={strokeColor}
                            strokeWidth={0.036}
                          />
                        </>
                      ) : door.isFrenchDoor ? (
                        <>
                          <line
                            x1={door.pos - 0.03}
                            y1={door.start}
                            x2={door.pos - 0.03}
                            y2={door.end}
                            stroke={strokeColor}
                            strokeWidth={0.045}
                          />
                          <line
                            x1={door.pos + 0.03}
                            y1={door.start}
                            x2={door.pos + 0.03}
                            y2={door.end}
                            stroke={strokeColor}
                            strokeWidth={0.045}
                          />
                        </>
                      ) : (
                        <line
                          x1={door.pos}
                          y1={door.start}
                          x2={door.pos}
                          y2={door.end}
                          stroke={strokeColor}
                          strokeWidth={0.035}
                          strokeDasharray="0.1 0.08"
                        />
                      )}
                      {visualFrameSide > 0 && (
                        <>
                          <rect
                            x={door.pos - corniceHalfThick}
                            y={door.start - visualFrameSide}
                            width={corniceBandThick}
                            height={visualFrameSide}
                            rx={0.012}
                            fill={corniceFill}
                            stroke={corniceStroke}
                            strokeWidth={0.012}
                            fillOpacity={isDoorSelected ? 0.65 : 0.88}
                          />
                          <rect
                            x={door.pos - corniceHalfThick}
                            y={door.end}
                            width={corniceBandThick}
                            height={visualFrameSide}
                            rx={0.012}
                            fill={corniceFill}
                            stroke={corniceStroke}
                            strokeWidth={0.012}
                            fillOpacity={isDoorSelected ? 0.65 : 0.88}
                          />
                        </>
                      )}
                      {isDoorAutoSafe && (
                        <circle
                          cx={door.pos}
                          cy={door.start + len * 0.14}
                          r={0.06}
                          fill="#16a34a"
                          stroke="#ffffff"
                          strokeWidth={0.02}
                        />
                      )}
                      {door.isSliding && (
                        <>
                          <line
                            x1={door.pos + 0.045}
                            y1={Math.min(vPanelStart, door.start) - 0.08}
                            x2={door.pos + 0.045}
                            y2={Math.max(vPanelEnd, door.end) + 0.08}
                            stroke={leafColor}
                            strokeWidth={0.022}
                            strokeOpacity={0.45}
                          />
                          <line
                            x1={door.pos + 0.045}
                            y1={vPanelStart}
                            x2={door.pos + 0.045}
                            y2={vPanelEnd}
                            stroke={leafColor}
                            strokeWidth={0.058}
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${vArrowX} ${vArrowStartY} L ${vArrowX} ${vArrowEndY} M ${vArrowX - 0.06} ${vArrowEndY + vArrowHeadDy} L ${vArrowX} ${vArrowEndY} L ${vArrowX + 0.06} ${vArrowEndY + vArrowHeadDy}`}
                            fill="none"
                            stroke={leafColor}
                            strokeWidth={0.028}
                            strokeOpacity={0.75}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </>
                      )}
                      {!door.isWidePassage && !door.isSliding && (
                        <>
                          <line
                            x1={door.pos}
                            y1={door.start}
                            x2={arcTipX}
                            y2={arcTipY}
                            stroke={leafColor}
                            strokeWidth={0.04}
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${door.pos} ${door.start + leafLen} A ${leafLen} ${leafLen} 0 0 ${swingSweep} ${arcTipX} ${arcTipY}`}
                            fill="none"
                            stroke={leafColor}
                            strokeWidth={0.024}
                            strokeOpacity={0.55}
                            strokeDasharray="0.06 0.05"
                          />
                          {isDoubleHinged && (
                            <>
                              <line
                                x1={door.pos}
                                y1={door.end}
                                x2={arcTipX}
                                y2={arcTipY2}
                                stroke={leafColor}
                                strokeWidth={0.04}
                                strokeLinecap="round"
                              />
                              <path
                                d={`M ${door.pos} ${door.end - leafLen} A ${leafLen} ${leafLen} 0 0 ${swingSweep2} ${arcTipX} ${arcTipY2}`}
                                fill="none"
                                stroke={leafColor}
                                strokeWidth={0.024}
                                strokeOpacity={0.55}
                                strokeDasharray="0.06 0.05"
                              />
                            </>
                          )}
                        </>
                      )}
                      {(isDoorSelected ||
                        isDoorOnSelectedRoom ||
                        (showMeasurements && (selectedRoomId || isGlazed))) && (
                        <text
                          x={door.pos}
                          y={(door.start + door.end) / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={isDoorSelected ? 0.2 : 0.17}
                          fontWeight={isDoorSelected ? 700 : 600}
                          transform={`rotate(-90 ${door.pos} ${(door.start + door.end) / 2})`}
                          fill={
                            isDoorSelected
                              ? isDark
                                ? '#bae6fd'
                                : '#0369a1'
                              : isDoorAutoSafe
                                ? isDark
                                  ? '#4ade80'
                                  : '#15803d'
                                : isGlazed
                                  ? isDark
                                    ? '#7dd3fc'
                                    : '#0369a1'
                                  : isDark
                                    ? '#cbd5e1'
                                    : '#475569'
                          }
                          stroke={isDark ? '#0f172a' : '#ffffff'}
                          strokeWidth={0.06}
                          paintOrder="stroke"
                        >
                          {doorTextLabel}
                        </text>
                      )}
                      {isDoorSelected && frameSide > 0 && (
                        <text
                          x={door.pos + 0.25}
                          y={(door.start + door.end) / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={0.135}
                          fontWeight={600}
                          transform={`rotate(-90 ${door.pos + 0.25} ${(door.start + door.end) / 2})`}
                          fill={isDark ? '#fde68a' : '#92400e'}
                          stroke={isDark ? '#0f172a' : '#ffffff'}
                          strokeWidth={0.055}
                          paintOrder="stroke"
                        >
                          Cornice lati {formatCentimeters(frameSide)}
                        </text>
                      )}
                    </g>
                    {toolMode !== 'measure' && (
                      <line
                        x1={door.pos}
                        y1={door.start}
                        x2={door.pos}
                        y2={door.end}
                        stroke="transparent"
                        strokeWidth={0.44 * hitScale}
                        strokeLinecap="butt"
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragRef.current?.moved) return;
                          triggerHaptic('selection');
                          onSelectCustomSegment?.(null);
                          if ((e.ctrlKey || e.metaKey) && onCtrlSelectTarget) {
                            onCtrlSelectTarget({ kind: 'door', id: door.id });
                            return;
                          }
                          onSelectDoor?.(selectedDoorId === door.id ? null : door.id);
                        }}
                      >
                        <title>{doorTooltip}</title>
                      </line>
                    )}
                  </g>
                );
              }

              // Horizontal door / passage / sliding door / vetrata / window
              const hLeafLen = isDoubleHinged ? (len / 2) * 0.84 : len * 0.72;
              const hArcTipX = door.start + hLeafLen * Math.cos(Math.PI / 3);
              const hArcTipY = door.pos + swingSide * hLeafLen * Math.sin(Math.PI / 3);
              const hSwingSweep = swingSide > 0 ? 1 : 0;
              const hArcTipX2 = door.end - hLeafLen * Math.cos(Math.PI / 3);
              const hSwingSweep2 = swingSide > 0 ? 0 : 1;

              const isSlideWest = door.isSliding && door.slideDirection !== 'east';
              const slidePanelStart = isSlideWest
                ? door.start - len * 0.18
                : door.end - len * 0.68;
              const slidePanelEnd = slidePanelStart + len * 0.68;
              const arrowMidY = door.pos < 0.25 ? door.pos + 0.16 : door.pos - 0.14;
              const arrowStartX = isSlideWest ? door.end - 0.16 : door.start + 0.16;
              const arrowEndX = isSlideWest ? door.start + 0.12 : door.end - 0.12;
              const arrowHeadDx = isSlideWest ? 0.1 : -0.1;

              return (
                <g key={door.id}>
                  {(isDoorSelected || isDoorAutoSafe) && (
                    <line
                      x1={door.start}
                      y1={door.pos}
                      x2={door.end}
                      y2={door.pos}
                      stroke={
                        isDoorSelected
                          ? isDoorMultiSelected
                            ? '#f59e0b'
                            : '#0ea5e9'
                          : isDark
                            ? '#22c55e'
                            : '#16a34a'
                      }
                      strokeOpacity={isDoorSelected ? 0.38 : 0.28}
                      strokeWidth={isDoorSelected ? 0.3 : 0.26}
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                  <g pointerEvents="none">
                    {door.isWindow ? (
                      <>
                        <line
                          x1={door.start}
                          y1={door.pos - winSillOffset}
                          x2={door.end}
                          y2={door.pos - winSillOffset}
                          stroke={wallSillColor}
                          strokeWidth={0.024}
                        />
                        <line
                          x1={door.start}
                          y1={door.pos + winSillOffset}
                          x2={door.end}
                          y2={door.pos + winSillOffset}
                          stroke={wallSillColor}
                          strokeWidth={0.024}
                        />
                        <line
                          x1={door.start}
                          y1={door.pos - 0.028}
                          x2={door.end}
                          y2={door.pos - 0.028}
                          stroke={strokeColor}
                          strokeWidth={0.036}
                        />
                        <line
                          x1={door.start}
                          y1={door.pos + 0.028}
                          x2={door.end}
                          y2={door.pos + 0.028}
                          stroke={strokeColor}
                          strokeWidth={0.036}
                        />
                      </>
                    ) : door.isFrenchDoor ? (
                      <>
                        <line
                          x1={door.start}
                          y1={door.pos - 0.03}
                          x2={door.end}
                          y2={door.pos - 0.03}
                          stroke={strokeColor}
                          strokeWidth={0.045}
                        />
                        <line
                          x1={door.start}
                          y1={door.pos + 0.03}
                          x2={door.end}
                          y2={door.pos + 0.03}
                          stroke={strokeColor}
                          strokeWidth={0.045}
                        />
                      </>
                    ) : (
                      <line
                        x1={door.start}
                        y1={door.pos}
                        x2={door.end}
                        y2={door.pos}
                        stroke={strokeColor}
                        strokeWidth={0.035}
                        strokeDasharray="0.1 0.08"
                      />
                    )}
                    {visualFrameSide > 0 && (
                      <>
                        <rect
                          x={door.start - visualFrameSide}
                          y={door.pos - corniceHalfThick}
                          width={visualFrameSide}
                          height={corniceBandThick}
                          rx={0.012}
                          fill={corniceFill}
                          stroke={corniceStroke}
                          strokeWidth={0.012}
                          fillOpacity={isDoorSelected ? 0.65 : 0.88}
                        />
                        <rect
                          x={door.end}
                          y={door.pos - corniceHalfThick}
                          width={visualFrameSide}
                          height={corniceBandThick}
                          rx={0.012}
                          fill={corniceFill}
                          stroke={corniceStroke}
                          strokeWidth={0.012}
                          fillOpacity={isDoorSelected ? 0.65 : 0.88}
                        />
                      </>
                    )}
                    {isDoorAutoSafe && (
                      <circle
                        cx={door.start + len * 0.14}
                        cy={door.pos}
                        r={0.06}
                        fill="#16a34a"
                        stroke="#ffffff"
                        strokeWidth={0.02}
                      />
                    )}
                    {door.isSliding && (
                      <>
                        {/* Sliding door track + panel tucked toward slide direction */}
                        <line
                          x1={Math.min(slidePanelStart, door.start) - 0.08}
                          y1={door.pos - 0.045}
                          x2={door.end}
                          y2={door.pos - 0.045}
                          stroke={leafColor}
                          strokeWidth={0.022}
                          strokeOpacity={0.45}
                        />
                        <line
                          x1={slidePanelStart}
                          y1={door.pos - 0.045}
                          x2={slidePanelEnd}
                          y2={door.pos - 0.045}
                          stroke={leafColor}
                          strokeWidth={0.06}
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${arrowStartX} ${arrowMidY} L ${arrowEndX} ${arrowMidY} M ${arrowEndX + arrowHeadDx} ${arrowMidY - 0.07} L ${arrowEndX} ${arrowMidY} L ${arrowEndX + arrowHeadDx} ${arrowMidY + 0.07}`}
                          fill="none"
                          stroke={leafColor}
                          strokeWidth={0.03}
                          strokeOpacity={0.75}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </>
                    )}
                    {!door.isWidePassage && !door.isSliding && (
                      <>
                        <line
                          x1={door.start}
                          y1={door.pos}
                          x2={hArcTipX}
                          y2={hArcTipY}
                          stroke={leafColor}
                          strokeWidth={0.04}
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${door.start + hLeafLen} ${door.pos} A ${hLeafLen} ${hLeafLen} 0 0 ${hSwingSweep} ${hArcTipX} ${hArcTipY}`}
                          fill="none"
                          stroke={leafColor}
                          strokeWidth={0.024}
                          strokeOpacity={0.55}
                          strokeDasharray="0.06 0.05"
                        />
                        {isDoubleHinged && (
                          <>
                            <line
                              x1={door.end}
                              y1={door.pos}
                              x2={hArcTipX2}
                              y2={hArcTipY}
                              stroke={leafColor}
                              strokeWidth={0.04}
                              strokeLinecap="round"
                            />
                            <path
                              d={`M ${door.end - hLeafLen} ${door.pos} A ${hLeafLen} ${hLeafLen} 0 0 ${hSwingSweep2} ${hArcTipX2} ${hArcTipY}`}
                              fill="none"
                              stroke={leafColor}
                              strokeWidth={0.024}
                              strokeOpacity={0.55}
                              strokeDasharray="0.06 0.05"
                            />
                          </>
                        )}
                      </>
                    )}
                    {(isDoorSelected ||
                      isDoorOnSelectedRoom ||
                      (showMeasurements && (selectedRoomId || isGlazed))) && (
                      <text
                        x={(door.start + door.end) / 2}
                        y={door.pos}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={isDoorSelected ? 0.2 : 0.17}
                        fontWeight={isDoorSelected ? 700 : 600}
                        fill={
                          isDoorSelected
                            ? isDark
                              ? '#bae6fd'
                              : '#0369a1'
                            : isDoorAutoSafe
                              ? isDark
                                ? '#4ade80'
                                : '#15803d'
                              : isGlazed
                                ? isDark
                                  ? '#7dd3fc'
                                  : '#0369a1'
                                : isDark
                                  ? '#cbd5e1'
                                  : '#475569'
                        }
                        stroke={isDark ? '#0f172a' : '#ffffff'}
                        strokeWidth={0.06}
                        paintOrder="stroke"
                      >
                        {doorTextLabel}
                      </text>
                    )}
                    {isDoorSelected && frameSide > 0 && (
                      <text
                        x={(door.start + door.end) / 2}
                        y={door.pos + 0.26}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={0.135}
                        fontWeight={600}
                        fill={isDark ? '#fde68a' : '#92400e'}
                        stroke={isDark ? '#0f172a' : '#ffffff'}
                        strokeWidth={0.055}
                        paintOrder="stroke"
                      >
                        Cornice lati {formatCentimeters(frameSide)}
                      </text>
                    )}
                  </g>
                  {toolMode !== 'measure' && (
                    <line
                      x1={door.start}
                      y1={door.pos}
                      x2={door.end}
                      y2={door.pos}
                      stroke="transparent"
                      strokeWidth={0.44 * hitScale}
                      strokeLinecap="butt"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (dragRef.current?.moved) return;
                        triggerHaptic('selection');
                        onSelectCustomSegment?.(null);
                        if ((e.ctrlKey || e.metaKey) && onCtrlSelectTarget) {
                          onCtrlSelectTarget({ kind: 'door', id: door.id });
                          return;
                        }
                        onSelectDoor?.(selectedDoorId === door.id ? null : door.id);
                      }}
                    >
                      <title>{doorTooltip}</title>
                    </line>
                  )}
                </g>
              );
            })}

            {/* Virtual Open Room Boundaries (no physical wall, room perimeter delimiter) */}
            {(plan.openBoundaries || []).map((ob) => {
              const primaryRoom = plan.rooms.find((r) => r.id === ob.roomIds[0]);
              const isMultiEdge = multiSelection.some(
                (m) =>
                  m.kind === 'edge' &&
                  (m.id === ob.id ||
                    (m.roomId !== undefined &&
                      ob.roomIds.includes(m.roomId) &&
                      m.edgeIndex === ob.polygonEdgeIndex))
              );
              const isSelectedEdge =
                isMultiEdge ||
                (Boolean(selectedRoomId && ob.roomIds.includes(selectedRoomId)) &&
                  selectedWallId === null &&
                  selectedEdgeIndex !== null &&
                  ob.polygonEdgeIndex === selectedEdgeIndex);
              const boundaryColor = isSelectedEdge
                ? '#f59e0b'
                : primaryRoom?.accentColor || (isDark ? '#a78bfa' : '#7c3aed');

              return (
                <g key={ob.id}>
                  <line
                    x1={ob.x1}
                    y1={ob.y1}
                    x2={ob.x2}
                    y2={ob.y2}
                    stroke={boundaryColor}
                    strokeWidth={isSelectedEdge ? 0.11 : 0.055}
                    strokeDasharray="0.14 0.09"
                    strokeLinecap="round"
                    strokeOpacity={isSelectedEdge ? 0.95 : 0.78}
                    pointerEvents="none"
                  />
                  {toolMode !== 'measure' && (
                    <line
                      x1={ob.x1}
                      y1={ob.y1}
                      x2={ob.x2}
                      y2={ob.y2}
                      stroke="transparent"
                      strokeWidth={0.42}
                      strokeLinecap="round"
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        if (e.ctrlKey || e.metaKey) return;
                        if (onLongPressEdge && ob.polygonEdgeIndex !== undefined && ob.roomIds[0]) {
                          const rId = ob.roomIds[0];
                          const eIdx = ob.polygonEdgeIndex;
                          startSegmentLongPress(e, ob.id, () => onLongPressEdge(rId, eIdx));
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressNextClickRef.current) {
                          suppressNextClickRef.current = false;
                          return;
                        }
                        if (dragRef.current?.moved) return;
                        triggerHaptic('selection');
                        onSelectCustomSegment?.(null);
                        if ((e.ctrlKey || e.metaKey) && onCtrlSelectTarget) {
                          onCtrlSelectTarget({
                            kind: 'edge',
                            id: ob.id,
                            roomId: ob.roomIds[0],
                            edgeIndex: ob.polygonEdgeIndex,
                          });
                          return;
                        }
                        onSelectWall(null);
                        if (ob.roomIds[0]) onSelectRoom(ob.roomIds[0]);
                        if (ob.polygonEdgeIndex !== undefined) onSelectEdge?.(ob.polygonEdgeIndex);
                      }}
                    >
                      <title>{`${ob.label || 'Confine aperto'} (senza muro): ${formatMeters(ob.length)}`}</title>
                    </line>
                  )}
                </g>
              );
            })}

            {/* L-Corner Intersection Caps (prevent corner notches with crisp butt linecaps) */}
            {wallCornerCaps.map((cap) => (
              <rect
                key={`wcap_${cap.key}`}
                x={cap.x}
                y={cap.y}
                width={cap.w}
                height={cap.h}
                fill={cap.fill}
                pointerEvents="none"
              />
            ))}

            {/* Architectural Walls & Parapet Railings (Tap to inspect, Long-press to resize segment!) */}
            {plan.walls.map((w) => {
              const isWallSelected = selectedWallId === w.id || multiWallIdSet.has(w.id);
              const isHolding = holdingWallId === w.id;
              const isWallLocked = Boolean(plan.lockedWallIds?.includes(w.id));
              const isWallAutoSafe = !isWallLocked && autoSafeWallSet.has(w.id);
              const isAdjacentToSelectedRoom = selectedRoomId ? w.roomIds.includes(selectedRoomId) : false;
              const isParapet = w.kind === 'parapet';
              const visLen = getWallVisibleLengthM(w, selectedRoomId);
              const baseStrokeColor = isWallLocked
                ? isParapet
                  ? isDark
                    ? '#fbbf24'
                    : '#b45309'
                  : isAdjacentToSelectedRoom
                    ? isDark
                      ? '#93c5fd'
                      : '#1d4ed8'
                    : isDark
                      ? '#e2e8f0'
                      : '#1e293b'
                : isWallAutoSafe
                  ? isDark
                    ? '#22c55e'
                    : '#16a34a'
                  : isDark
                    ? '#f87171'
                    : '#dc2626';

              return (
                <g key={w.id}>
                  <line
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                    stroke={baseStrokeColor}
                    strokeWidth={isParapet ? 0.08 : getWallThicknessM(w, plan)}
                    strokeDasharray={isParapet ? '0.22 0.09' : undefined}
                    strokeLinecap={isParapet ? 'round' : 'butt'}
                    pointerEvents="none"
                  />
                  {w.id === 'w_matrimoniale_nord' && Math.abs(w.y1 - w.y2) < 0.05 && (
                    <line
                      x1={Math.min(w.x1, w.x2) + 0.15}
                      y1={w.y1 + getWallThicknessM(w, plan) / 2 - 0.02}
                      x2={Math.max(w.x1, w.x2) - 0.05}
                      y2={w.y2 + getWallThicknessM(w, plan) / 2 - 0.02}
                      stroke="#6d1620"
                      strokeWidth={0.045}
                      strokeLinecap="butt"
                      pointerEvents="none"
                    />
                  )}
                  {isWallAutoSafe && (
                    <circle
                      cx={w.midX}
                      cy={w.midY}
                      r={0.062}
                      fill="#16a34a"
                      stroke="#ffffff"
                      strokeWidth={0.02}
                      pointerEvents="none"
                    />
                  )}
                  {/* Generous invisible hit area for tapping/long-pressing any specific wall segment */}
                  {toolMode !== 'measure' && (
                    <line
                      x1={w.x1}
                      y1={w.y1}
                      x2={w.x2}
                      y2={w.y2}
                      stroke="transparent"
                      strokeWidth={(w.length < 0.35 ? 0.32 : 0.44) * hitScale}
                      strokeLinecap={isParapet ? 'round' : 'butt'}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        if (e.ctrlKey || e.metaKey) return;
                        if (onLongPressWall) {
                          const pt = clientToSvgPoint(e.clientX, e.clientY);
                          const faceCount = w.faces ? Object.keys(w.faces).length : 0;
                          const faceRoom =
                            pt && faceCount >= 2
                              ? resolveWallClickRoom(
                                  w,
                                  resolveWallFaceFromPoint(w, pt.x, pt.y),
                                  pt.x,
                                  pt.y,
                                  selectedRoomId
                                )
                              : null;
                          startSegmentLongPress(e, w.id, () => onLongPressWall(w.id, faceRoom));
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressNextClickRef.current) {
                          suppressNextClickRef.current = false;
                          return;
                        }
                        if (dragRef.current?.moved) return;
                        triggerHaptic('selection');
                        onSelectCustomSegment?.(null);
                        if ((e.ctrlKey || e.metaKey) && onCtrlSelectTarget) {
                          onCtrlSelectTarget({ kind: 'wall', id: w.id });
                          return;
                        }
                        const pt = clientToSvgPoint(e.clientX, e.clientY);
                        const faceCount = w.faces ? Object.keys(w.faces).length : 0;
                        const resolvedFaceRoom =
                          pt && faceCount >= 2
                            ? resolveWallClickRoom(
                                w,
                                resolveWallFaceFromPoint(w, pt.x, pt.y),
                                pt.x,
                                pt.y,
                                selectedRoomId
                              )
                            : null;
                        const isSameWallAndSide =
                          selectedWallId === w.id &&
                          (!resolvedFaceRoom || resolvedFaceRoom === selectedRoomId);
                        onSelectWall(
                          isSameWallAndSide ? null : w.id,
                          isSameWallAndSide ? undefined : resolvedFaceRoom
                        );
                      }}
                    >
                      <title>{`${getWallDisplayLabel(w, selectedRoomId)}: ${formatMeters(visLen)} (${formatCentimeters(visLen)})${isWallLocked ? ' · Misura sicura' : isWallAutoSafe ? ' · Dedotta sicura' : ''}`}</title>
                    </line>
                  )}
                </g>
              );
            })}

            {/* Top-pass Highlight Strictly for Room-Visible Portion of Selected/Holding Wall */}
            {plan.walls
              .filter((w) => selectedWallId === w.id || multiWallIdSet.has(w.id) || holdingWallId === w.id)
              .map((w) => {
                const isHolding = holdingWallId === w.id;
                const isParapet = w.kind === 'parapet';
                const visSegs = getWallVisibleSegments(w, selectedRoomId);
                const isWallLocked = Boolean(plan.lockedWallIds?.includes(w.id));
                const isWallAutoSafe = !isWallLocked && autoSafeWallSet.has(w.id);
                const badgeSeg = visSegs[0];
                const badgeX = badgeSeg ? (badgeSeg.x1 + badgeSeg.x2) / 2 : w.midX;
                const badgeY = badgeSeg ? (badgeSeg.y1 + badgeSeg.y2) / 2 : w.midY;
                const hlWidth = isParapet
                  ? 0.14
                  : getWallThicknessM(w, plan) + (w.exterior ? 0.02 : 0.04);
                return (
                  <g key={`${w.id}-top-hl`} pointerEvents="none">
                    {visSegs.map((seg, sIdx) => (
                      <React.Fragment key={`${w.id}-vis-${sIdx}`}>
                        <line
                          x1={seg.x1}
                          y1={seg.y1}
                          x2={seg.x2}
                          y2={seg.y2}
                          stroke={isHolding ? '#3b82f6' : '#f59e0b'}
                          strokeOpacity={isHolding ? 0.5 : 0.35}
                          strokeWidth={isHolding ? 0.36 : 0.3}
                          strokeLinecap={isParapet ? 'round' : 'butt'}
                        />
                        <line
                          x1={seg.x1}
                          y1={seg.y1}
                          x2={seg.x2}
                          y2={seg.y2}
                          stroke={isHolding ? '#2563eb' : '#f59e0b'}
                          strokeWidth={hlWidth}
                          strokeDasharray={isParapet ? '0.22 0.09' : undefined}
                          strokeLinecap={isParapet ? 'round' : 'butt'}
                        />
                      </React.Fragment>
                    ))}
                    {isWallAutoSafe && (
                      <circle
                        cx={badgeX}
                        cy={badgeY}
                        r={0.062}
                        fill="#16a34a"
                        stroke="#ffffff"
                        strokeWidth={0.02}
                      />
                    )}
                  </g>
                );
              })}

            {/* Terrace Architectural Columns */}
            {plan.columns.map((col) => {
              const deg = (col.angleRad * 180) / Math.PI;
              const flipText = deg > 90 || deg < -90;
              const lblY = col.depthM / 2 + 0.24;
              return (
                <g
                  key={col.id}
                  transform={`translate(${col.x}, ${col.y}) rotate(${deg})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    if (toolMode === 'measure') return;
                    e.stopPropagation();
                    if (dragRef.current?.moved) return;
                    triggerHaptic('selection');
                    onSelectWall(null);
                    onSelectCustomSegment?.(null);
                    onSelectRoom(col.roomId);
                    onSelectEdge?.(col.edgeIndex);
                  }}
                >
                  <rect
                    x={-col.widthM / 2}
                    y={-col.depthM / 2}
                    width={col.widthM}
                    height={col.depthM}
                    rx={0.03}
                    fill={isDark ? '#cbd5e1' : '#334155'}
                    stroke={isDark ? '#f8fafc' : '#0f172a'}
                    strokeWidth={0.035}
                  >
                    <title>{`${col.label}: ${formatCentimeters(col.widthM)} × ${formatCentimeters(col.depthM)}`}</title>
                  </rect>
                  {(showMeasurements || (selectedRoomId && col.roomId === selectedRoomId)) && (
                    <text
                      x={0}
                      y={lblY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={0.165}
                      fontWeight={700}
                      transform={flipText ? `rotate(180 0 ${lblY})` : undefined}
                      fill={isDark ? '#fde68a' : '#92400e'}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.06}
                      paintOrder="stroke"
                      pointerEvents="none"
                    >
                      Col. {formatCentimeters(col.widthM)}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Group Move Preview & Diamond Drag Handle when Ctrl+click Multi-Selection is active */}
            {multiSelectionCentroid &&
              toolMode !== 'measure' &&
              canQuickEditSegments &&
              !readOnly &&
              onMoveMultiSelection &&
              (() => {
                const dx = multiDragPreview?.dx ?? 0;
                const dy = multiDragPreview?.dy ?? 0;
                const isBlocked = Boolean(multiDragPreview?.blockedBy?.length);
                const handleColor = isBlocked ? '#ef4444' : '#f59e0b';
                const cx = multiSelectionCentroid.x + dx;
                const cy = multiSelectionCentroid.y + dy;
                return (
                  <g>
                    {multiDragPreview && (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) && (
                      <g pointerEvents="none">
                        {multiSelection.map((item) => {
                          if (item.kind === 'wall') {
                            const w = plan.walls.find((x) => x.id === item.id);
                            if (!w) return null;
                            return (
                              <line
                                key={`mghost-w-${w.id}`}
                                x1={w.x1 + dx}
                                y1={w.y1 + dy}
                                x2={w.x2 + dx}
                                y2={w.y2 + dy}
                                stroke={handleColor}
                                strokeWidth={0.14}
                                strokeOpacity={0.72}
                                strokeDasharray="0.12 0.06"
                              />
                            );
                          }
                          if (item.kind === 'door') {
                            const d = plan.doors.find((x) => x.id === item.id);
                            if (!d) return null;
                            const x1 = (d.orientation === 'h' ? d.start : d.pos) + dx;
                            const y1 = (d.orientation === 'v' ? d.start : d.pos) + dy;
                            const x2 = (d.orientation === 'h' ? d.end : d.pos) + dx;
                            const y2 = (d.orientation === 'v' ? d.end : d.pos) + dy;
                            return (
                              <line
                                key={`mghost-d-${d.id}`}
                                x1={x1}
                                y1={y1}
                                x2={x2}
                                y2={y2}
                                stroke={isBlocked ? '#ef4444' : '#0ea5e9'}
                                strokeWidth={0.14}
                                strokeOpacity={0.75}
                                strokeDasharray="0.1 0.06"
                              />
                            );
                          }
                          return null;
                        })}
                      </g>
                    )}

                    <g
                      transform={`translate(${cx}, ${cy})`}
                      style={{ cursor: 'move' }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const svgPt = clientToSvgPoint(e.clientX, e.clientY);
                        if (!svgPt) return;
                        triggerHaptic('selection');
                        viewportRef.current?.setPointerCapture?.(e.pointerId);
                        multiDragRef.current = {
                          pointerId: e.pointerId,
                          startSvg: svgPt,
                          moved: false,
                        };
                        setMultiDragPreview({ dx: 0, dy: 0 });
                      }}
                    >
                      <polygon
                        points="0,-0.24 0.24,0 0,0.24 -0.24,0"
                        fill={handleColor}
                        stroke="#ffffff"
                        strokeWidth={0.04}
                      />
                      <circle cx={0} cy={0} r={0.055} fill="#ffffff" pointerEvents="none" />
                      <title>{`Sposta gruppo (${multiSelection.length} componenti) · Tieni Shift per bloccare asse`}</title>
                    </g>
                  </g>
                );
              })()}

            {/* Wall & Segment Measurements (Always readable when showMeasurements is on or a wall stub is selected) */}
            {dimensionWalls.length > 0 &&
              dimensionWalls.map((w) => {
                const isWallSelected = selectedWallId === w.id || multiWallIdSet.has(w.id);
                const isWallLocked = Boolean(plan.lockedWallIds?.includes(w.id));
                const isWallAutoSafe = !isWallLocked && autoSafeWallSet.has(w.id);
                const isRoomRelated = selectedRoomId ? w.roomIds.includes(selectedRoomId) : false;
                const isVert = w.orientation === 'v';
                const visLen = getWallVisibleLengthM(w, selectedRoomId);
                if (visLen < 0.015) return null;
                const visSegs = isRoomRelated ? getWallVisibleSegments(w, selectedRoomId) : null;
                const mainVisSeg =
                  visSegs && visSegs.length > 0
                    ? visSegs.reduce((best, seg) =>
                        Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) >
                        Math.hypot(best.x2 - best.x1, best.y2 - best.y1)
                          ? seg
                          : best
                      )
                    : null;
                const labelMidX = mainVisSeg ? (mainVisSeg.x1 + mainVisSeg.x2) / 2 : w.midX;
                const labelMidY = mainVisSeg ? (mainVisSeg.y1 + mainVisSeg.y2) / 2 : w.midY;
                const isShortStub = visLen < 0.48;
                const mag = isWallSelected
                  ? 0.28
                  : w.kind === 'parapet'
                    ? 0.27
                    : isShortStub
                      ? 0.29
                      : 0.22;
                let offset = -mag;
                if (w.kind === 'parapet') {
                  if (w.id.includes('_est_') || w.id.includes('_sud_')) {
                    offset = mag;
                  }
                } else if (w.exterior) {
                  if ((isVert && w.x1 >= 8.5) || (!isVert && w.y1 >= 15.0)) {
                    offset = mag;
                  }
                }
                const tx = isVert ? labelMidX + offset : labelMidX;
                const ty = isVert ? labelMidY : labelMidY + offset;
                const diagDeg = (Math.atan2(w.y2 - w.y1, w.x2 - w.x1) * 180) / Math.PI;
                const readableDiagDeg = diagDeg > 90 || diagDeg < -90 ? diagDeg + 180 : diagDeg;
                const textFill = isWallSelected
                  ? isDark
                    ? '#fde68a'
                    : '#b45309'
                  : isWallAutoSafe
                    ? isDark
                      ? '#4ade80'
                      : '#15803d'
                    : !isWallLocked
                      ? isDark
                        ? '#fca5a5'
                        : '#b91c1c'
                      : isRoomRelated
                        ? isDark
                          ? '#c7d2fe'
                          : '#312e81'
                        : isDark
                          ? '#cbd5e1'
                          : '#334155';

                return (
                  <g key={`dim-${w.id}`} pointerEvents="none" className="select-none">
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={isWallSelected ? 0.25 : isShortStub ? 0.145 : visLen < 0.7 ? 0.165 : 0.19}
                      fontWeight={isWallSelected || isWallAutoSafe || !isWallLocked || isRoomRelated ? 700 : 600}
                      transform={
                        isVert
                          ? `rotate(-90 ${tx} ${ty})`
                          : w.orientation === 'diag'
                            ? `rotate(${readableDiagDeg} ${tx} ${ty})`
                            : undefined
                      }
                      fill={textFill}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.07}
                      paintOrder="stroke"
                    >
                      {isShortStub ? formatCentimeters(visLen) : formatMeters(visLen)}
                    </text>
                  </g>
                );
              })}

            {/* Overall Architectural Outer Dimension Chains */}
            {showMeasurements && (
              <g pointerEvents="none" className="select-none">
                {/* Top North Chain: Total width including terraces */}
                <g>
                  <line
                    x1={plan.bounds.minX}
                    y1={plan.bounds.minY - 0.88}
                    x2={plan.bounds.maxX}
                    y2={plan.bounds.minY - 0.88}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <line
                    x1={plan.bounds.minX}
                    y1={plan.bounds.minY - 1.01}
                    x2={plan.bounds.minX}
                    y2={plan.bounds.minY - 0.74}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <line
                    x1={plan.bounds.maxX}
                    y1={plan.bounds.minY - 1.01}
                    x2={plan.bounds.maxX}
                    y2={plan.bounds.minY - 0.74}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <text
                    x={plan.bounds.centerX}
                    y={plan.bounds.minY - 1.13}
                    textAnchor="middle"
                    fontSize={0.25}
                    fontWeight={700}
                    fill={isDark ? '#e2e8f0' : '#0f172a'}
                    stroke={isDark ? '#0f172a' : '#ffffff'}
                    strokeWidth={0.07}
                    paintOrder="stroke"
                  >
                    Totale E–O: {formatMeters(plan.bounds.width)}
                  </text>
                </g>

                {/* Left West Chain: Total depth */}
                <g>
                  <line
                    x1={plan.bounds.minX - 0.65}
                    y1={plan.bounds.minY}
                    x2={plan.bounds.minX - 0.65}
                    y2={plan.bounds.maxY}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <line
                    x1={plan.bounds.minX - 0.78}
                    y1={plan.bounds.minY}
                    x2={plan.bounds.minX - 0.52}
                    y2={plan.bounds.minY}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <line
                    x1={plan.bounds.minX - 0.78}
                    y1={plan.bounds.maxY}
                    x2={plan.bounds.minX - 0.52}
                    y2={plan.bounds.maxY}
                    stroke={isDark ? '#94a3b8' : '#475569'}
                    strokeWidth={0.03}
                  />
                  <text
                    x={plan.bounds.minX - 0.92}
                    y={plan.bounds.centerY}
                    textAnchor="middle"
                    fontSize={0.25}
                    fontWeight={700}
                    transform={`rotate(-90 ${plan.bounds.minX - 0.92} ${plan.bounds.centerY})`}
                    fill={isDark ? '#e2e8f0' : '#0f172a'}
                    stroke={isDark ? '#0f172a' : '#ffffff'}
                    strokeWidth={0.07}
                    paintOrder="stroke"
                  >
                    Totale N–S: {formatMeters(plan.bounds.height)}
                  </text>
                </g>
              </g>
            )}

            {/* Saved Custom Measurement Segments */}
            {(showMeasurements || toolMode === 'measure') &&
              plan.customSegments.map((seg) => {
                const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
                const mx = (seg.x1 + seg.x2) / 2;
                const my = (seg.y1 + seg.y2) / 2;
                const isSel = selectedCustomSegmentId === seg.id;
                const angle = (Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1) * 180) / Math.PI;
                const readableAngle = angle > 90 || angle < -90 ? angle + 180 : angle;
                return (
                  <g
                    key={seg.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      if (toolMode === 'measure') return;
                      e.stopPropagation();
                      triggerHaptic('selection');
                      onSelectWall(null);
                      onSelectCustomSegment?.(isSel ? null : seg.id);
                    }}
                  >
                    <line
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke={isSel ? '#f59e0b' : '#059669'}
                      strokeWidth={isSel ? 0.1 : 0.065}
                      strokeDasharray="0.14 0.06"
                    />
                    <circle cx={seg.x1} cy={seg.y1} r={0.11} fill={isSel ? '#f59e0b' : '#10b981'} />
                    <circle cx={seg.x2} cy={seg.y2} r={0.11} fill={isSel ? '#f59e0b' : '#10b981'} />
                    <text
                      x={mx}
                      y={my - 0.18}
                      textAnchor="middle"
                      fontSize={0.21}
                      fontWeight={700}
                      transform={`rotate(${readableAngle} ${mx} ${my})`}
                      fill={isSel ? (isDark ? '#fde68a' : '#b45309') : isDark ? '#6ee7b7' : '#065f46'}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.07}
                      paintOrder="stroke"
                    >
                      {seg.label}: {formatMeters(len)}
                    </text>
                  </g>
                );
              })}

            {/* Live Ruler Segment Preview */}
            {toolMode === 'measure' && measureA && activeMeasureEnd && (
              <g pointerEvents="none">
                <line
                  x1={measureA.x}
                  y1={measureA.y}
                  x2={activeMeasureEnd.x}
                  y2={activeMeasureEnd.y}
                  stroke="#10b981"
                  strokeWidth={0.08}
                />
                <circle cx={measureA.x} cy={measureA.y} r={0.13} fill="#059669" stroke="#ffffff" strokeWidth={0.03} />
                <circle
                  cx={activeMeasureEnd.x}
                  cy={activeMeasureEnd.y}
                  r={0.13}
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth={0.03}
                />
                {measureLen > 0.03 && (
                  <text
                    x={(measureA.x + activeMeasureEnd.x) / 2}
                    y={(measureA.y + activeMeasureEnd.y) / 2 - 0.24}
                    textAnchor="middle"
                    fontSize={0.26}
                    fontWeight={800}
                    fill={isDark ? '#6ee7b7' : '#047857'}
                    stroke={isDark ? '#0f172a' : '#ffffff'}
                    strokeWidth={0.09}
                    paintOrder="stroke"
                  >
                    {formatMeters(measureLen)} ({formatCentimeters(measureLen)})
                  </text>
                )}
              </g>
            )}

            {toolMode === 'measure' && hoverSvgPt && (
              <circle
                cx={hoverSvgPt.x}
                cy={hoverSvgPt.y}
                r={hoverSvgPt.snapped ? 0.16 : 0.1}
                fill="none"
                stroke={hoverSvgPt.snapped ? '#10b981' : '#64748b'}
                strokeWidth={0.04}
                pointerEvents="none"
              />
            )}

            {/* Active Segment Highlight when selected from Pareti e segmenti (only when whole edge is active, not a single spalla/door) */}
            {toolMode !== 'edit_room' &&
              !selectedWallId &&
              !selectedDoorId &&
              selectedRoomObj &&
              selectedEdgeIndex !== null &&
              selectedEdgeIndex >= 0 &&
              selectedEdgeIndex < selectedRoomObj.polygon.length &&
              (() => {
                const poly = selectedRoomObj.polygon;
                const a = poly[selectedEdgeIndex];
                const b = poly[(selectedEdgeIndex + 1) % poly.length];
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const { nx, ny, length } = getPolygonEdgeNormal(poly, selectedEdgeIndex);
                const isMostlyVert = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
                const labelX = mx + nx * 0.34;
                const labelY = my + ny * 0.34;
                const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
                const readableDeg = deg > 90 || deg < -90 ? deg + 180 : deg;
                return (
                  <g pointerEvents="none">
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#f59e0b"
                      strokeWidth={0.28}
                      strokeOpacity={0.42}
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#d97706"
                      strokeWidth={0.14}
                      strokeLinecap="round"
                    />
                    <circle cx={a.x} cy={a.y} r={0.09} fill="#f59e0b" stroke="#ffffff" strokeWidth={0.025} />
                    <circle cx={b.x} cy={b.y} r={0.09} fill="#f59e0b" stroke="#ffffff" strokeWidth={0.025} />
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={0.23}
                      fontWeight={800}
                      transform={
                        isMostlyVert
                          ? `rotate(-90 ${labelX} ${labelY})`
                          : `rotate(${readableDeg} ${labelX} ${labelY})`
                      }
                      fill={isDark ? '#fde68a' : '#b45309'}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.075}
                      paintOrder="stroke"
                    >
                      #{selectedEdgeIndex + 1} · {formatMeters(length)}
                    </text>
                  </g>
                );
              })()}

            {/* Visual Single-Segment Edge & Corner Handles in "Definisci stanza" mode */}
            {toolMode === 'edit_room' &&
              !readOnly &&
              selectedRoomObj &&
              (() => {
                const poly =
                  polyDragPreview && polyDragPreview.roomId === selectedRoomObj.id
                    ? polyDragPreview.polygon
                    : selectedRoomObj.polygon;
                if (poly.length < 3) return null;

                return (
                  <g>
                    {/* Perimeter guide */}
                    <polygon
                      points={poly.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={
                        polyDragPreview?.roomId === selectedRoomObj.id &&
                        polyDragPreview.blockedBy?.length
                          ? '#ef4444'
                          : '#f59e0b'
                      }
                      strokeOpacity={0.85}
                      strokeWidth={0.075}
                      strokeDasharray="0.16 0.08"
                      pointerEvents="none"
                    />

                    {/* Individual Edges (selectable + perpendicular drag handle) */}
                    {poly.map((a, edgeIdx) => {
                      const b = poly[(edgeIdx + 1) % poly.length];
                      const mx = (a.x + b.x) / 2;
                      const my = (a.y + b.y) / 2;
                      const { nx, ny, length } = getPolygonEdgeNormal(poly, edgeIdx);
                      const isEdgeLocked = !allowEditLocked && selectedRoomObj.lockedEdges.includes(edgeIdx);
                      const isEdgeSel = selectedEdgeIndex === edgeIdx;
                      const isMostlyVert = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
                      const labelX = mx + nx * 0.34;
                      const labelY = my + ny * 0.34;
                      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
                      const readableDeg = deg > 90 || deg < -90 ? deg + 180 : deg;

                      return (
                        <g key={`poly-edge-${edgeIdx}`}>
                          {isEdgeSel && (
                            <line
                              x1={a.x}
                              y1={a.y}
                              x2={b.x}
                              y2={b.y}
                              stroke={isEdgeLocked ? '#64748b' : '#f59e0b'}
                              strokeWidth={0.22}
                              strokeOpacity={0.45}
                              strokeLinecap="round"
                              pointerEvents="none"
                            />
                          )}
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke={isEdgeLocked ? '#64748b' : isEdgeSel ? '#d97706' : '#f59e0b'}
                            strokeWidth={isEdgeSel ? 0.13 : 0.075}
                            strokeLinecap="round"
                            pointerEvents="none"
                          />

                          {/* Wide hit target for clicking/selecting or long-pressing this single segment */}
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke="transparent"
                            strokeWidth={0.44}
                            strokeLinecap="round"
                            className="cursor-pointer"
                            onPointerDown={(e) => {
                              if (onLongPressEdge) {
                                startSegmentLongPress(e, `edge_${edgeIdx}`, () =>
                                  onLongPressEdge(selectedRoomObj.id, edgeIdx)
                                );
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (suppressNextClickRef.current) {
                                suppressNextClickRef.current = false;
                                return;
                              }
                              if (dragRef.current?.moved) return;
                              triggerHaptic('selection');
                              onSelectEdge?.(edgeIdx);
                            }}
                          />

                          {/* Live edge dimension label */}
                          {(isEdgeSel || length >= 0.55) && (
                            <text
                              x={labelX}
                              y={labelY}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fontSize={isEdgeSel ? 0.24 : 0.18}
                              fontWeight={isEdgeSel ? 800 : 700}
                              transform={
                                isMostlyVert
                                  ? `rotate(-90 ${labelX} ${labelY})`
                                  : `rotate(${readableDeg} ${labelX} ${labelY})`
                              }
                              fill={isEdgeLocked ? (isDark ? '#cbd5e1' : '#475569') : isEdgeSel ? '#b45309' : isDark ? '#fde68a' : '#92400e'}
                              stroke={isDark ? '#0f172a' : '#ffffff'}
                              strokeWidth={0.07}
                              paintOrder="stroke"
                              pointerEvents="none"
                            >
                              {isEdgeLocked ? '🔒 ' : ''}#{edgeIdx + 1} · {formatMeters(length)}
                            </text>
                          )}

                          {/* Midpoint edge shift handle (hidden when edge is locked & !allowEditLocked) */}
                          {!isEdgeLocked && (
                            <g
                              transform={`translate(${mx}, ${my}) rotate(${deg})`}
                              style={{ cursor: isMostlyVert ? 'ew-resize' : 'ns-resize' }}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                const svgPt = clientToSvgPoint(e.clientX, e.clientY);
                                if (!svgPt) return;
                                triggerHaptic('selection');
                                onSelectEdge?.(edgeIdx);
                                viewportRef.current?.setPointerCapture?.(e.pointerId);
                                polyDragRef.current = {
                                  kind: 'edge',
                                  pointerId: e.pointerId,
                                  roomId: selectedRoomObj.id,
                                  edgeIndex: edgeIdx,
                                  startSvg: svgPt,
                                  origPolygon: poly.map((p) => ({ ...p })),
                                  nx,
                                  ny,
                                  moved: false,
                                };
                              }}
                            >
                              <rect
                                x={-0.19}
                                y={-0.11}
                                width={0.38}
                                height={0.22}
                                rx={0.08}
                                fill={isEdgeSel ? '#d97706' : '#f59e0b'}
                                stroke="#ffffff"
                                strokeWidth={0.035}
                              />
                              <line
                                x1={-0.09}
                                y1={0}
                                x2={0.09}
                                y2={0}
                                stroke="#ffffff"
                                strokeWidth={0.03}
                                strokeLinecap="round"
                              />
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Corner / Split Vertex Drag Handles (skip corners touching locked edges when !allowEditLocked) */}
                    {poly.map((pt, vertexIdx) => {
                      const prevEdgeIdx = (vertexIdx - 1 + poly.length) % poly.length;
                      const touchesLockedEdge =
                        !allowEditLocked &&
                        (selectedRoomObj.lockedEdges.includes(vertexIdx) ||
                          selectedRoomObj.lockedEdges.includes(prevEdgeIdx));
                      if (touchesLockedEdge) return null;
                      return (
                        <circle
                          key={`poly-v-${vertexIdx}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={0.14}
                          fill="#4f46e5"
                          stroke="#ffffff"
                          strokeWidth={0.038}
                          style={{ cursor: 'move' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            triggerHaptic('selection');
                            viewportRef.current?.setPointerCapture?.(e.pointerId);
                            polyDragRef.current = {
                              kind: 'vertex',
                              pointerId: e.pointerId,
                              roomId: selectedRoomObj.id,
                              vertexIndex: vertexIdx,
                              origPolygon: poly.map((p) => ({ ...p })),
                              moved: false,
                            };
                          }}
                        >
                          <title>{`Vertice ${vertexIdx + 1} (${formatMeters(pt.x)}, ${formatMeters(pt.y)})`}</title>
                        </circle>
                      );
                    })}
                  </g>
                );
              })()}

            {/* Room Labels (hidden by default; shown only when Etichette is toggled on) */}
            {showLabels &&
              plan.rooms.map((room) => {
                const isSelected = selectedRoomId === room.id;
                const textColor = isDark ? '#f8fafc' : '#0f172a';
                const subColor = isDark ? '#cbd5e1' : '#334155';
                return (
                  <g key={`${room.id}-lbl`} pointerEvents="none" className="select-none">
                    <text
                      x={room.labelPos.x}
                      y={room.labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={room.id === 'ripostiglio' || room.id === 'corridoio' ? 0.3 : 0.34}
                      fontWeight={isSelected ? 700 : 600}
                      fill={textColor}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.08}
                      paintOrder="stroke"
                    >
                      {room.shortName}
                    </text>
                    <text
                      x={room.labelPos.x}
                      y={room.labelPos.y + 0.36}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={0.21}
                      fontWeight={600}
                      fill={subColor}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={0.06}
                      paintOrder="stroke"
                    >
                      {room.areaSqm.toFixed(1).replace('.', ',')} m²
                    </text>
                  </g>
                );
              })}

            {/* Cardinal Compass & Metric Scale Bar */}
            <g transform={`translate(${plan.bounds.minX}, ${plan.bounds.maxY + 0.56})`} pointerEvents="none">
              <line x1={0} y1={0} x2={2} y2={0} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.04} />
              <line x1={0} y1={-0.1} x2={0} y2={0.1} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.04} />
              <line x1={1} y1={-0.06} x2={1} y2={0.06} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.03} />
              <line x1={2} y1={-0.1} x2={2} y2={0.1} stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={0.04} />
              <text x={2.2} y={0.06} fontSize={0.23} fontWeight={700} fill={isDark ? '#cbd5e1' : '#475569'}>
                2 m · H {formatMeters(plan.ceilingHeight)}
              </text>
            </g>

            {/* Cardinal Direction Labels (N / S / O / E) */}
            <g pointerEvents="none" className="select-none">
              <text
                x={plan.bounds.maxX + 0.65}
                y={plan.bounds.minY + 0.35}
                textAnchor="middle"
                fontSize={0.28}
                fontWeight={800}
                fill={isDark ? '#94a3b8' : '#475569'}
              >
                N
              </text>
              <text
                x={plan.bounds.maxX + 0.65}
                y={plan.bounds.minY + 0.72}
                textAnchor="middle"
                fontSize={0.24}
                fontWeight={700}
                fill={isDark ? '#64748b' : '#64748b'}
              >
                ↑
              </text>
              <text
                x={plan.bounds.minX - 0.15}
                y={plan.bounds.maxY + 0.56}
                textAnchor="end"
                fontSize={0.22}
                fontWeight={700}
                fill={isDark ? '#fbbf24' : '#b45309'}
              >
                ← Ovest
              </text>
              <text
                x={plan.bounds.maxX}
                y={plan.bounds.maxY + 0.56}
                textAnchor="end"
                fontSize={0.22}
                fontWeight={700}
                fill={isDark ? '#fb923c' : '#c2410c'}
              >
                Est →
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Compact 2D Toolbar */}
      <div className="shrink-0 px-2 py-1.5 sm:px-3 sm:py-2.5 border-t border-slate-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-spesa-card/95 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onChangeToolMode('select');
              setMeasureA(null);
              setMeasureB(null);
            }}
            aria-pressed={toolMode === 'select'}
            className={`min-h-[36px] sm:min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              toolMode === 'select'
                ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-slate-900'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5 shrink-0" />
            <span>Seleziona</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              const next = toolMode === 'measure' ? 'select' : 'measure';
              onChangeToolMode(next);
              setMeasureA(null);
              setMeasureB(null);
            }}
            aria-pressed={toolMode === 'measure'}
            className={`min-h-[36px] sm:min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              toolMode === 'measure'
                ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200'
            }`}
          >
            <Ruler className="w-3.5 h-3.5 shrink-0" />
            <span>Righello</span>
          </button>

          {!readOnly && selectedRoomObj && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onChangeToolMode(toolMode === 'edit_room' ? 'select' : 'edit_room');
              }}
              aria-pressed={toolMode === 'edit_room'}
              className={`min-h-[36px] sm:min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                toolMode === 'edit_room'
                  ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200'
              }`}
            >
              <PencilRuler className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Stanza</span>
              <span className="hidden sm:inline">Definisci stanza</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => clampZoom(z - (z <= 2 ? 0.25 : z <= 5 ? 0.5 : 1)))
            }
            aria-label="Riduci zoom 2D"
            title="Riduci"
            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-stone-200 transition-colors shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="hidden sm:inline-block min-w-[42px] text-center text-xs font-mono font-semibold tabular-nums text-slate-600 dark:text-stone-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => clampZoom(z + (z < 2 ? 0.25 : z < 5 ? 0.5 : 1)))
            }
            aria-label="Aumenta zoom 2D"
            title="Ingrandisci"
            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-stone-200 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Adatta planimetria 2D"
            title="Ripristina vista"
            className="w-9 h-9 sm:w-auto sm:min-h-[32px] sm:px-2.5 sm:py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            {zoom !== 1 || pan.x !== 0 || pan.y !== 0 ? (
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">Adatta</span>
          </button>
        </div>
      </div>
    </div>
  );
}
