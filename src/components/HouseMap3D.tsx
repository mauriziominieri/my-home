import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Pause,
  Play,
  RotateCcw,
  Ruler,
} from 'lucide-react';
import {
  DEFAULT_DOOR_LEAF_THICKNESS_M,
  DEFAULT_VETRATA_CORNICE_M,
  FLOORPLAN_CEILING_HEIGHT_M,
  FLOORPLAN_NO_GO_ZONES,
  FLOORPLAN_PARAPET_HEIGHT_M,
  FLOORPLAN_ROBOT_DOCK,
  FLOORPLAN_ROBOT_PATH,
  FLOORPLAN_ROBOT_POSITION,
  FLOORPLAN_RUG,
  FloorDoorway,
  FloorFurnitureItem,
  FloorPlanRoomId,
  FloorPoint,
  FurnitureOverride,
  MultiSelectTarget,
  ResolvedFloorPlanState,
  SELECTED_ROOM_HIGHLIGHT,
  WallFaceDirection,
  describeDoorKind,
  findAdjacentDoorSpallaForWall,
  findDoorRoomAndEdge,
  findMatchingPolygonEdgeIndex,
  formatCentimeters,
  formatMeters,
  getDoorDefaultFinishStyle,
  getDoorEffectiveLeafThicknessM,
  getDoorWallBounds,
  getPolygonEdgeNormal,
  getWallDisplayLabel,
  getWallThicknessM,
  getWallVisibleLengthM,
  getWallVisibleSegments,
  isDoorFieldLocked,
  isDoorOnRoomBoundary,
  isPointInPolygon,
  mapTo3dX,
  mapTo3dZ,
  normalizeFurnitureRotationDeg,
  offsetPolygonEdge,
  resizePolygonEdgeLength,
  resolveWallClickRoom,
  resolveWallFaceFromPoint,
  snapMetric,
  unmapFrom3dXZ,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';

type CameraPresetId = 'iso' | 'top' | 'living' | 'night';

interface HouseMap3DProps {
  plan: ResolvedFloorPlanState;
  selectedRoomId: FloorPlanRoomId | null;
  selectedWallId: string | null;
  selectedDoorId?: string | null;
  selectedEdgeIndex?: number | null;
  selectedFurnitureId?: string | null;
  multiSelection?: MultiSelectTarget[];
  onSelectRoom: (roomId: FloorPlanRoomId | null) => void;
  onSelectWall: (wallId: string | null, preferredRoomId?: FloorPlanRoomId | null) => void;
  onSelectDoor?: (doorId: string | null) => void;
  onSelectEdge?: (roomId: FloorPlanRoomId, edgeIdx: number) => void;
  onSelectFurniture?: (furnitureId: string | null) => void;
  onCtrlSelectTarget?: (target: MultiSelectTarget) => void;
  showFurniture: boolean;
  showLabels: boolean;
  showMeasurements: boolean;
  onToggleMeasurements?: () => void;
  isDark?: boolean;
  readOnly?: boolean;
  canQuickEditSegments?: boolean;
  allowEditLocked?: boolean;
  autoSafeWallIds?: string[];
  autoSafeDoorIds?: string[];
  mismatchWallIds?: string[];
  mismatchDoorIds?: string[];
  mismatchOpenBoundaryIds?: string[];
  validateRoomPolygonChange?: (roomId: FloorPlanRoomId, polygon: FloorPoint[]) => string[];
  onUpdateRoomPolygon?: (roomId: FloorPlanRoomId, polygon: FloorPoint[]) => void;
  validateWallMeasureDrag?: (
    wallId: string,
    roomId: FloorPlanRoomId,
    targetVisibleCm: number,
    anchor: 'start' | 'end'
  ) => string[];
  onCommitWallMeasureDrag?: (
    wallId: string,
    roomId: FloorPlanRoomId,
    targetVisibleCm: number,
    anchor: 'start' | 'end'
  ) => void;
  onUpdateDoorRange?: (doorId: string, nextStart: number, nextEnd: number) => void;
  validateDoorRangeChange?: (doorId: string, nextStart: number, nextEnd: number) => string[];
  onMoveDoorPerpendicular?: (doorId: string, deltaPerpM: number) => void;
  validateMoveDoorPerpendicular?: (doorId: string, deltaPerpM: number) => string[];
  onMoveMultiSelection?: (dx: number, dy: number) => void;
  validateMoveMultiSelection?: (dx: number, dy: number) => string[];
  onUpdateFurniture?: (furnitureId: string, patch: Partial<FurnitureOverride>) => void;
  onLongPressWall?: (wallId: string, preferredRoomId?: FloorPlanRoomId | null) => void;
  focusRequest?: { roomId: FloorPlanRoomId; nonce: number } | null;
}

const _projVec = new THREE.Vector3();
const _targetPosGoal = new THREE.Vector3();
const _cameraPosGoal = new THREE.Vector3();
const _robotTargetPos = new THREE.Vector3();
const _hitWorldNormal = new THREE.Vector3();

const ROOM_CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { pos: [12.2, 14.4, 13.0], target: [0.2, 0.25, 0.0] },
  top: { pos: [0.2, 22.0, 0.01], target: [0.2, 0, -0.3] },
  living: { pos: [7.4, 8.2, 9.8], target: [0, 0.3, 2.8] },
  night: { pos: [6.8, 8.8, -10.5], target: [0.8, 0.3, -4.4] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pale warm-cream grout base visible between porcelain wood planks
    ctx.fillStyle = '#d6cfc2';
    ctx.fillRect(0, 0, size, size);

    const rows = 6;
    const rowH = size / rows;
    const plankW = size / 2; // 2 staggered plank lengths horizontally (E-W orientation)
    const grout = 3;
    const rowOffsets = [0, 0.42, 0.78, 0.22, 0.62, 0.12];
    const palette: [number, number, number][] = [
      [184, 160, 132],
      [173, 149, 121],
      [193, 170, 141],
      [165, 141, 114],
      [179, 155, 128],
      [188, 164, 136],
    ];

    let seed = 7319;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      const offsetPx = Math.round(rowOffsets[row] * plankW);
      for (let col = -1; col < 3; col++) {
        const x = col * plankW + offsetPx;
        const base = palette[(row * 3 + col + 6) % palette.length];
        const jitter = Math.round((rand() - 0.5) * 10);
        const r = Math.min(255, Math.max(0, base[0] + jitter));
        const g = Math.min(255, Math.max(0, base[1] + jitter));
        const b = Math.min(255, Math.max(0, base[2] + jitter));

        const px = x + grout * 0.5;
        const py = y + grout * 0.5;
        const pw = plankW - grout;
        const ph = rowH - grout;

        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(px, py, pw, ph);

        // Subtle longitudinal wood grain streaks along E-W plank axis
        for (let s = 0; s < 14; s++) {
          const sy = py + 4 + rand() * Math.max(4, ph - 10);
          const sh = 1.2 + rand() * 2.4;
          const darkGrain = rand() > 0.35;
          ctx.fillStyle = darkGrain
            ? `rgba(92, 70, 48, ${0.06 + rand() * 0.08})`
            : `rgba(232, 220, 200, ${0.05 + rand() * 0.06})`;
          ctx.fillRect(px + 2, sy, pw - 4, sh);
        }

        // Occasional delicate natural oak knot
        if (rand() > 0.45) {
          const kx = px + pw * (0.2 + rand() * 0.6);
          const ky = py + ph * (0.25 + rand() * 0.5);
          ctx.fillStyle = 'rgba(104, 79, 55, 0.18)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 6.5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createProceduralTileTexture(
  baseHex: string,
  groutHex: string,
  cells: number,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    const step = 512 / cells;
    ctx.strokeStyle = groutHex;
    ctx.lineWidth = 3;
    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRugTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c5cef7';
    ctx.fillRect(0, 0, 512, 512);
    const cell = 32;
    for (let y = 0; y < 512; y += cell) {
      for (let x = 0; x < 512; x += cell) {
        const even = ((x / cell + y / cell) | 0) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(99, 102, 241, 0.28)' : 'rgba(255, 255, 255, 0.25)';
        ctx.fillRect(x, y, cell - 2, cell - 2);
      }
    }
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 502);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createNoGoStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = 18;
    for (let i = -256; i < 512; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.95)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPianoKeysTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    const numWhite = 28;
    const kw = 512 / numWhite;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let i = 0; i < numWhite; i++) {
      ctx.strokeRect(i * kw, 0, kw, 128);
    }
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < numWhite - 1; i++) {
      const m = i % 7;
      if (m !== 2 && m !== 6) {
        ctx.fillRect(i * kw + kw * 0.68, 0, kw * 0.58, 76);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function disposeGroupGeometries(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
    }
  });
  group.clear();
}

function disposeGroupGeometriesAndInlineMaterials(
  group: THREE.Group,
  sharedMaterials: Set<THREE.Material>
) {
  const matsToDispose = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (m && !sharedMaterials.has(m)) matsToDispose.add(m);
        });
      } else if (mat && !sharedMaterials.has(mat)) {
        matsToDispose.add(mat);
      }
    }
  });
  matsToDispose.forEach((m) => m.dispose());
  group.clear();
}

function createMasterWallpaperTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark burgundy / oxblood plaster base matching the real wallpaper
    const bgGrad = ctx.createRadialGradient(540, 210, 40, 512, 256, 620);
    bgGrad.addColorStop(0, '#621d23');
    bgGrad.addColorStop(0.55, '#471217');
    bgGrad.addColorStop(1, '#2b090d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle painterly mineral plaster & linen mottling
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 420; i++) {
      const rx = rand() * 1024;
      const ry = rand() * 512;
      const rad = 18 + rand() * 56;
      const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      const isWarm = rand() > 0.45;
      g.addColorStop(0, isWarm ? 'rgba(116, 36, 44, 0.08)' : 'rgba(26, 5, 8, 0.1)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine vertical wallcover weave texture
    ctx.fillStyle = 'rgba(255, 230, 230, 0.02)';
    for (let x = 0; x < 1024; x += 4) {
      ctx.fillRect(x, 0, 1, 512);
    }

    const drawLeaf = (
      x: number,
      y: number,
      len: number,
      wid: number,
      ang: number,
      fill: string
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.42, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.42, wid, 0, 0);
      ctx.fill();
      ctx.restore();
    };

    const drawBambooCluster = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      leafTone: string,
      stemTone: string,
      scale: number,
      count: number
    ) => {
      ctx.save();
      ctx.strokeStyle = stemTone;
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      const cx = (sx + ex) / 2 + (rand() - 0.5) * 70;
      const cy = (sy + ey) / 2 + 25;
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const t = 0.18 + (i / Math.max(1, count - 1)) * 0.78;
        const px = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * ex;
        const py = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ey;
        const baseAng = Math.atan2(ey - sy, ex - sx);
        const fan = 4 + Math.floor(rand() * 4);
        for (let f = 0; f < fan; f++) {
          const ang = baseAng + (f - (fan - 1) / 2) * 0.34 + (rand() - 0.5) * 0.25;
          const len = (24 + rand() * 26) * scale;
          const wid = (3.4 + rand() * 2.4) * scale;
          drawLeaf(px, py, len, wid, ang, leafTone);
        }
      }
      ctx.restore();
    };

    // Deep muted shadow bamboo silhouettes
    drawBambooCluster(90, 0, 210, 320, 'rgba(34, 24, 24, 0.52)', 'rgba(28, 20, 20, 0.45)', 1.15, 10);
    drawBambooCluster(420, 0, 340, 300, 'rgba(62, 58, 52, 0.42)', 'rgba(48, 44, 40, 0.4)', 1.05, 9);
    drawBambooCluster(870, 0, 740, 270, 'rgba(38, 30, 28, 0.5)', 'rgba(32, 24, 24, 0.42)', 1.1, 10);
    drawBambooCluster(990, 20, 880, 360, 'rgba(68, 62, 55, 0.38)', 'rgba(52, 46, 42, 0.35)', 1.0, 8);

    // Highlight silver-sage & warm cream bamboo clusters (prominent top & center cascade)
    drawBambooCluster(185, 0, 305, 290, 'rgba(178, 174, 160, 0.65)', 'rgba(130, 124, 112, 0.55)', 0.95, 9);
    drawBambooCluster(510, 0, 565, 315, 'rgba(210, 205, 190, 0.88)', 'rgba(148, 142, 130, 0.72)', 1.05, 12);
    drawBambooCluster(555, 0, 650, 285, 'rgba(195, 190, 176, 0.78)', 'rgba(138, 132, 122, 0.65)', 0.92, 10);
    drawBambooCluster(830, 0, 785, 240, 'rgba(182, 178, 165, 0.68)', 'rgba(128, 124, 114, 0.55)', 0.9, 8);

    // Subtle coral/terracotta botanical accents near bottom center like the photo
    [
      { x: 465, y: 375, s: 1.0 },
      { x: 525, y: 405, s: 0.8 },
    ].forEach(({ x, y, s }) => {
      for (let k = 0; k < 5; k++) {
        drawLeaf(x, y, 16 * s, 4.5 * s, -Math.PI * 0.8 + k * 0.32, 'rgba(198, 102, 92, 0.72)');
      }
    });

    // Stylized flying birds (swallows) in upper center-right
    const drawBird = (bx: number, by: number, scale: number, tilt: number) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ddd7c9';
      ctx.beginPath();
      ctx.moveTo(-18, -4);
      ctx.quadraticCurveTo(-7, -14, 0, -2);
      ctx.quadraticCurveTo(9, -15, 21, -5);
      ctx.quadraticCurveTo(9, -4, 2, 4);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-2, 3);
      ctx.quadraticCurveTo(-10, -2, -18, -4);
      ctx.fill();
      ctx.restore();
    };
    drawBird(642, 102, 1.05, -0.2);
    drawBird(616, 138, 0.78, 0.14);
    drawBird(664, 146, 0.85, -0.1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildDoubleBedGroup(w: number, h: number, colorHex?: string): THREE.Group {
  const group = new THREE.Group();
  const fabricColor = colorHex ? new THREE.Color(colorHex) : new THREE.Color(0xd4cbc0);
  const fabricMat = new THREE.MeshStandardMaterial({
    color: fabricColor,
    roughness: 0.9,
    metalness: 0.02,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: fabricColor.clone().multiplyScalar(0.88),
    roughness: 0.92,
    metalness: 0.02,
  });
  const glideMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.65,
    metalness: 0.25,
  });
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xc29b68,
    roughness: 0.72,
    metalness: 0.04,
  });
  const mattressMat = new THREE.MeshStandardMaterial({
    color: 0xf8f7f3,
    roughness: 0.84,
    metalness: 0,
  });
  const duvetMat = new THREE.MeshStandardMaterial({
    color: 0xe9e2d8,
    roughness: 0.88,
    metalness: 0,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0,
  });

  // 1. Plush rounded-top upholstered headboard (+X local side)
  const hbHalfZ = Math.max(0.45, h / 2 - 0.015);
  const hbBotY = 0.03;
  const hbTopY = 1.01;
  const hbTopRadius = Math.min(0.15, hbHalfZ * 0.24);
  const hbShape = new THREE.Shape();
  hbShape.moveTo(-hbHalfZ, hbBotY);
  hbShape.lineTo(hbHalfZ, hbBotY);
  hbShape.lineTo(hbHalfZ - 0.015, hbTopY - hbTopRadius);
  hbShape.quadraticCurveTo(hbHalfZ - 0.02, hbTopY, hbHalfZ - hbTopRadius, hbTopY);
  hbShape.lineTo(-hbHalfZ + hbTopRadius, hbTopY);
  hbShape.quadraticCurveTo(-hbHalfZ + 0.02, hbTopY, -hbHalfZ + 0.015, hbTopY - hbTopRadius);
  hbShape.closePath();

  const hbGeo = new THREE.ExtrudeGeometry(hbShape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 4,
  });
  hbGeo.rotateY(Math.PI / 2);
  const headboard = new THREE.Mesh(hbGeo, fabricMat);
  headboard.position.set(w / 2 - 0.12, 0, 0);
  headboard.castShadow = true;
  headboard.receiveShadow = true;
  group.add(headboard);

  // 2. Thick rounded-corner upholstered perimeter frame (giroletto imbottito)
  const footX = -w / 2 + 0.024;
  const backX = w / 2 - 0.115;
  const halfFrameZ = Math.max(0.42, h / 2 - 0.02);
  const frontCornerR = Math.min(0.17, halfFrameZ * 0.28);
  const backCornerR = 0.03;

  const frameShape = new THREE.Shape();
  frameShape.moveTo(footX + frontCornerR, -halfFrameZ);
  frameShape.lineTo(backX - backCornerR, -halfFrameZ);
  frameShape.quadraticCurveTo(backX, -halfFrameZ, backX, -halfFrameZ + backCornerR);
  frameShape.lineTo(backX, halfFrameZ - backCornerR);
  frameShape.quadraticCurveTo(backX, halfFrameZ, backX - backCornerR, halfFrameZ);
  frameShape.lineTo(footX + frontCornerR, halfFrameZ);
  frameShape.quadraticCurveTo(footX, halfFrameZ, footX, halfFrameZ - frontCornerR);
  frameShape.lineTo(footX, -halfFrameZ + frontCornerR);
  frameShape.quadraticCurveTo(footX, -halfFrameZ, footX + frontCornerR, -halfFrameZ);

  const railThick = 0.115;
  const innerMinX = footX + railThick;
  const innerMaxX = backX - 0.02;
  const innerHalfZ = Math.max(0.28, halfFrameZ - railThick);
  const holePath = new THREE.Path();
  holePath.moveTo(innerMinX, -innerHalfZ);
  holePath.lineTo(innerMaxX, -innerHalfZ);
  holePath.lineTo(innerMaxX, innerHalfZ);
  holePath.lineTo(innerMinX, innerHalfZ);
  holePath.closePath();
  frameShape.holes.push(holePath);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.27,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  frameGeo.rotateX(-Math.PI / 2);
  const frameMesh = new THREE.Mesh(frameGeo, fabricMat);
  frameMesh.position.set(0, 0.04, 0);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // Subtle recessed dark feet & visible inner wooden slat border
  [
    [footX + 0.16, -halfFrameZ + 0.12],
    [footX + 0.16, halfFrameZ - 0.12],
    [backX - 0.08, -halfFrameZ + 0.12],
    [backX - 0.08, halfFrameZ - 0.12],
  ].forEach(([gx, gz]) => {
    const glide = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.022, 10), glideMat);
    glide.position.set(gx, 0.011, gz);
    group.add(glide);
  });

  const slatsDeck = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.4, innerMaxX - innerMinX - 0.01), 0.03, innerHalfZ * 1.96),
    slatMat
  );
  slatsDeck.position.set((innerMinX + innerMaxX) / 2, 0.165, 0);
  slatsDeck.receiveShadow = true;
  group.add(slatsDeck);

  // 3. Fitted mattress inset inside the rounded beige upholstered frame
  const matLen = Math.max(0.5, innerMaxX - innerMinX - 0.015);
  const matWid = Math.max(0.5, innerHalfZ * 2 - 0.015);
  const matCx = (innerMinX + innerMaxX) / 2;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(matLen, 0.21, matWid), mattressMat);
  mattress.position.set(matCx, 0.285, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  group.add(mattress);

  // Neat folded duvet & linen runner leaving the plush perimeter rails visible
  const duvetLen = matLen * 0.64;
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(duvetLen, 0.055, matWid + 0.025), duvetMat);
  duvet.position.set(innerMinX + duvetLen / 2 + 0.01, 0.395, 0);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  group.add(duvet);

  const foldBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.062, matWid + 0.03), seamMat);
  foldBar.position.set(innerMinX + duvetLen + 0.06, 0.396, 0);
  foldBar.castShadow = true;
  group.add(foldBar);

  // 4. Two plush pillows resting against the rounded headboard
  const pillowW = Math.min(0.68, matWid * 0.42);
  [-matWid * 0.24, matWid * 0.24].forEach((pz) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.11, pillowW), pillowMat);
    pillow.position.set(innerMaxX - 0.26, 0.435, pz);
    pillow.rotation.z = -0.18;
    pillow.castShadow = true;
    group.add(pillow);
  });

  return group;
}

function buildNightstandGroup(w: number, h: number, colorHex?: string): THREE.Group {
  const group = new THREE.Group();
  const bodyColor = colorHex ? new THREE.Color(colorHex) : new THREE.Color(0xbab4ac);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.48,
    metalness: 0.04,
  });
  const grooveMat = new THREE.MeshStandardMaterial({
    color: 0x3b3835,
    roughness: 0.72,
    metalness: 0.1,
  });
  const glassTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b6660,
    roughness: 0.16,
    metalness: 0.14,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });

  const totalH = 0.48;
  const plinthH = 0.022;
  const carcaseH = totalH - plinthH - 0.016;

  // Recessed dark plinth base
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.18, w - 0.03), plinthH, Math.max(0.18, h - 0.03)),
    grooveMat
  );
  plinth.position.set(0, plinthH / 2, 0);
  group.add(plinth);

  // Main matte greige body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, carcaseH, Math.max(0.2, h - 0.014)), bodyMat);
  body.position.set(0, plinthH + carcaseH / 2, -0.007);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Two clean handleless front drawers (+Z front face) with crisp shadow reveal
  const drawerW = Math.max(0.16, w - 0.01);
  const drawerH = (carcaseH - 0.022) / 2;
  const botDrawer = new THREE.Mesh(new THREE.BoxGeometry(drawerW, drawerH, 0.016), bodyMat);
  botDrawer.position.set(0, plinthH + 0.006 + drawerH / 2, h / 2 - 0.008);
  botDrawer.castShadow = true;
  group.add(botDrawer);

  const topDrawer = new THREE.Mesh(new THREE.BoxGeometry(drawerW, drawerH, 0.016), bodyMat);
  topDrawer.position.set(0, plinthH + 0.016 + drawerH * 1.5, h / 2 - 0.008);
  topDrawer.castShadow = true;
  group.add(topDrawer);

  const reveal = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.14, w - 0.024), 0.006, 0.01),
    grooveMat
  );
  reveal.position.set(0, plinthH + 0.011 + drawerH, h / 2 - 0.01);
  group.add(reveal);

  // Signature raised top rim framing the recessed smoked-glass tray top
  const rimH = 0.016;
  const rimY = totalH - rimH / 2;
  const rimT = 0.018;
  const backRim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, rimT), bodyMat);
  backRim.position.set(0, rimY, -h / 2 + rimT / 2);
  group.add(backRim);

  const frontRim = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, rimT), bodyMat);
  frontRim.position.set(0, rimY, h / 2 - rimT / 2);
  group.add(frontRim);

  [-w / 2 + rimT / 2, w / 2 - rimT / 2].forEach((rx) => {
    const sideRim = new THREE.Mesh(
      new THREE.BoxGeometry(rimT, rimH, Math.max(0.1, h - rimT * 2)),
      bodyMat
    );
    sideRim.position.set(rx, rimY, 0);
    group.add(sideRim);
  });

  const trayInlay = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.14, w - rimT * 2), 0.008, Math.max(0.14, h - rimT * 2)),
    glassTopMat
  );
  trayInlay.position.set(0, totalH - 0.011, 0);
  trayInlay.receiveShadow = true;
  group.add(trayInlay);

  return group;
}

function buildSofaLGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.02 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.02 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe0e7ff, roughness: 0.82 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.55, metalness: 0.1 });

  const wingW = 0.92;
  const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.28, h), fabricMat);
  baseLeft.position.set(-w / 2 + wingW / 2, 0.18, 0);
  baseLeft.castShadow = true;
  baseLeft.receiveShadow = true;
  group.add(baseLeft);

  const botH = 0.92;
  const baseBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, botH), fabricMat);
  baseBot.position.set(0, 0.18, h / 2 - botH / 2);
  baseBot.castShadow = true;
  baseBot.receiveShadow = true;
  group.add(baseBot);

  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, h), fabricMat);
  backLeft.position.set(-w / 2 + 0.11, 0.4, 0);
  backLeft.castShadow = true;
  group.add(backLeft);

  const backBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, 0.22), fabricMat);
  backBot.position.set(0, 0.4, h / 2 - 0.11);
  backBot.castShadow = true;
  group.add(backBot);

  const armRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, botH), fabricMat);
  armRight.position.set(w / 2 - 0.09, 0.31, h / 2 - botH / 2);
  armRight.castShadow = true;
  group.add(armRight);

  const seatCushionLeft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, h - 0.24), cushionMat);
  seatCushionLeft.position.set(-w / 2 + 0.54, 0.37, -0.06);
  seatCushionLeft.castShadow = true;
  group.add(seatCushionLeft);

  const seatCushionBot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.38, 0.14, 0.68), cushionMat);
  seatCushionBot.position.set(0.08, 0.37, h / 2 - 0.54);
  seatCushionBot.castShadow = true;
  group.add(seatCushionBot);

  const throwPillow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.14), accentMat);
  throwPillow.position.set(w / 2 - 0.42, 0.56, h / 2 - 0.32);
  throwPillow.rotation.set(-0.22, -0.35, 0);
  group.add(throwPillow);

  [
    [-w / 2 + 0.08, -h / 2 + 0.08],
    [-w / 2 + 0.08, h / 2 - 0.08],
    [w / 2 - 0.08, h / 2 - 0.08],
    [w / 2 - 0.08, h / 2 - botH + 0.08],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.08, 8), legMat);
    leg.position.set(lx, 0.04, lz);
    group.add(leg);
  });

  return group;
}

function buildSofa2Group(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x6b8f71, roughness: 0.86, metalness: 0.02 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x9bb89e, roughness: 0.84, metalness: 0.02 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, h), fabricMat);
  base.position.set(0, 0.18, 0);
  base.castShadow = true;
  group.add(base);

  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, 0.18), fabricMat);
  back.position.set(0, 0.38, h / 2 - 0.09);
  back.castShadow = true;
  group.add(back);

  [-w / 2 + 0.09, w / 2 - 0.09].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, h), fabricMat);
    arm.position.set(ax, 0.28, 0);
    arm.castShadow = true;
    group.add(arm);
  });

  [-w * 0.22, w * 0.22].forEach((cx) => {
    const cush = new THREE.Mesh(new THREE.BoxGeometry(w * 0.41, 0.13, h - 0.22), cushionMat);
    cush.position.set(cx, 0.38, -0.06);
    cush.castShadow = true;
    group.add(cush);
  });

  return group;
}

function buildPianoGroup(w: number, h: number, keysTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.22, metalness: 0.15 });
  const keysMat = new THREE.MeshStandardMaterial({ map: keysTex, roughness: 0.35, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, h * 0.62), ebonyMat);
  lowerBody.position.set(0, 0.36, h * 0.14);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, h * 0.48), ebonyMat);
  upperBody.position.set(0, 0.94, h * 0.22);
  upperBody.castShadow = true;
  group.add(upperBody);

  const keybed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, h * 0.45), ebonyMat);
  keybed.position.set(0, 0.72, -h * 0.12);
  keybed.castShadow = true;
  group.add(keybed);

  const keysMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h * 0.34), keysMat);
  keysMesh.rotation.x = -Math.PI / 2;
  keysMesh.position.set(0, 0.765, -h * 0.14);
  group.add(keysMesh);

  [-0.08, 0, 0.08].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.08), brassMat);
    pedal.position.set(px, 0.05, -0.04);
    group.add(pedal);
  });

  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.34), ebonyMat);
  benchTop.position.set(0, 0.46, -h * 0.72);
  benchTop.castShadow = true;
  group.add(benchTop);

  [
    [-0.33, -h * 0.72 - 0.12],
    [0.33, -h * 0.72 - 0.12],
    [-0.33, -h * 0.72 + 0.12],
    [0.33, -h * 0.72 + 0.12],
  ].forEach(([bx, bz]) => {
    const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), ebonyMat);
    bLeg.position.set(bx, 0.22, bz);
    group.add(bLeg);
  });

  return group;
}

function buildTableGroup(w: number, h: number, withLamp: boolean): THREE.Group {
  const group = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: 0xd6b48c, roughness: 0.55, metalness: 0.05 });
  const metalLegMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.82 });

  const tableH = withLamp ? 0.72 : 0.48;
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, h), topMat);
  top.position.set(0, tableH, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const lx = w / 2 - 0.08;
  const lz = h / 2 - 0.08;
  [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ].forEach(([px, pz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, tableH, 10), metalLegMat);
    leg.position.set(px, tableH / 2, pz);
    leg.castShadow = true;
    group.add(leg);
  });

  if (withLamp) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 16), metalLegMat);
    base.position.set(-w * 0.25, tableH + 0.05, 0);
    group.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 10), metalLegMat);
    stem.position.set(-w * 0.25, tableH + 0.18, 0);
    group.add(stem);

    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.35,
        roughness: 0.6,
      })
    );
    shade.position.set(-w * 0.25, tableH + 0.34, 0);
    shade.castShadow = true;
    group.add(shade);
  }

  return group;
}

function buildToiletGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.05 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.9 });

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, h * 0.8), porcelainMat);
  tank.position.set(w / 2 - 0.12, 0.38, 0);
  tank.castShadow = true;
  group.add(tank);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.36, h * 0.28, 0.38, 18), porcelainMat);
  bowl.position.set(-0.08, 0.19, 0);
  bowl.castShadow = true;
  group.add(bowl);

  const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), chromeMat);
  flushBtn.position.set(w / 2 - 0.12, 0.75, 0);
  group.add(flushBtn);

  return group;
}

function buildVanityGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.05 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.05 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.18, metalness: 0.9 });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.54, h), cabMat);
  cab.position.set(0, 0.42, 0);
  cab.castShadow = true;
  group.add(cab);

  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, h + 0.04), topMat);
  top.position.set(0, 0.72, 0);
  group.add(top);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.1, 16), topMat);
  basin.position.set(0, 0.79, 0);
  group.add(basin);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 10), chromeMat);
  faucet.position.set(0, 0.83, -h * 0.26);
  group.add(faucet);

  return group;
}

function buildKitchenCounterGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.05 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.2 });
  const sinkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.3 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.84, h), cabMat);
  base.position.set(0, 0.42, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, h + 0.04), topMat);
  counterTop.position.set(0, 0.865, 0);
  counterTop.castShadow = true;
  group.add(counterTop);

  const sink = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.03, 0.46), sinkMat);
  sink.position.set(0, 0.895, -h * 0.24);
  group.add(sink);

  const hob = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.02, 0.56), glassMat);
  hob.position.set(0, 0.895, h * 0.22);
  group.add(hob);

  return group;
}

function buildShelfGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd6b48c, roughness: 0.7, metalness: 0 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.65, metalness: 0.05 });

  [
    [-w / 2 + 0.04, -h / 2 + 0.04],
    [w / 2 - 0.04, -h / 2 + 0.04],
    [-w / 2 + 0.04, h / 2 - 0.04],
    [w / 2 - 0.04, h / 2 - 0.04],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.35, 0.04), metalMat);
    post.position.set(px, 0.675, pz);
    group.add(post);
  });

  [0.2, 0.72, 1.25].forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, h), woodMat);
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    group.add(shelf);
  });

  const bin1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, h * 0.78), boxMat);
  bin1.position.set(-w * 0.25, 0.86, 0);
  group.add(bin1);

  return group;
}

function buildDeskGroup(w: number, h: number, colorHex?: string): THREE.Group {
  const group = new THREE.Group();
  const topColor = colorHex ? new THREE.Color(colorHex) : new THREE.Color(0x18181b);
  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.54,
    metalness: 0.08,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.34,
    metalness: 0.76,
  });
  const matMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.88,
    metalness: 0.02,
  });
  const grommetMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.26,
    metalness: 0.82,
  });

  const deskHeight = 0.75;
  const topThick = 0.032;
  const legH = deskHeight - topThick;

  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(w, topThick, h), topMat);
  topMesh.position.set(0, deskHeight - topThick / 2, 0);
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  const apronW = Math.max(0.2, w - 0.14);
  const apronD = Math.max(0.14, h - 0.14);
  const apronBack = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.045, 0.026), legMat);
  apronBack.position.set(0, legH - 0.022, -apronD / 2);
  apronBack.castShadow = true;
  group.add(apronBack);

  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.026, 0.026), legMat);
  stretcher.position.set(0, 0.22, -apronD / 2);
  stretcher.castShadow = true;
  group.add(stretcher);

  const legX = Math.max(0.08, w / 2 - 0.05);
  const legZ = Math.max(0.08, h / 2 - 0.05);
  [
    [-legX, -legZ],
    [legX, -legZ],
    [-legX, legZ],
    [legX, legZ],
  ].forEach(([px, pz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.042, legH, 0.042), legMat);
    leg.position.set(px, legH / 2, pz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  });

  const padW = Math.min(0.68, Math.max(0.24, w * 0.56));
  const padH = Math.min(0.32, Math.max(0.16, h * 0.5));
  const deskPad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.005, padH), matMat);
  deskPad.position.set(0, deskHeight + 0.0025, h * 0.11);
  deskPad.receiveShadow = true;
  group.add(deskPad);

  const grommet = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.006, 16), grommetMat);
  grommet.position.set(0, deskHeight + 0.003, -h / 2 + Math.min(0.085, h * 0.18));
  group.add(grommet);

  return group;
}

function buildRobotGroup(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.12 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 });
  const lidarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  const mainDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.185, 0.085, 28), bodyMat);
  mainDisc.position.y = 0.05;
  mainDisc.castShadow = true;
  group.add(mainDisc);

  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.045, 28, 1, false, 0, Math.PI), darkTrimMat);
  bumper.position.y = 0.042;
  group.add(bumper);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.036, 20), lidarMat);
  turret.position.set(0, 0.105, -0.02);
  turret.castShadow = true;
  group.add(turret);

  const statusRing = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.038, 20), accentMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.set(0, 0.125, -0.02);
  group.add(statusRing);

  return group;
}

function buildRobotDockGroup(): THREE.Group {
  const group = new THREE.Group();
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.1 });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.5 });

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.36), plasticMat);
  ramp.position.set(0, 0.015, 0);
  ramp.receiveShadow = true;
  group.add(ramp);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.14), plasticMat);
  tower.position.set(0, 0.17, -0.11);
  tower.castShadow = true;
  group.add(tower);

  const irPanel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.02), frontMat);
  irPanel.position.set(0, 0.17, -0.035);
  group.add(irPanel);

  return group;
}

interface ProjectedLabel {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'room' | 'wall' | 'measure' | 'compass';
  blocked?: boolean;
}

export function HouseMap3D({
  plan,
  selectedRoomId,
  selectedWallId,
  selectedDoorId = null,
  selectedEdgeIndex = null,
  selectedFurnitureId = null,
  multiSelection = [],
  onSelectRoom,
  onSelectWall,
  onSelectDoor,
  onSelectEdge,
  onSelectFurniture,
  onCtrlSelectTarget,
  showFurniture,
  showLabels,
  showMeasurements,
  onToggleMeasurements,
  isDark = false,
  readOnly = false,
  canQuickEditSegments = !readOnly,
  allowEditLocked = false,
  autoSafeWallIds = [],
  autoSafeDoorIds = [],
  mismatchWallIds = [],
  mismatchDoorIds = [],
  mismatchOpenBoundaryIds = [],
  validateRoomPolygonChange,
  onUpdateRoomPolygon,
  validateWallMeasureDrag,
  onCommitWallMeasureDrag,
  onUpdateDoorRange,
  validateDoorRangeChange,
  onMoveDoorPerpendicular,
  validateMoveDoorPerpendicular,
  onMoveMultiSelection,
  validateMoveMultiSelection,
  onUpdateFurniture,
  onLongPressWall,
  focusRequest,
}: HouseMap3DProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const [highWalls, setHighWalls] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('iso');
  const [simulateRobot, setSimulateRobot] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [isDraggingSegment, setIsDraggingSegment] = useState(false);

  // Reactive refs so Three.js mount stays stable across React updates
  const planRef = useRef(plan);
  planRef.current = plan;
  const selectedRoomIdRef = useRef<FloorPlanRoomId | null>(selectedRoomId);
  selectedRoomIdRef.current = selectedRoomId;
  const selectedWallIdRef = useRef<string | null>(selectedWallId);
  selectedWallIdRef.current = selectedWallId;
  const selectedDoorIdRef = useRef<string | null>(selectedDoorId);
  selectedDoorIdRef.current = selectedDoorId;
  const selectedEdgeIndexRef = useRef<number | null>(selectedEdgeIndex);
  selectedEdgeIndexRef.current = selectedEdgeIndex;
  const selectedFurnitureIdRef = useRef<string | null>(selectedFurnitureId);
  selectedFurnitureIdRef.current = selectedFurnitureId;
  const multiSelectionRef = useRef<MultiSelectTarget[]>(multiSelection);
  multiSelectionRef.current = multiSelection;
  const showFurnitureRef = useRef(showFurniture);
  showFurnitureRef.current = showFurniture;
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const showMeasurementsRef = useRef(showMeasurements);
  showMeasurementsRef.current = showMeasurements;
  const highWallsRef = useRef(highWalls);
  highWallsRef.current = highWalls;
  const simulateRobotRef = useRef(simulateRobot);
  simulateRobotRef.current = simulateRobot;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const canQuickEditSegmentsRef = useRef(canQuickEditSegments);
  canQuickEditSegmentsRef.current = canQuickEditSegments;
  const allowEditLockedRef = useRef(allowEditLocked);
  allowEditLockedRef.current = allowEditLocked;
  const autoSafeWallIdsRef = useRef<string[]>(autoSafeWallIds);
  autoSafeWallIdsRef.current = autoSafeWallIds;
  const autoSafeDoorIdsRef = useRef<string[]>(autoSafeDoorIds);
  autoSafeDoorIdsRef.current = autoSafeDoorIds;
  const mismatchWallIdsRef = useRef<string[]>(mismatchWallIds);
  mismatchWallIdsRef.current = mismatchWallIds;
  const mismatchDoorIdsRef = useRef<string[]>(mismatchDoorIds);
  mismatchDoorIdsRef.current = mismatchDoorIds;
  const mismatchOpenBoundaryIdsRef = useRef<string[]>(mismatchOpenBoundaryIds);
  mismatchOpenBoundaryIdsRef.current = mismatchOpenBoundaryIds;
  const validateRoomPolygonChangeRef = useRef(validateRoomPolygonChange);
  validateRoomPolygonChangeRef.current = validateRoomPolygonChange;
  const onSelectRoomRef = useRef(onSelectRoom);
  onSelectRoomRef.current = onSelectRoom;
  const onSelectWallRef = useRef(onSelectWall);
  onSelectWallRef.current = onSelectWall;
  const onSelectDoorRef = useRef(onSelectDoor);
  onSelectDoorRef.current = onSelectDoor;
  const onSelectEdgeRef = useRef(onSelectEdge);
  onSelectEdgeRef.current = onSelectEdge;
  const onSelectFurnitureRef = useRef(onSelectFurniture);
  onSelectFurnitureRef.current = onSelectFurniture;
  const onCtrlSelectTargetRef = useRef(onCtrlSelectTarget);
  onCtrlSelectTargetRef.current = onCtrlSelectTarget;
  const onUpdateRoomPolygonRef = useRef(onUpdateRoomPolygon);
  onUpdateRoomPolygonRef.current = onUpdateRoomPolygon;
  const validateWallMeasureDragRef = useRef(validateWallMeasureDrag);
  validateWallMeasureDragRef.current = validateWallMeasureDrag;
  const onCommitWallMeasureDragRef = useRef(onCommitWallMeasureDrag);
  onCommitWallMeasureDragRef.current = onCommitWallMeasureDrag;
  const onUpdateDoorRangeRef = useRef(onUpdateDoorRange);
  onUpdateDoorRangeRef.current = onUpdateDoorRange;
  const validateDoorRangeChangeRef = useRef(validateDoorRangeChange);
  validateDoorRangeChangeRef.current = validateDoorRangeChange;
  const onMoveDoorPerpendicularRef = useRef(onMoveDoorPerpendicular);
  onMoveDoorPerpendicularRef.current = onMoveDoorPerpendicular;
  const validateMoveDoorPerpendicularRef = useRef(validateMoveDoorPerpendicular);
  validateMoveDoorPerpendicularRef.current = validateMoveDoorPerpendicular;
  const onMoveMultiSelectionRef = useRef(onMoveMultiSelection);
  onMoveMultiSelectionRef.current = onMoveMultiSelection;
  const validateMoveMultiSelectionRef = useRef(validateMoveMultiSelection);
  validateMoveMultiSelectionRef.current = validateMoveMultiSelection;
  const onUpdateFurnitureRef = useRef(onUpdateFurniture);
  onUpdateFurnitureRef.current = onUpdateFurniture;
  const onLongPressWallRef = useRef(onLongPressWall);
  onLongPressWallRef.current = onLongPressWall;

  const sceneApiRef = useRef<{
    requestRender: () => void;
    applyTheme: (dark: boolean) => void;
    syncVisibility: () => void;
    syncSelectionState: () => void;
    rebuildPlanGeometry: () => void;
    animateCameraTo: (pos: [number, number, number], target: [number, number, number]) => void;
    focusRoom: (roomId: FloorPlanRoomId) => void;
  } | null>(null);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL non disponibile su questo dispositivo per la vista 3D.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const initW = Math.max(1, mountEl.clientWidth);
    const initH = Math.max(1, mountEl.clientHeight);
    renderer.setSize(initW, initH, false);

    const scene = new THREE.Scene();
    const lightBgHex = 0xf1f5f9;
    const darkBgHex = 0x111419;
    scene.background = new THREE.Color(isDarkRef.current ? darkBgHex : lightBgHex);
    scene.fog = new THREE.FogExp2(isDarkRef.current ? darkBgHex : lightBgHex, 0.012);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.15, 130);
    camera.position.set(...ROOM_CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ROOM_CAMERA_PRESETS.iso.target);
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

    // 3-Point Architectural Lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.74);
    hemiLight.position.set(0, 14, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.45);
    keyLight.position.set(9.5, 17, 8.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 46;
    const d = 13.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.45);
    rimLight.position.set(-9, 10, -8);
    scene.add(rimLight);

    // Textures & Shared Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const parquetTex = createProceduralWoodTexture(maxAniso);
    const terraceTileTex = createProceduralTileTexture('#e6dbc8', '#b8a890', 7, maxAniso);
    const rugTex = createRugTexture(maxAniso);
    const noGoTex = createNoGoStripeTexture(maxAniso);
    const pianoKeysTex = createPianoKeysTexture(maxAniso);
    const masterWallpaperTex = createMasterWallpaperTexture(maxAniso);

    const surroundMat = new THREE.MeshStandardMaterial({
      color: isDarkRef.current ? 0x171b22 : 0xe2e8f0,
      roughness: 0.94,
      metalness: 0,
    });
    const surroundGround = new THREE.Mesh(new THREE.CircleGeometry(42, 48), surroundMat);
    surroundGround.rotation.x = -Math.PI / 2;
    surroundGround.position.y = -0.14;
    surroundGround.receiveShadow = true;
    scene.add(surroundGround);

    const floorMaterials: Record<string, THREE.MeshStandardMaterial> = {
      parquet: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.48, metalness: 0.04 }),
      corridor: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.48, metalness: 0.04 }),
      tile_bath: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.48, metalness: 0.04 }),
      tile_kitchen: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.48, metalness: 0.04 }),
      tile_utility: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.48, metalness: 0.04 }),
      terrace: new THREE.MeshStandardMaterial({ map: terraceTileTex, roughness: 0.65, metalness: 0.04 }),
    };

    const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.05 });
    const terraceSlabMat = new THREE.MeshStandardMaterial({ color: 0xb6a997, roughness: 0.88, metalness: 0.04 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, metalness: 0.02 });
    const masterWallpaperMat = new THREE.MeshStandardMaterial({
      map: masterWallpaperTex,
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const wallUnsafeMat = new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      emissive: 0xdc2626,
      emissiveIntensity: 0.24,
      roughness: 0.62,
      metalness: 0.04,
    });
    const wallAutoSafeMat = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      emissive: 0x16a34a,
      emissiveIntensity: 0.22,
      roughness: 0.62,
      metalness: 0.04,
    });
    const wallSelectedMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.3,
      roughness: 0.5,
      metalness: 0.1,
    });
    const wallMismatchMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xc026d3,
      emissiveIntensity: 0.36,
      roughness: 0.48,
      metalness: 0.08,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.1 });
    const wallCapUnsafeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.14 });
    const wallCapAutoSafeMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5, metalness: 0.14 });
    const wallCapSelectedMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.2 });
    const wallCapMismatchMat = new THREE.MeshStandardMaterial({
      color: 0xa21caf,
      emissive: 0x86198f,
      emissiveIntensity: 0.26,
      roughness: 0.45,
      metalness: 0.16,
    });
    const columnMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72, metalness: 0.05 });
    const columnCapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.15 });
    const battiscopaMat = new THREE.MeshStandardMaterial({
      color: isDarkRef.current ? 0xf1f5f9 : 0xffffff,
      roughness: 0.34,
      metalness: 0.04,
    });

    const parapetCurbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75, metalness: 0.08 });
    const parapetRailMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 });
    const parapetUnsafeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.26,
      roughness: 0.45,
      metalness: 0.18,
    });
    const parapetAutoSafeMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.24,
      roughness: 0.45,
      metalness: 0.18,
    });
    const parapetMismatchMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.34,
      roughness: 0.42,
      metalness: 0.18,
    });
    const parapetGlassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.3,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    });
    const parapetSelectedMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.2,
    });

    const snackStripMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.2,
    });
    const snackCounterMat = new THREE.MeshStandardMaterial({ color: 0xd6b48c, roughness: 0.45, metalness: 0.06 });
    const snackLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
    const doorLeafMat = new THREE.MeshStandardMaterial({
      color: 0xf5f5f4,
      roughness: 0.42,
      metalness: 0.04,
    });
    const doorWhiteCasingMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.38,
      metalness: 0.04,
    });
    const doorBeigeBrownMat = new THREE.MeshStandardMaterial({
      color: 0xa38568,
      roughness: 0.46,
      metalness: 0.06,
    });
    const doorTrackMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.32,
      metalness: 0.72,
    });
    const doorFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.55,
    });
    const doorCasingMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
      metalness: 0.04,
    });
    const doorHandleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.88,
    });
    const doorKeyMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.16,
      metalness: 0.92,
    });
    const keyholeDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.2,
    });
    const vetrataGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const doorHitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const doorSwingLineMat = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.7,
    });
    const doorAutoSafeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x15803d,
      emissiveIntensity: 0.3,
      roughness: 0.45,
      metalness: 0.14,
    });
    const doorAutoSafeLeafMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x16a34a,
      emissiveIntensity: 0.22,
      roughness: 0.48,
      metalness: 0.08,
    });
    const doorAutoSafeGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x86efac,
      emissive: 0x22c55e,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const doorAutoSafeStripMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.36,
      roughness: 0.36,
      metalness: 0.15,
    });
    const doorAutoSafeSwingLineMat = new THREE.LineBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.82,
    });
    const doorMismatchFrameMat = new THREE.MeshStandardMaterial({
      color: 0xa21caf,
      emissive: 0xc026d3,
      emissiveIntensity: 0.36,
      roughness: 0.42,
      metalness: 0.16,
    });
    const doorMismatchLeafMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xd946ef,
      emissiveIntensity: 0.28,
      roughness: 0.46,
      metalness: 0.08,
    });
    const doorMismatchGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5d0fe,
      emissive: 0xd946ef,
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const doorMismatchStripMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xc026d3,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.16,
    });
    const doorMismatchSwingLineMat = new THREE.LineBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.88,
    });

    const openBoundaryMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.14,
      transparent: true,
      opacity: 0.88,
    });
    const openBoundaryMismatchMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.38,
      roughness: 0.4,
      metalness: 0.16,
    });
    const openBoundarySelectedMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.18,
    });
    const openBoundaryHitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    // Dynamic Scene Containers (rebuilt whenever custom room definitions / walls / snack bar change)
    const dynamicRoomsGroup = new THREE.Group();
    const dynamicOpenBoundariesGroup = new THREE.Group();
    const wallsPivot = new THREE.Group();
    const selectedWallOverlayGroup = new THREE.Group();
    wallsPivot.add(selectedWallOverlayGroup);
    const battiscopaGroup = new THREE.Group();
    const dynamicParapetsGroup = new THREE.Group();
    const dynamicSnackGroup = new THREE.Group();
    const doorsPivot = new THREE.Group();
    const lintelGroup = new THREE.Group();
    const dynamicDoorsFloorGroup = new THREE.Group();
    doorsPivot.add(lintelGroup);

    scene.add(dynamicRoomsGroup);
    scene.add(dynamicOpenBoundariesGroup);
    scene.add(wallsPivot);
    scene.add(battiscopaGroup);
    scene.add(dynamicParapetsGroup);
    scene.add(dynamicSnackGroup);
    scene.add(doorsPivot);
    scene.add(dynamicDoorsFloorGroup);

    interface DoorRuntimeEntry {
      id: string;
      label: string;
      midX: number;
      midZ: number;
      topY: number;
      targetOpen: boolean;
      progress: number;
      pivot?: THREE.Group;
      closedRotY?: number;
      openRotY?: number;
      pivot2?: THREE.Group;
      closedRotY2?: number;
      openRotY2?: number;
      slidingMesh?: THREE.Object3D;
      axis?: 'x' | 'z';
      closedPos?: number;
      openPos?: number;
    }
    const doorOpenMap = new Map<string, boolean>();
    const doorAnimEntries: DoorRuntimeEntry[] = [];
    let doorFeedbackState: {
      id: string;
      label: string;
      open: boolean;
      x: number;
      y: number;
      z: number;
      until: number;
    } | null = null;
    let doorFeedbackTimerId: number | null = null;

    // 3D Direct Segment Drag Gizmos & Live Ghost Preview
    const gizmoGroup = new THREE.Group();
    gizmoGroup.visible = false;
    scene.add(gizmoGroup);

    const gizmoEndMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.25,
      metalness: 0.15,
    });
    const gizmoEndHoverMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.15,
    });
    const gizmoOffsetMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.15,
    });
    const gizmoOffsetHoverMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.15,
    });
    const gizmoHitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const gizmoLineMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
    });

    const gizmoAxisLine = new THREE.Line(new THREE.BufferGeometry(), gizmoLineMat);
    gizmoGroup.add(gizmoAxisLine);

    const makeHandle = (
      kind: 'start' | 'end' | 'offset',
      visualGeo: THREE.BufferGeometry,
      visualMat: THREE.Material
    ) => {
      const container = new THREE.Group();
      const vis = new THREE.Mesh(visualGeo, visualMat);
      vis.renderOrder = 10;
      container.add(vis);

      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gizmoHitMat);
      hit.userData.gizmoKind = kind;
      container.add(hit);

      gizmoGroup.add(container);
      return { container, vis, hit };
    };

    const startHandle = makeHandle('start', new THREE.SphereGeometry(0.145, 18, 14), gizmoEndMat);
    const endHandle = makeHandle('end', new THREE.SphereGeometry(0.145, 18, 14), gizmoEndMat);
    const offsetHandle = makeHandle('offset', new THREE.OctahedronGeometry(0.16, 0), gizmoOffsetMat);
    const gizmoHitMeshes: THREE.Mesh[] = [startHandle.hit, endHandle.hit, offsetHandle.hit];

    const dragGhostGroup = new THREE.Group();
    dragGhostGroup.visible = false;
    scene.add(dragGhostGroup);

    const ghostFloorMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ghostBorderMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
    });
    const ghostEdgeBarMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ghostBlockedFloorMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ghostBlockedBorderMat = new THREE.LineBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.95,
    });
    const ghostBlockedEdgeBarMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const selectedEdgeGroup = new THREE.Group();
    selectedEdgeGroup.visible = false;
    scene.add(selectedEdgeGroup);
    const selectedEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const selectedDoorGroup = new THREE.Group();
    selectedDoorGroup.visible = false;
    scene.add(selectedDoorGroup);
    const selectedDoorMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });

    type Active3dDragState = {
      pointerId: number;
      kind: 'start' | 'end' | 'offset';
      roomId: FloorPlanRoomId;
      edgeIdx: number;
      wallId?: string;
      measureRoomId: FloorPlanRoomId;
      useWallMeasureEdit: boolean;
      origPoly: FloorPoint[];
      origLen: number;
      origVisLen: number;
      origVisStart: FloorPoint;
      origVisEnd: FloorPoint;
      tx: number;
      ty: number;
      nx: number;
      ny: number;
      startWorldX: number;
      startWorldZ: number;
      previewPoly: FloorPoint[];
      previewLen: number;
      previewDelta: number;
      previewMidX: number;
      previewMidY: number;
      hasChanged: boolean;
      blockedBy: string[];
      lastCheckedSig: string;
    };

    type ActiveDoor3dDragState = {
      pointerId: number;
      kind: 'start' | 'end' | 'offset';
      subMode: 'resize_start' | 'resize_end' | 'slide' | 'perp';
      door: FloorDoorway;
      boundsMin: number;
      boundsMax: number;
      origStart: number;
      origEnd: number;
      origPos: number;
      tx: number;
      ty: number;
      nx: number;
      ny: number;
      startWorldX: number;
      startWorldZ: number;
      previewStart: number;
      previewEnd: number;
      previewPos: number;
      previewPerpDelta: number;
      hasChanged: boolean;
      blockedBy: string[];
      lastCheckedSig: string;
    };

    type ActiveMulti3dDragState = {
      pointerId: number;
      items: MultiSelectTarget[];
      centroidX: number;
      centroidY: number;
      startWorldX: number;
      startWorldZ: number;
      dx: number;
      dy: number;
      hasChanged: boolean;
      blockedBy: string[];
      lastCheckedSig: string;
    };

    type ActiveFurniture3dDragState = {
      pointerId: number;
      kind: 'move' | 'rotate';
      furnitureId: string;
      item: FloorFurnitureItem;
      startWorldX: number;
      startWorldZ: number;
      origX: number;
      origY: number;
      origRotDeg: number;
      previewX: number;
      previewY: number;
      previewRotDeg: number;
      hasChanged: boolean;
    };

    let activeDrag: Active3dDragState | null = null;
    let activeDoorDrag: ActiveDoor3dDragState | null = null;
    let activeMultiDrag: ActiveMulti3dDragState | null = null;
    let activeFurnitureDrag: ActiveFurniture3dDragState | null = null;
    let hoveredGizmoKind: 'start' | 'end' | 'offset' | null = null;
    let hoveredFurnitureGizmoKind: 'move' | 'rotate' | null = null;

    const GIZMO_Y = FLOORPLAN_PARAPET_HEIGHT_M + 0.16;

    const furnSelectionGroup = new THREE.Group();
    furnSelectionGroup.visible = false;
    scene.add(furnSelectionGroup);

    const furnOutlineFillMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const furnOutlineBorderMat = new THREE.LineBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.95,
    });
    const furnOutlineGroup = new THREE.Group();
    furnSelectionGroup.add(furnOutlineGroup);

    const furnHandlesGroup = new THREE.Group();
    furnSelectionGroup.add(furnHandlesGroup);

    const furnMoveVis = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gizmoEndMat);
    furnMoveVis.renderOrder = 10;
    const furnMoveHit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gizmoHitMat);
    furnMoveHit.userData.furnitureGizmoKind = 'move';
    const furnMoveContainer = new THREE.Group();
    furnMoveContainer.position.set(0, 0.96, 0);
    furnMoveContainer.add(furnMoveVis, furnMoveHit);
    furnHandlesGroup.add(furnMoveContainer);

    const furnRotateLine = new THREE.Line(new THREE.BufferGeometry(), gizmoLineMat);
    const furnRotateVis = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), gizmoOffsetMat);
    furnRotateVis.renderOrder = 10;
    const furnRotateHit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gizmoHitMat);
    furnRotateHit.userData.furnitureGizmoKind = 'rotate';
    const furnRotateContainer = new THREE.Group();
    furnRotateContainer.add(furnRotateVis, furnRotateHit);
    furnHandlesGroup.add(furnRotateLine, furnRotateContainer);

    const furnitureGizmoHitMeshes: THREE.Mesh[] = [furnMoveHit, furnRotateHit];

    function positionGizmoEndpoints(ax: number, ay: number, bx: number, by: number, midx: number, midy: number) {
      const wAx = mapTo3dX(ax);
      const wAz = mapTo3dZ(ay);
      const wBx = mapTo3dX(bx);
      const wBz = mapTo3dZ(by);
      const wMx = mapTo3dX(midx);
      const wMz = mapTo3dZ(midy);

      startHandle.container.position.set(wAx, GIZMO_Y, wAz);
      endHandle.container.position.set(wBx, GIZMO_Y, wBz);
      offsetHandle.container.position.set(wMx, GIZMO_Y + 0.04, wMz);

      const linePositions = new Float32Array([wAx, GIZMO_Y, wAz, wBx, GIZMO_Y, wBz]);
      gizmoAxisLine.geometry.dispose();
      const nextLineGeo = new THREE.BufferGeometry();
      nextLineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      gizmoAxisLine.geometry = nextLineGeo;
    }

    function resolveActiveEdge(currentPlan: ResolvedFloorPlanState): {
      room: ResolvedFloorPlanState['rooms'][number];
      edgeIdx: number;
    } | null {
      const selRoomId = selectedRoomIdRef.current;
      const selEdgeIdx = selectedEdgeIndexRef.current;
      if (selRoomId && selEdgeIdx !== null && selEdgeIdx >= 0) {
        const room = currentPlan.rooms.find((r) => r.id === selRoomId);
        if (room && selEdgeIdx < room.polygon.length) {
          return { room, edgeIdx: selEdgeIdx };
        }
      }
      const selWallId = selectedWallIdRef.current;
      if (selWallId) {
        const wall = currentPlan.walls.find((w) => w.id === selWallId);
        if (wall && wall.roomIds.length > 0) {
          const prefId =
            selRoomId && wall.roomIds.includes(selRoomId) ? selRoomId : wall.roomIds[0];
          const room = currentPlan.rooms.find((r) => r.id === prefId);
          if (room) {
            const matchedIdx =
              findMatchingPolygonEdgeIndex(room.polygon, wall) ??
              (wall.roomIds[0] === room.id &&
              wall.polygonEdgeIndex !== undefined &&
              wall.polygonEdgeIndex < room.polygon.length
                ? wall.polygonEdgeIndex
                : null);
            if (matchedIdx !== null) {
              return { room, edgeIdx: matchedIdx };
            }
          }
        }
      }
      return null;
    }

    function isSelectionLocked(
      currentPlan: ResolvedFloorPlanState,
      activeEdge: { room: ResolvedFloorPlanState['rooms'][number]; edgeIdx: number }
    ): boolean {
      if (activeEdge.room.lockedEdges.includes(activeEdge.edgeIdx)) return true;
      const selWallId = selectedWallIdRef.current;
      if (selWallId) {
        const wall = currentPlan.walls.find((w) => w.id === selWallId);
        if (wall) {
          if (currentPlan.lockedWallIds.includes(wall.id)) return true;
          const adj = findAdjacentDoorSpallaForWall(
            wall,
            currentPlan.doors,
            currentPlan.rooms,
            activeEdge.room.id
          );
          if (
            adj &&
            isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter')
          ) {
            return true;
          }
          for (const rId of wall.roomIds) {
            const rm = currentPlan.rooms.find((r) => r.id === rId);
            if (!rm || rm.lockedEdges.length === 0) continue;
            const ei = findMatchingPolygonEdgeIndex(rm.polygon, wall);
            if (ei !== null && rm.lockedEdges.includes(ei)) {
              const edgeLen = getPolygonEdgeNormal(rm.polygon, ei).length;
              if (Math.abs(edgeLen - wall.length) < 0.25) return true;
            }
          }
        }
      } else {
        const edgeLen = getPolygonEdgeNormal(activeEdge.room.polygon, activeEdge.edgeIdx).length;
        for (const wall of currentPlan.walls) {
          if (
            wall.roomIds.includes(activeEdge.room.id) &&
            findMatchingPolygonEdgeIndex(activeEdge.room.polygon, wall) === activeEdge.edgeIdx &&
            Math.abs(edgeLen - wall.length) < 0.25
          ) {
            if (currentPlan.lockedWallIds.includes(wall.id)) return true;
            const adj = findAdjacentDoorSpallaForWall(
              wall,
              currentPlan.doors,
              currentPlan.rooms,
              activeEdge.room.id
            );
            if (
              adj &&
              isDoorFieldLocked(adj.door, adj.side === 'before' ? 'spallaBefore' : 'spallaAfter')
            ) {
              return true;
            }
          }
        }
      }
      return false;
    }

    let furnitureHitMeshes: THREE.Mesh[] = [];
    const furnitureRuntimeMap = new Map<
      string,
      { item: FloorFurnitureItem; model: THREE.Group; hitMesh: THREE.Mesh }
    >();
    let updateFurnitureGizmoFromSelection = () => {};

    function getMultiSelectionCentroid(
      currentPlan: ResolvedFloorPlanState,
      items: readonly MultiSelectTarget[]
    ): { x: number; y: number } | null {
      let sumX = 0;
      let sumY = 0;
      let count = 0;
      for (const it of items) {
        if (it.kind === 'wall') {
          const w = currentPlan.walls.find((seg) => seg.id === it.id);
          if (w) {
            sumX += (w.x1 + w.x2) / 2;
            sumY += (w.y1 + w.y2) / 2;
            count += 1;
          }
        } else if (it.kind === 'door') {
          const d = currentPlan.doors.find((item) => item.id === it.id);
          if (d) {
            const mid = (d.start + d.end) / 2;
            sumX += d.orientation === 'v' ? d.pos : mid;
            sumY += d.orientation === 'v' ? mid : d.pos;
            count += 1;
          }
        } else if (it.kind === 'edge' && it.roomId && it.edgeIndex !== undefined) {
          const rm = currentPlan.rooms.find((r) => r.id === it.roomId);
          if (rm && it.edgeIndex >= 0 && it.edgeIndex < rm.polygon.length) {
            const a = rm.polygon[it.edgeIndex];
            const b = rm.polygon[(it.edgeIndex + 1) % rm.polygon.length];
            sumX += (a.x + b.x) / 2;
            sumY += (a.y + b.y) / 2;
            count += 1;
          }
        }
      }
      if (count === 0) return null;
      return { x: sumX / count, y: sumY / count };
    }

    function updateDoorDragGhost(
      door: FloorDoorway,
      pos: number,
      start: number,
      end: number,
      blocked = false
    ) {
      disposeGroupGeometries(dragGhostGroup);
      const len = Math.max(0.05, end - start);
      const mid = (start + end) / 2;
      const cx = door.orientation === 'v' ? pos : mid;
      const cy = door.orientation === 'v' ? mid : pos;
      const h = Math.min(planRef.current.ceilingHeight, door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1));
      const box = new THREE.Mesh(
        door.orientation === 'v'
          ? new THREE.BoxGeometry(0.18, h, len)
          : new THREE.BoxGeometry(len, h, 0.18),
        blocked ? ghostBlockedEdgeBarMat : ghostEdgeBarMat
      );
      box.position.set(mapTo3dX(cx), h / 2, mapTo3dZ(cy));
      dragGhostGroup.add(box);
      dragGhostGroup.visible = true;
    }

    function updateMultiDragGhost(
      currentPlan: ResolvedFloorPlanState,
      items: readonly MultiSelectTarget[],
      dx: number,
      dy: number,
      blocked = false
    ) {
      disposeGroupGeometries(dragGhostGroup);
      const barMat = blocked ? ghostBlockedEdgeBarMat : ghostEdgeBarMat;
      const borderMat = blocked ? ghostBlockedBorderMat : ghostBorderMat;

      for (const it of items) {
        let x1 = 0;
        let y1 = 0;
        let x2 = 0;
        let y2 = 0;
        let height = FLOORPLAN_PARAPET_HEIGHT_M;
        let ok = false;

        if (it.kind === 'wall') {
          const w = currentPlan.walls.find((seg) => seg.id === it.id);
          if (w) {
            x1 = w.x1 + dx;
            y1 = w.y1 + dy;
            x2 = w.x2 + dx;
            y2 = w.y2 + dy;
            height = w.kind === 'parapet' ? FLOORPLAN_PARAPET_HEIGHT_M : Math.min(currentPlan.ceilingHeight, 1.5);
            ok = true;
          }
        } else if (it.kind === 'door') {
          const d = currentPlan.doors.find((item) => item.id === it.id);
          if (d) {
            x1 = (d.orientation === 'v' ? d.pos : d.start) + dx;
            y1 = (d.orientation === 'v' ? d.start : d.pos) + dy;
            x2 = (d.orientation === 'v' ? d.pos : d.end) + dx;
            y2 = (d.orientation === 'v' ? d.end : d.pos) + dy;
            height = 1.5;
            ok = true;
          }
        } else if (it.kind === 'edge' && it.roomId && it.edgeIndex !== undefined) {
          const rm = currentPlan.rooms.find((r) => r.id === it.roomId);
          if (rm && it.edgeIndex >= 0 && it.edgeIndex < rm.polygon.length) {
            const a = rm.polygon[it.edgeIndex];
            const b = rm.polygon[(it.edgeIndex + 1) % rm.polygon.length];
            x1 = a.x + dx;
            y1 = a.y + dy;
            x2 = b.x + dx;
            y2 = b.y + dy;
            ok = true;
          }
        }

        if (!ok) continue;
        const edx = x2 - x1;
        const edy = y2 - y1;
        const elen = Math.hypot(edx, edy);
        if (elen < 0.03) continue;

        const bar = new THREE.Mesh(new THREE.BoxGeometry(elen + 0.06, height, 0.14), barMat);
        bar.position.set(mapTo3dX((x1 + x2) / 2), height / 2, mapTo3dZ((y1 + y2) / 2));
        bar.rotation.y = -Math.atan2(edy, edx);
        dragGhostGroup.add(bar);

        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(mapTo3dX(x1), 0.04, mapTo3dZ(y1)),
            new THREE.Vector3(mapTo3dX(x2), 0.04, mapTo3dZ(y2)),
          ]),
          borderMat
        );
        dragGhostGroup.add(line);
      }

      dragGhostGroup.visible = true;
    }

    function updateGizmoFromSelection() {
      if (activeDrag || activeDoorDrag || activeMultiDrag) return;
      if (
        readOnlyRef.current ||
        !canQuickEditSegmentsRef.current ||
        selectedFurnitureIdRef.current
      ) {
        gizmoGroup.visible = false;
        return;
      }

      const currentPlan = planRef.current;
      const multiItems = multiSelectionRef.current;

      // 1. Multi-Selection Group Move Gizmo (single yellow diamond at centroid)
      if (multiItems.length > 0 && onMoveMultiSelectionRef.current) {
        const centroid = getMultiSelectionCentroid(currentPlan, multiItems);
        if (!centroid) {
          gizmoGroup.visible = false;
          return;
        }
        startHandle.container.visible = false;
        endHandle.container.visible = false;
        gizmoAxisLine.visible = false;
        offsetHandle.container.visible = true;
        offsetHandle.container.position.set(
          mapTo3dX(centroid.x),
          GIZMO_Y + 0.08,
          mapTo3dZ(centroid.y)
        );
        gizmoGroup.visible = true;
        return;
      }

      // 2. Door / Window 3D Gizmos (blue end spheres + yellow diamond)
      const selDoorId = selectedDoorIdRef.current;
      if (selDoorId) {
        if (!onUpdateDoorRangeRef.current) {
          gizmoGroup.visible = false;
          return;
        }
        const door = currentPlan.doors.find((d) => d.id === selDoorId);
        if (!door || (door.locked && !allowEditLockedRef.current)) {
          gizmoGroup.visible = false;
          return;
        }
        const ax = door.orientation === 'v' ? door.pos : door.start;
        const ay = door.orientation === 'v' ? door.start : door.pos;
        const bx = door.orientation === 'v' ? door.pos : door.end;
        const by = door.orientation === 'v' ? door.end : door.pos;

        const widthBlocked = !allowEditLockedRef.current && isDoorFieldLocked(door, 'width');
        startHandle.container.visible = !widthBlocked;
        endHandle.container.visible = !widthBlocked;
        gizmoAxisLine.visible = true;
        offsetHandle.container.visible = true;
        positionGizmoEndpoints(ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2);
        gizmoGroup.visible = true;
        return;
      }

      // 3. Single Wall / Polygon Edge Gizmo (place blue spheres at room-visible endpoints)
      if (!onUpdateRoomPolygonRef.current && !onCommitWallMeasureDragRef.current) {
        gizmoGroup.visible = false;
        return;
      }
      const activeEdge = resolveActiveEdge(currentPlan);
      if (!activeEdge || (!allowEditLockedRef.current && isSelectionLocked(currentPlan, activeEdge))) {
        gizmoGroup.visible = false;
        return;
      }
      const poly = activeEdge.room.polygon;
      const a = poly[activeEdge.edgeIdx];
      const b = poly[(activeEdge.edgeIdx + 1) % poly.length];
      let gx1 = a.x;
      let gy1 = a.y;
      let gx2 = b.x;
      let gy2 = b.y;
      const selWallId = selectedWallIdRef.current;
      if (selWallId) {
        const selW = currentPlan.walls.find((w) => w.id === selWallId);
        if (selW) {
          const visRoomId =
            selectedRoomIdRef.current && selW.roomIds.includes(selectedRoomIdRef.current)
              ? selectedRoomIdRef.current
              : activeEdge.room.id;
          const visSegs = getWallVisibleSegments(selW, visRoomId);
          if (visSegs.length > 0) {
            const mainVis = visSegs.reduce((best, s) =>
              Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > Math.hypot(best.x2 - best.x1, best.y2 - best.y1)
                ? s
                : best
            );
            const { tx, ty } = getPolygonEdgeNormal(poly, activeEdge.edgeIdx);
            const t1 = (mainVis.x1 - a.x) * tx + (mainVis.y1 - a.y) * ty;
            const t2 = (mainVis.x2 - a.x) * tx + (mainVis.y2 - a.y) * ty;
            if (t1 <= t2) {
              gx1 = mainVis.x1;
              gy1 = mainVis.y1;
              gx2 = mainVis.x2;
              gy2 = mainVis.y2;
            } else {
              gx1 = mainVis.x2;
              gy1 = mainVis.y2;
              gx2 = mainVis.x1;
              gy2 = mainVis.y1;
            }
          }
        }
      }
      startHandle.container.visible = true;
      endHandle.container.visible = true;
      gizmoAxisLine.visible = true;
      offsetHandle.container.visible = true;
      positionGizmoEndpoints(gx1, gy1, gx2, gy2, (gx1 + gx2) / 2, (gy1 + gy2) / 2);
      gizmoGroup.visible = true;
    }

    function syncHoverVisuals() {
      const activeKind = activeDrag?.kind ?? activeDoorDrag?.kind ?? (activeMultiDrag ? 'offset' : null);
      const hoverStart = hoveredGizmoKind === 'start' || activeKind === 'start';
      const hoverEnd = hoveredGizmoKind === 'end' || activeKind === 'end';
      const hoverOffset = hoveredGizmoKind === 'offset' || activeKind === 'offset';

      startHandle.vis.material = hoverStart ? gizmoEndHoverMat : gizmoEndMat;
      startHandle.vis.scale.setScalar(hoverStart ? 1.24 : 1);
      endHandle.vis.material = hoverEnd ? gizmoEndHoverMat : gizmoEndMat;
      endHandle.vis.scale.setScalar(hoverEnd ? 1.24 : 1);
      offsetHandle.vis.material = hoverOffset ? gizmoOffsetHoverMat : gizmoOffsetMat;
      offsetHandle.vis.scale.setScalar(hoverOffset ? 1.24 : 1);

      const hoverMove = hoveredFurnitureGizmoKind === 'move' || activeFurnitureDrag?.kind === 'move';
      const hoverRot = hoveredFurnitureGizmoKind === 'rotate' || activeFurnitureDrag?.kind === 'rotate';
      furnMoveVis.material = hoverMove ? gizmoEndHoverMat : gizmoEndMat;
      furnMoveVis.scale.setScalar(hoverMove ? 1.24 : 1);
      furnRotateVis.material = hoverRot ? gizmoOffsetHoverMat : gizmoOffsetMat;
      furnRotateVis.scale.setScalar(hoverRot ? 1.24 : 1);
    }

    function updateDragGhost(
      poly: FloorPoint[],
      edgeStart: FloorPoint,
      edgeEnd: FloorPoint,
      blocked = false
    ) {
      disposeGroupGeometries(dragGhostGroup);
      if (poly.length < 3) {
        dragGhostGroup.visible = false;
        return;
      }

      const shape = new THREE.Shape();
      poly.forEach((p, idx) => {
        const sx = mapTo3dX(p.x);
        const sy = -mapTo3dZ(p.y);
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const floorGeo = new THREE.ShapeGeometry(shape);
      const floorMesh = new THREE.Mesh(
        floorGeo,
        blocked ? ghostBlockedFloorMat : ghostFloorMat
      );
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(0, 0.018, 0);
      dragGhostGroup.add(floorMesh);

      const borderPts = [...poly, poly[0]].map(
        (p) => new THREE.Vector3(mapTo3dX(p.x), 0.04, mapTo3dZ(p.y))
      );
      const borderLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(borderPts),
        blocked ? ghostBlockedBorderMat : ghostBorderMat
      );
      dragGhostGroup.add(borderLine);

      const edx = edgeEnd.x - edgeStart.x;
      const edy = edgeEnd.y - edgeStart.y;
      const elen = Math.hypot(edx, edy);
      if (elen >= 0.05) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(elen + 0.08, FLOORPLAN_PARAPET_HEIGHT_M, 0.14),
          blocked ? ghostBlockedEdgeBarMat : ghostEdgeBarMat
        );
        bar.position.set(
          mapTo3dX((edgeStart.x + edgeEnd.x) / 2),
          FLOORPLAN_PARAPET_HEIGHT_M / 2,
          mapTo3dZ((edgeStart.y + edgeEnd.y) / 2)
        );
        bar.rotation.y = -Math.atan2(edy, edx);
        dragGhostGroup.add(bar);
      }

      dragGhostGroup.visible = true;
    }

    let hitMeshes: THREE.Mesh[] = [];
    const roomHighlightMeshes = new Map<FloorPlanRoomId, THREE.Object3D[]>();
    const wallMeshMap = new Map<
      string,
      {
        body: THREE.Mesh;
        cap?: THREE.Mesh;
        isParapet: boolean;
      }
    >();
    const lintelMeshMap = new Map<string, THREE.Mesh>();
    const doorVisualMap = new Map<
      string,
      {
        door: FloorDoorway;
        frames: THREE.Mesh[];
        defaultFrameMat: THREE.Material;
        leaves: THREE.Mesh[];
        defaultLeafMat: THREE.Material;
        glassPanes: THREE.Mesh[];
        floorLines: THREE.Line[];
        floorStrip?: THREE.Mesh;
      }
    >();
    const openBoundaryMeshEntries: {
      id: string;
      roomIds: FloorPlanRoomId[];
      edgeIdx?: number;
      dashes: THREE.Mesh[];
    }[] = [];
    const unifiedRoomHlMat = new THREE.MeshBasicMaterial({
      color: SELECTED_ROOM_HIGHLIGHT.hex3d,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const unifiedRoomHlBorderMat = new THREE.LineBasicMaterial({
      color: SELECTED_ROOM_HIGHLIGHT.stroke3d,
      transparent: true,
      opacity: 0.95,
    });

    function updateSelectedEdgeStrip(
      activeEdge: ReturnType<typeof resolveActiveEdge>,
      currentPlan: ResolvedFloorPlanState,
      multiItems: readonly MultiSelectTarget[]
    ) {
      disposeGroupGeometries(selectedEdgeGroup);
      const selWallId = selectedWallIdRef.current;
      const selDoorId = selectedDoorIdRef.current;
      const selRoomId = selectedRoomIdRef.current;

      const pairs: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
      if (multiItems.length > 0) {
        for (const it of multiItems) {
          if (it.kind === 'wall') {
            const w = currentPlan.walls.find((seg) => seg.id === it.id);
            if (w) {
              for (const vs of getWallVisibleSegments(w, selRoomId)) {
                pairs.push({ a: { x: vs.x1, y: vs.y1 }, b: { x: vs.x2, y: vs.y2 } });
              }
            }
          } else if (it.kind === 'edge' && it.roomId && it.edgeIndex !== undefined) {
            const rm = currentPlan.rooms.find((r) => r.id === it.roomId);
            if (rm && it.edgeIndex >= 0 && it.edgeIndex < rm.polygon.length) {
              const pa = rm.polygon[it.edgeIndex];
              const pb = rm.polygon[(it.edgeIndex + 1) % rm.polygon.length];
              if (pa && pb) pairs.push({ a: pa, b: pb });
            }
          }
        }
      } else if (selWallId) {
        const w = currentPlan.walls.find((seg) => seg.id === selWallId);
        if (w) {
          for (const vs of getWallVisibleSegments(w, selRoomId)) {
            pairs.push({ a: { x: vs.x1, y: vs.y1 }, b: { x: vs.x2, y: vs.y2 } });
          }
        }
      } else if (!selDoorId && activeEdge) {
        const poly = activeEdge.room.polygon;
        const pa = poly[activeEdge.edgeIdx];
        const pb = poly[(activeEdge.edgeIdx + 1) % poly.length];
        if (pa && pb) pairs.push({ a: pa, b: pb });
      }

      if (pairs.length === 0) {
        selectedEdgeGroup.visible = false;
        return;
      }

      for (const { a, b } of pairs) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.015) continue;
        const ux = dx / len;
        const uy = dy / len;

        const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.026, 0.2), selectedEdgeMat);
        bar.position.set(mapTo3dX((a.x + b.x) / 2), 0.024, mapTo3dZ((a.y + b.y) / 2));
        bar.rotation.y = -Math.atan2(dy, dx);
        selectedEdgeGroup.add(bar);

        const dotRadius = Math.min(0.055, len / 4);
        if (dotRadius >= 0.015) {
          const dotGeo = new THREE.CylinderGeometry(dotRadius, dotRadius, 0.032, 16);
          const startDot = new THREE.Mesh(dotGeo, selectedEdgeMat);
          startDot.position.set(
            mapTo3dX(a.x + ux * dotRadius),
            0.028,
            mapTo3dZ(a.y + uy * dotRadius)
          );
          selectedEdgeGroup.add(startDot);

          const endDot = new THREE.Mesh(dotGeo.clone(), selectedEdgeMat);
          endDot.position.set(
            mapTo3dX(b.x - ux * dotRadius),
            0.028,
            mapTo3dZ(b.y - uy * dotRadius)
          );
          selectedEdgeGroup.add(endDot);
        }
      }

      selectedEdgeGroup.visible = true;
    }

    function updateSelectedDoorStrip(
      currentPlan: ResolvedFloorPlanState,
      multiDoorIds: Set<string>
    ) {
      disposeGroupGeometries(selectedDoorGroup);
      const selDoorId = selectedDoorIdRef.current;
      const targetIds =
        multiDoorIds.size > 0
          ? Array.from(multiDoorIds)
          : selDoorId
            ? [selDoorId]
            : [];
      if (targetIds.length === 0) {
        selectedDoorGroup.visible = false;
        return;
      }

      let added = 0;
      for (const id of targetIds) {
        const door = currentPlan.doors.find((d) => d.id === id);
        if (!door) continue;
        const len = door.end - door.start;
        if (len < 0.05) continue;
        const mid = (door.start + door.end) / 2;
        const barGeo =
          door.orientation === 'v'
            ? new THREE.BoxGeometry(0.26, 0.032, len)
            : new THREE.BoxGeometry(len, 0.032, 0.26);
        const bar = new THREE.Mesh(barGeo, selectedDoorMat);
        bar.position.set(
          mapTo3dX(door.orientation === 'v' ? door.pos : mid),
          0.032,
          mapTo3dZ(door.orientation === 'v' ? mid : door.pos)
        );
        selectedDoorGroup.add(bar);
        added += 1;
      }
      selectedDoorGroup.visible = added > 0;
    }

    function syncSelectionVisuals() {
      const currentPlan = planRef.current;
      const selRoom = selectedRoomIdRef.current;
      const selWall = selectedWallIdRef.current;
      const selDoor = selectedDoorIdRef.current;
      const multiItems = multiSelectionRef.current;
      const activeEdge = resolveActiveEdge(currentPlan);

      for (const [id, objs] of roomHighlightMeshes.entries()) {
        const active = id === selRoom;
        for (const obj of objs) obj.visible = active;
      }

      const highlightedWallIds = new Set<string>();
      const multiDoorIds = new Set<string>();
      const multiEdges: { roomId: FloorPlanRoomId; edgeIdx: number }[] = [];

      if (multiItems.length > 0) {
        for (const it of multiItems) {
          if (it.kind === 'wall') highlightedWallIds.add(it.id);
          else if (it.kind === 'door') multiDoorIds.add(it.id);
          else if (it.kind === 'edge' && it.roomId && it.edgeIndex !== undefined) {
            multiEdges.push({ roomId: it.roomId, edgeIdx: it.edgeIndex });
          }
        }
      } else if (selWall) {
        highlightedWallIds.add(selWall);
      } else if (!selDoor && activeEdge) {
        for (const w of currentPlan.walls) {
          if (
            w.roomIds.includes(activeEdge.room.id) &&
            findMatchingPolygonEdgeIndex(activeEdge.room.polygon, w) === activeEdge.edgeIdx
          ) {
            highlightedWallIds.add(w.id);
          }
        }
      }

      const lockedWallSet = new Set(currentPlan.lockedWallIds || []);
      const autoSafeSet = new Set(autoSafeWallIdsRef.current || []);
      const autoSafeDoorSet = new Set(autoSafeDoorIdsRef.current || []);
      const mismatchWallSet = new Set(mismatchWallIdsRef.current || []);
      const mismatchDoorSet = new Set(mismatchDoorIdsRef.current || []);
      const mismatchOpenSet = new Set(mismatchOpenBoundaryIdsRef.current || []);

      // Keep base walls in their status materials; draw selected amber highlight strictly over room-visible sub-spans
      disposeGroupGeometries(selectedWallOverlayGroup);
      for (const [wId, entry] of wallMeshMap.entries()) {
        const isSel = highlightedWallIds.has(wId);
        const isMismatch = mismatchWallSet.has(wId);
        const isLocked = lockedWallSet.has(wId);
        const isAutoSafe = !isLocked && autoSafeSet.has(wId);
        if (entry.isParapet) {
          entry.body.material = isSel
            ? parapetSelectedMat
            : isMismatch
              ? parapetMismatchMat
              : isLocked
                ? parapetCurbMat
                : isAutoSafe
                  ? parapetAutoSafeMat
                  : parapetUnsafeMat;
          if (entry.cap) {
            entry.cap.material = isSel
              ? parapetSelectedMat
              : isMismatch
                ? parapetMismatchMat
                : isLocked
                  ? parapetRailMat
                  : isAutoSafe
                    ? parapetAutoSafeMat
                    : parapetUnsafeMat;
          }
        } else {
          entry.body.material = isMismatch
            ? wallMismatchMat
            : isLocked
              ? wallMat
              : isAutoSafe
                ? wallAutoSafeMat
                : wallUnsafeMat;
          if (entry.cap) {
            entry.cap.material = isMismatch
              ? wallCapMismatchMat
              : isLocked
                ? wallCapMat
                : isAutoSafe
                  ? wallCapAutoSafeMat
                  : wallCapUnsafeMat;
          }
        }
      }

      for (const wId of highlightedWallIds) {
        const w = currentPlan.walls.find((seg) => seg.id === wId);
        if (!w || w.kind === 'parapet') continue;
        const thick = getWallThicknessM(w, currentPlan);
        const visSegs = getWallVisibleSegments(w, selRoom);
        const faceCount = w.faces ? Object.keys(w.faces).length : 0;
        const selFaceDir = selRoom ? w.faceByRoomId?.[selRoom] : undefined;
        const useHalfFaceHighlight = Boolean(selFaceDir && faceCount >= 2);
        const ovThick = useHalfFaceHighlight ? thick / 2 + 0.004 : thick + 0.004;
        const ovCapThick = useHalfFaceHighlight ? thick / 2 + 0.008 : thick + 0.012;

        for (const seg of visSegs) {
          const sdx = seg.x2 - seg.x1;
          const sdz = seg.y2 - seg.y1;
          const slen = Math.hypot(sdx, sdz);
          if (slen < 0.015) continue;
          const sAngle = -Math.atan2(sdz, sdx);
          const sMidX = mapTo3dX((seg.x1 + seg.x2) / 2);
          const sMidZ = mapTo3dZ((seg.y1 + seg.y2) / 2);

          let zShift = 0;
          if (useHalfFaceHighlight && selFaceDir) {
            const locZx = -sdz / slen;
            const locZz = sdx / slen;
            const faceInX = selFaceDir === 'west' ? -1 : selFaceDir === 'east' ? 1 : 0;
            const faceInZ = selFaceDir === 'north' ? -1 : selFaceDir === 'south' ? 1 : 0;
            const dot = locZx * faceInX + locZz * faceInZ;
            if (Math.abs(dot) > 0.25) {
              zShift = (dot >= 0 ? 1 : -1) * (thick / 4 + 0.001);
            }
          }

          const ovUnit = new THREE.Group();
          ovUnit.position.set(sMidX, 0, sMidZ);
          ovUnit.rotation.y = sAngle;

          const ovBody = new THREE.Mesh(
            new THREE.BoxGeometry(slen, 1.002, ovThick),
            wallSelectedMat
          );
          ovBody.position.set(0, 0.501, zShift);
          ovUnit.add(ovBody);

          const ovCap = new THREE.Mesh(
            new THREE.BoxGeometry(slen, 0.026, ovCapThick),
            wallCapSelectedMat
          );
          ovCap.position.set(0, 1.012, zShift);
          ovUnit.add(ovCap);

          selectedWallOverlayGroup.add(ovUnit);
        }
      }

      for (const [dId, dv] of doorVisualMap.entries()) {
        const isDoorSel = multiDoorIds.size > 0 ? multiDoorIds.has(dId) : dId === selDoor;
        const isDoorMismatch = mismatchDoorSet.has(dId);
        const isDoorLocked = Boolean(dv.door.locked || dv.door.lockedFields?.width);
        const isDoorAutoSafe = !isDoorLocked && autoSafeDoorSet.has(dId);

        const nextFrameMat = isDoorMismatch
          ? doorMismatchFrameMat
          : isDoorAutoSafe
            ? doorAutoSafeFrameMat
            : dv.defaultFrameMat;
        const nextLeafMat = isDoorMismatch
          ? doorMismatchLeafMat
          : isDoorAutoSafe
            ? doorAutoSafeLeafMat
            : dv.defaultLeafMat;
        const nextGlassMat = isDoorMismatch
          ? doorMismatchGlassMat
          : isDoorAutoSafe
            ? doorAutoSafeGlassMat
            : vetrataGlassMat;
        const nextLineMat = isDoorMismatch
          ? doorMismatchSwingLineMat
          : isDoorAutoSafe
            ? doorAutoSafeSwingLineMat
            : doorSwingLineMat;

        for (const f of dv.frames) f.material = nextFrameMat;
        for (const l of dv.leaves) l.material = nextLeafMat;
        for (const g of dv.glassPanes) g.material = nextGlassMat;
        for (const ln of dv.floorLines) ln.material = nextLineMat;
        if (dv.floorStrip) {
          if (isDoorMismatch && !isDoorSel) {
            dv.floorStrip.material = doorMismatchStripMat;
            dv.floorStrip.visible = true;
          } else if (isDoorAutoSafe && !isDoorSel) {
            dv.floorStrip.material = doorAutoSafeStripMat;
            dv.floorStrip.visible = true;
          } else {
            dv.floorStrip.visible = false;
          }
        }
      }

      for (const [dId, lintelMesh] of lintelMeshMap.entries()) {
        const isDoorSel = multiDoorIds.size > 0 ? multiDoorIds.has(dId) : dId === selDoor;
        const isDoorMismatch = mismatchDoorSet.has(dId);
        const dv = doorVisualMap.get(dId);
        const isDoorLocked = Boolean(dv?.door.locked || dv?.door.lockedFields?.width);
        const isDoorAutoSafe = !isDoorLocked && autoSafeDoorSet.has(dId);
        lintelMesh.material = isDoorSel
          ? wallSelectedMat
          : isDoorMismatch
            ? wallMismatchMat
            : isDoorAutoSafe
              ? wallAutoSafeMat
              : wallMat;
      }

      for (const entry of openBoundaryMeshEntries) {
        const isSel =
          multiEdges.length > 0
            ? multiEdges.some(
                (me) => entry.roomIds.includes(me.roomId) && entry.edgeIdx === me.edgeIdx
              )
            : !selWall &&
              !selDoor &&
              activeEdge !== null &&
              entry.roomIds.includes(activeEdge.room.id) &&
              entry.edgeIdx === activeEdge.edgeIdx;
        const isMismatchOb = mismatchOpenSet.has(entry.id);
        for (const dash of entry.dashes) {
          dash.material = isSel
            ? openBoundarySelectedMat
            : isMismatchOb
              ? openBoundaryMismatchMat
              : openBoundaryMat;
        }
      }

      updateSelectedEdgeStrip(activeEdge, currentPlan, multiItems);
      updateSelectedDoorStrip(currentPlan, multiDoorIds);
      updateGizmoFromSelection();
      updateFurnitureGizmoFromSelection();
      syncHoverVisuals();
    }

    function rebuildDynamicPlan() {
      const currentPlan = planRef.current;

      disposeGroupGeometries(dynamicRoomsGroup);
      disposeGroupGeometries(dynamicOpenBoundariesGroup);
      disposeGroupGeometries(selectedWallOverlayGroup);
      disposeGroupGeometries(wallsPivot);
      wallsPivot.add(selectedWallOverlayGroup);
      disposeGroupGeometries(battiscopaGroup);
      disposeGroupGeometries(dynamicParapetsGroup);
      disposeGroupGeometries(dynamicSnackGroup);
      disposeGroupGeometries(lintelGroup);
      disposeGroupGeometries(doorsPivot);
      doorsPivot.add(lintelGroup);
      disposeGroupGeometries(dynamicDoorsFloorGroup);
      doorAnimEntries.length = 0;
      hitMeshes = [];
      roomHighlightMeshes.clear();
      wallMeshMap.clear();
      lintelMeshMap.clear();
      doorVisualMap.clear();
      openBoundaryMeshEntries.length = 0;

      const applyWorldFloorUvs = (
        geo: THREE.BufferGeometry,
        offsetX: number,
        offsetZ: number,
        tileSpanX: number,
        tileSpanZ: number
      ) => {
        const posAttr = geo.attributes.position;
        const uvAttr = geo.attributes.uv;
        if (!posAttr || !uvAttr) return;
        for (let i = 0; i < posAttr.count; i++) {
          const wx = offsetX + posAttr.getX(i);
          const wz = offsetZ - posAttr.getY(i);
          uvAttr.setXY(i, wx / tileSpanX, wz / tileSpanZ);
        }
        uvAttr.needsUpdate = true;
      };

      // 1. Rooms (using clippedRects for zero Z-fighting!)
      for (const room of currentPlan.rooms) {
        const hlList: THREE.Object3D[] = [];
        const isOutdoor = Boolean(room.isOutdoor);
        const floorY = isOutdoor ? -0.006 : 0.004;
        const slabY = isOutdoor ? -0.075 : -0.07;
        const tileSpanX = isOutdoor ? 1.8 : 2.4;
        const tileSpanZ = isOutdoor ? 1.8 : 1.38;

        if (!room.isOrthogonal && room.polygon.length >= 3) {
          const shape = new THREE.Shape();
          room.polygon.forEach((p, idx) => {
            const sx = mapTo3dX(p.x);
            const sy = -mapTo3dZ(p.y);
            if (idx === 0) shape.moveTo(sx, sy);
            else shape.lineTo(sx, sy);
          });
          shape.closePath();

          const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false });
          const slab = new THREE.Mesh(slabGeo, isOutdoor ? terraceSlabMat : slabMat);
          slab.rotation.x = -Math.PI / 2;
          slab.position.set(0, slabY - 0.065, 0);
          slab.receiveShadow = true;
          dynamicRoomsGroup.add(slab);

          const floorGeo = new THREE.ShapeGeometry(shape);
          applyWorldFloorUvs(floorGeo, 0, 0, tileSpanX, tileSpanZ);
          const floorMesh = new THREE.Mesh(
            floorGeo,
            floorMaterials[room.floorKind] || floorMaterials.parquet
          );
          floorMesh.rotation.x = -Math.PI / 2;
          floorMesh.position.set(0, floorY, 0);
          floorMesh.receiveShadow = true;
          floorMesh.layers.enable(1);
          floorMesh.userData.roomId = room.id;
          dynamicRoomsGroup.add(floorMesh);
          hitMeshes.push(floorMesh);

          const hlGeo = new THREE.ShapeGeometry(shape);
          const hlMesh = new THREE.Mesh(hlGeo, unifiedRoomHlMat);
          hlMesh.rotation.x = -Math.PI / 2;
          hlMesh.position.set(0, floorY + 0.009, 0);
          hlMesh.visible = selectedRoomIdRef.current === room.id;
          dynamicRoomsGroup.add(hlMesh);
          hlList.push(hlMesh);
        } else {
          for (const r of room.clippedRects) {
            const cx = mapTo3dX(r.x + r.w / 2);
            const cz = mapTo3dZ(r.y + r.h / 2);

            const slab = new THREE.Mesh(
              new THREE.BoxGeometry(r.w, 0.13, r.h),
              isOutdoor ? terraceSlabMat : slabMat
            );
            slab.position.set(cx, slabY, cz);
            slab.receiveShadow = true;
            dynamicRoomsGroup.add(slab);

            const floorGeo = new THREE.PlaneGeometry(r.w, r.h);
            applyWorldFloorUvs(floorGeo, cx, cz, tileSpanX, tileSpanZ);
            const floorMesh = new THREE.Mesh(
              floorGeo,
              floorMaterials[room.floorKind] || floorMaterials.parquet
            );
            floorMesh.rotation.x = -Math.PI / 2;
            floorMesh.position.set(cx, floorY, cz);
            floorMesh.receiveShadow = true;
            floorMesh.layers.enable(1);
            floorMesh.userData.roomId = room.id;
            dynamicRoomsGroup.add(floorMesh);
            hitMeshes.push(floorMesh);

            const hlMesh = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.1, r.w), Math.max(0.1, r.h)),
              unifiedRoomHlMat
            );
            hlMesh.rotation.x = -Math.PI / 2;
            hlMesh.position.set(cx, floorY + 0.009, cz);
            hlMesh.visible = selectedRoomIdRef.current === room.id;
            dynamicRoomsGroup.add(hlMesh);
            hlList.push(hlMesh);
          }
        }

        if (room.polygon.length >= 3) {
          const outlinePts = room.polygon.map(
            (p) => new THREE.Vector3(mapTo3dX(p.x), floorY + 0.016, mapTo3dZ(p.y))
          );
          const outlineLoop = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(outlinePts),
            unifiedRoomHlBorderMat
          );
          outlineLoop.visible = selectedRoomIdRef.current === room.id;
          dynamicRoomsGroup.add(outlineLoop);
          hlList.push(outlineLoop);
        }

        roomHighlightMeshes.set(room.id, hlList);
      }

      // 1b. Virtual Open Room Boundaries (non-physical perimeter delimiters, clickable in 3D)
      for (const ob of currentPlan.openBoundaries || []) {
        const dx = ob.x2 - ob.x1;
        const dz = ob.y2 - ob.y1;
        const len = Math.hypot(dx, dz);
        if (len < 0.08) continue;

        const midX = mapTo3dX((ob.x1 + ob.x2) / 2);
        const midZ = mapTo3dZ((ob.y1 + ob.y2) / 2);
        const angle = -Math.atan2(dz, dx);

        const obUnit = new THREE.Group();
        obUnit.position.set(midX, 0.008, midZ);
        obUnit.rotation.y = angle;

        const dashes: THREE.Mesh[] = [];
        const dashLen = 0.16;
        const step = 0.27;
        for (let t = -len / 2 + 0.06; t < len / 2 - 0.03; t += step) {
          const segW = Math.min(dashLen, len / 2 - t);
          if (segW < 0.04) continue;
          const dashMesh = new THREE.Mesh(
            new THREE.BoxGeometry(segW, 0.012, 0.055),
            openBoundaryMat
          );
          dashMesh.position.set(t + segW / 2, 0.006, 0);
          obUnit.add(dashMesh);
          dashes.push(dashMesh);
        }

        const hitStrip = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.24, 0.26),
          openBoundaryHitMat
        );
        hitStrip.position.y = 0.12;
        hitStrip.layers.enable(1);
        hitStrip.userData.openEdgeRoomId = ob.roomIds[0];
        hitStrip.userData.openEdgeIndex = ob.polygonEdgeIndex;
        obUnit.add(hitStrip);
        hitMeshes.push(hitStrip);

        dynamicOpenBoundariesGroup.add(obUnit);
        openBoundaryMeshEntries.push({
          id: ob.id,
          roomIds: ob.roomIds,
          edgeIdx: ob.polygonEdgeIndex,
          dashes,
        });
      }

      // 2. Interior & Exterior Full-Height Walls (scaled to ceilingHeight = 2.70 m) + Terrace Parapets (1.05 m)
      const WALL_UNIT_HEIGHT = 1.0;

      // Precompute orthogonal wall endpoints for flush L-corner joinery (H extends +tV/2, V retracts -tH/2)
      const orthoWallEndpoints: { x1: number; y1: number; x2: number; y2: number; isH: boolean; isV: boolean; thick: number }[] = [];
      for (const ow of currentPlan.walls) {
        if (ow.kind === 'parapet') continue;
        const isH = Math.abs(ow.y1 - ow.y2) < 0.015;
        const isV = Math.abs(ow.x1 - ow.x2) < 0.015;
        if (isH || isV) {
          orthoWallEndpoints.push({
            x1: ow.x1,
            y1: ow.y1,
            x2: ow.x2,
            y2: ow.y2,
            isH,
            isV,
            thick: getWallThicknessM(ow, currentPlan),
          });
        }
      }
      const hasCollinearContinuation = (
        wallId: string,
        px: number,
        py: number,
        tx: number,
        ty: number
      ): boolean => {
        for (const other of currentPlan.walls) {
          if (other.id === wallId || other.kind === 'parapet') continue;
          const odx = other.x2 - other.x1;
          const ody = other.y2 - other.y1;
          const olen = Math.hypot(odx, ody);
          if (olen < 0.02) continue;
          const otx = odx / olen;
          const oty = ody / olen;
          if (Math.abs(otx * tx + oty * ty) < 0.98) continue;
          if (
            Math.hypot(px - other.x1, py - other.y1) < 0.03 ||
            Math.hypot(px - other.x2, py - other.y2) < 0.03
          ) {
            return true;
          }
        }
        return false;
      };

      const getLCornerEndpointExt = (
        px: number,
        py: number,
        isH: boolean,
        isV: boolean
      ): number => {
        if (!isH && !isV) return 0;
        for (const other of orthoWallEndpoints) {
          if (isH && !other.isV) continue;
          if (isV && !other.isH) continue;
          const matchesEnd =
            Math.hypot(px - other.x1, py - other.y1) < 0.02 ||
            Math.hypot(px - other.x2, py - other.y2) < 0.02;
          if (matchesEnd) {
            return isH ? other.thick / 2 : -other.thick / 2;
          }
        }
        return 0;
      };

      for (const w of currentPlan.walls) {
        const dx = w.x2 - w.x1;
        const dz = w.y2 - w.y1;
        const len = Math.hypot(dx, dz);
        if (len < 0.02) continue;

        const midX = mapTo3dX((w.x1 + w.x2) / 2);
        const midZ = mapTo3dZ((w.y1 + w.y2) / 2);
        const angle = -Math.atan2(dz, dx);

        if (w.kind === 'parapet') {
          const parapetUnit = new THREE.Group();
          parapetUnit.position.set(midX, 0, midZ);
          parapetUnit.rotation.y = angle;

          const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.18, 0.13), parapetCurbMat);
          curb.position.y = 0.09;
          curb.castShadow = true;
          curb.receiveShadow = true;
          curb.layers.enable(1);
          curb.userData.wallId = w.id;
          parapetUnit.add(curb);
          hitMeshes.push(curb);

          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(len + 0.02, FLOORPLAN_PARAPET_HEIGHT_M - 0.24, 0.03),
            parapetGlassMat
          );
          glass.position.y = 0.18 + (FLOORPLAN_PARAPET_HEIGHT_M - 0.24) / 2;
          glass.layers.enable(1);
          glass.userData.wallId = w.id;
          parapetUnit.add(glass);
          hitMeshes.push(glass);

          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(len + 0.1, 0.055, 0.08),
            parapetRailMat
          );
          rail.position.y = FLOORPLAN_PARAPET_HEIGHT_M;
          rail.castShadow = true;
          rail.layers.enable(1);
          rail.userData.wallId = w.id;
          parapetUnit.add(rail);
          hitMeshes.push(rail);

          dynamicParapetsGroup.add(parapetUnit);
          wallMeshMap.set(w.id, { body: curb, cap: rail, isParapet: true });
          continue;
        }

        const thick = getWallThicknessM(w, currentPlan);
        const isH = Math.abs(dz) < 0.015;
        const isV = Math.abs(dx) < 0.015;
        const ext1 = getLCornerEndpointExt(w.x1, w.y1, isH, isV);
        const ext2 = getLCornerEndpointExt(w.x2, w.y2, isH, isV);
        const finalLen = Math.max(0.02, len + ext1 + ext2);
        const centerShift = (ext2 - ext1) / 2;

        const wallUnit = new THREE.Group();
        wallUnit.position.set(midX, 0, midZ);
        wallUnit.rotation.y = angle;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(finalLen, WALL_UNIT_HEIGHT, thick),
          wallMat
        );
        body.position.set(centerShift, WALL_UNIT_HEIGHT / 2, 0);
        body.castShadow = true;
        body.receiveShadow = true;
        body.layers.enable(1);
        body.userData.wallId = w.id;
        wallUnit.add(body);
        hitMeshes.push(body);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(finalLen, 0.025, thick + 0.008),
          wallCapMat
        );
        cap.position.set(centerShift, WALL_UNIT_HEIGHT + 0.01, 0);
        cap.layers.enable(1);
        cap.userData.wallId = w.id;
        wallUnit.add(cap);
        hitMeshes.push(cap);

        if (w.id === 'w_matrimoniale_nord' && isH) {
          const ceilH = currentPlan.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M;
          const bbMinY = Math.min(0.25, 0.075 / ceilH);
          const wpHeight = WALL_UNIT_HEIGHT - bbMinY;
          const westInset = (currentPlan.exteriorWallThicknessM ?? 0.3) / 2;
          const eastInset = (currentPlan.interiorWallThicknessM ?? 0.1) / 2;
          const wpWidth = Math.max(0.2, len - westInset - eastInset);
          const wpCenterX = dx >= 0 ? (westInset - eastInset) / 2 : (eastInset - westInset) / 2;
          const wpZ = (dx >= 0 ? 1 : -1) * (thick / 2 + 0.0012);
          const wallpaperMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(wpWidth, wpHeight),
            masterWallpaperMat
          );
          wallpaperMesh.position.set(wpCenterX, bbMinY + wpHeight / 2, wpZ);
          if (dx < 0) wallpaperMesh.rotation.y = Math.PI;
          wallpaperMesh.receiveShadow = true;
          wallUnit.add(wallpaperMesh);
        }

        wallsPivot.add(wallUnit);
        wallMeshMap.set(w.id, { body, cap, isParapet: false });
      }

      // 2a. White Indoor Baseboards (battiscopa: 1 cm thick, 7.5 cm tall, resting on indoor floor outside wallsPivot)
      const BASEBOARD_HEIGHT_M = 0.075;
      const BASEBOARD_THICKNESS_M = 0.01;
      const BASEBOARD_Y = 0.004 + BASEBOARD_HEIGHT_M / 2;
      const indoorRooms = currentPlan.rooms.filter((r) => !r.isOutdoor);

      const computeBaseboardEndpointAdj = (
        wallId: string | null,
        wallOrientation: 'h' | 'v' | 'diag' | undefined,
        px: number,
        py: number,
        tx: number,
        ty: number,
        sideNx: number,
        sideNy: number,
        isHorizontal: boolean,
        isVertical: boolean
      ): number => {
        // 1. Check touching non-window door cornices
        if (wallOrientation === 'h' || wallOrientation === 'v') {
          for (const door of currentPlan.doors) {
            if (door.isWindow) continue;
            if (door.isWidePassage && !door.isFrenchDoor && !door.isSliding) continue;
            if (door.orientation !== wallOrientation) continue;
            const pPos = wallOrientation === 'v' ? px : py;
            if (Math.abs(door.pos - pPos) >= 0.05) continue;
            const pAlong = wallOrientation === 'v' ? py : px;
            if (Math.abs(pAlong - door.start) < 0.04 || Math.abs(pAlong - door.end) < 0.04) {
              const frameSide =
                door.frameSideM ?? (door.isFrenchDoor ? DEFAULT_VETRATA_CORNICE_M : 0.045);
              return -frameSide;
            }
          }
        }

        // 2. Check orthogonal walls for clean L/T corner joinery
        if (!isHorizontal && !isVertical) return 0;
        const collinearCont = wallId
          ? hasCollinearContinuation(wallId, px, py, tx, ty)
          : false;
        let adj = 0;
        for (const ow of orthoWallEndpoints) {
          if (isHorizontal && !ow.isV) continue;
          if (isVertical && !ow.isH) continue;
          const passesThrough = ow.isV
            ? Math.abs(px - ow.x1) < 0.03 &&
              py >= Math.min(ow.y1, ow.y2) - 0.03 &&
              py <= Math.max(ow.y1, ow.y2) + 0.03
            : Math.abs(py - ow.y1) < 0.03 &&
              px >= Math.min(ow.x1, ow.x2) - 0.03 &&
              px <= Math.max(ow.x1, ow.x2) + 0.03;
          if (!passesThrough) continue;

          const p1N = (ow.x1 - px) * sideNx + (ow.y1 - py) * sideNy;
          const p2N = (ow.x2 - px) * sideNx + (ow.y2 - py) * sideNy;
          const maxIntoRoom = Math.max(p1N, p2N);
          const minIntoRoom = Math.min(p1N, p2N);

          if (maxIntoRoom > 0.04) {
            // Concave inside corner / T-junction into room: trim flush without corner overlap
            adj = Math.min(
              adj,
              isHorizontal ? -ow.thick / 2 : -ow.thick / 2 - BASEBOARD_THICKNESS_M
            );
          } else if (!collinearCont && minIntoRoom < -0.04) {
            const endsAtPt =
              Math.hypot(px - ow.x1, py - ow.y1) < 0.03 ||
              Math.hypot(px - ow.x2, py - ow.y2) < 0.03;
            if (endsAtPt) {
              // Convex outer corner turning away from room
              adj = Math.max(
                adj,
                isHorizontal ? ow.thick / 2 + BASEBOARD_THICKNESS_M : ow.thick / 2
              );
            }
          }
        }
        return adj;
      };

      for (const w of currentPlan.walls) {
        if (w.kind === 'parapet') continue;
        const dx = w.x2 - w.x1;
        const dz = w.y2 - w.y1;
        const len = Math.hypot(dx, dz);
        if (len < 0.02) continue;

        const tx = dx / len;
        const ty = dz / len;
        const nx = -ty;
        const ny = tx;
        const wallMidX = (w.x1 + w.x2) / 2;
        const wallMidY = (w.y1 + w.y2) / 2;
        const thick = getWallThicknessM(w, currentPlan);
        const isH = Math.abs(dz) < 0.015;
        const isV = Math.abs(dx) < 0.015;
        const midX = mapTo3dX(wallMidX);
        const midZ = mapTo3dZ(wallMidY);
        const angle = -Math.atan2(dz, dx);
        const bbProbeDist = Math.max(0.16, thick / 2 + 0.05);

        for (const side of [-1, 1] as const) {
          const sx = wallMidX + side * nx * bbProbeDist;
          const sy = wallMidY + side * ny * bbProbeDist;
          const isIndoorFace = indoorRooms.some((r) => isPointInPolygon(sx, sy, r.polygon));
          if (!isIndoorFace) continue;

          const adj1 = computeBaseboardEndpointAdj(
            w.id,
            w.orientation,
            w.x1,
            w.y1,
            -tx,
            -ty,
            side * nx,
            side * ny,
            isH,
            isV
          );
          const adj2 = computeBaseboardEndpointAdj(
            w.id,
            w.orientation,
            w.x2,
            w.y2,
            tx,
            ty,
            side * nx,
            side * ny,
            isH,
            isV
          );
          const bbLen = len + adj1 + adj2;
          if (bbLen < 0.015) continue;

          const bbUnit = new THREE.Group();
          bbUnit.position.set(midX, BASEBOARD_Y, midZ);
          bbUnit.rotation.y = angle;

          const bbMesh = new THREE.Mesh(
            new THREE.BoxGeometry(bbLen, BASEBOARD_HEIGHT_M, BASEBOARD_THICKNESS_M),
            battiscopaMat
          );
          bbMesh.position.set(
            (adj2 - adj1) / 2,
            0,
            side * (thick / 2 + BASEBOARD_THICKNESS_M / 2)
          );
          bbMesh.receiveShadow = true;
          bbMesh.layers.enable(1);
          bbMesh.userData.wallId = w.id;
          bbUnit.add(bbMesh);
          hitMeshes.push(bbMesh);
          battiscopaGroup.add(bbUnit);
        }
      }

      // 2b. Terrace Architectural Columns (rendered inside wallsPivot so height matches ceilingHeight)
      for (const col of currentPlan.columns) {
        const colUnit = new THREE.Group();
        colUnit.position.set(mapTo3dX(col.x), 0, mapTo3dZ(col.y));
        colUnit.rotation.y = -col.angleRad;

        const colBody = new THREE.Mesh(
          new THREE.BoxGeometry(col.widthM, WALL_UNIT_HEIGHT, col.depthM),
          columnMat
        );
        colBody.position.y = WALL_UNIT_HEIGHT / 2;
        colBody.castShadow = true;
        colBody.receiveShadow = true;
        colBody.layers.enable(1);
        colBody.userData.roomId = col.roomId;
        colUnit.add(colBody);
        hitMeshes.push(colBody);

        const colCap = new THREE.Mesh(
          new THREE.BoxGeometry(col.widthM + 0.03, 0.028, col.depthM + 0.03),
          columnCapMat
        );
        colCap.position.y = WALL_UNIT_HEIGHT + 0.012;
        colCap.layers.enable(1);
        colCap.userData.roomId = col.roomId;
        colUnit.add(colCap);

        wallsPivot.add(colUnit);
      }

      // 3. Optional Piano Snack Divider / Counter
      if (currentPlan.snackDivider) {
        const sd = currentPlan.snackDivider;
        const dx = sd.x2 - sd.x1;
        const dz = sd.y2 - sd.y1;
        const len = Math.hypot(dx, dz);
        if (len >= 0.3) {
          const midX = mapTo3dX((sd.x1 + sd.x2) / 2);
          const midZ = mapTo3dZ((sd.y1 + sd.y2) / 2);
          const angle = -Math.atan2(dz, dx);

          const snackUnit = new THREE.Group();
          snackUnit.position.set(midX, 0.005, midZ);
          snackUnit.rotation.y = angle;

          const floorStrip = new THREE.Mesh(
            new THREE.BoxGeometry(len, 0.014, 0.08),
            snackStripMat
          );
          floorStrip.position.y = 0.007;
          snackUnit.add(floorStrip);

          if (showFurnitureRef.current) {
            const top = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.055, 0.56),
              snackCounterMat
            );
            top.position.y = 0.94;
            top.castShadow = true;
            top.receiveShadow = true;
            snackUnit.add(top);

            [-len / 2 + 0.08, len / 2 - 0.08].forEach((lx) => {
              const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.42), snackLegMat);
              leg.position.set(lx, 0.46, 0);
              leg.castShadow = true;
              snackUnit.add(leg);
            });
          }

          dynamicSnackGroup.add(snackUnit);
        }
      }

      // 4. Interactive Architectural Doors, Bathroom Windows, Sliders & Glass Vetrate
      const ceilingH = currentPlan.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M;
      const resolveDoorFinishMaterials = (door: FloorDoorway) => {
        const style = getDoorDefaultFinishStyle(door);
        if (style === 'beige_brown') {
          return {
            frameMat: doorBeigeBrownMat,
            casingMat: doorBeigeBrownMat,
            leafMat: doorBeigeBrownMat,
          };
        }
        if (style === 'dark_slate') {
          return {
            frameMat: doorFrameMat,
            casingMat: doorFrameMat,
            leafMat: doorFrameMat,
          };
        }
        return {
          frameMat: doorWhiteCasingMat,
          casingMat: doorWhiteCasingMat,
          leafMat: doorLeafMat,
        };
      };

      const buildDoorHandleAndLockGroup = (
        orientation: 'v' | 'h',
        leafThick: number,
        leverDirSign: 1 | -1,
        keyFaceSign: 1 | -1
      ) => {
        const g = new THREE.Group();
        const halfThick = leafThick / 2;
        const handleY = 1.02;
        const lockY = 0.935; // ~5 cm clear gap below handle rose

        ([-1, 1] as const).forEach((faceSign) => {
          const faceOffset = faceSign * (halfThick + 0.004);
          // Silver square rose under lever handle
          const rose = new THREE.Mesh(
            orientation === 'v'
              ? new THREE.BoxGeometry(0.008, 0.048, 0.048)
              : new THREE.BoxGeometry(0.048, 0.048, 0.008),
            doorHandleMat
          );
          rose.position.set(
            orientation === 'v' ? faceOffset : 0,
            handleY,
            orientation === 'h' ? faceOffset : 0
          );
          g.add(rose);

          // Handle spindle neck
          const neck = new THREE.Mesh(
            orientation === 'v'
              ? new THREE.BoxGeometry(0.028, 0.016, 0.016)
              : new THREE.BoxGeometry(0.016, 0.016, 0.028),
            doorHandleMat
          );
          neck.position.set(
            orientation === 'v' ? faceSign * (halfThick + 0.018) : 0,
            handleY,
            orientation === 'h' ? faceSign * (halfThick + 0.018) : 0
          );
          g.add(neck);

          // Horizontal brushed-silver lever bar extending toward hinge side
          const leverShift = leverDirSign * 0.048;
          const lever = new THREE.Mesh(
            orientation === 'v'
              ? new THREE.BoxGeometry(0.016, 0.015, 0.112)
              : new THREE.BoxGeometry(0.112, 0.015, 0.016),
            doorHandleMat
          );
          lever.position.set(
            orientation === 'v' ? faceSign * (halfThick + 0.032) : leverShift,
            handleY,
            orientation === 'h' ? faceSign * (halfThick + 0.032) : leverShift
          );
          g.add(lever);

          // 5 cm below handle: silver square escutcheon plate with keyhole
          const lockPlate = new THREE.Mesh(
            orientation === 'v'
              ? new THREE.BoxGeometry(0.007, 0.048, 0.048)
              : new THREE.BoxGeometry(0.048, 0.048, 0.007),
            doorHandleMat
          );
          lockPlate.position.set(
            orientation === 'v' ? faceSign * (halfThick + 0.0035) : 0,
            lockY,
            orientation === 'h' ? faceSign * (halfThick + 0.0035) : 0
          );
          g.add(lockPlate);

          const keyhole = new THREE.Mesh(
            orientation === 'v'
              ? new THREE.BoxGeometry(0.004, 0.02, 0.006)
              : new THREE.BoxGeometry(0.006, 0.02, 0.004),
            keyholeDarkMat
          );
          keyhole.position.set(
            orientation === 'v' ? faceSign * (halfThick + 0.007) : 0,
            lockY,
            orientation === 'h' ? faceSign * (halfThick + 0.007) : 0
          );
          g.add(keyhole);
        });

        // Protruding silver key inside the lock on the room side
        const keyShaft = new THREE.Mesh(
          orientation === 'v'
            ? new THREE.BoxGeometry(0.032, 0.006, 0.006)
            : new THREE.BoxGeometry(0.006, 0.006, 0.032),
          doorKeyMat
        );
        keyShaft.position.set(
          orientation === 'v' ? keyFaceSign * (halfThick + 0.02) : 0,
          lockY + 0.003,
          orientation === 'h' ? keyFaceSign * (halfThick + 0.02) : 0
        );
        g.add(keyShaft);

        const keyBow = new THREE.Mesh(
          orientation === 'v'
            ? new THREE.BoxGeometry(0.022, 0.026, 0.004)
            : new THREE.BoxGeometry(0.004, 0.026, 0.022),
          doorKeyMat
        );
        keyBow.position.set(
          orientation === 'v' ? keyFaceSign * (halfThick + 0.042) : 0,
          lockY - 0.001,
          orientation === 'h' ? keyFaceSign * (halfThick + 0.042) : 0
        );
        g.add(keyBow);

        return g;
      };

      const renderDoorCornice = (
        door: FloorDoorway,
        casingMat: THREE.Material,
        doorH: number,
        len: number,
        midCoord: number,
        sillH = 0,
        wallThick = currentPlan.interiorWallThicknessM,
        frameTracker?: THREE.Mesh[]
      ) => {
        const frameTop =
          door.frameTopM ??
          (door.isFrenchDoor
            ? DEFAULT_VETRATA_CORNICE_M
            : !door.isWidePassage && !door.isWindow
              ? 0.045
              : 0);
        const frameSide =
          door.frameSideM ??
          (door.isFrenchDoor
            ? DEFAULT_VETRATA_CORNICE_M
            : !door.isWidePassage && !door.isWindow
              ? 0.045
              : 0);
        if (frameTop <= 0 && frameSide <= 0) return;

        const casingDepth = wallThick + 0.025;
        const totalCasingSpan = len + frameSide * 2;
        const clampedTopH =
          frameTop > 0 ? Math.max(0.01, Math.min(frameTop, Math.max(0.01, ceilingH - doorH))) : 0;

        if (clampedTopH > 0) {
          const topCornice = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(casingDepth, clampedTopH, totalCasingSpan)
              : new THREE.BoxGeometry(totalCasingSpan, clampedTopH, casingDepth),
            casingMat
          );
          topCornice.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH + clampedTopH / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          topCornice.castShadow = true;
          topCornice.receiveShadow = true;
          topCornice.layers.enable(1);
          topCornice.userData.doorId = door.id;
          doorsPivot.add(topCornice);
          hitMeshes.push(topCornice);
          frameTracker?.push(topCornice);
        }

        if (frameSide > 0) {
          const sideHeight = Math.max(0.25, doorH - sillH);
          const sideCenterY = sillH + sideHeight / 2;
          const sideGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(casingDepth, sideHeight, frameSide)
              : new THREE.BoxGeometry(frameSide, sideHeight, casingDepth);
          [door.start - frameSide / 2, door.end + frameSide / 2].forEach((coord) => {
            const sideMesh = new THREE.Mesh(sideGeo, casingMat);
            sideMesh.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos : coord),
              sideCenterY,
              mapTo3dZ(door.orientation === 'v' ? coord : door.pos)
            );
            sideMesh.castShadow = true;
            sideMesh.receiveShadow = true;
            sideMesh.layers.enable(1);
            sideMesh.userData.doorId = door.id;
            doorsPivot.add(sideMesh);
            hitMeshes.push(sideMesh);
            frameTracker?.push(sideMesh);
          });
        }
      };

      const buildGlazedLeafGroup = (
        doorId: string,
        orientation: 'v' | 'h',
        leafWidth: number,
        leafHeight: number,
        centerOffsetAlong: number,
        baseCenterY: number,
        handleOffsetAlong: number,
        handleY: number,
        sashFrameMat: THREE.Material,
        frameTracker?: THREE.Mesh[],
        glassTracker?: THREE.Mesh[]
      ) => {
        const g = new THREE.Group();
        const stileThick = 0.042;
        const paneSize = Math.max(0.14, leafWidth - stileThick * 1.8);
        const paneHeight = Math.max(0.24, leafHeight - stileThick * 1.8);

        const glassGeo =
          orientation === 'v'
            ? new THREE.BoxGeometry(0.016, paneHeight, paneSize)
            : new THREE.BoxGeometry(paneSize, paneHeight, 0.016);
        const glassMesh = new THREE.Mesh(glassGeo, vetrataGlassMat);
        glassMesh.position.set(
          orientation === 'h' ? centerOffsetAlong : 0,
          baseCenterY,
          orientation === 'v' ? centerOffsetAlong : 0
        );
        glassMesh.renderOrder = 2;
        glassMesh.layers.enable(1);
        glassMesh.userData.doorId = doorId;
        g.add(glassMesh);
        hitMeshes.push(glassMesh);
        glassTracker?.push(glassMesh);

        // Perimeter stiles & rails
        const stileGeo =
          orientation === 'v'
            ? new THREE.BoxGeometry(0.044, leafHeight, stileThick)
            : new THREE.BoxGeometry(stileThick, leafHeight, 0.044);
        const railGeo =
          orientation === 'v'
            ? new THREE.BoxGeometry(0.044, stileThick, leafWidth)
            : new THREE.BoxGeometry(leafWidth, stileThick, 0.044);

        const stileSign = centerOffsetAlong >= 0 ? 1 : -1;
        const innerOffset = centerOffsetAlong - stileSign * (leafWidth / 2 - stileThick / 2);
        const outerOffset = centerOffsetAlong + stileSign * (leafWidth / 2 - stileThick / 2);

        [innerOffset, outerOffset].forEach((offset) => {
          const stile = new THREE.Mesh(stileGeo, sashFrameMat);
          stile.position.set(
            orientation === 'h' ? offset : 0,
            baseCenterY,
            orientation === 'v' ? offset : 0
          );
          stile.castShadow = true;
          g.add(stile);
          frameTracker?.push(stile);
        });

        [baseCenterY - leafHeight / 2 + stileThick / 2, baseCenterY + leafHeight / 2 - stileThick / 2].forEach(
          (ry) => {
            const rail = new THREE.Mesh(railGeo, sashFrameMat);
            rail.position.set(
              orientation === 'h' ? centerOffsetAlong : 0,
              ry,
              orientation === 'v' ? centerOffsetAlong : 0
            );
            g.add(rail);
            frameTracker?.push(rail);
          }
        );

        const handle = new THREE.Mesh(
          orientation === 'v'
            ? new THREE.BoxGeometry(0.056, 0.14, 0.02)
            : new THREE.BoxGeometry(0.02, 0.14, 0.056),
          doorHandleMat
        );
        handle.position.set(
          orientation === 'h' ? handleOffsetAlong : 0,
          handleY,
          orientation === 'v' ? handleOffsetAlong : 0
        );
        g.add(handle);

        return g;
      };

      for (const door of currentPlan.doors) {
        const len = door.end - door.start;
        if (len < 0.25) continue;
        const midCoord = (door.start + door.end) / 2;
        const { frameMat, casingMat, leafMat } = resolveDoorFinishMaterials(door);
        const dvEntry = {
          door,
          frames: [] as THREE.Mesh[],
          defaultFrameMat: frameMat,
          leaves: [] as THREE.Mesh[],
          defaultLeafMat: leafMat,
          glassPanes: [] as THREE.Mesh[],
          floorLines: [] as THREE.Line[],
          floorStrip: undefined as THREE.Mesh | undefined,
        };
        doorVisualMap.set(door.id, dvEntry);

        const matchedDoorWall = currentPlan.walls.find(
          (w) =>
            w.kind !== 'parapet' &&
            w.orientation === door.orientation &&
            Math.abs((w.orientation === 'v' ? w.x1 : w.y1) - door.pos) < 0.06
        );
        const doorThick =
          matchedDoorWall
            ? getWallThicknessM(matchedDoorWall, currentPlan)
            : door.isWindow || door.isFrenchDoor || door.id === 'd_ingresso'
              ? currentPlan.exteriorWallThicknessM
              : currentPlan.interiorWallThicknessM;

        const thresholdDepth = doorThick + 0.05;
        const thresholdGeo =
          door.orientation === 'v'
            ? new THREE.BoxGeometry(thresholdDepth, 0.016, len)
            : new THREE.BoxGeometry(len, 0.016, thresholdDepth);
        const floorStripMesh = new THREE.Mesh(thresholdGeo, doorAutoSafeStripMat);
        floorStripMesh.position.set(
          mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
          0.014,
          mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
        );
        floorStripMesh.visible = false;
        dynamicDoorsFloorGroup.add(floorStripMesh);
        dvEntry.floorStrip = floorStripMesh;

        if (door.isWidePassage && !door.isFrenchDoor && !door.isSliding) {
          const wideHitDepth = Math.max(0.3, doorThick + 0.08);
          const hitGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(wideHitDepth, 2.2, Math.max(0.2, len - 0.04))
              : new THREE.BoxGeometry(Math.max(0.2, len - 0.04), 2.2, wideHitDepth);
          const wideHit = new THREE.Mesh(hitGeo, doorHitMat);
          wideHit.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            1.1,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          wideHit.layers.enable(1);
          wideHit.userData.doorId = door.id;
          doorsPivot.add(wideHit);
          hitMeshes.push(wideHit);
          continue;
        }

        const isOpen = doorOpenMap.get(door.id) ?? true;
        if (!doorOpenMap.has(door.id)) doorOpenMap.set(door.id, isOpen);
        const progress = isOpen ? 1 : 0;
        const doorH = Math.min(ceilingH, door.heightM ?? (door.isFrenchDoor ? 2.4 : door.isWindow ? 2.25 : 2.1));
        const lintelH = Math.max(0, ceilingH - doorH);
        const doorLabel = door.label || (door.isWindow ? 'Finestra' : 'Porta');
        const leafThick = getDoorEffectiveLeafThicknessM(
          door,
          currentPlan.defaultDoorLeafThicknessM ?? DEFAULT_DOOR_LEAF_THICKNESS_M
        );

        // Overhead lintel above door/window (visible when high walls are active & clickable in 3D)
        if (lintelH > 0.04) {
          const lintelGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(doorThick, lintelH, len)
              : new THREE.BoxGeometry(len, lintelH, doorThick);
          const lintelMesh = new THREE.Mesh(lintelGeo, wallMat);
          lintelMesh.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH + lintelH / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          lintelMesh.castShadow = true;
          lintelMesh.receiveShadow = true;
          lintelMesh.layers.enable(1);
          lintelMesh.userData.lintelDoorId = door.id;
          lintelGroup.add(lintelMesh);
          hitMeshes.push(lintelMesh);
          lintelMeshMap.set(door.id, lintelMesh);
        }

        const isSlidingVetrata = Boolean(
          door.isFrenchDoor && (door.isSliding || door.isWidePassage || !door.swingDirection)
        );
        const sillH = door.isWindow
          ? Math.max(0.25, Math.min(doorH - 0.35, door.sillHeightM ?? 1.05))
          : 0;
        const openingH = Math.max(0.35, doorH - sillH);
        const hitCenterY = sillH + openingH / 2;

        // Invisible clickable doorway/window hit box (Layer 1)
        const hitDepth = Math.max(0.32, doorThick + 0.08);
        const hitGeo =
          door.orientation === 'v'
            ? new THREE.BoxGeometry(hitDepth, openingH, Math.max(0.2, len - 0.04))
            : new THREE.BoxGeometry(Math.max(0.2, len - 0.04), openingH, hitDepth);
        const hitMesh = new THREE.Mesh(hitGeo, doorHitMat);
        hitMesh.position.set(
          mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
          hitCenterY,
          mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
        );
        hitMesh.layers.enable(1);
        hitMesh.userData.doorId = door.id;
        doorsPivot.add(hitMesh);
        hitMeshes.push(hitMesh);

        // Perimeter outer cornice (white for doors, warm brownish-beige for vetrate & windows)
        renderDoorCornice(door, casingMat, doorH, len, midCoord, sillH, doorThick, dvEntry.frames);

        if (door.isWindow) {
          // Bathroom / exterior window with solid masonry wall below sill (0..sillH) & inward-opening glazed sash
          const frameThick = Math.max(0.036, Math.min(0.08, door.frameSideM ?? 0.045));
          const apronGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(doorThick, sillH, len)
              : new THREE.BoxGeometry(len, sillH, doorThick);
          const apronMesh = new THREE.Mesh(apronGeo, wallMat);
          apronMesh.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            sillH / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          apronMesh.castShadow = true;
          apronMesh.receiveShadow = true;
          doorsPivot.add(apronMesh);

          // Indoor baseboard along the apron wall beneath bathroom/exterior window
          const winNx = door.orientation === 'v' ? -1 : 0;
          const winNy = door.orientation === 'v' ? 0 : 1;
          const winMidX = door.orientation === 'v' ? door.pos : midCoord;
          const winMidY = door.orientation === 'v' ? midCoord : door.pos;
          const winStartX = door.orientation === 'v' ? door.pos : door.start;
          const winStartY = door.orientation === 'v' ? door.start : door.pos;
          const winEndX = door.orientation === 'v' ? door.pos : door.end;
          const winEndY = door.orientation === 'v' ? door.end : door.pos;
          const winTx = door.orientation === 'h' ? 1 : 0;
          const winTy = door.orientation === 'v' ? 1 : 0;
          const winBbProbeDist = Math.max(0.16, doorThick / 2 + 0.05);
          for (const side of [-1, 1] as const) {
            const sx = winMidX + side * winNx * winBbProbeDist;
            const sy = winMidY + side * winNy * winBbProbeDist;
            if (!indoorRooms.some((r) => isPointInPolygon(sx, sy, r.polygon))) continue;
            const wAdj1 = computeBaseboardEndpointAdj(
              null,
              door.orientation,
              winStartX,
              winStartY,
              -winTx,
              -winTy,
              side * winNx,
              side * winNy,
              door.orientation === 'h',
              door.orientation === 'v'
            );
            const wAdj2 = computeBaseboardEndpointAdj(
              null,
              door.orientation,
              winEndX,
              winEndY,
              winTx,
              winTy,
              side * winNx,
              side * winNy,
              door.orientation === 'h',
              door.orientation === 'v'
            );
            const winBbLen = len + wAdj1 + wAdj2;
            if (winBbLen < 0.015) continue;
            const winShift = (wAdj2 - wAdj1) / 2;
            const faceOff = side * (doorThick / 2 + BASEBOARD_THICKNESS_M / 2);
            const winBb = new THREE.Mesh(
              door.orientation === 'v'
                ? new THREE.BoxGeometry(BASEBOARD_THICKNESS_M, BASEBOARD_HEIGHT_M, winBbLen)
                : new THREE.BoxGeometry(winBbLen, BASEBOARD_HEIGHT_M, BASEBOARD_THICKNESS_M),
              battiscopaMat
            );
            winBb.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos + faceOff : midCoord + winShift),
              BASEBOARD_Y,
              mapTo3dZ(door.orientation === 'v' ? midCoord + winShift : door.pos + faceOff)
            );
            winBb.receiveShadow = true;
            winBb.layers.enable(1);
            winBb.userData.doorId = door.id;
            battiscopaGroup.add(winBb);
            hitMeshes.push(winBb);
          }

          const sillDepth = doorThick + 0.045;
          const sillLedgeGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(sillDepth, 0.032, len + 0.04)
              : new THREE.BoxGeometry(len + 0.04, 0.032, sillDepth);
          const sillLedge = new THREE.Mesh(sillLedgeGeo, wallCapMat);
          sillLedge.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            sillH - 0.012,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(sillLedge);

          const winFrameDepth = Math.min(
            Math.max(0.09, doorThick - 0.02),
            Math.max(0.115, doorThick * 0.65)
          );
          const topBar = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(winFrameDepth, frameThick, len)
              : new THREE.BoxGeometry(len, frameThick, winFrameDepth),
            frameMat
          );
          topBar.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH - frameThick / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(topBar);
          dvEntry.frames.push(topBar);

          const bottomBar = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(winFrameDepth, frameThick, len)
              : new THREE.BoxGeometry(len, frameThick, winFrameDepth),
            frameMat
          );
          bottomBar.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            sillH + frameThick / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(bottomBar);
          dvEntry.frames.push(bottomBar);

          const jambGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(winFrameDepth, openingH, frameThick)
              : new THREE.BoxGeometry(frameThick, openingH, winFrameDepth);
          [door.start + frameThick / 2, door.end - frameThick / 2].forEach((coord) => {
            const j = new THREE.Mesh(jambGeo, frameMat);
            j.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos : coord),
              hitCenterY,
              mapTo3dZ(door.orientation === 'v' ? coord : door.pos)
            );
            doorsPivot.add(j);
            dvEntry.frames.push(j);
          });

          const swingSide = door.swingSide ?? -1;
          const openAngle = Math.PI * 0.36;
          const sashLen = Math.max(0.24, len - frameThick * 2);
          const sashH = Math.max(0.26, openingH - frameThick * 1.6);
          const pivotGroup = new THREE.Group();
          const arcPts: THREE.Vector3[] = [];
          let openRotY: number;

          if (door.orientation === 'v') {
            pivotGroup.position.set(mapTo3dX(door.pos), 0, mapTo3dZ(door.start + frameThick));
            const sashLeaf = buildGlazedLeafGroup(
              door.id,
              'v',
              sashLen,
              sashH,
              sashLen / 2,
              hitCenterY,
              sashLen - 0.07,
              hitCenterY,
              frameMat,
              dvEntry.frames,
              dvEntry.glassPanes
            );
            pivotGroup.add(sashLeaf);
            openRotY = swingSide * openAngle;
            for (let s = 0; s <= 12; s++) {
              const a = (s / 12) * openAngle;
              arcPts.push(
                new THREE.Vector3(
                  mapTo3dX(door.pos + swingSide * sashLen * 0.85 * Math.sin(a)),
                  sillH + 0.03,
                  mapTo3dZ(door.start + frameThick + sashLen * 0.85 * Math.cos(a))
                )
              );
            }
          } else {
            pivotGroup.position.set(mapTo3dX(door.start + frameThick), 0, mapTo3dZ(door.pos));
            const sashLeaf = buildGlazedLeafGroup(
              door.id,
              'h',
              sashLen,
              sashH,
              sashLen / 2,
              hitCenterY,
              sashLen - 0.07,
              hitCenterY,
              frameMat,
              dvEntry.frames,
              dvEntry.glassPanes
            );
            pivotGroup.add(sashLeaf);
            openRotY = -swingSide * openAngle;
            for (let s = 0; s <= 12; s++) {
              const a = (s / 12) * openAngle;
              arcPts.push(
                new THREE.Vector3(
                  mapTo3dX(door.start + frameThick + sashLen * 0.85 * Math.cos(a)),
                  sillH + 0.03,
                  mapTo3dZ(door.pos + swingSide * sashLen * 0.85 * Math.sin(a))
                )
              );
            }
          }

          pivotGroup.rotation.y = THREE.MathUtils.lerp(0, openRotY, progress);
          doorsPivot.add(pivotGroup);
          const winArcLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(arcPts),
            doorSwingLineMat
          );
          doorsPivot.add(winArcLine);
          dvEntry.floorLines.push(winArcLine);

          doorAnimEntries.push({
            id: door.id,
            label: doorLabel,
            midX: mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            midZ: mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos),
            topY: doorH,
            targetOpen: isOpen,
            progress,
            pivot: pivotGroup,
            closedRotY: 0,
            openRotY,
          });
        } else if (isSlidingVetrata) {
          // Double-Pane Sliding Glass Vetrata with Beige-Brown Frame & Cornice
          const frameThick = Math.max(0.045, Math.min(0.085, door.frameSideM ?? DEFAULT_VETRATA_CORNICE_M));
          const leafLen = len / 2 + 0.02;
          const glassH = Math.max(0.4, doorH - 0.09);

          const vetrataFrameDepth = Math.min(
            Math.max(0.09, doorThick - 0.02),
            Math.max(0.115, doorThick * 0.65)
          );
          const vetrataSillDepth = Math.max(0.1, vetrataFrameDepth - 0.015);
          const topFrame = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(vetrataFrameDepth, frameThick, len)
              : new THREE.BoxGeometry(len, frameThick, vetrataFrameDepth),
            frameMat
          );
          topFrame.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH - frameThick / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(topFrame);
          dvEntry.frames.push(topFrame);

          const jambGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(vetrataFrameDepth, doorH, frameThick)
              : new THREE.BoxGeometry(frameThick, doorH, vetrataFrameDepth);
          [door.start + frameThick / 2, door.end - frameThick / 2].forEach((coord) => {
            const j = new THREE.Mesh(jambGeo, frameMat);
            j.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos : coord),
              doorH / 2,
              mapTo3dZ(door.orientation === 'v' ? coord : door.pos)
            );
            j.castShadow = true;
            doorsPivot.add(j);
            dvEntry.frames.push(j);
          });

          const sill = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(vetrataSillDepth, 0.016, len)
              : new THREE.BoxGeometry(len, 0.016, vetrataSillDepth),
            doorTrackMat
          );
          sill.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            0.01,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          dynamicDoorsFloorGroup.add(sill);

          if (door.orientation === 'v') {
            const slideSouth = door.slideDirection === 'south';
            const fixedCenterZ = slideSouth ? door.end - leafLen / 2 : door.start + leafLen / 2;
            const closedSlideZ = slideSouth ? door.start + leafLen / 2 : door.end - leafLen / 2;
            const openSlideZ = slideSouth
              ? door.end - leafLen / 2 - 0.06
              : door.start + leafLen / 2 + 0.06;

            const fixedGroup = new THREE.Group();
            fixedGroup.position.set(mapTo3dX(door.pos - 0.022), 0, mapTo3dZ(fixedCenterZ));
            const fixedGlass = new THREE.Mesh(
              new THREE.BoxGeometry(0.016, glassH, leafLen - 0.05),
              vetrataGlassMat
            );
            fixedGlass.position.y = doorH / 2;
            fixedGlass.renderOrder = 2;
            fixedGroup.add(fixedGlass);
            dvEntry.glassPanes.push(fixedGlass);
            const fixedBarN = new THREE.Mesh(
              new THREE.BoxGeometry(0.036, doorH - 0.02, 0.04),
              frameMat
            );
            fixedBarN.position.set(0, doorH / 2, -leafLen / 2 + 0.02);
            const fixedBarS = new THREE.Mesh(
              new THREE.BoxGeometry(0.036, doorH - 0.02, 0.04),
              frameMat
            );
            fixedBarS.position.set(0, doorH / 2, leafLen / 2 - 0.02);
            fixedGroup.add(fixedBarN, fixedBarS);
            dvEntry.frames.push(fixedBarN, fixedBarS);
            doorsPivot.add(fixedGroup);

            const slidingGroup = new THREE.Group();
            const closedPos3d = mapTo3dZ(closedSlideZ);
            const openPos3d = mapTo3dZ(openSlideZ);
            slidingGroup.position.set(
              mapTo3dX(door.pos + 0.022),
              0,
              THREE.MathUtils.lerp(closedPos3d, openPos3d, progress)
            );
            const slideGlass = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, glassH, leafLen - 0.05),
              vetrataGlassMat
            );
            slideGlass.position.y = doorH / 2;
            slideGlass.renderOrder = 3;
            slideGlass.layers.enable(1);
            slideGlass.userData.doorId = door.id;
            slidingGroup.add(slideGlass);
            hitMeshes.push(slideGlass);
            dvEntry.glassPanes.push(slideGlass);

            const sBarN = new THREE.Mesh(
              new THREE.BoxGeometry(0.038, doorH - 0.02, 0.042),
              frameMat
            );
            sBarN.position.set(0, doorH / 2, -leafLen / 2 + 0.02);
            const sBarS = new THREE.Mesh(
              new THREE.BoxGeometry(0.038, doorH - 0.02, 0.042),
              frameMat
            );
            sBarS.position.set(0, doorH / 2, leafLen / 2 - 0.02);
            const sHandle = new THREE.Mesh(
              new THREE.BoxGeometry(0.05, 0.28, 0.022),
              doorHandleMat
            );
            sHandle.position.set(
              0,
              1.05,
              slideSouth ? -leafLen / 2 + 0.06 : leafLen / 2 - 0.06
            );
            slidingGroup.add(sBarN, sBarS, sHandle);
            dvEntry.frames.push(sBarN, sBarS);
            doorsPivot.add(slidingGroup);

            doorAnimEntries.push({
              id: door.id,
              label: doorLabel,
              midX: mapTo3dX(door.pos),
              midZ: mapTo3dZ(midCoord),
              topY: doorH,
              targetOpen: isOpen,
              progress,
              slidingMesh: slidingGroup,
              axis: 'z',
              closedPos: closedPos3d,
              openPos: openPos3d,
            });
          } else {
            const slideEast = door.slideDirection === 'east';
            const fixedCenterX = slideEast ? door.end - leafLen / 2 : door.start + leafLen / 2;
            const closedSlideX = slideEast ? door.start + leafLen / 2 : door.end - leafLen / 2;
            const openSlideX = slideEast
              ? door.end - leafLen / 2 - 0.06
              : door.start + leafLen / 2 + 0.06;

            const fixedGroup = new THREE.Group();
            fixedGroup.position.set(mapTo3dX(fixedCenterX), 0, mapTo3dZ(door.pos - 0.022));
            const fixedGlass = new THREE.Mesh(
              new THREE.BoxGeometry(leafLen - 0.05, glassH, 0.016),
              vetrataGlassMat
            );
            fixedGlass.position.y = doorH / 2;
            fixedGlass.renderOrder = 2;
            fixedGroup.add(fixedGlass);
            dvEntry.glassPanes.push(fixedGlass);
            const fixedBarW = new THREE.Mesh(
              new THREE.BoxGeometry(0.04, doorH - 0.02, 0.036),
              frameMat
            );
            fixedBarW.position.set(-leafLen / 2 + 0.02, doorH / 2, 0);
            const fixedBarE = new THREE.Mesh(
              new THREE.BoxGeometry(0.04, doorH - 0.02, 0.036),
              frameMat
            );
            fixedBarE.position.set(leafLen / 2 - 0.02, doorH / 2, 0);
            fixedGroup.add(fixedBarW, fixedBarE);
            dvEntry.frames.push(fixedBarW, fixedBarE);
            doorsPivot.add(fixedGroup);

            const slidingGroup = new THREE.Group();
            const closedPos3d = mapTo3dX(closedSlideX);
            const openPos3d = mapTo3dX(openSlideX);
            slidingGroup.position.set(
              THREE.MathUtils.lerp(closedPos3d, openPos3d, progress),
              0,
              mapTo3dZ(door.pos + 0.022)
            );
            const slideGlass = new THREE.Mesh(
              new THREE.BoxGeometry(leafLen - 0.05, glassH, 0.018),
              vetrataGlassMat
            );
            slideGlass.position.y = doorH / 2;
            slideGlass.renderOrder = 3;
            slideGlass.layers.enable(1);
            slideGlass.userData.doorId = door.id;
            slidingGroup.add(slideGlass);
            hitMeshes.push(slideGlass);
            dvEntry.glassPanes.push(slideGlass);

            const sBarW = new THREE.Mesh(
              new THREE.BoxGeometry(0.042, doorH - 0.02, 0.038),
              frameMat
            );
            sBarW.position.set(-leafLen / 2 + 0.02, doorH / 2, 0);
            const sBarE = new THREE.Mesh(
              new THREE.BoxGeometry(0.042, doorH - 0.02, 0.038),
              frameMat
            );
            sBarE.position.set(leafLen / 2 - 0.02, doorH / 2, 0);
            const sHandle = new THREE.Mesh(
              new THREE.BoxGeometry(0.022, 0.28, 0.05),
              doorHandleMat
            );
            sHandle.position.set(
              slideEast ? -leafLen / 2 + 0.06 : leafLen / 2 - 0.06,
              1.05,
              0
            );
            slidingGroup.add(sBarW, sBarE, sHandle);
            dvEntry.frames.push(sBarW, sBarE);
            doorsPivot.add(slidingGroup);

            doorAnimEntries.push({
              id: door.id,
              label: doorLabel,
              midX: mapTo3dX(midCoord),
              midZ: mapTo3dZ(door.pos),
              topY: doorH,
              targetOpen: isOpen,
              progress,
              slidingMesh: slidingGroup,
              axis: 'x',
              closedPos: closedPos3d,
              openPos: openPos3d,
            });
          }
        } else if (door.isFrenchDoor) {
          // Inward-Opening Hinged Glass Vetrata (Camera Roberta & Camera Maurizio) with Beige-Brown Cornice
          const frameThick = Math.max(0.045, Math.min(0.085, door.frameSideM ?? DEFAULT_VETRATA_CORNICE_M));
          const swingSide = door.swingSide ?? 1;
          const openAngle = Math.PI * 0.38;
          const isDoubleLeaf = len >= 1.05;
          const innerSpan = Math.max(0.4, len - frameThick * 2);
          const leafWidth = isDoubleLeaf ? innerSpan / 2 : innerSpan;
          const leafHeight = Math.max(0.8, doorH - frameThick);

          const hingedVetrataDepth = Math.min(
            Math.max(0.09, doorThick - 0.02),
            Math.max(0.115, doorThick * 0.65)
          );
          const hingedSillDepth = Math.max(0.1, hingedVetrataDepth - 0.015);
          const topFrame = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(hingedVetrataDepth, frameThick, len)
              : new THREE.BoxGeometry(len, frameThick, hingedVetrataDepth),
            frameMat
          );
          topFrame.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH - frameThick / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(topFrame);
          dvEntry.frames.push(topFrame);

          const jambGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(hingedVetrataDepth, doorH, frameThick)
              : new THREE.BoxGeometry(frameThick, doorH, hingedVetrataDepth);
          [door.start + frameThick / 2, door.end - frameThick / 2].forEach((coord) => {
            const j = new THREE.Mesh(jambGeo, frameMat);
            j.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos : coord),
              doorH / 2,
              mapTo3dZ(door.orientation === 'v' ? coord : door.pos)
            );
            j.castShadow = true;
            doorsPivot.add(j);
            dvEntry.frames.push(j);
          });

          const sill = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(hingedSillDepth, 0.016, len)
              : new THREE.BoxGeometry(len, 0.016, hingedSillDepth),
            doorTrackMat
          );
          sill.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            0.01,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          dynamicDoorsFloorGroup.add(sill);

          const pivot1 = new THREE.Group();
          let pivot2: THREE.Group | undefined;
          let openRotY1: number;
          let openRotY2: number | undefined;
          const arcPts1: THREE.Vector3[] = [];
          const arcPts2: THREE.Vector3[] = [];

          if (door.orientation === 'v') {
            pivot1.position.set(mapTo3dX(door.pos), 0, mapTo3dZ(door.start + frameThick));
            pivot1.add(
              buildGlazedLeafGroup(
                door.id,
                'v',
                leafWidth,
                leafHeight,
                leafWidth / 2,
                leafHeight / 2,
                leafWidth - 0.08,
                1.05,
                frameMat,
                dvEntry.frames,
                dvEntry.glassPanes
              )
            );
            openRotY1 = swingSide * openAngle;
            for (let s = 0; s <= 14; s++) {
              const a = (s / 14) * openAngle;
              arcPts1.push(
                new THREE.Vector3(
                  mapTo3dX(door.pos + swingSide * leafWidth * 0.85 * Math.sin(a)),
                  0.018,
                  mapTo3dZ(door.start + frameThick + leafWidth * 0.85 * Math.cos(a))
                )
              );
            }

            if (isDoubleLeaf) {
              pivot2 = new THREE.Group();
              pivot2.position.set(mapTo3dX(door.pos), 0, mapTo3dZ(door.end - frameThick));
              pivot2.add(
                buildGlazedLeafGroup(
                  door.id,
                  'v',
                  leafWidth,
                  leafHeight,
                  -leafWidth / 2,
                  leafHeight / 2,
                  -(leafWidth - 0.08),
                  1.05,
                  frameMat,
                  dvEntry.frames,
                  dvEntry.glassPanes
                )
              );
              openRotY2 = -swingSide * openAngle;
              for (let s = 0; s <= 14; s++) {
                const a = (s / 14) * openAngle;
                arcPts2.push(
                  new THREE.Vector3(
                    mapTo3dX(door.pos + swingSide * leafWidth * 0.85 * Math.sin(a)),
                    0.018,
                    mapTo3dZ(door.end - frameThick - leafWidth * 0.85 * Math.cos(a))
                  )
                );
              }
            }
          } else {
            pivot1.position.set(mapTo3dX(door.start + frameThick), 0, mapTo3dZ(door.pos));
            pivot1.add(
              buildGlazedLeafGroup(
                door.id,
                'h',
                leafWidth,
                leafHeight,
                leafWidth / 2,
                leafHeight / 2,
                leafWidth - 0.08,
                1.05,
                frameMat,
                dvEntry.frames,
                dvEntry.glassPanes
              )
            );
            openRotY1 = -swingSide * openAngle;
            for (let s = 0; s <= 14; s++) {
              const a = (s / 14) * openAngle;
              arcPts1.push(
                new THREE.Vector3(
                  mapTo3dX(door.start + frameThick + leafWidth * 0.85 * Math.cos(a)),
                  0.018,
                  mapTo3dZ(door.pos + swingSide * leafWidth * 0.85 * Math.sin(a))
                )
              );
            }

            if (isDoubleLeaf) {
              pivot2 = new THREE.Group();
              pivot2.position.set(mapTo3dX(door.end - frameThick), 0, mapTo3dZ(door.pos));
              pivot2.add(
                buildGlazedLeafGroup(
                  door.id,
                  'h',
                  leafWidth,
                  leafHeight,
                  -leafWidth / 2,
                  leafHeight / 2,
                  -(leafWidth - 0.08),
                  1.05,
                  frameMat,
                  dvEntry.frames,
                  dvEntry.glassPanes
                )
              );
              openRotY2 = swingSide * openAngle;
              for (let s = 0; s <= 14; s++) {
                const a = (s / 14) * openAngle;
                arcPts2.push(
                  new THREE.Vector3(
                    mapTo3dX(door.end - frameThick - leafWidth * 0.85 * Math.cos(a)),
                    0.018,
                    mapTo3dZ(door.pos + swingSide * leafWidth * 0.85 * Math.sin(a))
                  )
                );
              }
            }
          }

          pivot1.rotation.y = THREE.MathUtils.lerp(0, openRotY1, progress);
          doorsPivot.add(pivot1);
          const arcLine1 = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(arcPts1),
            doorSwingLineMat
          );
          dynamicDoorsFloorGroup.add(arcLine1);
          dvEntry.floorLines.push(arcLine1);

          if (pivot2 && openRotY2 !== undefined) {
            pivot2.rotation.y = THREE.MathUtils.lerp(0, openRotY2, progress);
            doorsPivot.add(pivot2);
            const arcLine2 = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(arcPts2),
              doorSwingLineMat
            );
            dynamicDoorsFloorGroup.add(arcLine2);
            dvEntry.floorLines.push(arcLine2);
          }

          doorAnimEntries.push({
            id: door.id,
            label: doorLabel,
            midX: mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            midZ: mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos),
            topY: doorH,
            targetOpen: isOpen,
            progress,
            pivot: pivot1,
            closedRotY: 0,
            openRotY: openRotY1,
            ...(pivot2 && openRotY2 !== undefined
              ? { pivot2, closedRotY2: 0, openRotY2 }
              : {}),
          });
        } else if (door.isSliding) {
          // Sliding Wood Door (Corridoio -> West, Bagno 1 -> South, Bagno 2 -> North)
          if (door.orientation === 'h') {
            const isWest = door.slideDirection !== 'east';
            const dirSign = isWest ? -1 : 1;
            const trackOffset = doorThick / 2 + 0.015;
            const trackYPos = door.pos - trackOffset;
            const trackMin = Math.min(door.start + dirSign * len * 0.85 - len / 2, door.start) - 0.06;
            const trackMax = Math.max(door.end + dirSign * len * 0.85 + len / 2, door.end) + 0.06;

            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(trackMax - trackMin, 0.04, 0.04),
              doorTrackMat
            );
            rail.position.set(mapTo3dX((trackMin + trackMax) / 2), doorH + 0.03, mapTo3dZ(trackYPos));
            doorsPivot.add(rail);

            const leafGroup = new THREE.Group();
            const closedX = mapTo3dX(midCoord);
            const openX = mapTo3dX(midCoord + dirSign * len * 0.84);
            leafGroup.position.set(
              THREE.MathUtils.lerp(closedX, openX, progress),
              0,
              mapTo3dZ(trackYPos)
            );
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(len, doorH, leafThick), leafMat);
            leaf.position.y = doorH / 2;
            leaf.castShadow = true;
            leaf.layers.enable(1);
            leaf.userData.doorId = door.id;
            leafGroup.add(leaf);
            hitMeshes.push(leaf);
            dvEntry.leaves.push(leaf);

            const pullX = isWest ? len / 2 - 0.09 : -len / 2 + 0.09;
            const pull = new THREE.Mesh(
              new THREE.BoxGeometry(0.038, 0.14, leafThick + 0.016),
              doorHandleMat
            );
            pull.position.set(pullX, 1.02, 0);
            const lockPlate = new THREE.Mesh(
              new THREE.BoxGeometry(0.046, 0.046, leafThick + 0.012),
              doorHandleMat
            );
            lockPlate.position.set(pullX, 0.915, 0);
            const keyhole = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, 0.018, leafThick + 0.015),
              keyholeDarkMat
            );
            keyhole.position.set(pullX, 0.915, 0);
            leafGroup.add(pull, lockPlate, keyhole);
            doorsPivot.add(leafGroup);

            const aFromX = isWest ? door.end - 0.14 : door.start + 0.14;
            const aToX = isWest ? door.start + 0.12 : door.end - 0.12;
            const aY = door.pos - 0.16;
            const headDx = isWest ? 0.09 : -0.09;
            const arrowPts = [
              new THREE.Vector3(mapTo3dX(aFromX), 0.018, mapTo3dZ(aY)),
              new THREE.Vector3(mapTo3dX(aToX), 0.018, mapTo3dZ(aY)),
              new THREE.Vector3(mapTo3dX(aToX + headDx), 0.018, mapTo3dZ(aY - 0.06)),
              new THREE.Vector3(mapTo3dX(aToX), 0.018, mapTo3dZ(aY)),
              new THREE.Vector3(mapTo3dX(aToX + headDx), 0.018, mapTo3dZ(aY + 0.06)),
            ];
            const slideArrowH = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(arrowPts),
              doorSwingLineMat
            );
            dynamicDoorsFloorGroup.add(slideArrowH);
            dvEntry.floorLines.push(slideArrowH);

            doorAnimEntries.push({
              id: door.id,
              label: doorLabel,
              midX: mapTo3dX(midCoord),
              midZ: mapTo3dZ(door.pos),
              topY: doorH,
              targetOpen: isOpen,
              progress,
              slidingMesh: leafGroup,
              axis: 'x',
              closedPos: closedX,
              openPos: openX,
            });
          } else {
            const isNorth = door.slideDirection === 'north';
            const dirSign = isNorth ? -1 : 1;
            const trackOffset = doorThick / 2 + 0.015;
            const trackXPos = door.pos + trackOffset;
            const trackMin = Math.min(door.start, midCoord + dirSign * len * 0.84 - len / 2) - 0.06;
            const trackMax = Math.max(door.end, midCoord + dirSign * len * 0.84 + len / 2) + 0.06;

            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(0.04, 0.04, trackMax - trackMin),
              doorTrackMat
            );
            rail.position.set(mapTo3dX(trackXPos), doorH + 0.03, mapTo3dZ((trackMin + trackMax) / 2));
            doorsPivot.add(rail);

            const leafGroup = new THREE.Group();
            const closedZ = mapTo3dZ(midCoord);
            const openZ = mapTo3dZ(midCoord + dirSign * len * 0.84);
            leafGroup.position.set(
              mapTo3dX(trackXPos),
              0,
              THREE.MathUtils.lerp(closedZ, openZ, progress)
            );
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafThick, doorH, len), leafMat);
            leaf.position.y = doorH / 2;
            leaf.castShadow = true;
            leaf.layers.enable(1);
            leaf.userData.doorId = door.id;
            leafGroup.add(leaf);
            hitMeshes.push(leaf);
            dvEntry.leaves.push(leaf);

            const pullZ = isNorth ? len / 2 - 0.09 : -len / 2 + 0.09;
            const pull = new THREE.Mesh(
              new THREE.BoxGeometry(leafThick + 0.016, 0.14, 0.038),
              doorHandleMat
            );
            pull.position.set(0, 1.02, pullZ);
            const lockPlate = new THREE.Mesh(
              new THREE.BoxGeometry(leafThick + 0.012, 0.046, 0.046),
              doorHandleMat
            );
            lockPlate.position.set(0, 0.915, pullZ);
            const keyhole = new THREE.Mesh(
              new THREE.BoxGeometry(leafThick + 0.015, 0.018, 0.006),
              keyholeDarkMat
            );
            keyhole.position.set(0, 0.915, pullZ);
            leafGroup.add(pull, lockPlate, keyhole);
            doorsPivot.add(leafGroup);

            const aX = door.pos - 0.16;
            const aFromY = isNorth ? door.end - 0.1 : door.start + 0.1;
            const aToY = isNorth ? door.start + 0.08 : door.end - 0.08;
            const headDy = isNorth ? 0.08 : -0.08;
            const arrowPts = [
              new THREE.Vector3(mapTo3dX(aX), 0.018, mapTo3dZ(aFromY)),
              new THREE.Vector3(mapTo3dX(aX), 0.018, mapTo3dZ(aToY)),
              new THREE.Vector3(mapTo3dX(aX - 0.06), 0.018, mapTo3dZ(aToY + headDy)),
              new THREE.Vector3(mapTo3dX(aX), 0.018, mapTo3dZ(aToY)),
              new THREE.Vector3(mapTo3dX(aX + 0.06), 0.018, mapTo3dZ(aToY + headDy)),
            ];
            const slideArrowV = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(arrowPts),
              doorSwingLineMat
            );
            dynamicDoorsFloorGroup.add(slideArrowV);
            dvEntry.floorLines.push(slideArrowV);

            doorAnimEntries.push({
              id: door.id,
              label: doorLabel,
              midX: mapTo3dX(door.pos),
              midZ: mapTo3dZ(midCoord),
              topY: doorH,
              targetOpen: isOpen,
              progress,
              slidingMesh: leafGroup,
              axis: 'z',
              closedPos: closedZ,
              openPos: openZ,
            });
          }
        } else {
          // Hinged Door (Interior white doors 4.5 cm + silver lever + 5 cm lower square lock/key)
          const swingSide = door.swingSide ?? -1;
          const openAngle = Math.PI * 0.42;
          const pivotGroup = new THREE.Group();
          const arcPts: THREE.Vector3[] = [];
          let openRotY: number;

          // Inner jamb reveal for clean white frame
          const innerJambThick = 0.022;
          const innerJambDepth = doorThick + 0.015;
          const topInnerJamb = new THREE.Mesh(
            door.orientation === 'v'
              ? new THREE.BoxGeometry(innerJambDepth, innerJambThick, len)
              : new THREE.BoxGeometry(len, innerJambThick, innerJambDepth),
            frameMat
          );
          topInnerJamb.position.set(
            mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            doorH - innerJambThick / 2,
            mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos)
          );
          doorsPivot.add(topInnerJamb);
          dvEntry.frames.push(topInnerJamb);

          const sideInnerGeo =
            door.orientation === 'v'
              ? new THREE.BoxGeometry(innerJambDepth, doorH, innerJambThick)
              : new THREE.BoxGeometry(innerJambThick, doorH, innerJambDepth);
          [door.start + innerJambThick / 2, door.end - innerJambThick / 2].forEach((coord) => {
            const j = new THREE.Mesh(sideInnerGeo, frameMat);
            j.position.set(
              mapTo3dX(door.orientation === 'v' ? door.pos : coord),
              doorH / 2,
              mapTo3dZ(door.orientation === 'v' ? coord : door.pos)
            );
            j.castShadow = true;
            doorsPivot.add(j);
            dvEntry.frames.push(j);
          });

          if (door.id === 'd_ingresso') {
            const sill = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.018, doorThick),
              doorTrackMat
            );
            sill.position.set(mapTo3dX(midCoord), 0.01, mapTo3dZ(door.pos));
            dynamicDoorsFloorGroup.add(sill);
          }

          if (door.orientation === 'v') {
            pivotGroup.position.set(mapTo3dX(door.pos), 0, mapTo3dZ(door.start));
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafThick, doorH, len), leafMat);
            leaf.position.set(0, doorH / 2, len / 2);
            leaf.castShadow = true;
            leaf.receiveShadow = true;
            leaf.layers.enable(1);
            leaf.userData.doorId = door.id;
            pivotGroup.add(leaf);
            hitMeshes.push(leaf);
            dvEntry.leaves.push(leaf);

            const hardware = buildDoorHandleAndLockGroup(
              'v',
              leafThick,
              -1,
              swingSide >= 0 ? 1 : -1
            );
            hardware.position.set(0, 0, Math.max(0.08, len - 0.095));
            pivotGroup.add(hardware);

            openRotY = swingSide * openAngle;
            for (let s = 0; s <= 14; s++) {
              const a = (s / 14) * openAngle;
              arcPts.push(
                new THREE.Vector3(
                  mapTo3dX(door.pos + swingSide * len * 0.85 * Math.sin(a)),
                  0.018,
                  mapTo3dZ(door.start + len * 0.85 * Math.cos(a))
                )
              );
            }
          } else {
            pivotGroup.position.set(mapTo3dX(door.start), 0, mapTo3dZ(door.pos));
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(len, doorH, leafThick), leafMat);
            leaf.position.set(len / 2, doorH / 2, 0);
            leaf.castShadow = true;
            leaf.receiveShadow = true;
            leaf.layers.enable(1);
            leaf.userData.doorId = door.id;
            pivotGroup.add(leaf);
            hitMeshes.push(leaf);
            dvEntry.leaves.push(leaf);

            const hardware = buildDoorHandleAndLockGroup(
              'h',
              leafThick,
              -1,
              swingSide >= 0 ? 1 : -1
            );
            hardware.position.set(Math.max(0.08, len - 0.095), 0, 0);
            pivotGroup.add(hardware);

            openRotY = -swingSide * openAngle;
            for (let s = 0; s <= 14; s++) {
              const a = (s / 14) * openAngle;
              arcPts.push(
                new THREE.Vector3(
                  mapTo3dX(door.start + len * 0.85 * Math.cos(a)),
                  0.018,
                  mapTo3dZ(door.pos + swingSide * len * 0.85 * Math.sin(a))
                )
              );
            }
          }

          pivotGroup.rotation.y = THREE.MathUtils.lerp(0, openRotY, progress);
          doorsPivot.add(pivotGroup);

          const doorArcLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(arcPts),
            doorSwingLineMat
          );
          dynamicDoorsFloorGroup.add(doorArcLine);
          dvEntry.floorLines.push(doorArcLine);

          doorAnimEntries.push({
            id: door.id,
            label: doorLabel,
            midX: mapTo3dX(door.orientation === 'v' ? door.pos : midCoord),
            midZ: mapTo3dZ(door.orientation === 'v' ? midCoord : door.pos),
            topY: doorH,
            targetOpen: isOpen,
            progress,
            pivot: pivotGroup,
            closedRotY: 0,
            openRotY,
          });
        }
      }

      syncSelectionVisuals();
    }

    // Furniture Group
    const furnitureGroup = new THREE.Group();
    const rugMat = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9, metalness: 0 });
    const rugMesh = new THREE.Mesh(
      new THREE.BoxGeometry(FLOORPLAN_RUG.w, 0.018, FLOORPLAN_RUG.h),
      rugMat
    );
    rugMesh.position.set(
      mapTo3dX(FLOORPLAN_RUG.x + FLOORPLAN_RUG.w / 2),
      0.016,
      mapTo3dZ(FLOORPLAN_RUG.y + FLOORPLAN_RUG.h / 2)
    );
    rugMesh.receiveShadow = true;
    furnitureGroup.add(rugMesh);

    const furnitureModelsGroup = new THREE.Group();
    furnitureGroup.add(furnitureModelsGroup);

    const sharedFurnitureMaterials = new Set<THREE.Material>([doorHitMat, rugMat]);

    function buildFurnitureModelForItem(item: FloorFurnitureItem): THREE.Group | null {
      switch (item.kind) {
        case 'double_bed':
          return buildDoubleBedGroup(item.w, item.h, item.color);
        case 'nightstand':
          return buildNightstandGroup(item.w, item.h, item.color);
        case 'sofa_l':
          return buildSofaLGroup(item.w, item.h);
        case 'sofa_2':
          return buildSofa2Group(item.w, item.h);
        case 'piano':
          return buildPianoGroup(item.w, item.h, pianoKeysTex);
        case 'coffee_table':
          return buildTableGroup(item.w, item.h, false);
        case 'desk_lamp':
          return buildTableGroup(item.w, item.h, true);
        case 'desk':
          return buildDeskGroup(item.w, item.h, item.color);
        case 'toilet':
          return buildToiletGroup(item.w, item.h);
        case 'vanity':
          return buildVanityGroup(item.w, item.h);
        case 'kitchen_counter':
          return buildKitchenCounterGroup(item.w, item.h);
        case 'shelf':
          return buildShelfGroup(item.w, item.h);
        default:
          return buildDeskGroup(item.w, item.h, item.color);
      }
    }

    let lastFurnitureSig = '';
    function rebuildFurniture(force = false) {
      const currentPlan = planRef.current;
      const nextSig = JSON.stringify(currentPlan.furniture);
      if (!force && nextSig === lastFurnitureSig) return;
      lastFurnitureSig = nextSig;

      disposeGroupGeometriesAndInlineMaterials(furnitureModelsGroup, sharedFurnitureMaterials);
      furnitureRuntimeMap.clear();
      furnitureHitMeshes = [];

      for (const item of currentPlan.furniture) {
        const cx = mapTo3dX(item.x + item.w / 2);
        const cz = mapTo3dZ(item.y + item.h / 2);
        const rotDeg = normalizeFurnitureRotationDeg(item.rotationDeg ?? 0);
        const model = buildFurnitureModelForItem(item);
        if (!model) continue;

        model.position.set(cx, 0.004, cz);
        model.rotation.y = -THREE.MathUtils.degToRad(rotDeg);

        const hitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(
            Math.max(0.28, item.w),
            item.kind === 'double_bed' ? 0.96 : 0.86,
            Math.max(0.28, item.h)
          ),
          doorHitMat
        );
        hitMesh.position.set(0, 0.43, 0);
        hitMesh.layers.enable(1);
        hitMesh.userData.furnitureId = item.id;
        model.add(hitMesh);

        furnitureHitMeshes.push(hitMesh);
        furnitureRuntimeMap.set(item.id, { item, model, hitMesh });
        furnitureModelsGroup.add(model);
      }
    }

    updateFurnitureGizmoFromSelection = () => {
      if (activeFurnitureDrag) return;
      const selId = selectedFurnitureIdRef.current;
      if (!showFurnitureRef.current || !selId) {
        furnSelectionGroup.visible = false;
        return;
      }
      const entry = furnitureRuntimeMap.get(selId);
      if (!entry) {
        furnSelectionGroup.visible = false;
        return;
      }

      const { item, model } = entry;
      furnSelectionGroup.position.set(model.position.x, 0, model.position.z);
      furnSelectionGroup.rotation.y = model.rotation.y;

      disposeGroupGeometries(furnOutlineGroup);
      const padW = item.w + 0.08;
      const padH = item.h + 0.08;
      const fillPlane = new THREE.Mesh(new THREE.PlaneGeometry(padW, padH), furnOutlineFillMat);
      fillPlane.rotation.x = -Math.PI / 2;
      fillPlane.position.y = 0.024;
      furnOutlineGroup.add(fillPlane);

      const hw = padW / 2;
      const hh = padH / 2;
      const borderPts = [
        new THREE.Vector3(-hw, 0.028, -hh),
        new THREE.Vector3(hw, 0.028, -hh),
        new THREE.Vector3(hw, 0.028, hh),
        new THREE.Vector3(-hw, 0.028, hh),
        new THREE.Vector3(-hw, 0.028, -hh),
      ];
      furnOutlineGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPts), furnOutlineBorderMat)
      );

      const canEditFurn =
        !readOnlyRef.current &&
        canQuickEditSegmentsRef.current &&
        Boolean(onUpdateFurnitureRef.current);
      furnHandlesGroup.visible = canEditFurn;
      if (canEditFurn) {
        const knobZ = item.h / 2 + 0.34;
        furnRotateContainer.position.set(0, 0.22, knobZ);
        furnRotateLine.geometry.dispose();
        furnRotateLine.geometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0.22, item.h / 2),
          new THREE.Vector3(0, 0.22, knobZ),
        ]);
      }

      furnSelectionGroup.visible = true;
    };

    const initialWallScaleY = highWallsRef.current
      ? planRef.current.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M
      : 0.42;
    const initCeiling = planRef.current.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M;
    wallsPivot.scale.y = initialWallScaleY;
    doorsPivot.scale.y = initialWallScaleY / initCeiling;
    lintelGroup.visible = initialWallScaleY > 1.35;
    rebuildFurniture(true);
    rebuildDynamicPlan();

    furnitureGroup.visible = showFurnitureRef.current;
    scene.add(furnitureGroup);

    // Robot + Dock + No-Go Zones Group
    const robotGroupContainer = new THREE.Group();
    const noGoMat = new THREE.MeshBasicMaterial({
      map: noGoTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    for (const zone of FLOORPLAN_NO_GO_ZONES) {
      const zMesh = new THREE.Mesh(new THREE.PlaneGeometry(zone.w, zone.h), noGoMat);
      zMesh.rotation.x = -Math.PI / 2;
      zMesh.position.set(
        mapTo3dX(zone.x + zone.w / 2),
        0.022,
        mapTo3dZ(zone.y + zone.h / 2)
      );
      robotGroupContainer.add(zMesh);
    }

    const dockUnit = buildRobotDockGroup();
    dockUnit.position.set(
      mapTo3dX(FLOORPLAN_ROBOT_DOCK.x),
      0.004,
      mapTo3dZ(FLOORPLAN_ROBOT_DOCK.y)
    );
    robotGroupContainer.add(dockUnit);

    const robotUnit = buildRobotGroup();
    robotUnit.position.set(
      mapTo3dX(FLOORPLAN_ROBOT_POSITION.x),
      0.004,
      mapTo3dZ(FLOORPLAN_ROBOT_POSITION.y)
    );
    robotGroupContainer.add(robotUnit);

    robotGroupContainer.visible = showFurnitureRef.current;
    scene.add(robotGroupContainer);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation & Render-on-Demand State
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let currentWallScaleY = initialWallScaleY;
    let robotSegmentIdx = 0;
    let robotSegmentProgress = 0;
    let lastTime = performance.now();

    const cameraAnim = {
      active: false,
    };

    function updateProjectedDomLabels() {
      const containerEl = canvasMountRef.current;
      if (!containerEl) return;
      const currentPlan = planRef.current;
      const showLbl = showLabelsRef.current;
      const showMeas = showMeasurementsRef.current;
      const selWall = selectedWallIdRef.current;
      const selDoorId = selectedDoorIdRef.current;
      const selRoom = selectedRoomIdRef.current;

      const selFurnId = showFurnitureRef.current ? selectedFurnitureIdRef.current : null;
      const multiItems = multiSelectionRef.current;
      const hasDoorFeedback = Boolean(
        doorFeedbackState && performance.now() < doorFeedbackState.until
      );

      if (
        !showLbl &&
        !showMeas &&
        selectedEdgeIndexRef.current === null &&
        !activeDrag &&
        !activeDoorDrag &&
        !activeMultiDrag &&
        !activeFurnitureDrag &&
        !hasDoorFeedback &&
        !selDoorId &&
        !selWall &&
        !selFurnId &&
        multiItems.length === 0
      ) {
        setProjectedLabels((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      const width = containerEl.clientWidth || 1;
      const height = containerEl.clientHeight || 1;
      const next: ProjectedLabel[] = [];
      const wallTopY = highWallsRef.current ? currentPlan.ceilingHeight : 0.42;

      if (showLbl) {
        for (const room of currentPlan.rooms) {
          _projVec.set(mapTo3dX(room.labelPos.x), 0.25, mapTo3dZ(room.labelPos.y));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: room.id,
            label: room.shortName,
            sublabel: showMeas ? `${room.areaSqm.toFixed(1).replace('.', ',')} m²` : undefined,
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'room',
          });
        }
      }

      const selRoomObj = selRoom
        ? currentPlan.rooms.find((r) => r.id === selRoom) || null
        : null;

      if (
        showMeas &&
        !activeDrag &&
        !activeDoorDrag &&
        !activeMultiDrag &&
        !activeFurnitureDrag
      ) {
        for (const w of currentPlan.walls) {
          if (w.id === selWall) continue;
          const visLen = getWallVisibleLengthM(w, selRoom);
          if (visLen < 0.015) continue;
          const isParapet = w.kind === 'parapet';
          const isRoomMatch = Boolean(selRoom && w.roomIds.includes(selRoom));
          const shouldShow =
            isRoomMatch || (isParapet && visLen >= 0.15) || (w.exterior && visLen >= 1.8);
          if (!shouldShow) continue;

          const visSegs = isRoomMatch ? getWallVisibleSegments(w, selRoom) : null;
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
          const yPos = isParapet ? FLOORPLAN_PARAPET_HEIGHT_M + 0.16 : wallTopY + 0.14;
          _projVec.set(mapTo3dX(labelMidX), yPos, mapTo3dZ(labelMidY));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          if (!visible) continue;
          next.push({
            id: `m:${w.id}`,
            label: visLen < 0.48 ? formatCentimeters(visLen) : formatMeters(visLen),
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible: true,
            kind: 'measure',
          });
        }

        if (selRoomObj) {
          for (const ob of currentPlan.openBoundaries || []) {
            if (!ob.roomIds.includes(selRoomObj.id) || ob.length < 0.015) continue;
            _projVec.set(mapTo3dX(ob.midX), 0.18, mapTo3dZ(ob.midY));
            _projVec.project(camera);
            const visible = _projVec.z >= -1 && _projVec.z <= 1;
            if (!visible) continue;
            next.push({
              id: `mob:${ob.id}`,
              label: ob.length < 0.48 ? formatCentimeters(ob.length) : formatMeters(ob.length),
              x: ((_projVec.x + 1) / 2) * width,
              y: ((-_projVec.y + 1) / 2) * height,
              visible: true,
              kind: 'measure',
            });
          }

          for (const d of currentPlan.doors) {
            if (d.id === selDoorId || (hasDoorFeedback && doorFeedbackState?.id === d.id)) {
              continue;
            }
            if (!isDoorOnRoomBoundary(d, selRoomObj)) continue;
            const dLen = d.end - d.start;
            const mid = (d.start + d.end) / 2;
            const dx = d.orientation === 'v' ? d.pos : mid;
            const dz = d.orientation === 'v' ? mid : d.pos;
            const dH = Math.min(wallTopY, d.heightM ?? (d.isFrenchDoor ? 2.4 : d.isWindow ? 2.25 : 2.1));
            _projVec.set(mapTo3dX(dx), dH * 0.52, mapTo3dZ(dz));
            _projVec.project(camera);
            const visible = _projVec.z >= -1 && _projVec.z <= 1;
            if (!visible) continue;
            next.push({
              id: `md:${d.id}`,
              label: formatMeters(dLen),
              x: ((_projVec.x + 1) / 2) * width,
              y: ((-_projVec.y + 1) / 2) * height,
              visible: true,
              kind: 'measure',
            });
          }
        }

        for (const col of currentPlan.columns) {
          _projVec.set(mapTo3dX(col.x), wallTopY + 0.24, mapTo3dZ(col.y));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          if (!visible) continue;
          next.push({
            id: `mc:${col.id}`,
            label: `Col. ${formatCentimeters(col.widthM)}`,
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible: true,
            kind: 'measure',
          });
        }
      }

      if (activeFurnitureDrag) {
        const fCx = activeFurnitureDrag.previewX + activeFurnitureDrag.item.w / 2;
        const fCz = activeFurnitureDrag.previewY + activeFurnitureDrag.item.h / 2;
        _projVec.set(mapTo3dX(fCx), 1.15, mapTo3dZ(fCz));
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        next.push({
          id: `furn:drag:${activeFurnitureDrag.furnitureId}`,
          label: activeFurnitureDrag.item.label,
          sublabel:
            activeFurnitureDrag.kind === 'rotate'
              ? `Rotazione ${Math.round(activeFurnitureDrag.previewRotDeg)}°`
              : undefined,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
          kind: 'wall',
        });
      } else if (activeMultiDrag) {
        _projVec.set(
          mapTo3dX(activeMultiDrag.centroidX + activeMultiDrag.dx),
          FLOORPLAN_PARAPET_HEIGHT_M + 0.45,
          mapTo3dZ(activeMultiDrag.centroidY + activeMultiDrag.dy)
        );
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        const isBlocked = activeMultiDrag.blockedBy.length > 0;
        const sx = activeMultiDrag.dx >= 0 ? '+' : '';
        const sy = activeMultiDrag.dy >= 0 ? '+' : '';
        next.push({
          id: 'multi:drag-preview',
          label: isBlocked
            ? `Bloccato (${activeMultiDrag.blockedBy.join(', ')})`
            : `Sposta gruppo (${activeMultiDrag.items.length})`,
          sublabel: isBlocked
            ? 'Operazione non consentita: modifica una misura sicura'
            : `${sx}${formatCentimeters(activeMultiDrag.dx)} X · ${sy}${formatCentimeters(activeMultiDrag.dy)} Y`,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
          kind: 'wall',
          blocked: isBlocked,
        });
      } else if (activeDoorDrag) {
        const mid = (activeDoorDrag.previewStart + activeDoorDrag.previewEnd) / 2;
        const mx = activeDoorDrag.door.orientation === 'v' ? activeDoorDrag.previewPos : mid;
        const my = activeDoorDrag.door.orientation === 'v' ? mid : activeDoorDrag.previewPos;
        _projVec.set(mapTo3dX(mx), FLOORPLAN_PARAPET_HEIGHT_M + 0.45, mapTo3dZ(my));
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        const isBlocked = activeDoorDrag.blockedBy.length > 0;
        const origW = activeDoorDrag.origEnd - activeDoorDrag.origStart;
        const curW = activeDoorDrag.previewEnd - activeDoorDrag.previewStart;
        const deltaW = curW - origW;
        const sDelta = deltaW >= 0 ? '+' : '';
        const spBeforeLabel = activeDoorDrag.door.orientation === 'h' ? 'Sx' : 'N';
        const spAfterLabel = activeDoorDrag.door.orientation === 'h' ? 'Dx' : 'S';
        let label = '';
        let sublabel = '';
        if (isBlocked) {
          label = `Bloccato (${activeDoorDrag.blockedBy.join(', ')})`;
          sublabel = 'Operazione non consentita: modifica una misura sicura';
        } else if (activeDoorDrag.subMode === 'perp') {
          const pSign = activeDoorDrag.previewPerpDelta >= 0 ? '+' : '';
          label = `Sposta parete: ${pSign}${formatMeters(activeDoorDrag.previewPerpDelta)}`;
          sublabel = activeDoorDrag.door.label || describeDoorKind(activeDoorDrag.door);
        } else if (activeDoorDrag.subMode === 'slide') {
          label = `Scorri: ${spBeforeLabel} ${formatCentimeters(Math.max(0, activeDoorDrag.previewStart - activeDoorDrag.boundsMin))} · ${spAfterLabel} ${formatCentimeters(Math.max(0, activeDoorDrag.boundsMax - activeDoorDrag.previewEnd))}`;
          sublabel = `Larghezza: ${formatCentimeters(curW)}`;
        } else {
          label = `${formatMeters(origW)} → ${formatMeters(curW)}`;
          sublabel = `${sDelta}${formatCentimeters(deltaW)} (${spBeforeLabel} ${formatCentimeters(Math.max(0, activeDoorDrag.previewStart - activeDoorDrag.boundsMin))} · ${spAfterLabel} ${formatCentimeters(Math.max(0, activeDoorDrag.boundsMax - activeDoorDrag.previewEnd))})`;
        }
        next.push({
          id: 'door:drag-preview',
          label,
          sublabel,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
          kind: 'wall',
          blocked: isBlocked,
        });
      } else if (activeDrag) {
        _projVec.set(
          mapTo3dX(activeDrag.previewMidX),
          FLOORPLAN_PARAPET_HEIGHT_M + 0.45,
          mapTo3dZ(activeDrag.previewMidY)
        );
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        const isBlocked = activeDrag.blockedBy.length > 0;
        const deltaSign = activeDrag.previewDelta >= 0 ? '+' : '';
        const dragStartDisplayLen =
          activeDrag.useWallMeasureEdit ? activeDrag.origVisLen : activeDrag.origLen;
        const label = isBlocked
          ? `Bloccato (${activeDrag.blockedBy.join(', ')})`
          : activeDrag.kind === 'offset'
            ? `Sposta lato: ${deltaSign}${formatMeters(activeDrag.previewDelta)}`
            : `${formatMeters(dragStartDisplayLen)} → ${formatMeters(activeDrag.previewLen)}`;
        const sublabel = isBlocked
          ? 'Operazione non consentita: modifica una misura sicura'
          : activeDrag.kind === 'offset'
            ? `Lunghezza: ${formatMeters(activeDrag.previewLen)} (${formatCentimeters(activeDrag.previewLen)})`
            : `${deltaSign}${formatCentimeters(activeDrag.previewDelta)} (${formatCentimeters(activeDrag.previewLen)})`;
        next.push({
          id: 'wall:drag-preview',
          label,
          sublabel,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
          kind: 'wall',
          blocked: isBlocked,
        });
      } else if (multiItems.length > 0) {
        const centroid = getMultiSelectionCentroid(currentPlan, multiItems);
        if (centroid) {
          _projVec.set(mapTo3dX(centroid.x), wallTopY + 0.4, mapTo3dZ(centroid.y));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: 'multi:selected',
            label: `${multiItems.length} componenti selezionati`,
            sublabel: 'Trascina il rombo giallo o Ctrl+clicca altri elementi',
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'wall',
          });
        }
      } else if (selFurnId) {
        const furn = currentPlan.furniture.find((f) => f.id === selFurnId);
        if (furn) {
          _projVec.set(
            mapTo3dX(furn.x + furn.w / 2),
            1.12,
            mapTo3dZ(furn.y + furn.h / 2)
          );
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: `selfurn:${furn.id}`,
            label: furn.label,
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'wall',
          });
        }
      } else if (selDoorId && (!hasDoorFeedback || doorFeedbackState?.id !== selDoorId)) {
        const d = currentPlan.doors.find((item) => item.id === selDoorId);
        if (d) {
          const mid = (d.start + d.end) / 2;
          const dx = d.orientation === 'v' ? d.pos : mid;
          const dz = d.orientation === 'v' ? mid : d.pos;
          const dH = d.heightM ?? (d.isFrenchDoor ? 2.4 : d.isWindow ? 2.25 : 2.1);
          const dTop = Math.min(wallTopY, dH);
          _projVec.set(mapTo3dX(dx), dTop * (highWallsRef.current ? 1 : 0.42) + 0.25, mapTo3dZ(dz));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: `seldoor:${d.id}`,
            label: d.label || describeDoorKind(d),
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'wall',
          });
        }
      } else if (selWall) {
        const w = currentPlan.walls.find((seg) => seg.id === selWall);
        if (w) {
          const visRoomId =
            selectedRoomIdRef.current && w.roomIds.includes(selectedRoomIdRef.current)
              ? selectedRoomIdRef.current
              : w.roomIds[0];
          const visSegs = getWallVisibleSegments(w, visRoomId);
          const mainVis =
            visSegs.length > 0
              ? visSegs.reduce((best, s) =>
                  Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > Math.hypot(best.x2 - best.x1, best.y2 - best.y1)
                    ? s
                    : best
                )
              : null;
          const lblX = mainVis ? (mainVis.x1 + mainVis.x2) / 2 : w.midX;
          const lblZ = mainVis ? (mainVis.y1 + mainVis.y2) / 2 : w.midY;
          const yPos =
            w.kind === 'parapet'
              ? FLOORPLAN_PARAPET_HEIGHT_M + 0.35
              : wallTopY + 0.35;
          _projVec.set(mapTo3dX(lblX), yPos, mapTo3dZ(lblZ));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: `wall:${w.id}`,
            label: getWallDisplayLabel(w, visRoomId),
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'wall',
          });
        }
      } else if (!selDoorId && !selWall && selectedEdgeIndexRef.current !== null) {
        const activeEdge = resolveActiveEdge(currentPlan);
        if (activeEdge) {
          const poly = activeEdge.room.polygon;
          const a = poly[activeEdge.edgeIdx];
          const b = poly[(activeEdge.edgeIdx + 1) % poly.length];
          const matchedOpen = (currentPlan.openBoundaries || []).find(
            (ob) =>
              ob.roomIds.includes(activeEdge.room.id) &&
              ob.polygonEdgeIndex === activeEdge.edgeIdx
          );
          _projVec.set(mapTo3dX((a.x + b.x) / 2), wallTopY + 0.35, mapTo3dZ((a.y + b.y) / 2));
          _projVec.project(camera);
          const visible = _projVec.z >= -1 && _projVec.z <= 1;
          next.push({
            id: `edge:${activeEdge.room.id}:${activeEdge.edgeIdx}`,
            label: matchedOpen?.label || `Confine ${activeEdge.room.shortName}`,
            x: ((_projVec.x + 1) / 2) * width,
            y: ((-_projVec.y + 1) / 2) * height,
            visible,
            kind: 'wall',
          });
        }
      }

      if (hasDoorFeedback && doorFeedbackState) {
        const yScaled = doorFeedbackState.y
          ? doorFeedbackState.y * doorsPivot.scale.y + 0.18
          : wallTopY + 0.28;
        _projVec.set(doorFeedbackState.x, yScaled, doorFeedbackState.z);
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        next.push({
          id: `door:${doorFeedbackState.id}`,
          label: doorFeedbackState.label,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
          kind: 'wall',
        });
      }

      setProjectedLabels(next);
    }

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      frameId = window.setTimeout(cb, 80);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth wall & door height transition (2.70 m walls, 2.40 m vetrate, 2.10 m doors)
        const activeCeiling = planRef.current.ceilingHeight || FLOORPLAN_CEILING_HEIGHT_M;
        const targetWallScaleY = highWallsRef.current ? activeCeiling : 0.42;
        if (Math.abs(currentWallScaleY - targetWallScaleY) > 0.004) {
          currentWallScaleY = THREE.MathUtils.damp(currentWallScaleY, targetWallScaleY, 9, delta);
          wallsPivot.scale.y = currentWallScaleY;
          doorsPivot.scale.y = currentWallScaleY / activeCeiling;
          lintelGroup.visible = currentWallScaleY > 1.35;
          needsMoreFrames = true;
        } else if (currentWallScaleY !== targetWallScaleY) {
          currentWallScaleY = targetWallScaleY;
          wallsPivot.scale.y = targetWallScaleY;
          doorsPivot.scale.y = targetWallScaleY / activeCeiling;
          lintelGroup.visible = currentWallScaleY > 1.35;
        } else {
          doorsPivot.scale.y = currentWallScaleY / activeCeiling;
          lintelGroup.visible = currentWallScaleY > 1.35;
        }

        // Smooth door open/close animations
        for (const entry of doorAnimEntries) {
          const targetVal = entry.targetOpen ? 1 : 0;
          if (Math.abs(entry.progress - targetVal) > 0.002) {
            entry.progress = THREE.MathUtils.damp(entry.progress, targetVal, 10, delta);
            needsMoreFrames = true;
          } else if (entry.progress !== targetVal) {
            entry.progress = targetVal;
          }
          if (entry.pivot && entry.closedRotY !== undefined && entry.openRotY !== undefined) {
            entry.pivot.rotation.y = THREE.MathUtils.lerp(
              entry.closedRotY,
              entry.openRotY,
              entry.progress
            );
          }
          if (entry.pivot2 && entry.closedRotY2 !== undefined && entry.openRotY2 !== undefined) {
            entry.pivot2.rotation.y = THREE.MathUtils.lerp(
              entry.closedRotY2,
              entry.openRotY2,
              entry.progress
            );
          }
          if (
            entry.slidingMesh &&
            entry.axis &&
            entry.closedPos !== undefined &&
            entry.openPos !== undefined
          ) {
            entry.slidingMesh.position[entry.axis] = THREE.MathUtils.lerp(
              entry.closedPos,
              entry.openPos,
              entry.progress
            );
          }
        }

        // Smooth camera preset / focus transition
        if (cameraAnim.active) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _cameraPosGoal.x, 7.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _cameraPosGoal.y, 7.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _cameraPosGoal.z, 7.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetPosGoal.x, 7.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetPosGoal.y, 7.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetPosGoal.z, 7.5, delta);

          const distLeft =
            camera.position.distanceTo(_cameraPosGoal) +
            controls.target.distanceTo(_targetPosGoal);
          if (distLeft < 0.04) {
            camera.position.copy(_cameraPosGoal);
            controls.target.copy(_targetPosGoal);
            cameraAnim.active = false;
          } else {
            needsMoreFrames = true;
          }
        }

        // Optional robot path simulation
        if (simulateRobotRef.current && showFurnitureRef.current && FLOORPLAN_ROBOT_PATH.length >= 2) {
          const a = FLOORPLAN_ROBOT_PATH[robotSegmentIdx];
          const nextIdx = (robotSegmentIdx + 1) % FLOORPLAN_ROBOT_PATH.length;
          const b = FLOORPLAN_ROBOT_PATH[nextIdx];
          const segLen = Math.max(0.05, Math.hypot(b.x - a.x, b.y - a.y));
          const speedMps = 1.15;
          robotSegmentProgress += (speedMps * delta) / segLen;
          if (robotSegmentProgress >= 1) {
            robotSegmentIdx = nextIdx;
            robotSegmentProgress = 0;
          }
          const curA = FLOORPLAN_ROBOT_PATH[robotSegmentIdx];
          const curB = FLOORPLAN_ROBOT_PATH[(robotSegmentIdx + 1) % FLOORPLAN_ROBOT_PATH.length];
          const rx = THREE.MathUtils.lerp(curA.x, curB.x, robotSegmentProgress);
          const rz = THREE.MathUtils.lerp(curA.y, curB.y, robotSegmentProgress);
          _robotTargetPos.set(mapTo3dX(rx), 0.004, mapTo3dZ(rz));
          robotUnit.position.copy(_robotTargetPos);
          robotUnit.rotation.y = Math.atan2(curB.x - curA.x, curB.y - curA.y);
          needsMoreFrames = true;
        }

        const dampingMoved = controls.update();
        if (dampingMoved) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);
        updateProjectedDomLabels();

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    // Expose imperative bridge to React props
    sceneApiRef.current = {
      requestRender,
      applyTheme: (dark: boolean) => {
        const bg = dark ? darkBgHex : lightBgHex;
        (scene.background as THREE.Color).setHex(bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(bg);
        }
        surroundMat.color.setHex(dark ? 0x171b22 : 0xe2e8f0);
        wallMat.color.setHex(dark ? 0xdbe2ee : 0xf8fafc);
        wallCapMat.color.setHex(dark ? 0x475569 : 0x334155);
        battiscopaMat.color.setHex(dark ? 0xf1f5f9 : 0xffffff);
        requestRender();
      },
      syncVisibility: () => {
        furnitureGroup.visible = showFurnitureRef.current;
        robotGroupContainer.visible = showFurnitureRef.current;
        if (!showFurnitureRef.current) {
          robotUnit.position.set(
            mapTo3dX(FLOORPLAN_ROBOT_POSITION.x),
            0.004,
            mapTo3dZ(FLOORPLAN_ROBOT_POSITION.y)
          );
        }
        rebuildDynamicPlan();
        requestRender();
      },
      syncSelectionState: () => {
        syncSelectionVisuals();
        requestRender();
      },
      rebuildPlanGeometry: () => {
        rebuildFurniture(false);
        rebuildDynamicPlan();
        requestRender();
      },
      animateCameraTo: (pos, target) => {
        _cameraPosGoal.set(pos[0], pos[1], pos[2]);
        _targetPosGoal.set(target[0], target[1], target[2]);
        cameraAnim.active = true;
        requestRender();
      },
      focusRoom: (roomId) => {
        const room = planRef.current.rooms.find((r) => r.id === roomId);
        if (!room) return;
        const tx = mapTo3dX(room.labelPos.x);
        const tz = mapTo3dZ(room.labelPos.y);
        _targetPosGoal.set(tx, 0.25, tz);
        _cameraPosGoal.set(tx + 3.8, 5.8, tz + 4.4);
        cameraAnim.active = true;
        requestRender();
      },
    };

    const handleControlStart = () => {
      cameraAnim.active = false;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Click / Tap Raycasting (Layer 1 floor & wall hit meshes) + Capture-Phase 3D Gizmo Dragging
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const gizmoRaycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GIZMO_Y);
    const dragPlaneHit = new THREE.Vector3();
    let downPt: { x: number; y: number } | null = null;

    const setPointerNdcFromEvent = (e: PointerEvent): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const findMatchingPreviewEdge = (
      poly: FloorPoint[],
      fallbackIdx: number,
      targetTx: number,
      targetTy: number,
      expectedMidX: number,
      expectedMidY: number
    ) => {
      let bestIdx = Math.min(fallbackIdx, Math.max(0, poly.length - 1));
      let bestScore = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.05) continue;
        const etx = (b.x - a.x) / len;
        const ety = (b.y - a.y) / len;
        if (etx * targetTx + ety * targetTy < 0.85) continue;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dist = Math.hypot(mx - expectedMidX, my - expectedMidY);
        if (dist < bestScore) {
          bestScore = dist;
          bestIdx = i;
        }
      }
      const a = poly[bestIdx];
      const b = poly[(bestIdx + 1) % poly.length];
      return {
        a,
        b,
        len: Math.hypot(b.x - a.x, b.y - a.y),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    };

    const furnDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.24);

    const handleGizmoPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!setPointerNdcFromEvent(e)) return;

      gizmoRaycaster.setFromCamera(pointerNdc, camera);

      // 1. Check Furniture Move / Rotate Gizmo first if visible
      if (
        furnSelectionGroup.visible &&
        furnHandlesGroup.visible &&
        showFurnitureRef.current &&
        !readOnlyRef.current &&
        canQuickEditSegmentsRef.current &&
        onUpdateFurnitureRef.current
      ) {
        const furnHits = gizmoRaycaster.intersectObjects(furnitureGizmoHitMeshes, false);
        const fKind = furnHits[0]?.object?.userData?.furnitureGizmoKind as
          | 'move'
          | 'rotate'
          | undefined;
        const selId = selectedFurnitureIdRef.current;
        const entry = selId ? furnitureRuntimeMap.get(selId) : undefined;
        if (
          fKind &&
          entry &&
          gizmoRaycaster.ray.intersectPlane(furnDragPlane, dragPlaneHit) &&
          dragPlaneHit.distanceTo(camera.position) <= 80
        ) {
          e.stopPropagation();
          e.preventDefault();
          controls.enabled = false;
          cameraAnim.active = false;
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          const origRot = normalizeFurnitureRotationDeg(entry.item.rotationDeg ?? 0);
          activeFurnitureDrag = {
            pointerId: e.pointerId,
            kind: fKind,
            furnitureId: entry.item.id,
            item: entry.item,
            startWorldX: dragPlaneHit.x,
            startWorldZ: dragPlaneHit.z,
            origX: entry.item.x,
            origY: entry.item.y,
            origRotDeg: origRot,
            previewX: entry.item.x,
            previewY: entry.item.y,
            previewRotDeg: origRot,
            hasChanged: false,
          };
          hoveredFurnitureGizmoKind = fKind;
          renderer.domElement.style.cursor = 'grabbing';
          setIsDraggingSegment(true);
          triggerHaptic('selection');
          syncHoverVisuals();
          requestRender();
          return;
        }
      }

      // 2. Check Group / Door / Wall Segment Gizmo
      if (
        !gizmoGroup.visible ||
        readOnlyRef.current ||
        !canQuickEditSegmentsRef.current
      )
        return;

      const hits = gizmoRaycaster.intersectObjects(gizmoHitMeshes, false);
      const visibleHit = hits.find((h) => h.object.parent?.visible !== false);
      if (!visibleHit) return;

      const kind = visibleHit.object.userData.gizmoKind as 'start' | 'end' | 'offset' | undefined;
      if (!kind) return;

      const currentPlan = planRef.current;
      const multiItems = multiSelectionRef.current;

      // 2a. Multi-selection Group Move Gizmo
      if (multiItems.length > 0 && kind === 'offset' && onMoveMultiSelectionRef.current) {
        const centroid = getMultiSelectionCentroid(currentPlan, multiItems);
        if (!centroid) return;
        if (
          !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }
        e.stopPropagation();
        e.preventDefault();
        controls.enabled = false;
        cameraAnim.active = false;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        activeMultiDrag = {
          pointerId: e.pointerId,
          items: multiItems.map((it) => ({ ...it })),
          centroidX: centroid.x,
          centroidY: centroid.y,
          startWorldX: dragPlaneHit.x,
          startWorldZ: dragPlaneHit.z,
          dx: 0,
          dy: 0,
          hasChanged: false,
          blockedBy: [],
          lastCheckedSig: '0.000,0.000',
        };
        hoveredGizmoKind = 'offset';
        renderer.domElement.style.cursor = 'grabbing';
        setIsDraggingSegment(true);
        triggerHaptic('selection');
        syncHoverVisuals();
        updateMultiDragGhost(currentPlan, activeMultiDrag.items, 0, 0, false);
        requestRender();
        return;
      }

      // 2b. Single Door / Window Gizmo
      const selDoorId = selectedDoorIdRef.current;
      if (selDoorId && onUpdateDoorRangeRef.current) {
        const door = currentPlan.doors.find((d) => d.id === selDoorId);
        if (!door || (door.locked && !allowEditLockedRef.current)) return;
        if (kind !== 'offset' && !allowEditLockedRef.current && isDoorFieldLocked(door, 'width')) {
          return;
        }
        if (
          !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }
        e.stopPropagation();
        e.preventDefault();
        controls.enabled = false;
        cameraAnim.active = false;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        const bounds = getDoorWallBounds(door, currentPlan.rooms, currentPlan.walls, currentPlan);
        const tx = door.orientation === 'h' ? 1 : 0;
        const ty = door.orientation === 'v' ? 1 : 0;
        const nx = door.orientation === 'h' ? 0 : 1;
        const ny = door.orientation === 'v' ? 0 : 1;
        const subMode: ActiveDoor3dDragState['subMode'] =
          kind === 'start' ? 'resize_start' : kind === 'end' ? 'resize_end' : 'slide';
        activeDoorDrag = {
          pointerId: e.pointerId,
          kind,
          subMode,
          door,
          boundsMin: bounds.min,
          boundsMax: bounds.max,
          origStart: door.start,
          origEnd: door.end,
          origPos: door.pos,
          tx,
          ty,
          nx,
          ny,
          startWorldX: dragPlaneHit.x,
          startWorldZ: dragPlaneHit.z,
          previewStart: door.start,
          previewEnd: door.end,
          previewPos: door.pos,
          previewPerpDelta: 0,
          hasChanged: false,
          blockedBy: [],
          lastCheckedSig: `s:${door.start.toFixed(3)}:${door.end.toFixed(3)}`,
        };
        hoveredGizmoKind = kind;
        renderer.domElement.style.cursor = 'grabbing';
        setIsDraggingSegment(true);
        triggerHaptic('selection');
        syncHoverVisuals();
        updateDoorDragGhost(door, door.pos, door.start, door.end, false);
        requestRender();
        return;
      }

      // 2c. Single Wall / Edge Gizmo
      if (!onUpdateRoomPolygonRef.current && !onCommitWallMeasureDragRef.current) return;
      const activeEdge = resolveActiveEdge(currentPlan);
      if (!activeEdge) return;
      if (!allowEditLockedRef.current && isSelectionLocked(currentPlan, activeEdge)) return;

      const { room, edgeIdx } = activeEdge;
      const origPoly = room.polygon.map((p) => ({ ...p }));
      const { tx, ty, nx, ny, length } = getPolygonEdgeNormal(origPoly, edgeIdx);
      const a = origPoly[edgeIdx];
      const b = origPoly[(edgeIdx + 1) % origPoly.length];

      const selWallId = selectedWallIdRef.current;
      let origVisLen = length;
      let visStartPt: FloorPoint = { ...a };
      let visEndPt: FloorPoint = { ...b };
      let measureRoomId: FloorPlanRoomId = room.id;

      if (selWallId) {
        const selW = currentPlan.walls.find((w) => w.id === selWallId);
        if (selW) {
          measureRoomId =
            selectedRoomIdRef.current && selW.roomIds.includes(selectedRoomIdRef.current)
              ? selectedRoomIdRef.current
              : room.id;
          const visSegs = getWallVisibleSegments(selW, measureRoomId);
          if (visSegs.length > 0) {
            const mainVis = visSegs.reduce((best, s) =>
              Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > Math.hypot(best.x2 - best.x1, best.y2 - best.y1)
                ? s
                : best
            );
            const t1 = (mainVis.x1 - a.x) * tx + (mainVis.y1 - a.y) * ty;
            const t2 = (mainVis.x2 - a.x) * tx + (mainVis.y2 - a.y) * ty;
            visStartPt = t1 <= t2 ? { x: mainVis.x1, y: mainVis.y1 } : { x: mainVis.x2, y: mainVis.y2 };
            visEndPt = t1 <= t2 ? { x: mainVis.x2, y: mainVis.y2 } : { x: mainVis.x1, y: mainVis.y1 };
            origVisLen = getWallVisibleLengthM(selW, measureRoomId);
          }
        }
      }
      const useWallMeasureEdit = Boolean(
        selWallId && kind !== 'offset' && onCommitWallMeasureDragRef.current
      );

      if (
        !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
        dragPlaneHit.distanceTo(camera.position) > 80
      ) {
        return;
      }

      e.stopPropagation();
      e.preventDefault();
      controls.enabled = false;
      cameraAnim.active = false;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture issues on synthetic pointers
      }

      const startDisplayLen = useWallMeasureEdit ? origVisLen : length;
      activeDrag = {
        pointerId: e.pointerId,
        kind,
        roomId: room.id,
        edgeIdx,
        wallId: selWallId ?? undefined,
        measureRoomId,
        useWallMeasureEdit,
        origPoly,
        origLen: length,
        origVisLen,
        origVisStart: visStartPt,
        origVisEnd: visEndPt,
        tx,
        ty,
        nx,
        ny,
        startWorldX: dragPlaneHit.x,
        startWorldZ: dragPlaneHit.z,
        previewPoly: origPoly,
        previewLen: startDisplayLen,
        previewDelta: 0,
        previewMidX: (visStartPt.x + visEndPt.x) / 2,
        previewMidY: (visStartPt.y + visEndPt.y) / 2,
        hasChanged: false,
        blockedBy: [],
        lastCheckedSig: useWallMeasureEdit
          ? `w:${origVisLen.toFixed(3)}`
          : origPoly.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|'),
      };
      hoveredGizmoKind = kind;
      renderer.domElement.style.cursor = 'grabbing';
      setIsDraggingSegment(true);
      triggerHaptic('selection');
      syncHoverVisuals();
      updateDragGhost(origPoly, visStartPt, visEndPt);
      requestRender();
    };

    const handleGizmoPointerMove = (e: PointerEvent) => {
      if (!setPointerNdcFromEvent(e)) return;

      if (activeFurnitureDrag && e.pointerId === activeFurnitureDrag.pointerId) {
        e.stopPropagation();
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        if (
          !gizmoRaycaster.ray.intersectPlane(furnDragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }
        const entry = furnitureRuntimeMap.get(activeFurnitureDrag.furnitureId);
        if (!entry) return;
        const { item, model } = entry;

        if (activeFurnitureDrag.kind === 'move') {
          const dx = dragPlaneHit.x - activeFurnitureDrag.startWorldX;
          const dy = dragPlaneHit.z - activeFurnitureDrag.startWorldZ;
          const nextX = Math.max(-2, Math.min(14, snapMetric(activeFurnitureDrag.origX + dx, 0.01)));
          const nextY = Math.max(-8, Math.min(12, snapMetric(activeFurnitureDrag.origY + dy, 0.01)));
          activeFurnitureDrag.previewX = nextX;
          activeFurnitureDrag.previewY = nextY;
          activeFurnitureDrag.hasChanged =
            Math.abs(nextX - activeFurnitureDrag.origX) >= 0.005 ||
            Math.abs(nextY - activeFurnitureDrag.origY) >= 0.005;

          const wx = mapTo3dX(nextX + item.w / 2);
          const wz = mapTo3dZ(nextY + item.h / 2);
          model.position.set(wx, 0.004, wz);
          furnSelectionGroup.position.set(wx, 0, wz);
        } else {
          const cx3d = mapTo3dX(activeFurnitureDrag.origX + item.w / 2);
          const cz3d = mapTo3dZ(activeFurnitureDrag.origY + item.h / 2);
          const rawDeg = (Math.atan2(-(dragPlaneHit.x - cx3d), dragPlaneHit.z - cz3d) * 180) / Math.PI;
          let snappedDeg = normalizeFurnitureRotationDeg(Math.round(rawDeg / 5) * 5);
          for (const card of [0, 90, 180, 270]) {
            const diff = Math.abs((((rawDeg - card + 540) % 360) - 180));
            if (diff <= 4) {
              snappedDeg = card;
              break;
            }
          }
          activeFurnitureDrag.previewRotDeg = snappedDeg;
          activeFurnitureDrag.hasChanged = snappedDeg !== activeFurnitureDrag.origRotDeg;

          const nextRotY = -THREE.MathUtils.degToRad(snappedDeg);
          model.rotation.y = nextRotY;
          furnSelectionGroup.rotation.y = nextRotY;
        }
        requestRender();
        return;
      }

      if (activeMultiDrag && e.pointerId === activeMultiDrag.pointerId) {
        e.stopPropagation();
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        if (
          !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }
        let dx = snapMetric(dragPlaneHit.x - activeMultiDrag.startWorldX, 0.001);
        let dy = snapMetric(dragPlaneHit.z - activeMultiDrag.startWorldZ, 0.001);
        if (e.shiftKey) {
          if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        const sig = `${dx.toFixed(3)},${dy.toFixed(3)}`;
        const hasChanged = Math.abs(dx) >= 0.0005 || Math.abs(dy) >= 0.0005;
        if (sig !== activeMultiDrag.lastCheckedSig) {
          activeMultiDrag.lastCheckedSig = sig;
          activeMultiDrag.blockedBy =
            hasChanged && !allowEditLockedRef.current && validateMoveMultiSelectionRef.current
              ? validateMoveMultiSelectionRef.current(dx, dy)
              : [];
        }
        activeMultiDrag.dx = dx;
        activeMultiDrag.dy = dy;
        activeMultiDrag.hasChanged = hasChanged;

        offsetHandle.container.position.set(
          mapTo3dX(activeMultiDrag.centroidX + dx),
          GIZMO_Y + 0.08,
          mapTo3dZ(activeMultiDrag.centroidY + dy)
        );
        updateMultiDragGhost(
          planRef.current,
          activeMultiDrag.items,
          dx,
          dy,
          activeMultiDrag.blockedBy.length > 0
        );
        requestRender();
        return;
      }

      if (activeDoorDrag && e.pointerId === activeDoorDrag.pointerId) {
        e.stopPropagation();
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        if (
          !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }
        const dX = dragPlaneHit.x - activeDoorDrag.startWorldX;
        const dY = dragPlaneHit.z - activeDoorDrag.startWorldZ;
        const projAlong = dX * activeDoorDrag.tx + dY * activeDoorDrag.ty;
        const projPerp = dX * activeDoorDrag.nx + dY * activeDoorDrag.ny;

        let nextStart = activeDoorDrag.origStart;
        let nextEnd = activeDoorDrag.origEnd;
        let nextPos = activeDoorDrag.origPos;
        let perpDelta = 0;
        let subMode: ActiveDoor3dDragState['subMode'] = activeDoorDrag.subMode;

        if (activeDoorDrag.kind === 'start') {
          subMode = 'resize_start';
          const delta = snapMetric(projAlong, 0.001);
          const maxStart = Math.max(activeDoorDrag.boundsMin, activeDoorDrag.origEnd - 0.3);
          nextStart = Math.max(
            activeDoorDrag.boundsMin,
            Math.min(maxStart, Number((activeDoorDrag.origStart + delta).toFixed(3)))
          );
        } else if (activeDoorDrag.kind === 'end') {
          subMode = 'resize_end';
          const delta = snapMetric(projAlong, 0.001);
          const minEnd = Math.min(activeDoorDrag.boundsMax, activeDoorDrag.origStart + 0.3);
          nextEnd = Math.min(
            activeDoorDrag.boundsMax,
            Math.max(minEnd, Number((activeDoorDrag.origEnd + delta).toFixed(3)))
          );
        } else {
          const canMovePerp =
            Boolean(onMoveDoorPerpendicularRef.current) &&
            Boolean(findDoorRoomAndEdge(activeDoorDrag.door, planRef.current.rooms));
          if (canMovePerp && Math.abs(projPerp) > Math.max(0.06, Math.abs(projAlong) * 1.35)) {
            subMode = 'perp';
            perpDelta = snapMetric(projPerp, 0.001);
            nextPos = Number((activeDoorDrag.origPos + perpDelta).toFixed(3));
          } else {
            subMode = 'slide';
            const delta = snapMetric(projAlong, 0.001);
            const doorW = Math.max(0.3, activeDoorDrag.origEnd - activeDoorDrag.origStart);
            const maxStart = Math.max(activeDoorDrag.boundsMin, activeDoorDrag.boundsMax - doorW);
            nextStart = Math.max(
              activeDoorDrag.boundsMin,
              Math.min(maxStart, Number((activeDoorDrag.origStart + delta).toFixed(3)))
            );
            nextEnd = Math.min(activeDoorDrag.boundsMax, Number((nextStart + doorW).toFixed(3)));
          }
        }

        const hasChanged =
          subMode === 'perp'
            ? Math.abs(perpDelta) >= 0.0005
            : Math.abs(nextStart - activeDoorDrag.origStart) >= 0.0005 ||
              Math.abs(nextEnd - activeDoorDrag.origEnd) >= 0.0005;

        const sig =
          subMode === 'perp'
            ? `p:${perpDelta.toFixed(3)}`
            : `s:${nextStart.toFixed(3)}:${nextEnd.toFixed(3)}`;
        if (sig !== activeDoorDrag.lastCheckedSig) {
          activeDoorDrag.lastCheckedSig = sig;
          if (hasChanged && !allowEditLockedRef.current) {
            if (subMode === 'perp' && validateMoveDoorPerpendicularRef.current) {
              activeDoorDrag.blockedBy = validateMoveDoorPerpendicularRef.current(
                activeDoorDrag.door.id,
                perpDelta
              );
            } else if (subMode !== 'perp' && validateDoorRangeChangeRef.current) {
              activeDoorDrag.blockedBy = validateDoorRangeChangeRef.current(
                activeDoorDrag.door.id,
                nextStart,
                nextEnd
              );
            } else {
              activeDoorDrag.blockedBy = [];
            }
          } else {
            activeDoorDrag.blockedBy = [];
          }
        }

        activeDoorDrag.subMode = subMode;
        activeDoorDrag.previewStart = nextStart;
        activeDoorDrag.previewEnd = nextEnd;
        activeDoorDrag.previewPos = nextPos;
        activeDoorDrag.previewPerpDelta = perpDelta;
        activeDoorDrag.hasChanged = hasChanged;

        const isV = activeDoorDrag.door.orientation === 'v';
        const ax = isV ? nextPos : nextStart;
        const ay = isV ? nextStart : nextPos;
        const bx = isV ? nextPos : nextEnd;
        const by = isV ? nextEnd : nextPos;
        positionGizmoEndpoints(ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2);
        updateDoorDragGhost(
          activeDoorDrag.door,
          nextPos,
          nextStart,
          nextEnd,
          activeDoorDrag.blockedBy.length > 0
        );
        requestRender();
        return;
      }

      if (activeDrag && e.pointerId === activeDrag.pointerId) {
        e.stopPropagation();
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        if (
          !gizmoRaycaster.ray.intersectPlane(dragPlane, dragPlaneHit) ||
          dragPlaneHit.distanceTo(camera.position) > 80
        ) {
          return;
        }

        const dX = dragPlaneHit.x - activeDrag.startWorldX;
        const dY = dragPlaneHit.z - activeDrag.startWorldZ;

        if (activeDrag.useWallMeasureEdit && activeDrag.wallId && activeDrag.kind !== 'offset') {
          const proj =
            activeDrag.kind === 'start'
              ? -(dX * activeDrag.tx + dY * activeDrag.ty)
              : dX * activeDrag.tx + dY * activeDrag.ty;
          const targetVisLen = Math.max(0.05, snapMetric(activeDrag.origVisLen + proj, 0.001));
          const previewDelta = Math.round((targetVisLen - activeDrag.origVisLen) * 1000) / 1000;
          const targetEdgeLen = Math.max(
            0.2,
            Math.round((activeDrag.origLen + previewDelta) * 1000) / 1000
          );
          const fixedAnchor: 'start' | 'end' = activeDrag.kind === 'start' ? 'end' : 'start';
          const nextPoly = resizePolygonEdgeLength(
            activeDrag.origPoly,
            activeDrag.edgeIdx,
            targetEdgeLen,
            fixedAnchor
          );

          const visStart: FloorPoint =
            activeDrag.kind === 'start'
              ? {
                  x: activeDrag.origVisStart.x - activeDrag.tx * previewDelta,
                  y: activeDrag.origVisStart.y - activeDrag.ty * previewDelta,
                }
              : activeDrag.origVisStart;
          const visEnd: FloorPoint =
            activeDrag.kind === 'end'
              ? {
                  x: activeDrag.origVisEnd.x + activeDrag.tx * previewDelta,
                  y: activeDrag.origVisEnd.y + activeDrag.ty * previewDelta,
                }
              : activeDrag.origVisEnd;

          const hasChanged = Math.abs(previewDelta) >= 0.0005;
          const sig = `w:${targetVisLen.toFixed(3)}:${fixedAnchor}`;
          if (sig !== activeDrag.lastCheckedSig) {
            activeDrag.lastCheckedSig = sig;
            activeDrag.blockedBy =
              hasChanged && !allowEditLockedRef.current && validateWallMeasureDragRef.current
                ? validateWallMeasureDragRef.current(
                    activeDrag.wallId,
                    activeDrag.measureRoomId,
                    Math.round(targetVisLen * 1000) / 10,
                    fixedAnchor
                  )
                : [];
          }

          activeDrag.previewPoly = nextPoly;
          activeDrag.previewLen = targetVisLen;
          activeDrag.previewDelta = previewDelta;
          activeDrag.previewMidX = (visStart.x + visEnd.x) / 2;
          activeDrag.previewMidY = (visStart.y + visEnd.y) / 2;
          activeDrag.hasChanged = hasChanged;

          positionGizmoEndpoints(
            visStart.x,
            visStart.y,
            visEnd.x,
            visEnd.y,
            activeDrag.previewMidX,
            activeDrag.previewMidY
          );
          updateDragGhost(nextPoly, visStart, visEnd, activeDrag.blockedBy.length > 0);
          requestRender();
          return;
        }

        let nextPoly = activeDrag.origPoly;
        let previewDelta = 0;
        const a0 = activeDrag.origPoly[activeDrag.edgeIdx];
        const b0 = activeDrag.origPoly[(activeDrag.edgeIdx + 1) % activeDrag.origPoly.length];
        let expectedMidX = (a0.x + b0.x) / 2;
        let expectedMidY = (a0.y + b0.y) / 2;

        if (activeDrag.kind === 'start') {
          const proj = -(dX * activeDrag.tx + dY * activeDrag.ty);
          const targetLen = Math.max(0.2, snapMetric(activeDrag.origLen + proj, 0.001));
          previewDelta = Math.round((targetLen - activeDrag.origLen) * 1000) / 1000;
          nextPoly = resizePolygonEdgeLength(
            activeDrag.origPoly,
            activeDrag.edgeIdx,
            targetLen,
            'end'
          );
          expectedMidX -= activeDrag.tx * (previewDelta / 2);
          expectedMidY -= activeDrag.ty * (previewDelta / 2);
        } else if (activeDrag.kind === 'end') {
          const proj = dX * activeDrag.tx + dY * activeDrag.ty;
          const targetLen = Math.max(0.2, snapMetric(activeDrag.origLen + proj, 0.001));
          previewDelta = Math.round((targetLen - activeDrag.origLen) * 1000) / 1000;
          nextPoly = resizePolygonEdgeLength(
            activeDrag.origPoly,
            activeDrag.edgeIdx,
            targetLen,
            'start'
          );
          expectedMidX += activeDrag.tx * (previewDelta / 2);
          expectedMidY += activeDrag.ty * (previewDelta / 2);
        } else {
          const projN = snapMetric(dX * activeDrag.nx + dY * activeDrag.ny, 0.001);
          previewDelta = projN;
          nextPoly = offsetPolygonEdge(activeDrag.origPoly, activeDrag.edgeIdx, projN);
          expectedMidX += activeDrag.nx * projN;
          expectedMidY += activeDrag.ny * projN;
        }

        const matched = findMatchingPreviewEdge(
          nextPoly,
          activeDrag.edgeIdx,
          activeDrag.tx,
          activeDrag.ty,
          expectedMidX,
          expectedMidY
        );

        const sig = nextPoly.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|');
        const hasChanged = sig !== activeDrag.origPoly.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|');
        if (sig !== activeDrag.lastCheckedSig) {
          activeDrag.lastCheckedSig = sig;
          activeDrag.blockedBy =
            hasChanged && !allowEditLockedRef.current && validateRoomPolygonChangeRef.current
              ? validateRoomPolygonChangeRef.current(activeDrag.roomId, nextPoly)
              : [];
        }

        activeDrag.previewPoly = nextPoly;
        activeDrag.previewLen = matched.len;
        activeDrag.previewDelta = previewDelta;
        activeDrag.previewMidX = matched.midX;
        activeDrag.previewMidY = matched.midY;
        activeDrag.hasChanged = hasChanged;

        positionGizmoEndpoints(
          matched.a.x,
          matched.a.y,
          matched.b.x,
          matched.b.y,
          matched.midX,
          matched.midY
        );
        updateDragGhost(nextPoly, matched.a, matched.b, activeDrag.blockedBy.length > 0);
        requestRender();
        return;
      }

      // Hover feedback on furniture & wall/door/group gizmo handles
      let nextFurnHover: 'move' | 'rotate' | null = null;
      if (
        furnSelectionGroup.visible &&
        furnHandlesGroup.visible &&
        showFurnitureRef.current &&
        !readOnlyRef.current &&
        canQuickEditSegmentsRef.current &&
        onUpdateFurnitureRef.current
      ) {
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        const fHits = gizmoRaycaster.intersectObjects(furnitureGizmoHitMeshes, false);
        nextFurnHover =
          fHits.length > 0
            ? ((fHits[0].object.userData.furnitureGizmoKind as 'move' | 'rotate') ?? null)
            : null;
      }

      let nextWallHover: 'start' | 'end' | 'offset' | null = null;
      if (
        !nextFurnHover &&
        gizmoGroup.visible &&
        !readOnlyRef.current &&
        canQuickEditSegmentsRef.current
      ) {
        gizmoRaycaster.setFromCamera(pointerNdc, camera);
        const hits = gizmoRaycaster.intersectObjects(gizmoHitMeshes, false);
        const visHit = hits.find((h) => h.object.parent?.visible !== false);
        nextWallHover =
          visHit
            ? ((visHit.object.userData.gizmoKind as 'start' | 'end' | 'offset') ?? null)
            : null;
      }

      if (nextFurnHover !== hoveredFurnitureGizmoKind || nextWallHover !== hoveredGizmoKind) {
        hoveredFurnitureGizmoKind = nextFurnHover;
        hoveredGizmoKind = nextWallHover;
        renderer.domElement.style.cursor =
          nextFurnHover || nextWallHover ? 'grab' : 'auto';
        syncHoverVisuals();
        requestRender();
      }
    };

    const finishGizmoDrag = (e: PointerEvent, commit: boolean) => {
      if (activeFurnitureDrag && e.pointerId === activeFurnitureDrag.pointerId) {
        e.stopPropagation();
        try {
          if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        const completedFurn = activeFurnitureDrag;
        activeFurnitureDrag = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = hoveredFurnitureGizmoKind ? 'grab' : 'auto';
        setIsDraggingSegment(false);

        if (commit && completedFurn.hasChanged && onUpdateFurnitureRef.current) {
          triggerHaptic('success');
          if (completedFurn.kind === 'move') {
            onUpdateFurnitureRef.current(completedFurn.furnitureId, {
              x: completedFurn.previewX,
              y: completedFurn.previewY,
            });
          } else {
            onUpdateFurnitureRef.current(completedFurn.furnitureId, {
              rotationDeg: completedFurn.previewRotDeg,
            });
          }
        } else {
          const entry = furnitureRuntimeMap.get(completedFurn.furnitureId);
          if (entry) {
            entry.model.position.set(
              mapTo3dX(completedFurn.origX + completedFurn.item.w / 2),
              0.004,
              mapTo3dZ(completedFurn.origY + completedFurn.item.h / 2)
            );
            entry.model.rotation.y = -THREE.MathUtils.degToRad(completedFurn.origRotDeg);
          }
          updateFurnitureGizmoFromSelection();
        }
        syncHoverVisuals();
        requestRender();
        return;
      }

      if (activeMultiDrag && e.pointerId === activeMultiDrag.pointerId) {
        e.stopPropagation();
        try {
          if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        const completedMulti = activeMultiDrag;
        activeMultiDrag = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = hoveredGizmoKind ? 'grab' : 'auto';
        dragGhostGroup.visible = false;
        disposeGroupGeometries(dragGhostGroup);
        setIsDraggingSegment(false);

        if (
          commit &&
          completedMulti.hasChanged &&
          completedMulti.blockedBy.length === 0 &&
          onMoveMultiSelectionRef.current
        ) {
          triggerHaptic('success');
          onMoveMultiSelectionRef.current(completedMulti.dx, completedMulti.dy);
        } else {
          updateGizmoFromSelection();
        }
        syncHoverVisuals();
        requestRender();
        return;
      }

      if (activeDoorDrag && e.pointerId === activeDoorDrag.pointerId) {
        e.stopPropagation();
        try {
          if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        const completedDoor = activeDoorDrag;
        activeDoorDrag = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = hoveredGizmoKind ? 'grab' : 'auto';
        dragGhostGroup.visible = false;
        disposeGroupGeometries(dragGhostGroup);
        setIsDraggingSegment(false);

        if (commit && completedDoor.hasChanged && completedDoor.blockedBy.length === 0) {
          if (completedDoor.subMode === 'perp' && onMoveDoorPerpendicularRef.current) {
            triggerHaptic('success');
            onMoveDoorPerpendicularRef.current(
              completedDoor.door.id,
              completedDoor.previewPerpDelta
            );
          } else if (completedDoor.subMode !== 'perp' && onUpdateDoorRangeRef.current) {
            triggerHaptic('success');
            onUpdateDoorRangeRef.current(
              completedDoor.door.id,
              completedDoor.previewStart,
              completedDoor.previewEnd
            );
          } else {
            updateGizmoFromSelection();
          }
        } else {
          updateGizmoFromSelection();
        }
        syncHoverVisuals();
        requestRender();
        return;
      }

      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      e.stopPropagation();
      try {
        if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      const completed = activeDrag;
      activeDrag = null;
      controls.enabled = true;
      renderer.domElement.style.cursor = hoveredGizmoKind ? 'grab' : 'auto';
      dragGhostGroup.visible = false;
      disposeGroupGeometries(dragGhostGroup);
      setIsDraggingSegment(false);

      if (commit && completed.hasChanged && completed.blockedBy.length === 0) {
        if (
          completed.useWallMeasureEdit &&
          completed.wallId &&
          completed.kind !== 'offset' &&
          onCommitWallMeasureDragRef.current
        ) {
          triggerHaptic('success');
          onCommitWallMeasureDragRef.current(
            completed.wallId,
            completed.measureRoomId,
            Math.round(completed.previewLen * 1000) / 10,
            completed.kind === 'start' ? 'end' : 'start'
          );
        } else if (onUpdateRoomPolygonRef.current) {
          triggerHaptic('success');
          onUpdateRoomPolygonRef.current(completed.roomId, completed.previewPoly);
        } else {
          updateGizmoFromSelection();
        }
      } else {
        updateGizmoFromSelection();
      }
      syncHoverVisuals();
      requestRender();
    };

    const handleGizmoPointerUp = (e: PointerEvent) => finishGizmoDrag(e, true);
    const handleGizmoPointerCancel = (e: PointerEvent) => finishGizmoDrag(e, false);

    let longPressTimerId: number | null = null;
    const clear3dLongPress = () => {
      if (longPressTimerId !== null) {
        window.clearTimeout(longPressTimerId);
        longPressTimerId = null;
      }
    };

    const isObjectHierarchyVisible = (obj: THREE.Object3D | null): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) {
        downPt = null;
        clear3dLongPress();
        return;
      }
      downPt = { x: e.clientX, y: e.clientY };
      clear3dLongPress();
      if (!canQuickEditSegmentsRef.current || !onLongPressWallRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = showFurnitureRef.current
        ? [...hitMeshes, ...furnitureHitMeshes]
        : hitMeshes;
      const hits = raycaster
        .intersectObjects(targets, false)
        .filter((h) => isObjectHierarchyVisible(h.object));
      const hitFurnitureId = hits[0]?.object?.userData?.furnitureId as string | undefined;
      const hitDoorId = hits[0]?.object?.userData?.doorId as string | undefined;
      const hitLintelDoorId = hits[0]?.object?.userData?.lintelDoorId as string | undefined;
      const hitWallId =
        !hitFurnitureId && !hitDoorId && !hitLintelDoorId
          ? (hits[0]?.object?.userData?.wallId as string | undefined)
          : undefined;
      if (hitWallId) {
        const lpHit = hits[0];
        const lpWall = planRef.current.walls.find((seg) => seg.id === hitWallId);
        let lpFaceRoom: FloorPlanRoomId | null = null;
        if (lpWall) {
          let lpFaceSide: WallFaceDirection | null = null;
          if (lpHit.face) {
            lpHit.object.updateWorldMatrix(true, false);
            _hitWorldNormal.copy(lpHit.face.normal).transformDirection(lpHit.object.matrixWorld);
            if (Math.abs(_hitWorldNormal.y) < 0.5) {
              if (lpWall.orientation === 'v' && Math.abs(_hitWorldNormal.x) >= 0.5) {
                lpFaceSide = _hitWorldNormal.x < 0 ? 'west' : 'east';
              } else if (lpWall.orientation === 'h' && Math.abs(_hitWorldNormal.z) >= 0.5) {
                lpFaceSide = _hitWorldNormal.z < 0 ? 'north' : 'south';
              } else if (lpWall.orientation === 'diag') {
                lpFaceSide =
                  Math.abs(_hitWorldNormal.x) >= Math.abs(_hitWorldNormal.z)
                    ? _hitWorldNormal.x < 0
                      ? 'west'
                      : 'east'
                    : _hitWorldNormal.z < 0
                      ? 'north'
                      : 'south';
              }
            }
          }
          const lpPt2d = unmapFrom3dXZ(lpHit.point.x, lpHit.point.z);
          if (!lpFaceSide) {
            lpFaceSide = resolveWallFaceFromPoint(lpWall, lpPt2d.x, lpPt2d.y);
          }
          lpFaceRoom = resolveWallClickRoom(
            lpWall,
            lpFaceSide,
            lpPt2d.x,
            lpPt2d.y,
            selectedRoomIdRef.current
          );
        }
        longPressTimerId = window.setTimeout(() => {
          longPressTimerId = null;
          downPt = null;
          controls.enabled = false;
          window.requestAnimationFrame(() => {
            if (!disposed) controls.enabled = true;
          });
          triggerHaptic('selection');
          onLongPressWallRef.current?.(hitWallId, lpFaceRoom);
        }, 460);
      }
    };

    const handlePointerMove3d = (e: PointerEvent) => {
      if (downPt && longPressTimerId !== null) {
        if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 8) {
          clear3dLongPress();
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      clear3dLongPress();
      if (!downPt) return;
      if (e.pointerType === 'mouse' && e.button !== 0) {
        downPt = null;
        return;
      }
      const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (moved > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = showFurnitureRef.current
        ? [...hitMeshes, ...furnitureHitMeshes]
        : hitMeshes;
      const hits = raycaster
        .intersectObjects(targets, false)
        .filter((h) => isObjectHierarchyVisible(h.object));
      const isAdditive = Boolean(e.ctrlKey || e.metaKey);

      if (hits.length > 0) {
        const hitFurnitureId = hits[0].object.userData.furnitureId as string | undefined;
        if (hitFurnitureId && showFurnitureRef.current && !isAdditive) {
          triggerHaptic('selection');
          onSelectFurnitureRef.current?.(
            selectedFurnitureIdRef.current === hitFurnitureId ? null : hitFurnitureId
          );
          return;
        }
        const hitLintelDoorId = hits[0].object.userData.lintelDoorId as string | undefined;
        if (hitLintelDoorId) {
          triggerHaptic('selection');
          if (isAdditive && onCtrlSelectTargetRef.current) {
            onCtrlSelectTargetRef.current({ kind: 'door', id: hitLintelDoorId });
            return;
          }
          onSelectDoorRef.current?.(
            selectedDoorIdRef.current === hitLintelDoorId ? null : hitLintelDoorId
          );
          return;
        }
        const hitDoorId = hits[0].object.userData.doorId as string | undefined;
        if (hitDoorId) {
          if (isAdditive && onCtrlSelectTargetRef.current) {
            triggerHaptic('selection');
            onCtrlSelectTargetRef.current({ kind: 'door', id: hitDoorId });
            return;
          }
          onSelectDoorRef.current?.(hitDoorId);
          const entry = doorAnimEntries.find((d) => d.id === hitDoorId);
          if (entry) {
            const nextOpen = !entry.targetOpen;
            entry.targetOpen = nextOpen;
            doorOpenMap.set(hitDoorId, nextOpen);
            triggerHaptic('selection');
            doorFeedbackState = {
              id: entry.id,
              label: entry.label,
              open: nextOpen,
              x: entry.midX,
              y: entry.topY,
              z: entry.midZ,
              until: performance.now() + 1800,
            };
            if (doorFeedbackTimerId !== null) window.clearTimeout(doorFeedbackTimerId);
            doorFeedbackTimerId = window.setTimeout(() => {
              doorFeedbackTimerId = null;
              if (!disposed) {
                doorFeedbackState = null;
                updateProjectedDomLabels();
              }
            }, 1850);
            updateProjectedDomLabels();
            requestRender();
            return;
          }
          triggerHaptic('selection');
          return;
        }
        const hitObj = hits[0].object;
        const hitWallId = hitObj.userData.wallId as string | undefined;
        if (hitWallId) {
          triggerHaptic('selection');
          if (isAdditive && onCtrlSelectTargetRef.current) {
            onCtrlSelectTargetRef.current({ kind: 'wall', id: hitWallId });
            return;
          }
          const hitWall = planRef.current.walls.find((seg) => seg.id === hitWallId);
          let hitFaceSide: WallFaceDirection | null = null;
          if (hits[0].face) {
            hitObj.updateWorldMatrix(true, false);
            _hitWorldNormal.copy(hits[0].face.normal).transformDirection(hitObj.matrixWorld);
            if (Math.abs(_hitWorldNormal.y) < 0.5) {
              if (hitWall?.orientation === 'v' && Math.abs(_hitWorldNormal.x) >= 0.5) {
                hitFaceSide = _hitWorldNormal.x < 0 ? 'west' : 'east';
              } else if (hitWall?.orientation === 'h' && Math.abs(_hitWorldNormal.z) >= 0.5) {
                hitFaceSide = _hitWorldNormal.z < 0 ? 'north' : 'south';
              } else if (!hitWall || hitWall.orientation === 'diag') {
                if (Math.abs(_hitWorldNormal.x) >= Math.abs(_hitWorldNormal.z)) {
                  hitFaceSide = _hitWorldNormal.x < 0 ? 'west' : 'east';
                } else {
                  hitFaceSide = _hitWorldNormal.z < 0 ? 'north' : 'south';
                }
              }
            }
          }
          const pt2d = unmapFrom3dXZ(hits[0].point.x, hits[0].point.z);
          if (hitWall && !hitFaceSide) {
            hitFaceSide = resolveWallFaceFromPoint(hitWall, pt2d.x, pt2d.y);
          }
          const curSelRoom = selectedRoomIdRef.current;
          const resolvedFaceRoom = hitWall
            ? resolveWallClickRoom(hitWall, hitFaceSide, pt2d.x, pt2d.y, curSelRoom)
            : null;
          const isSameWallAndSide =
            selectedWallIdRef.current === hitWallId &&
            (!resolvedFaceRoom || resolvedFaceRoom === curSelRoom);
          onSelectWallRef.current(
            isSameWallAndSide ? null : hitWallId,
            isSameWallAndSide ? undefined : resolvedFaceRoom
          );
          return;
        }
        const openEdgeRoomId = hits[0].object.userData.openEdgeRoomId as FloorPlanRoomId | undefined;
        const openEdgeIndex = hits[0].object.userData.openEdgeIndex as number | undefined;
        if (openEdgeRoomId) {
          triggerHaptic('selection');
          if (isAdditive && typeof openEdgeIndex === 'number' && onCtrlSelectTargetRef.current) {
            onCtrlSelectTargetRef.current({
              kind: 'edge',
              id: `open_${openEdgeRoomId}_e${openEdgeIndex}`,
              roomId: openEdgeRoomId,
              edgeIndex: openEdgeIndex,
            });
            return;
          }
          if (typeof openEdgeIndex === 'number' && onSelectEdgeRef.current) {
            onSelectEdgeRef.current(openEdgeRoomId, openEdgeIndex);
          } else {
            onSelectWallRef.current(null);
            onSelectRoomRef.current(openEdgeRoomId);
          }
          return;
        }
        const hitRoomId = hits[0].object.userData.roomId as FloorPlanRoomId | undefined;
        if (hitRoomId && !isAdditive) {
          triggerHaptic('selection');
          onSelectWallRef.current(null);
          onSelectRoomRef.current(selectedRoomIdRef.current === hitRoomId ? null : hitRoomId);
        }
      } else if (selectedFurnitureIdRef.current && !isAdditive) {
        onSelectFurnitureRef.current?.(null);
      }
    };

    const handlePointerCancel3d = () => {
      clear3dLongPress();
      downPt = null;
    };

    const handleContextMenu3d = (e: Event) => e.preventDefault();

    renderer.domElement.addEventListener('pointerdown', handleGizmoPointerDown, { capture: true });
    renderer.domElement.addEventListener('pointermove', handleGizmoPointerMove, { capture: true });
    renderer.domElement.addEventListener('pointerup', handleGizmoPointerUp, { capture: true });
    renderer.domElement.addEventListener('pointercancel', handleGizmoPointerCancel, { capture: true });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove3d);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel3d);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu3d);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(mountEl);

    requestRender();

    return () => {
      disposed = true;
      clear3dLongPress();
      if (doorFeedbackTimerId !== null) {
        window.clearTimeout(doorFeedbackTimerId);
        doorFeedbackTimerId = null;
      }
      sceneApiRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handleGizmoPointerDown, { capture: true });
      renderer.domElement.removeEventListener('pointermove', handleGizmoPointerMove, { capture: true });
      renderer.domElement.removeEventListener('pointerup', handleGizmoPointerUp, { capture: true });
      renderer.domElement.removeEventListener('pointercancel', handleGizmoPointerCancel, { capture: true });
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove3d);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerCancel3d);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu3d);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      unifiedRoomHlMat.dispose();
      unifiedRoomHlBorderMat.dispose();
      wallUnsafeMat.dispose();
      wallAutoSafeMat.dispose();
      wallSelectedMat.dispose();
      wallMismatchMat.dispose();
      wallCapUnsafeMat.dispose();
      wallCapAutoSafeMat.dispose();
      wallCapSelectedMat.dispose();
      wallCapMismatchMat.dispose();
      parapetUnsafeMat.dispose();
      parapetAutoSafeMat.dispose();
      parapetMismatchMat.dispose();
      parapetSelectedMat.dispose();
      battiscopaMat.dispose();
      gizmoEndMat.dispose();
      gizmoEndHoverMat.dispose();
      gizmoOffsetMat.dispose();
      gizmoOffsetHoverMat.dispose();
      gizmoHitMat.dispose();
      gizmoLineMat.dispose();
      ghostFloorMat.dispose();
      ghostBorderMat.dispose();
      ghostEdgeBarMat.dispose();
      ghostBlockedFloorMat.dispose();
      ghostBlockedBorderMat.dispose();
      ghostBlockedEdgeBarMat.dispose();
      furnOutlineFillMat.dispose();
      furnOutlineBorderMat.dispose();
      rugMat.dispose();
      selectedEdgeMat.dispose();
      selectedDoorMat.dispose();
      doorLeafMat.dispose();
      doorWhiteCasingMat.dispose();
      doorBeigeBrownMat.dispose();
      doorTrackMat.dispose();
      doorFrameMat.dispose();
      doorCasingMat.dispose();
      doorHandleMat.dispose();
      doorKeyMat.dispose();
      keyholeDarkMat.dispose();
      vetrataGlassMat.dispose();
      doorHitMat.dispose();
      doorSwingLineMat.dispose();
      doorAutoSafeFrameMat.dispose();
      doorAutoSafeLeafMat.dispose();
      doorAutoSafeGlassMat.dispose();
      doorAutoSafeStripMat.dispose();
      doorAutoSafeSwingLineMat.dispose();
      doorMismatchFrameMat.dispose();
      doorMismatchLeafMat.dispose();
      doorMismatchGlassMat.dispose();
      doorMismatchStripMat.dispose();
      doorMismatchSwingLineMat.dispose();
      openBoundaryMat.dispose();
      openBoundaryMismatchMat.dispose();
      openBoundarySelectedMat.dispose();
      openBoundaryHitMat.dispose();
      masterWallpaperMat.dispose();
      [
        parquetTex,
        terraceTileTex,
        rugTex,
        noGoTex,
        pianoKeysTex,
        masterWallpaperTex,
        envTex,
      ].forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, []);

  // React prop bridges -> Three.js imperative updates
  useEffect(() => {
    sceneApiRef.current?.applyTheme(isDark);
  }, [isDark]);

  useEffect(() => {
    sceneApiRef.current?.syncVisibility();
  }, [showFurniture]);

  useEffect(() => {
    sceneApiRef.current?.syncSelectionState();
    sceneApiRef.current?.requestRender();
  }, [
    selectedRoomId,
    selectedWallId,
    selectedDoorId,
    selectedEdgeIndex,
    selectedFurnitureId,
    multiSelection,
    readOnly,
    canQuickEditSegments,
    allowEditLocked,
    autoSafeWallIds,
    autoSafeDoorIds,
    mismatchWallIds,
    mismatchDoorIds,
    mismatchOpenBoundaryIds,
  ]);

  useEffect(() => {
    sceneApiRef.current?.rebuildPlanGeometry();
  }, [plan]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [showLabels, showMeasurements, highWalls, simulateRobot]);

  useEffect(() => {
    if (focusRequest?.roomId) {
      sceneApiRef.current?.focusRoom(focusRequest.roomId);
    }
  }, [focusRequest]);

  function applyPreset(preset: CameraPresetId) {
    triggerHaptic('selection');
    setActivePreset(preset);
    const cfg = ROOM_CAMERA_PRESETS[preset];
    sceneApiRef.current?.animateCameraTo(cfg.pos, cfg.target);
  }

  return (
    <div className="relative w-full h-full min-h-0 sm:min-h-[540px] overflow-hidden bg-slate-100 dark:bg-[#111419] select-none">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0" />

      {/* Cardinal Orientation & Height Badge (Top Left, solid surface, zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
        <div className="px-2 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/15 shadow-xs text-[10px] font-bold text-slate-700 dark:text-stone-200 flex items-center gap-1.5">
          <span>N↑</span>
          <span className="text-amber-700 dark:text-amber-300">O←</span>
          <span className="text-orange-700 dark:text-orange-300">→E</span>
          <span className="text-slate-400">·</span>
          <span>H {formatMeters(plan.ceilingHeight)}</span>
        </div>
        {(() => {
          const autoSafeSet3D = new Set(autoSafeWallIds);
          const mismatchWallSet3D = new Set(mismatchWallIds);
          const hasUnsafeWalls = plan.walls.some(
            (w) =>
              !mismatchWallSet3D.has(w.id) &&
              !plan.lockedWallIds.includes(w.id) &&
              !autoSafeSet3D.has(w.id)
          );
          const hasDeduced = autoSafeWallIds.length > 0 || autoSafeDoorIds.length > 0;
          const hasMismatch =
            mismatchWallIds.length > 0 ||
            mismatchDoorIds.length > 0 ||
            mismatchOpenBoundaryIds.length > 0;
          if (!hasUnsafeWalls && !hasDeduced && !hasMismatch) return null;
          return (
            <div className="px-2 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/15 shadow-xs text-[10px] font-semibold text-slate-700 dark:text-stone-200 flex items-center gap-2">
              {hasMismatch && (
                <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-300">
                  <span className="w-2.5 h-2.5 rounded-xs bg-fuchsia-500 dark:bg-fuchsia-400 inline-block" />
                  <span>Difformità metro</span>
                </span>
              )}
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
      </div>

      {/* Semantic Projected Room Labels & Measurement Callouts (no backdrop-filter over WebGL) */}
      {(showLabels || showMeasurements || isDraggingSegment || projectedLabels.length > 0) &&
        !webglError &&
        !contextLost && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {projectedLabels.map((lbl) => {
            if (!lbl.visible) return null;
            if (lbl.kind === 'wall') {
              return (
                <div
                  key={lbl.id}
                  style={{
                    transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
                  }}
                  className={`absolute top-0 left-0 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border shadow-md z-10 ${
                    lbl.blocked
                      ? 'bg-rose-600 text-white border-rose-400'
                      : 'bg-brand-600 text-white border-brand-400/80 dark:bg-brand-500 dark:text-white dark:border-brand-300/70'
                  }`}
                >
                  <div>{lbl.label}</div>
                  {lbl.sublabel && (
                    <div className="text-[10px] font-semibold opacity-90">{lbl.sublabel}</div>
                  )}
                </div>
              );
            }
            if (lbl.kind === 'measure') {
              return (
                <div
                  key={lbl.id}
                  style={{
                    transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
                  }}
                  className="absolute top-0 left-0 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold whitespace-nowrap border shadow-xs bg-white/92 text-slate-800 border-slate-300/80 dark:bg-slate-900/92 dark:text-stone-100 dark:border-white/15"
                >
                  {lbl.label}
                </div>
              );
            }
            const isSelected = selectedRoomId === lbl.id;
            return (
              <div
                key={lbl.id}
                style={{
                  transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap border shadow-xs transition-colors ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-400 dark:bg-brand-500 dark:border-brand-300'
                    : 'bg-white/95 text-slate-900 border-slate-300/80 dark:bg-slate-900/95 dark:text-stone-100 dark:border-white/15'
                }`}
              >
                <span>{lbl.label}</span>
                {lbl.sublabel && <span className="ml-1 opacity-75">{lbl.sublabel}</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* WebGL Error / Context-Lost Fallback */}
      {(webglError || contextLost) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-stone-200">
          <Compass className="w-8 h-8 text-slate-400 mb-2" />
          <p className="text-sm font-semibold">
            {webglError || 'Contesto 3D momentaneamente sospeso.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-stone-400 mt-1">
            Puoi usare la vista 2D mentre la grafica 3D viene ripristinata.
          </p>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (solid surface, zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(96%,780px)] flex flex-col items-center pointer-events-none">
        <div className="pointer-events-auto mb-1 sm:mb-1.5 flex items-center gap-1.5">
          {dockCollapsed && onToggleMeasurements && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onToggleMeasurements();
              }}
              aria-pressed={showMeasurements}
              title={showMeasurements ? 'Nascondi misure 3D' : 'Mostra misure 3D'}
              className={`min-h-[30px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm whitespace-nowrap transition-colors ${
                showMeasurements
                  ? 'bg-amber-600 text-white border-amber-500 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-300'
                  : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-stone-200 border-slate-200/90 dark:border-white/15 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Ruler className="w-3.5 h-3.5 shrink-0" />
              <span>Misure</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setDockCollapsed((prev) => !prev);
            }}
            className="min-h-[30px] px-3 py-1 rounded-xl sm:rounded-t-xl sm:rounded-b-md bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-stone-200 border border-slate-200/90 dark:border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm whitespace-nowrap hover:bg-white dark:hover:bg-slate-800 transition-colors"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                <span>Comandi 3D</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                <span>Nascondi</span>
              </>
            )}
          </button>
        </div>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/15 shadow-lg px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-nowrap overflow-x-auto sm:flex-wrap items-center justify-start sm:justify-between gap-1.5 sm:gap-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {/* Camera Presets */}
            <div className="flex items-center gap-1 shrink-0 sm:flex-wrap">
              {(
                [
                  { id: 'iso', label: 'Isometrica' },
                  { id: 'top', label: "Dall'alto" },
                  { id: 'living', label: 'Giorno' },
                  { id: 'night', label: 'Notte' },
                ] as { id: CameraPresetId; label: string }[]
              ).map((preset) => {
                const active = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.14]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Wall Height, Robot Tour & Reset */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 sm:flex-wrap">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setHighWalls((prev) => !prev);
                }}
                aria-pressed={highWalls}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  highWalls
                    ? 'bg-slate-800 text-white dark:bg-stone-200 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.14]'
                }`}
              >
                {highWalls ? `Muri ${formatMeters(plan.ceilingHeight)}` : 'Muri bassi'}
              </button>

              {onToggleMeasurements && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onToggleMeasurements();
                  }}
                  aria-pressed={showMeasurements}
                  title={showMeasurements ? 'Nascondi misure 3D' : 'Mostra misure 3D'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    showMeasurements
                      ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.14]'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5 shrink-0" />
                  <span>Misure</span>
                </button>
              )}

              {showFurniture && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setSimulateRobot((prev) => !prev);
                  }}
                  aria-pressed={simulateRobot}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    simulateRobot
                      ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.14]'
                  }`}
                >
                  {simulateRobot ? (
                    <Pause className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Play className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>Robottino</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => applyPreset('iso')}
                aria-label="Ripristina vista 3D"
                title="Ripristina vista"
                className="w-8 h-8 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-stone-200 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
