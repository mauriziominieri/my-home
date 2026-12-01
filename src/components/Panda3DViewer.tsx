import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BatteryCharging,
  Car,
  ChevronDown,
  ChevronUp,
  Cog,
  Disc,
  Fuel,
  Lightbulb,
  Palette,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import { CarProfile } from '../types/home';

export type CarInspectPartId = 'gpl' | 'battery' | 'engine' | 'wheels' | 'lights';

interface Panda3DViewerProps {
  plate: string;
  brand: string;
  model: string;
  fuelType?: string;
  lpgTankLiters?: number;
  currentKm?: number;
  profile?: CarProfile;
  batteryReminderCapacity?: { pct: number; date?: string };
}

type CameraPresetId = 'threeQuarter' | 'front' | 'side' | 'rear' | 'top';

interface PaintOption {
  id: string;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
}

const PAINT_OPTIONS: PaintOption[] = [
  { id: 'yellow', label: 'Giallo Panda', hex: '#eed77d', metalness: 0.12, roughness: 0.2 },
  { id: 'white', label: 'Bianco Pastello', hex: '#eef2f6', metalness: 0.14, roughness: 0.22 },
  { id: 'red', label: 'Rosso Tiziano', hex: '#b9262c', metalness: 0.54, roughness: 0.22 },
  { id: 'sky', label: 'Azzurro Volare', hex: '#78b0d8', metalness: 0.6, roughness: 0.24 },
  { id: 'silver', label: 'Grigio Argento', hex: '#c8d0d8', metalness: 0.72, roughness: 0.24 },
  { id: 'slate', label: 'Nero / Antracite', hex: '#2b323d', metalness: 0.68, roughness: 0.26 },
];

const PAINT_STORAGE_KEY = 'myhome_car_3d_paint_v2';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  threeQuarter: { label: '3/4', pos: [3.12, 1.62, 3.32], target: [0, 0.62, 0] },
  front: { label: 'Fronte', pos: [0, 1.02, 4.05], target: [0, 0.58, 0.2] },
  side: { label: 'Lato', pos: [4.25, 1.06, 0.02], target: [0, 0.62, 0] },
  rear: { label: 'Retro', pos: [-0.28, 1.24, -4.05], target: [0, 0.62, -0.2] },
  top: { label: 'Alto', pos: [0.01, 4.85, 1.25], target: [0, 0.45, 0] },
};

const PART_CAMERA_VIEWS: Record<
  CarInspectPartId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  gpl: { pos: [0.72, 1.38, -3.15], target: [0, 0.68, -1.26] },
  battery: { pos: [-1.18, 1.56, 2.38], target: [-0.34, 0.65, 1.28] },
  engine: { pos: [1.05, 1.58, 2.48], target: [0.04, 0.65, 1.3] },
  wheels: { pos: [2.25, 0.64, 1.72], target: [0.55, 0.34, 0.96] },
  lights: { pos: [1.62, 0.92, 3.05], target: [0, 0.58, 1.45] },
};

// Reusable math scratch objects (zero per-frame GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

function readStoredPaintId(): string {
  if (typeof window === 'undefined') return 'yellow';
  try {
    const saved = window.localStorage.getItem(PAINT_STORAGE_KEY);
    if (saved && PAINT_OPTIONS.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'yellow';
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

function createItalianPlateTexture(rawPlate: string, maxAnisotropy: number): THREE.CanvasTexture {
  const clean = (rawPlate || 'EA218ES').replace(/\s+/g, '').toUpperCase();
  const formatted =
    clean.length === 7 ? `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5)}` : clean;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, 507, 123);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(4, 4, 52, 120);
    ctx.fillRect(466, 4, 42, 120);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(30, 34, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('I', 30, 92);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 66px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatted, 260, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.36)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPandaHubcapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;

    ctx.fillStyle = '#181c22';
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(c - 24, c - 24, 16, c, c, 240);
    grad.addColorStop(0, '#f1f5f9');
    grad.addColorStop(0.68, '#d4dce4');
    grad.addColorStop(1, '#aeb8c4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 242, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9aa5b4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(c, c, 232, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a0);

      for (const s of [-1, 1]) {
        ctx.fillStyle = '#1a1f27';
        ctx.beginPath();
        ctx.moveTo(s * 18, -108);
        ctx.lineTo(s * 52, -196);
        ctx.lineTo(s * 14, -206);
        ctx.lineTo(s * 7, -110);
        ctx.closePath();
        ctx.fill();
      }

      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = '#9aa5b4';
      ctx.beginPath();
      ctx.arc(0, -68, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -68, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c, c, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(c, c, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(c, c, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIAT', c, c + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function buildRoundedExtrudeBox(
  w: number,
  h: number,
  depth: number,
  cornerR: number,
  bevel = 0.008
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(
    Math.max(0.01, w - bevel * 2),
    Math.max(0.01, h - bevel * 2),
    cornerR
  );
  const innerDepth = Math.max(0.004, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-density sculpted Fiat Panda Mk2 (169) lower body shell (~66 longitudinal stations x 20 ring vertices).
 * Produces smooth convex side door curvature, silky circular wheel arches, rounded nose & tail bumpers,
 * and recessed engine/trunk wells.
 */
function buildSmoothPandaLowerBodyGeometry(): THREE.BufferGeometry {
  const wheelArchR = 0.342;
  const wheelCenterY = 0.075;
  const frontWheelZ = 1.1;
  const rearWheelZ = -1.12;

  const rawZ: number[] = [];
  const pushRange = (a: number, b: number, steps: number) => {
    for (let s = 0; s <= steps; s++) {
      rawZ.push(THREE.MathUtils.lerp(a, b, s / steps));
    }
  };
  pushRange(-1.732, -1.68, 4);
  pushRange(-1.67, -1.46, 7);
  pushRange(-1.45, -0.78, 15); // Rear wheel arch (high density)
  pushRange(-0.76, 0.75, 11); // Doors / sills
  pushRange(0.76, 1.44, 15); // Front wheel arch (high density)
  pushRange(1.45, 1.68, 8);
  pushRange(1.69, 1.734, 4);

  const zStations: number[] = [];
  for (const val of rawZ) {
    const rounded = Math.round(val * 1000) / 1000;
    if (zStations.length === 0 || rounded - zStations[zStations.length - 1] >= 0.0035) {
      zStations.push(rounded);
    }
  }

  // 20-vertex closed smooth cross section loop
  const ringCount = 20;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < zStations.length; i++) {
    const z = zStations[i];

    // Smooth elliptical plan-view wrap on nose & tail
    let planScale = 1.0;
    if (z > 1.32) {
      const t = (z - 1.32) / (1.734 - 1.32);
      planScale = 1.0 - 0.14 * Math.pow(t, 2.1);
      if (z > 1.69) {
        const capT = (z - 1.69) / (1.734 - 1.69);
        planScale *= 1.0 - 0.38 * capT * capT;
      }
    } else if (z < -1.34) {
      const t = (-1.34 - z) / (1.732 - 1.34);
      planScale = 1.0 - 0.11 * Math.pow(t, 2.1);
      if (z < -1.688) {
        const capT = (-1.688 - z) / (1.732 - 1.688);
        planScale *= 1.0 - 0.36 * capT * capT;
      }
    }

    const dFront = Math.abs(z - frontWheelZ);
    const dRear = Math.abs(z - rearWheelZ);
    const flare =
      (dFront < 0.43 ? 0.017 * (0.5 + 0.5 * Math.cos((dFront / 0.43) * Math.PI)) : 0) +
      (dRear < 0.43 ? 0.017 * (0.5 + 0.5 * Math.cos((dRear / 0.43) * Math.PI)) : 0);

    let yArch = 0.025;
    if (z > 1.42) {
      const t = (z - 1.42) / (1.734 - 1.42);
      yArch = 0.025 + 0.145 * Math.pow(t, 1.8);
    } else if (z < -1.42) {
      const t = (-1.42 - z) / (1.732 - 1.42);
      yArch = 0.025 + 0.155 * Math.pow(t, 1.8);
    }
    if (dFront < wheelArchR) {
      yArch = Math.max(yArch, wheelCenterY + Math.sqrt(wheelArchR * wheelArchR - dFront * dFront));
    }
    if (dRear < wheelArchR) {
      yArch = Math.max(yArch, wheelCenterY + Math.sqrt(wheelArchR * wheelArchR - dRear * dRear));
    }

    let yBelt = 0.665;
    if (z > 0.98) {
      const t = (z - 0.98) / (1.734 - 0.98);
      yBelt = 0.665 - 0.15 * t - 0.085 * t * t;
    } else if (z < -1.42) {
      const t = (-1.42 - z) / (1.732 - 1.42);
      yBelt = 0.665 - 0.05 * t * t;
    }

    // Smooth nose/tail cap convergence at extreme tips
    if (z > 1.69) {
      const capT = (z - 1.69) / (1.734 - 1.69);
      yArch = THREE.MathUtils.lerp(yArch, 0.28, capT * 0.75);
      yBelt = THREE.MathUtils.lerp(yBelt, 0.37, capT * 0.68);
    } else if (z < -1.688) {
      const capT = (-1.688 - z) / (1.732 - 1.688);
      yArch = THREE.MathUtils.lerp(yArch, 0.3, capT * 0.72);
      yBelt = THREE.MathUtils.lerp(yBelt, 0.44, capT * 0.62);
    }

    const xInner = 0.48 * planScale;
    const xBelt = (0.732 + flare * 0.4) * planScale;
    const xBaseArch = (0.742 + flare) * planScale;

    // Generate 6 smooth curved height samples along outer side (from yArch to yBelt)
    const sidePtsR: [number, number][] = [];
    const sideSamples = 6;
    for (let s = 0; s < sideSamples; s++) {
      const u = s / (sideSamples - 1); // 0 = bottom arch/sill, 1 = beltline
      const y = THREE.MathUtils.lerp(yArch, yBelt, u);
      // Automotive barrel curvature: gently convex mid-door, tucked rocker & beltline
      const barrel = Math.sin(u * Math.PI) * 0.036 + Math.sin(u * Math.PI * 0.65) * 0.012;
      const x = THREE.MathUtils.lerp(xBaseArch, xBelt, u * 0.85) + barrel * planScale;
      sidePtsR.push([x, y]);
    }

    let xDeckEdge = xBelt - 0.04;
    let yDeck = yBelt - 0.008;
    let yDeckCenter = yBelt + 0.012;
    if (z > 1.02 && z < 1.65) {
      xDeckEdge = 0.56 * planScale;
      yDeck = 0.38;
      yDeckCenter = 0.38;
    } else if (z < -1.04 && z > -1.62) {
      xDeckEdge = 0.57 * planScale;
      yDeck = 0.36;
      yDeckCenter = 0.36;
    } else if (z <= 1.02 && z >= -1.04) {
      xDeckEdge = 0.66 * planScale;
      yDeck = 0.12;
      yDeckCenter = 0.12;
    }

    const yBotInner = Math.min(0.02, yArch - 0.005);

    const ring: [number, number][] = [
      [0, yBotInner],
      [xInner, yBotInner],
      ...sidePtsR, // 6 points (idx 2..7)
      [xDeckEdge, yDeck], // 8
      [0, yDeckCenter], // 9
      [-xDeckEdge, yDeck], // 10
      ...sidePtsR
        .slice()
        .reverse()
        .map(([px, py]): [number, number] => [-px, py]), // 6 points (idx 11..16)
      [-xInner, yBotInner], // 17
    ];
    // Pad/match ringCount (we have 18 points here: 2 + 6 + 3 + 6 + 1 = 18!)
    // Let's keep ringCount dynamic or exact = 18:
    if (ring.length !== 18) {
      throw new Error('Unexpected ring vertex count');
    }
    for (let j = 0; j < 18; j++) {
      positions.push(ring[j][0], ring[j][1], z);
    }
  }

  const actualRing = 18;
  for (let i = 0; i < zStations.length - 1; i++) {
    const r0 = i * actualRing;
    const r1 = (i + 1) * actualRing;
    for (let j = 0; j < actualRing; j++) {
      const jNext = (j + 1) % actualRing;
      const a = r0 + j;
      const b = r0 + jNext;
      const c = r1 + jNext;
      const d = r1 + j;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Smooth tip caps
  const rearCenterIdx = positions.length / 3;
  positions.push(0, 0.35, zStations[0] - 0.003);
  for (let j = 0; j < actualRing; j++) {
    const jNext = (j + 1) % actualRing;
    indices.push(rearCenterIdx, jNext, j);
  }

  const lastBase = (zStations.length - 1) * actualRing;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, 0.32, zStations[zStations.length - 1] + 0.003);
  for (let j = 0; j < actualRing; j++) {
    const jNext = (j + 1) % actualRing;
    indices.push(frontCenterIdx, lastBase + j, lastBase + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-density crowned & tapered Fiat Panda roof panel (24 x 17 grid).
 */
function buildSmoothPandaRoofGeometry(): THREE.BufferGeometry {
  const zSteps = 22;
  const xSteps = 14;
  const zMin = -1.53;
  const zMax = 0.52;
  const cols = xSteps + 1;
  const rows = zSteps + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const thickness = 0.04;

  for (const isBottom of [false, true]) {
    for (let i = 0; i < rows; i++) {
      const uZ = i / zSteps;
      const z = THREE.MathUtils.lerp(zMin, zMax, uZ);

      let halfW = 0.63;
      if (z > 0.14) {
        const t = (z - 0.14) / (zMax - 0.14);
        halfW -= 0.05 * Math.pow(t, 1.5);
      } else if (z < -1.25) {
        const t = (-1.25 - z) / (-1.25 - zMin);
        halfW -= 0.036 * Math.pow(t, 1.6);
      }

      let yBase = 1.305;
      if (z < -1.18) {
        const t = (-1.18 - z) / (-1.18 - zMin);
        yBase -= 0.042 * t * t;
      } else if (z > 0.16) {
        const t = (z - 0.16) / (zMax - 0.16);
        yBase -= 0.052 * t * t;
      } else {
        yBase += 0.016 * Math.cos(((z + 0.5) / 0.72) * (Math.PI / 2));
      }

      for (let j = 0; j < cols; j++) {
        const xf = -1 + (2 * j) / xSteps;
        const crown = 0.028 * (1 - xf * xf);
        const edgeRoll = Math.pow(Math.abs(xf), 4) * 0.014;
        const y = yBase + crown - edgeRoll - (isBottom ? thickness : 0);
        positions.push(xf * halfW, y, z);
      }
    }
  }

  const perSurface = rows * cols;
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j + 1;
      const d = (i + 1) * cols + j;
      indices.push(a, d, b, b, d, c);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = perSurface + i * cols + j;
      const b = a + 1;
      const c = perSurface + (i + 1) * cols + j + 1;
      const d = perSurface + (i + 1) * cols + j;
      indices.push(a, b, d, b, c, d);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    const lt0 = i * cols;
    const lt1 = (i + 1) * cols;
    indices.push(lt0, perSurface + lt0, lt1, lt1, perSurface + lt0, perSurface + lt1);
    const rt0 = i * cols + (cols - 1);
    const rt1 = (i + 1) * cols + (cols - 1);
    indices.push(rt0, rt1, perSurface + rt0, rt1, perSurface + rt1, perSurface + rt0);
  }
  for (let j = 0; j < cols - 1; j++) {
    indices.push(j, j + 1, perSurface + j, j + 1, perSurface + j + 1, perSurface + j);
    const ft0 = (rows - 1) * cols + j;
    indices.push(ft0, perSurface + ft0, ft0 + 1, ft0 + 1, perSurface + ft0, perSurface + ft0 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved clamshell Panda hood (14 x 12 subdivided surface with lateral crown & front wrap).
 */
function buildCurvedHoodGeometry(): THREE.BufferGeometry {
  const zSteps = 12;
  const xSteps = 14;
  const cols = xSteps + 1;
  const rows = zSteps + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const thickness = 0.032;

  for (const isBottom of [false, true]) {
    for (let i = 0; i < rows; i++) {
      const u = i / zSteps; // 0 = cowl (rear), 1 = grille nose (front)
      const z = THREE.MathUtils.lerp(0.01, 0.62, u);
      const halfW = THREE.MathUtils.lerp(0.585, 0.455, Math.pow(u, 1.08));
      // Smooth curved hood drop matching front fender profile
      const yBase = -0.115 * u - 0.072 * u * u;

      for (let j = 0; j < cols; j++) {
        const xf = -1 + (2 * j) / xSteps;
        const crown = 0.022 * (1 - xf * xf) * (1 - 0.35 * u);
        // Subtle twin V-creases characteristic of Fiat Panda 169 bonnet
        const ribDist = Math.abs(Math.abs(xf) - 0.56);
        const creaseBoost = ribDist < 0.14 ? 0.006 * (1 - ribDist / 0.14) : 0;
        const edgeRoll = Math.pow(Math.abs(xf), 4) * 0.012;
        const y = yBase + crown + creaseBoost - edgeRoll - (isBottom ? thickness : 0);
        positions.push(xf * halfW, y, z);
      }
    }
  }

  const perSurface = rows * cols;
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j + 1;
      const d = (i + 1) * cols + j;
      indices.push(a, d, b, b, d, c);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = perSurface + i * cols + j;
      const b = a + 1;
      const c = perSurface + (i + 1) * cols + j + 1;
      const d = perSurface + (i + 1) * cols + j;
      indices.push(a, b, d, b, c, d);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    const lt0 = i * cols;
    const lt1 = (i + 1) * cols;
    indices.push(lt0, perSurface + lt0, lt1, lt1, perSurface + lt0, perSurface + lt1);
    const rt0 = i * cols + (cols - 1);
    const rt1 = (i + 1) * cols + (cols - 1);
    indices.push(rt0, rt1, perSurface + rt0, rt1, perSurface + rt1, perSurface + rt0);
  }
  for (let j = 0; j < cols - 1; j++) {
    indices.push(j, j + 1, perSurface + j, j + 1, perSurface + j + 1, perSurface + j);
    const ft0 = (rows - 1) * cols + j;
    indices.push(ft0, perSurface + ft0, ft0 + 1, ft0 + 1, perSurface + ft0, perSurface + ft0 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved laminated Panda windshield (matching A-pillar sweep & gentle bow).
 */
function buildCurvedWindshieldGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1.22, 0.78, 16, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // along rake (-0.39 to +0.39)
    // Taper narrower toward roof (+y)
    const uTop = THREE.MathUtils.clamp((y + 0.39) / 0.78, 0, 1);
    const xTaper = x * THREE.MathUtils.lerp(1.06, 0.92, uTop);
    const bowZ = 0.042 * (1 - (x / 0.62) * (x / 0.62)) + 0.014 * Math.cos(uTop * Math.PI - Math.PI / 2);
    pos.setXYZ(i, xTaper, y, bowZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded-corner Panda 3-bay greenhouse side glass with smooth cabin tumblehome.
 */
function buildPandaSideGlassGeometry(sideSign: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.26, 0.68);
  shape.lineTo(0.88, 0.68);
  shape.quadraticCurveTo(0.95, 0.68, 0.91, 0.75);
  shape.lineTo(0.49, 1.215);
  shape.quadraticCurveTo(0.44, 1.265, 0.34, 1.275);
  shape.lineTo(-1.21, 1.275);
  shape.quadraticCurveTo(-1.31, 1.275, -1.32, 1.18);
  shape.lineTo(-1.32, 0.74);
  shape.quadraticCurveTo(-1.32, 0.68, -1.26, 0.68);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.011);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y - 0.68) / (1.275 - 0.68), 0, 1);
    const xBase = THREE.MathUtils.lerp(0.722, 0.598, t);
    pos.setX(i, pos.getX(i) + sideSign * xBase);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured rear D-pillar flanking 3rd quarter glass & vertical taillights (tumblehome-matched).
 */
function buildContouredDPillarGeometry(sideSign: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.59, 0.64);
  shape.lineTo(-1.32, 0.64);
  shape.lineTo(-1.29, 1.28);
  shape.lineTo(-1.49, 1.28);
  shape.quadraticCurveTo(-1.55, 1.25, -1.56, 1.15);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.04);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y - 0.64) / (1.28 - 0.64), 0, 1);
    const rearWrap = z < -1.46 ? ((-1.46 - z) / 0.16) * 0.04 : 0;
    const xBase = THREE.MathUtils.lerp(0.695, 0.585, t) - rearWrap;
    pos.setX(i, pos.getX(i) + sideSign * xBase);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Domed circular hubcap with exact planar polar UVs so the Fiat Panda 6-spoke artwork maps cleanly.
 */
function buildDomedHubcapGeometry(
  radius = 0.186,
  bulge = 0.022,
  segs = 48,
  rings = 5
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex
  positions.push(0, 0, bulge);
  uvs.push(0.5, 0.5);

  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const rFrac = rIdx / rings;
    const r = radius * rFrac;
    const z = bulge * (1 - rFrac * rFrac);
    for (let s = 0; s < segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      positions.push(x, y, z);
      uvs.push(0.5 + x / (radius * 2), 0.5 + y / (radius * 2));
    }
  }

  // Inner fan
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + s, 1 + next);
  }

  // Concentric rings
  for (let rIdx = 1; rIdx < rings; rIdx++) {
    const rowA = 1 + (rIdx - 1) * segs;
    const rowB = 1 + rIdx * segs;
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      const a = rowA + s;
      const b = rowB + s;
      const c = rowB + next;
      const d = rowA + next;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPandaWheelAssembly(
  tireMat: THREE.Material,
  hubcapMat: THREE.Material,
  darkHubMat: THREE.Material,
  brakeMat: THREE.Material,
  sideSign: 1 | -1
): THREE.Group {
  const wheel = new THREE.Group();

  // High-segment smoothly curved rubber tire profile (48 radial segments)
  const tirePts = [
    new THREE.Vector2(0.184, -0.088),
    new THREE.Vector2(0.215, -0.094),
    new THREE.Vector2(0.248, -0.095),
    new THREE.Vector2(0.273, -0.084),
    new THREE.Vector2(0.285, -0.064),
    new THREE.Vector2(0.287, -0.032),
    new THREE.Vector2(0.287, 0.032),
    new THREE.Vector2(0.285, 0.064),
    new THREE.Vector2(0.273, 0.084),
    new THREE.Vector2(0.248, 0.095),
    new THREE.Vector2(0.215, 0.094),
    new THREE.Vector2(0.184, 0.088),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 48);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  tireMesh.userData.partRole = 'wheels';
  wheel.add(tireMesh);

  // Inner brake rotor / steel barrel
  const rotorGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.11, 32);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMesh = new THREE.Mesh(rotorGeo, brakeMat);
  rotorMesh.position.x = -sideSign * 0.015;
  rotorMesh.userData.partRole = 'wheels';
  wheel.add(rotorMesh);

  // Domed 3D Fiat Panda 6-twin-spoke wheel cover disc
  const capGeo = buildDomedHubcapGeometry(0.186, 0.022, 48, 5);
  capGeo.rotateY(sideSign > 0 ? Math.PI / 2 : -Math.PI / 2);
  const capMesh = new THREE.Mesh(capGeo, hubcapMat);
  capMesh.position.x = sideSign * 0.072;
  capMesh.userData.partRole = 'wheels';
  wheel.add(capMesh);

  // Smooth rim steel lip framing the hubcap
  const lipGeo = new THREE.TorusGeometry(0.186, 0.01, 14, 48);
  lipGeo.rotateY(Math.PI / 2);
  const lipMesh = new THREE.Mesh(lipGeo, darkHubMat);
  lipMesh.position.x = sideSign * 0.071;
  lipMesh.userData.partRole = 'wheels';
  wheel.add(lipMesh);

  return wheel;
}

export function Panda3DViewer({
  plate,
  brand,
  model,
  fuelType,
  lpgTankLiters,
  currentKm,
  profile,
  batteryReminderCapacity,
}: Panda3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [paintId, setPaintId] = useState<string>(readStoredPaintId);
  const [lightsOn, setLightsOn] = useState(true);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [hatchOpen, setHatchOpen] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('threeQuarter');
  const [selectedPart, setSelectedPart] = useState<CarInspectPartId | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [carOffCenter, setCarOffCenter] = useState(false);

  const paintOption = useMemo(
    () => PAINT_OPTIONS.find((p) => p.id === paintId) ?? PAINT_OPTIONS[0],
    [paintId]
  );

  // Live component detail payload for clicked parts
  const partDetails = useMemo(() => {
    const effectiveKm = currentKm ?? profile?.currentKm ?? 150000;
    const effectiveLpgLiters = lpgTankLiters ?? profile?.lpgTankLiters ?? 31.84;
    const batPct = batteryReminderCapacity?.pct ?? profile?.batteryCapacityPct;
    const batDate = batteryReminderCapacity?.date || profile?.batteryCapacityDate;

    return {
      gpl: {
        title: 'Bombola GPL Toroidale',
        subtitle: 'Serbatoio nel vano ruota di scorta',
        accentClass: 'text-teal-300',
        icon: Fuel,
        rows: [
          {
            label: 'Capacità effettiva',
            value: `${effectiveLpgLiters.toFixed(2).replace('.', ',')} L (80%)`,
          },
          {
            label: 'Impianto',
            value: profile?.lpgSystemBrand || 'Sequenziale multipoint',
          },
          {
            label: 'Scadenza serbatoio',
            value: profile?.lpgTankExpiry || 'Ogni 10 anni',
          },
          {
            label: 'Serbatoio benzina',
            value: profile?.petrolTankLiters ? `${profile.petrolTankLiters} L` : '35 L',
          },
        ],
      },
      battery: {
        title: 'Batteria Auto 12V',
        subtitle: 'Vano motore · lato sinistro',
        accentClass: 'text-amber-300',
        icon: BatteryCharging,
        rows: [
          {
            label: 'Specifiche',
            value: profile?.batterySpec || '12V · 44Ah / 360A',
          },
          {
            label: 'Salute batteria',
            value:
              batPct !== undefined
                ? `${batPct}%${batDate ? ` (al ${batDate})` : ''}`
                : 'Non rilevata',
          },
          {
            label: 'Installazione',
            value: profile?.batteryInstalledDate || 'Da impostare in scheda',
          },
          {
            label: 'Ciclo consigliato',
            value: profile?.batteryIntervalMonths
              ? `${profile.batteryIntervalMonths} mesi`
              : '3–5 anni',
          },
        ],
      },
      engine: {
        title: 'Motore & Tagliando',
        subtitle: profile?.engine || '1.2 8V FIRE · Benzina / GPL',
        accentClass: 'text-sky-300',
        icon: Cog,
        rows: [
          {
            label: 'Olio motore',
            value: `${profile?.oilSpec || '5W-40 ACEA C3'}${
              profile?.oilCapacityLiters ? ` · ${profile.oilCapacityLiters} L` : ''
            }`,
          },
          {
            label: 'Ultimo tagliando',
            value:
              profile?.lastOilChangeDate || profile?.lastOilChangeKm
                ? `${profile.lastOilChangeDate || '—'}${
                    profile.lastOilChangeKm
                      ? ` · ${profile.lastOilChangeKm.toLocaleString('it-IT')} km`
                      : ''
                  }`
                : 'Da registrare',
          },
          {
            label: 'Distribuzione',
            value: profile?.timingBeltDate
              ? `${profile.timingBeltDate}${
                  profile.timingBeltKm ? ` (${profile.timingBeltKm.toLocaleString('it-IT')} km)` : ''
                }`
              : 'Ogni 5–6 anni / 120k km',
          },
          {
            label: 'Classe / Revisione',
            value: `${profile?.euroClass || 'Euro 5'} · Rev. ${profile?.revisioneExpiry || '—'}`,
          },
        ],
      },
      wheels: {
        title: 'Ruote & Pneumatici',
        subtitle: 'Cerchi 14" con copricerchi Fiat a 6 razze',
        accentClass: 'text-violet-300',
        icon: Disc,
        rows: [
          {
            label: 'Misura gomme',
            value: profile?.tireSize || '165/65 R14 79T',
          },
          {
            label: 'Pressione',
            value: profile?.tirePressure || '2,2 bar ant. · 2,0 bar post.',
          },
          {
            label: 'Chilometraggio',
            value: `${effectiveKm.toLocaleString('it-IT')} km`,
          },
          {
            label: 'Cambio stagionale',
            value: '15 apr (estive) · 15 nov (invernali)',
          },
        ],
      },
      lights: {
        title: 'Impianto Luci',
        subtitle: 'Fari trapezoidali + gruppi ottici verticali',
        accentClass: 'text-yellow-300',
        icon: Lightbulb,
        rows: [
          {
            label: 'Stato fari',
            value: lightsOn ? 'Accesi' : 'Spenti',
          },
          {
            label: 'Anteriori',
            value: 'Alogeni H4 + frecce integrate',
          },
          {
            label: 'Posteriori',
            value: 'Colonna verticale su montante D',
          },
          {
            label: 'Targa',
            value: plate,
          },
        ],
      },
    } satisfies Record<
      CarInspectPartId,
      {
        title: string;
        subtitle: string;
        accentClass: string;
        icon: typeof Fuel;
        rows: { label: string; value: string }[];
      }
    >;
  }, [profile, batteryReminderCapacity, currentKm, lpgTankLiters, lightsOn, plate]);

  const stateRef = useRef({
    paint: paintOption,
    lightsOn: true,
    hoodOpen: false,
    hatchOpen: false,
    autoSpin: false,
    selectedPart: null as CarInspectPartId | null,
    hoodAngle: 0,
    hatchAngle: 0,
    steerInput: 0,
    throttleInput: 0,
    steerAngle: 0,
    carX: 0,
    carZ: 0,
    carYaw: 0,
    wheelSpin: 0,
    pitchAngle: 0,
    rollAngle: 0,
    camAnimActive: false,
    camTargetPos: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.pos),
    camTargetLook: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.target),
  });

  stateRef.current.paint = paintOption;
  stateRef.current.lightsOn = lightsOn;
  stateRef.current.hoodOpen = hoodOpen;
  stateRef.current.hatchOpen = hatchOpen;
  stateRef.current.autoSpin = autoSpin;
  stateRef.current.selectedPart = selectedPart;

  const sceneRefs = useRef<{
    requestRender: () => void;
    bodyPaintMat?: THREE.MeshPhysicalMaterial;
    headlightMat?: THREE.MeshStandardMaterial;
    taillightMat?: THREE.MeshStandardMaterial;
    headlightBeam?: THREE.SpotLight;
    lpgTankMat?: THREE.MeshStandardMaterial;
    copperMat?: THREE.MeshStandardMaterial;
    batteryCaseMat?: THREE.MeshStandardMaterial;
    engineBlockMat?: THREE.MeshStandardMaterial;
    tireMat?: THREE.MeshStandardMaterial;
    hubcapMat?: THREE.MeshStandardMaterial;
    updatePlateTexture?: (nextPlate: string) => void;
  }>({
    requestRender: () => {},
  });

  const handleSelectPaint = useCallback((opt: PaintOption) => {
    setPaintId(opt.id);
    try {
      window.localStorage.setItem(PAINT_STORAGE_KEY, opt.id);
    } catch {
      // ignore
    }
    const mat = sceneRefs.current.bodyPaintMat;
    if (mat) {
      mat.color.set(opt.hex);
      mat.metalness = opt.metalness;
      mat.roughness = opt.roughness;
      sceneRefs.current.requestRender();
    }
  }, []);

  const focusCameraOnCoords = useCallback(
    (pos: [number, number, number], target: [number, number, number]) => {
      const { carX, carZ, carYaw } = stateRef.current;
      const cosY = Math.cos(carYaw);
      const sinY = Math.sin(carYaw);
      const rotX = pos[0] * cosY + pos[2] * sinY;
      const rotZ = -pos[0] * sinY + pos[2] * cosY;
      const lookX = target[0] * cosY + target[2] * sinY;
      const lookZ = -target[0] * sinY + target[2] * cosY;
      stateRef.current.camTargetPos.set(rotX + carX, pos[1], rotZ + carZ);
      stateRef.current.camTargetLook.set(lookX + carX, target[1], lookZ + carZ);
      stateRef.current.camAnimActive = true;
      sceneRefs.current.requestRender();
    },
    []
  );

  const triggerCameraPreset = useCallback(
    (presetId: CameraPresetId) => {
      const preset = CAMERA_PRESETS[presetId];
      setActivePreset(presetId);
      focusCameraOnCoords(preset.pos, preset.target);
    },
    [focusCameraOnCoords]
  );

  const inspectPart = useCallback(
    (partId: CarInspectPartId) => {
      setSelectedPart((prev) => {
        if (prev === partId) return null;
        if (partId === 'gpl') {
          setHatchOpen(true);
        } else if (partId === 'battery' || partId === 'engine') {
          setHoodOpen(true);
        }
        const view = PART_CAMERA_VIEWS[partId];
        focusCameraOnCoords(view.pos, view.target);
        return partId;
      });
    },
    [focusCameraOnCoords]
  );

  const recenterCar = useCallback(() => {
    stateRef.current.carX = 0;
    stateRef.current.carZ = 0;
    stateRef.current.carYaw = 0;
    stateRef.current.steerAngle = 0;
    stateRef.current.pitchAngle = 0;
    stateRef.current.rollAngle = 0;
    setCarOffCenter(false);
    triggerCameraPreset('threeQuarter');
  }, [triggerCameraPreset]);

  const setDriveInput = useCallback((throttle: number, steer: number) => {
    stateRef.current.throttleInput = throttle;
    stateRef.current.steerInput = steer;
    sceneRefs.current.requestRender();
  }, []);

  // React state -> live Three.js materials & selection glow
  useEffect(() => {
    const refs = sceneRefs.current;
    if (refs.bodyPaintMat) {
      refs.bodyPaintMat.color.set(paintOption.hex);
      refs.bodyPaintMat.metalness = paintOption.metalness;
      refs.bodyPaintMat.roughness = paintOption.roughness;
    }
    if (refs.headlightMat) {
      refs.headlightMat.emissive.set(selectedPart === 'lights' ? '#fde047' : '#fef08a');
      refs.headlightMat.emissiveIntensity = lightsOn
        ? selectedPart === 'lights'
          ? 2.4
          : 1.8
        : selectedPart === 'lights'
          ? 0.45
          : 0.08;
    }
    if (refs.taillightMat) {
      refs.taillightMat.emissiveIntensity = lightsOn
        ? selectedPart === 'lights'
          ? 2.0
          : 1.45
        : selectedPart === 'lights'
          ? 0.4
          : 0.08;
    }
    if (refs.headlightBeam) {
      refs.headlightBeam.intensity = lightsOn ? 2.8 : 0;
    }
    if (refs.lpgTankMat) {
      refs.lpgTankMat.emissive.set('#2dd4bf');
      refs.lpgTankMat.emissiveIntensity = selectedPart === 'gpl' ? 0.35 : 0;
    }
    if (refs.copperMat) {
      refs.copperMat.emissive.set('#fbbf24');
      refs.copperMat.emissiveIntensity = selectedPart === 'gpl' ? 0.25 : 0;
    }
    if (refs.batteryCaseMat) {
      refs.batteryCaseMat.emissive.set('#f59e0b');
      refs.batteryCaseMat.emissiveIntensity = selectedPart === 'battery' ? 0.32 : 0;
    }
    if (refs.engineBlockMat) {
      refs.engineBlockMat.emissive.set('#38bdf8');
      refs.engineBlockMat.emissiveIntensity = selectedPart === 'engine' ? 0.28 : 0;
    }
    if (refs.tireMat) {
      refs.tireMat.emissive.set('#38bdf8');
      refs.tireMat.emissiveIntensity = selectedPart === 'wheels' ? 0.14 : 0;
    }
    if (refs.hubcapMat) {
      refs.hubcapMat.emissive.set('#7dd3fc');
      refs.hubcapMat.emissiveIntensity = selectedPart === 'wheels' ? 0.2 : 0;
    }
    refs.requestRender();
  }, [paintOption, lightsOn, hoodOpen, hatchOpen, autoSpin, selectedPart]);

  useEffect(() => {
    sceneRefs.current.updatePlateTexture?.(plate);
  }, [plate]);

  // One-time Three.js scene initialization
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#0c1424');
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2('#0c1424', 0.055);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.threeQuarter.pos);
    renderer.setSize(width, height, false);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...CAMERA_PRESETS.threeQuarter.target);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 1.4;
    controls.maxDistance = 7.4;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotateSpeed = 1.1;

    const hemiLight = new THREE.HemisphereLight('#cfe3ff', '#1e293b', 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e4', 2.4);
    keyLight.position.set(4.6, 6.8, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 1.15);
    rimLight.position.set(-4.5, 3.2, -4.4);
    scene.add(rimLight);

    const floorGeo = new THREE.CircleGeometry(18, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111a2b',
      roughness: 0.72,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const padRingGeo = new THREE.RingGeometry(2.38, 2.44, 64);
    padRingGeo.rotateX(-Math.PI / 2);
    const padRingMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.45,
      metalness: 0.4,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const padRingMesh = new THREE.Mesh(padRingGeo, padRingMat);
    padRingMesh.position.y = 0.003;
    scene.add(padRingMesh);

    const innerRingGeo = new THREE.RingGeometry(1.55, 1.57, 64);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.6,
      transparent: true,
      opacity: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRingMesh.position.y = 0.002;
    scene.add(innerRingMesh);

    // ==================== FIAT PANDA MK2 (169) SMOOTH 3D MODEL ====================
    const pandaRoot = new THREE.Group();
    scene.add(pandaRoot);

    const shadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(2.35, 4.15);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });
    const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadowMesh.position.y = 0.005;
    pandaRoot.add(contactShadowMesh);

    const initPaint = stateRef.current.paint;
    const bodyPaintMat = new THREE.MeshPhysicalMaterial({
      color: initPaint.hex,
      metalness: initPaint.metalness,
      roughness: initPaint.roughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
    });
    sceneRefs.current.bodyPaintMat = bodyPaintMat;

    const trimMat = new THREE.MeshStandardMaterial({
      color: '#181c23',
      roughness: 0.76,
      metalness: 0.06,
    });
    const innerLinerMat = new THREE.MeshStandardMaterial({
      color: '#0e1117',
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: '#1b2029',
      roughness: 0.85,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#162433',
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.76,
    });
    const clearLensMat = new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.38,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.92,
      roughness: 0.14,
    });
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const hubcapTex = createPandaHubcapTexture(maxAniso);
    const hubcapMat = new THREE.MeshStandardMaterial({
      map: hubcapTex,
      metalness: 0.35,
      roughness: 0.28,
    });
    sceneRefs.current.hubcapMat = hubcapMat;

    const tireMat = new THREE.MeshStandardMaterial({
      color: '#15181e',
      roughness: 0.85,
      metalness: 0.04,
    });
    sceneRefs.current.tireMat = tireMat;

    const brakeMat = new THREE.MeshStandardMaterial({
      color: '#3f4754',
      metalness: 0.6,
      roughness: 0.48,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fef08a',
      emissiveIntensity: 1.8,
      roughness: 0.14,
      metalness: 0.25,
    });
    sceneRefs.current.headlightMat = headlightMat;

    const indicatorMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.32,
      roughness: 0.25,
    });

    const taillightMat = new THREE.MeshStandardMaterial({
      color: '#991b1b',
      emissive: '#ef4444',
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.1,
    });
    sceneRefs.current.taillightMat = taillightMat;

    const fiatBlueMat = new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      metalness: 0.38,
      roughness: 0.24,
    });
    const fiatRedMat = new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      metalness: 0.35,
      roughness: 0.25,
    });

    const engineBlockMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.72,
      roughness: 0.36,
    });
    sceneRefs.current.engineBlockMat = engineBlockMat;

    const batteryCaseMat = new THREE.MeshStandardMaterial({
      color: '#1b2230',
      metalness: 0.12,
      roughness: 0.62,
    });
    sceneRefs.current.batteryCaseMat = batteryCaseMat;

    const coolantMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      roughness: 0.3,
      transparent: true,
      opacity: 0.85,
    });

    const lpgTankMat = new THREE.MeshStandardMaterial({
      color: '#0f766e',
      metalness: 0.48,
      roughness: 0.3,
    });
    sceneRefs.current.lpgTankMat = lpgTankMat;

    const copperMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      metalness: 0.86,
      roughness: 0.26,
    });
    sceneRefs.current.copperMat = copperMat;

    let currentPlateTex = createItalianPlateTexture(plate, maxAniso);
    const plateMat = new THREE.MeshStandardMaterial({
      map: currentPlateTex,
      roughness: 0.35,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    sceneRefs.current.updatePlateTexture = (nextPlate: string) => {
      const nextTex = createItalianPlateTexture(nextPlate, maxAniso);
      plateMat.map = nextTex;
      plateMat.needsUpdate = true;
      currentPlateTex.dispose();
      currentPlateTex = nextTex;
      sceneRefs.current.requestRender();
    };

    const chassisGroup = new THREE.Group();
    chassisGroup.position.y = 0.21;
    pandaRoot.add(chassisGroup);

    // 1. High-density sculpted smooth lower body shell
    const lowerBodyMesh = new THREE.Mesh(buildSmoothPandaLowerBodyGeometry(), bodyPaintMat);
    lowerBodyMesh.castShadow = true;
    lowerBodyMesh.receiveShadow = true;
    lowerBodyMesh.userData.partRole = 'body';
    chassisGroup.add(lowerBodyMesh);

    // Molded body-colored fender lip arches + dark recessed wheelhouse tubs
    const archLipGeo = new THREE.TorusGeometry(0.342, 0.015, 12, 36, Math.PI);
    archLipGeo.rotateY(Math.PI / 2);
    const archTubGeo = new THREE.CylinderGeometry(0.336, 0.336, 0.3, 32, 1, true, 0, Math.PI);
    archTubGeo.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1] as const) {
      for (const sz of [1.1, -1.12]) {
        const lip = new THREE.Mesh(archLipGeo, bodyPaintMat);
        lip.position.set(sx * 0.742, 0.075, sz);
        chassisGroup.add(lip);

        const tub = new THREE.Mesh(archTubGeo, innerLinerMat);
        tub.position.set(sx * 0.61, 0.075, sz);
        chassisGroup.add(tub);
      }
    }

    // Smooth interior silhouette (curved dashboard, steering wheel, rounded seatbacks)
    const interiorGroup = new THREE.Group();
    const dashBoard = new THREE.Mesh(buildRoundedExtrudeBox(1.18, 0.22, 0.34, 0.05, 0.02), cabinMat);
    dashBoard.position.set(0, 0.61, 0.63);
    interiorGroup.add(dashBoard);
    const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 12, 28), trimMat);
    steeringWheel.position.set(0.31, 0.72, 0.44);
    steeringWheel.rotation.x = 0.42;
    interiorGroup.add(steeringWheel);
    for (const sx of [-0.31, 0.31]) {
      const seatBack = new THREE.Mesh(buildRoundedExtrudeBox(0.38, 0.48, 0.13, 0.06, 0.02), cabinMat);
      seatBack.position.set(sx, 0.62, -0.05);
      seatBack.rotation.x = -0.16;
      interiorGroup.add(seatBack);
      const headRest = new THREE.Mesh(buildRoundedExtrudeBox(0.19, 0.15, 0.09, 0.04, 0.015), cabinMat);
      headRest.position.set(sx, 0.94, -0.11);
      interiorGroup.add(headRest);
    }
    const rearBench = new THREE.Mesh(buildRoundedExtrudeBox(1.14, 0.42, 0.15, 0.06, 0.02), cabinMat);
    rearBench.position.set(0, 0.6, -0.82);
    rearBench.rotation.x = -0.15;
    interiorGroup.add(rearBench);
    chassisGroup.add(interiorGroup);

    // 2. Smooth subdivided roof panel
    const roofMesh = new THREE.Mesh(buildSmoothPandaRoofGeometry(), bodyPaintMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    chassisGroup.add(roofMesh);

    // 3. Curved A-pillars, contoured D-pillars, rounded mirrors, handles, rub strips & roof rails
    const interactiveLights: THREE.Object3D[] = [];
    for (const sx of [-1, 1] as const) {
      // Smooth curved A-pillar
      const aPillarCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.715, 0.65, 0.985),
        new THREE.Vector3(sx * 0.655, 0.97, 0.73),
        new THREE.Vector3(sx * 0.58, 1.26, 0.485),
      ]);
      const aPillar = new THREE.Mesh(
        new THREE.TubeGeometry(aPillarCurve, 18, 0.036, 14, false),
        bodyPaintMat
      );
      aPillar.castShadow = true;
      chassisGroup.add(aPillar);

      // Contoured bevelled D-pillar matching tumblehome
      const dPillar = new THREE.Mesh(buildContouredDPillarGeometry(sx), bodyPaintMat);
      dPillar.castShadow = true;
      chassisGroup.add(dPillar);

      // Rounded-corner 3-bay greenhouse side glass
      const sideGlass = new THREE.Mesh(buildPandaSideGlassGeometry(sx), glassMat);
      chassisGroup.add(sideGlass);

      // Sleek rounded-edge B & C pillars tilted cleanly along tumblehome
      const bPillar = new THREE.Mesh(buildRoundedExtrudeBox(0.03, 0.62, 0.098, 0.012, 0.005), trimMat);
      bPillar.position.set(sx * 0.665, 0.975, -0.13);
      bPillar.rotation.z = sx * 0.205;
      chassisGroup.add(bPillar);

      const cPillar = new THREE.Mesh(buildRoundedExtrudeBox(0.03, 0.62, 0.095, 0.012, 0.005), trimMat);
      cPillar.position.set(sx * 0.665, 0.975, -0.98);
      cPillar.rotation.z = sx * 0.205;
      chassisGroup.add(cPillar);

      // Rounded side protective door rub strip
      const doorRubStrip = new THREE.Mesh(buildRoundedExtrudeBox(0.034, 0.068, 1.48, 0.02, 0.008), trimMat);
      doorRubStrip.position.set(sx * 0.774, 0.265, -0.02);
      chassisGroup.add(doorRubStrip);

      // Molded rounded bumper guards wrapping front & rear corners
      const fGuard = new THREE.Mesh(buildRoundedExtrudeBox(0.095, 0.048, 0.31, 0.02, 0.009), trimMat);
      fGuard.position.set(sx * 0.658, 0.315, 1.54);
      fGuard.rotation.y = -sx * 0.44;
      chassisGroup.add(fGuard);

      const rGuard = new THREE.Mesh(buildRoundedExtrudeBox(0.095, 0.048, 0.27, 0.02, 0.009), trimMat);
      rGuard.position.set(sx * 0.662, 0.32, -1.54);
      rGuard.rotation.y = sx * 0.42;
      chassisGroup.add(rGuard);

      // Oval fender clear repeater
      const sideBlinker = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), chromeMat);
      sideBlinker.scale.set(0.35, 0.45, 1.0);
      sideBlinker.position.set(sx * 0.768, 0.515, 0.64);
      chassisGroup.add(sideBlinker);

      // Rounded door handles
      for (const hz of [0.06, -0.78]) {
        const handle = new THREE.Mesh(buildRoundedExtrudeBox(0.034, 0.042, 0.125, 0.015, 0.007), trimMat);
        handle.position.set(sx * 0.768, 0.565, hz);
        chassisGroup.add(handle);
      }

      // Smooth rounded aerodynamic wing mirror
      const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.1, 14), trimMat);
      mirrorStalk.rotation.z = Math.PI / 2;
      mirrorStalk.position.set(sx * 0.77, 0.705, 0.66);
      chassisGroup.add(mirrorStalk);

      const mirrorHousing = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 18), trimMat);
      mirrorHousing.scale.set(0.68, 0.72, 0.54);
      mirrorHousing.position.set(sx * 0.838, 0.722, 0.625);
      mirrorHousing.rotation.y = sx * 0.18;
      mirrorHousing.castShadow = true;
      chassisGroup.add(mirrorHousing);

      // Smooth arched black longitudinal roof rails
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.515, 1.312, 0.16),
        new THREE.Vector3(sx * 0.515, 1.375, -0.05),
        new THREE.Vector3(sx * 0.515, 1.386, -0.68),
        new THREE.Vector3(sx * 0.515, 1.372, -1.2),
        new THREE.Vector3(sx * 0.515, 1.302, -1.36),
      ]);
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 36, 0.023, 14, false), trimMat);
      railMesh.castShadow = true;
      chassisGroup.add(railMesh);
    }

    // 4. Curved Laminated Windshield + Cowl + Twin Wipers
    const windshield = new THREE.Mesh(buildCurvedWindshieldGeometry(), glassMat);
    windshield.position.set(0, 0.96, 0.735);
    windshield.rotation.x = -0.71;
    chassisGroup.add(windshield);

    const cowlTrim = new THREE.Mesh(buildRoundedExtrudeBox(1.24, 0.036, 0.11, 0.03, 0.008), trimMat);
    cowlTrim.position.set(0, 0.655, 0.99);
    chassisGroup.add(cowlTrim);

    for (const wx of [-0.26, 0.24]) {
      const wiper = new THREE.Mesh(buildRoundedExtrudeBox(0.45, 0.016, 0.024, 0.006, 0.003), trimMat);
      wiper.position.set(wx, 0.692, 0.96);
      wiper.rotation.y = 0.12;
      chassisGroup.add(wiper);
    }

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.24, 12), trimMat);
    antenna.position.set(0, 1.4, -1.3);
    antenna.rotation.x = -0.55;
    chassisGroup.add(antenna);

    // 5. Rounded Front Fascia: Upper grille + Fiat blue roundel + Lower air intakes + Molded Headlamps
    const upperGrilleBg = new THREE.Mesh(buildRoundedExtrudeBox(0.64, 0.132, 0.038, 0.024, 0.006), trimMat);
    upperGrilleBg.position.set(0, 0.39, 1.716);
    chassisGroup.add(upperGrilleBg);

    for (const sy of [0.355, 0.42]) {
      const slat = new THREE.Mesh(buildRoundedExtrudeBox(0.6, 0.014, 0.032, 0.006, 0.003), trimMat);
      slat.position.set(0, sy, 1.732);
      chassisGroup.add(slat);
    }

    const emblemRing = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.022, 32), chromeMat);
    emblemRing.rotation.x = Math.PI / 2;
    emblemRing.position.set(0, 0.392, 1.744);
    chassisGroup.add(emblemRing);

    const emblemCore = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.025, 32), fiatBlueMat);
    emblemCore.rotation.x = Math.PI / 2;
    emblemCore.position.set(0, 0.392, 1.747);
    chassisGroup.add(emblemCore);

    const lowerCenterIntake = new THREE.Mesh(buildRoundedExtrudeBox(0.54, 0.09, 0.04, 0.022, 0.006), trimMat);
    lowerCenterIntake.position.set(0, 0.172, 1.712);
    chassisGroup.add(lowerCenterIntake);

    for (const sx of [-0.46, 0.46]) {
      const sideIntake = new THREE.Mesh(buildRoundedExtrudeBox(0.24, 0.084, 0.048, 0.024, 0.007), trimMat);
      sideIntake.position.set(sx, 0.172, 1.686);
      sideIntake.rotation.y = -sx * 0.28;
      chassisGroup.add(sideIntake);
    }

    // Smooth rounded trapezoidal Panda 169 headlights (clickable 'lights')
    for (const sx of [-0.49, 0.49]) {
      const lampHousing = new THREE.Mesh(buildRoundedExtrudeBox(0.27, 0.155, 0.072, 0.032, 0.01), chromeMat);
      lampHousing.position.set(sx, 0.405, 1.694);
      lampHousing.rotation.y = -sx * 0.22;
      lampHousing.rotation.x = -0.14;
      lampHousing.userData.partRole = 'lights';
      chassisGroup.add(lampHousing);
      interactiveLights.push(lampHousing);

      const lampCore = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 18), headlightMat);
      lampCore.scale.set(1.0, 0.92, 0.55);
      lampCore.position.set(sx - sx * 0.02, 0.41, 1.714);
      lampCore.userData.partRole = 'lights';
      chassisGroup.add(lampCore);
      interactiveLights.push(lampCore);

      const indicator = new THREE.Mesh(buildRoundedExtrudeBox(0.068, 0.052, 0.046, 0.018, 0.006), indicatorMat);
      indicator.position.set(sx + Math.sign(sx) * 0.092, 0.365, 1.682);
      indicator.rotation.y = -sx * 0.25;
      indicator.userData.partRole = 'lights';
      chassisGroup.add(indicator);
      interactiveLights.push(indicator);

      const lampLens = new THREE.Mesh(buildRoundedExtrudeBox(0.278, 0.162, 0.078, 0.034, 0.012), clearLensMat);
      lampLens.position.set(sx, 0.405, 1.702);
      lampLens.rotation.y = -sx * 0.22;
      lampLens.rotation.x = -0.14;
      lampLens.userData.partRole = 'lights';
      chassisGroup.add(lampLens);
      interactiveLights.push(lampLens);
    }

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.115), plateMat);
    frontPlate.position.set(0, 0.255, 1.734);
    frontPlate.rotation.x = 0.04;
    chassisGroup.add(frontPlate);

    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.115), plateMat);
    rearPlate.rotation.y = Math.PI;
    rearPlate.position.set(0, 0.29, -1.72);
    chassisGroup.add(rearPlate);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 18), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.45, 0.08, -1.68);
    chassisGroup.add(exhaust);

    // Sculpted vertical D-pillar taillights (clickable 'lights')
    for (const sx of [-0.642, 0.642]) {
      const tailMain = new THREE.Mesh(buildRoundedExtrudeBox(0.092, 0.44, 0.095, 0.028, 0.012), taillightMat);
      tailMain.position.set(sx, 0.93, -1.552);
      tailMain.rotation.x = 0.09;
      tailMain.rotation.z = sx * 0.16;
      tailMain.userData.partRole = 'lights';
      chassisGroup.add(tailMain);
      interactiveLights.push(tailMain);

      const tailLower = new THREE.Mesh(buildRoundedExtrudeBox(0.11, 0.06, 0.045, 0.018, 0.007), taillightMat);
      tailLower.position.set(sx * 0.94, 0.23, -1.706);
      tailLower.userData.partRole = 'lights';
      chassisGroup.add(tailLower);
      interactiveLights.push(tailLower);
    }

    const headlightBeam = new THREE.SpotLight('#fef3c7', 2.8, 7.5, Math.PI / 5, 0.65, 1.4);
    headlightBeam.position.set(0, 0.45, 1.72);
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, 0, 5.2);
    chassisGroup.add(beamTarget);
    headlightBeam.target = beamTarget;
    chassisGroup.add(headlightBeam);
    sceneRefs.current.headlightBeam = headlightBeam;

    // ==================== HINGED CURVED HOOD + ENGINE BAY & 12V BATTERY ====================
    const engineBay = new THREE.Group();
    engineBay.position.set(0, 0.42, 1.32);

    // Clickable 1.2L Engine assembly
    const engineBlock = new THREE.Mesh(buildRoundedExtrudeBox(0.5, 0.2, 0.36, 0.04, 0.014), engineBlockMat);
    engineBlock.userData.partRole = 'engine';
    engineBay.add(engineBlock);

    const airFilterBox = new THREE.Mesh(buildRoundedExtrudeBox(0.32, 0.08, 0.24, 0.03, 0.01), trimMat);
    airFilterBox.position.set(0.02, 0.135, -0.02);
    airFilterBox.userData.partRole = 'engine';
    engineBay.add(airFilterBox);

    const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 18), fiatRedMat);
    oilCap.position.set(0.14, 0.15, 0.1);
    oilCap.userData.partRole = 'engine';
    engineBay.add(oilCap);

    const coolantTank = new THREE.Mesh(new THREE.SphereGeometry(0.065, 18, 14), coolantMat);
    coolantTank.scale.set(1.1, 0.85, 0.95);
    coolantTank.position.set(0.38, 0.07, -0.06);
    coolantTank.userData.partRole = 'engine';
    engineBay.add(coolantTank);

    // Clickable 12V Battery assembly (left side of bay)
    const batteryBox = new THREE.Mesh(buildRoundedExtrudeBox(0.22, 0.175, 0.175, 0.024, 0.008), batteryCaseMat);
    batteryBox.position.set(-0.4, 0.04, 0.04);
    batteryBox.userData.partRole = 'battery';
    engineBay.add(batteryBox);

    const batteryTopBand = new THREE.Mesh(buildRoundedExtrudeBox(0.2, 0.022, 0.15, 0.016, 0.004), fiatBlueMat);
    batteryTopBand.position.set(-0.4, 0.132, 0.04);
    batteryTopBand.userData.partRole = 'battery';
    engineBay.add(batteryTopBand);

    const batPosPole = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.034, 16), fiatRedMat);
    batPosPole.position.set(-0.34, 0.148, 0.08);
    batPosPole.userData.partRole = 'battery';
    engineBay.add(batPosPole);

    const batNegPole = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.034, 16), chromeMat);
    batNegPole.position.set(-0.46, 0.148, 0.08);
    batNegPole.userData.partRole = 'battery';
    engineBay.add(batNegPole);
    chassisGroup.add(engineBay);

    // Curved clamshell Hood Panel
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(0, 0.662, 1.015);
    const hoodLid = new THREE.Mesh(buildCurvedHoodGeometry(), bodyPaintMat);
    hoodLid.castShadow = true;
    hoodLid.userData.partRole = 'hood';
    hoodGroup.add(hoodLid);
    chassisGroup.add(hoodGroup);

    // ==================== HINGED REAR HATCH + TOROIDAL GPL TANK ====================
    const gplTrunkGroup = new THREE.Group();
    gplTrunkGroup.position.set(0, 0.36, -1.28);
    const trunkFloor = new THREE.Mesh(buildRoundedExtrudeBox(1.04, 0.04, 0.48, 0.04, 0.01), trimMat);
    gplTrunkGroup.add(trunkFloor);

    // High-segment Toroidal GPL tank (clickable 'gpl')
    const gplTank = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.092, 24, 48), lpgTankMat);
    gplTank.rotation.x = Math.PI / 2;
    gplTank.position.set(0, 0.105, -0.02);
    gplTank.userData.partRole = 'gpl';
    gplTrunkGroup.add(gplTank);

    const gplMultivalve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.072, 22), copperMat);
    gplMultivalve.position.set(0, 0.135, -0.02);
    gplMultivalve.userData.partRole = 'gpl';
    gplTrunkGroup.add(gplMultivalve);

    const gplValveRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 10, 24), chromeMat);
    gplValveRing.rotation.x = Math.PI / 2;
    gplValveRing.position.set(0, 0.165, -0.02);
    gplValveRing.userData.partRole = 'gpl';
    gplTrunkGroup.add(gplValveRing);
    chassisGroup.add(gplTrunkGroup);

    // Rounded-corner Rear Hatch Door + Rear Window + Rear Wiper
    const hatchGroup = new THREE.Group();
    hatchGroup.position.set(0, 1.29, -1.52);
    const hatchFrame = new THREE.Mesh(buildRoundedExtrudeBox(1.16, 0.64, 0.066, 0.05, 0.014), bodyPaintMat);
    hatchFrame.position.set(0, -0.32, -0.06);
    hatchFrame.rotation.x = 0.11;
    hatchFrame.castShadow = true;
    hatchFrame.userData.partRole = 'hatch';
    hatchGroup.add(hatchFrame);

    const rearGlass = new THREE.Mesh(buildRoundedExtrudeBox(1.0, 0.35, 0.032, 0.035, 0.006), glassMat);
    rearGlass.position.set(0, -0.21, -0.092);
    rearGlass.rotation.x = 0.11;
    rearGlass.userData.partRole = 'hatch';
    hatchGroup.add(rearGlass);

    const rearWiper = new THREE.Mesh(buildRoundedExtrudeBox(0.28, 0.016, 0.018, 0.006, 0.003), trimMat);
    rearWiper.position.set(0.08, -0.37, -0.116);
    rearWiper.rotation.z = 0.15;
    hatchGroup.add(rearWiper);
    chassisGroup.add(hatchGroup);

    // ==================== 4 ARTICULATED SMOOTH WHEELS (FLUSH AT Y = 0) ====================
    const wheelY = 0.285;
    const wheelTrackX = 0.67;
    const wheelFrontZ = 1.1;
    const wheelRearZ = -1.12;

    const steerFL = new THREE.Group();
    steerFL.position.set(wheelTrackX, wheelY, wheelFrontZ);
    const wheelFL = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, 1);
    steerFL.add(wheelFL);
    pandaRoot.add(steerFL);

    const steerFR = new THREE.Group();
    steerFR.position.set(-wheelTrackX, wheelY, wheelFrontZ);
    const wheelFR = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, -1);
    steerFR.add(wheelFR);
    pandaRoot.add(steerFR);

    const wheelRL = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, 1);
    wheelRL.position.set(wheelTrackX, wheelY, wheelRearZ);
    pandaRoot.add(wheelRL);

    const wheelRR = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, -1);
    wheelRR.position.set(-wheelTrackX, wheelY, wheelRearZ);
    pandaRoot.add(wheelRR);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== ON-DEMAND + CONTINUOUS MOTION LOOP ====================
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepSimulation(dt: number): boolean {
      const s = stateRef.current;
      let needsNextFrame = false;

      const targetHood = s.hoodOpen ? -0.72 : 0;
      const targetHatch = s.hatchOpen ? -0.96 : 0;
      s.hoodAngle = THREE.MathUtils.damp(s.hoodAngle, targetHood, 9, dt);
      s.hatchAngle = THREE.MathUtils.damp(s.hatchAngle, targetHatch, 8, dt);
      hoodGroup.rotation.x = s.hoodAngle;
      hatchGroup.rotation.x = s.hatchAngle;
      if (
        Math.abs(s.hoodAngle - targetHood) > 0.002 ||
        Math.abs(s.hatchAngle - targetHatch) > 0.002
      ) {
        needsNextFrame = true;
      }

      const targetSteer = s.steerInput * 0.48;
      s.steerAngle = THREE.MathUtils.damp(s.steerAngle, targetSteer, 12, dt);
      steerFL.rotation.y = s.steerAngle;
      steerFR.rotation.y = s.steerAngle;
      if (Math.abs(s.steerAngle - targetSteer) > 0.002) {
        needsNextFrame = true;
      }

      if (Math.abs(s.throttleInput) > 0.01) {
        const speed = s.throttleInput * 2.15;
        const dist = speed * dt;
        const turnRate = (speed / 2.22) * Math.tan(s.steerAngle);
        s.carYaw += turnRate * dt;
        const nextX = s.carX + Math.sin(s.carYaw) * dist;
        const nextZ = s.carZ + Math.cos(s.carYaw) * dist;
        const r = Math.hypot(nextX, nextZ);
        if (r <= 2.3) {
          s.carX = nextX;
          s.carZ = nextZ;
        } else {
          const clampScale = 2.3 / r;
          s.carX = nextX * clampScale;
          s.carZ = nextZ * clampScale;
        }
        s.wheelSpin += dist / wheelY;
        const movedFlag = Math.hypot(s.carX, s.carZ) > 0.15 || Math.abs(s.carYaw) > 0.08;
        setCarOffCenter((prev) => (prev !== movedFlag ? movedFlag : prev));
        needsNextFrame = true;
      }

      const targetPitch = -s.throttleInput * 0.018;
      const targetRoll = s.throttleInput !== 0 ? -s.steerAngle * 0.045 * Math.sign(s.throttleInput) : 0;
      s.pitchAngle = THREE.MathUtils.damp(s.pitchAngle, targetPitch, 9, dt);
      s.rollAngle = THREE.MathUtils.damp(s.rollAngle, targetRoll, 9, dt);
      if (
        Math.abs(s.pitchAngle - targetPitch) > 0.001 ||
        Math.abs(s.rollAngle - targetRoll) > 0.001
      ) {
        needsNextFrame = true;
      }

      pandaRoot.position.set(s.carX, 0, s.carZ);
      pandaRoot.rotation.y = s.carYaw;
      chassisGroup.rotation.x = s.pitchAngle;
      chassisGroup.rotation.z = s.rollAngle;
      wheelFL.rotation.x = s.wheelSpin;
      wheelFR.rotation.x = s.wheelSpin;
      wheelRL.rotation.x = s.wheelSpin;
      wheelRR.rotation.x = s.wheelSpin;

      if (s.camAnimActive) {
        _camGoalPos.copy(s.camTargetPos);
        _camGoalTarget.copy(s.camTargetLook);
        const alpha = 1 - Math.exp(-8 * dt);
        camera.position.lerp(_camGoalPos, alpha);
        controls.target.lerp(_camGoalTarget, alpha);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.015 &&
          controls.target.distanceTo(_camGoalTarget) < 0.015
        ) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          s.camAnimActive = false;
        } else {
          needsNextFrame = true;
        }
      }

      controls.autoRotate = s.autoSpin && !isSoftwareGl && !prefersReducedMotion;
      if (controls.autoRotate) {
        needsNextFrame = true;
      }

      const dampingChanged = controls.update();
      if (dampingChanged && controls.enableDamping) {
        needsNextFrame = true;
      }

      return needsNextFrame;
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame((nowMs) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.06, Math.max(0.001, (nowMs - lastTickMs) / 1000));
        lastTickMs = nowMs;

        const keepGoing = stepSimulation(dt);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (keepGoing || renderDirty) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    sceneRefs.current.requestRender = requestRender;

    const handleControlsStart = () => {
      stateRef.current.camAnimActive = false;
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // ==================== RAYCASTER COMPONENT CLICK & HOVER ====================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    const interactiveMeshes: THREE.Object3D[] = [
      hoodLid,
      hatchFrame,
      rearGlass,
      gplTank,
      gplMultivalve,
      gplValveRing,
      batteryBox,
      batteryTopBand,
      batPosPole,
      batNegPole,
      engineBlock,
      airFilterBox,
      oilCap,
      coolantTank,
      wheelFL,
      wheelFR,
      wheelRL,
      wheelRR,
      ...interactiveLights,
    ];

    const resolveClickableHit = (hits: THREE.Intersection[]): string | null => {
      const s = stateRef.current;
      for (const hit of hits) {
        const role = hit.object.userData.partRole as string | undefined;
        if (!role) continue;
        // Do not select items hidden behind closed hood or closed rear hatch
        if ((role === 'battery' || role === 'engine') && !s.hoodOpen) continue;
        if (role === 'gpl' && !s.hatchOpen) continue;
        return role;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isSoftwareGl || e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, true);
      const role = resolveClickableHit(hits);
      canvas.style.cursor = role ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (moveDist > 6) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, true);
      const role = resolveClickableHit(hits);
      if (!role) {
        setSelectedPart(null);
        return;
      }

      if (role === 'hood') {
        setHoodOpen((prev) => {
          const next = !prev;
          if (!next) {
            setSelectedPart((cur) => (cur === 'battery' || cur === 'engine' ? null : cur));
          }
          return next;
        });
      } else if (role === 'hatch') {
        setHatchOpen((prev) => {
          const next = !prev;
          if (!next) {
            setSelectedPart((cur) => (cur === 'gpl' ? null : cur));
          }
          return next;
        });
      } else if (
        role === 'gpl' ||
        role === 'battery' ||
        role === 'engine' ||
        role === 'wheels' ||
        role === 'lights'
      ) {
        setSelectedPart((prev) => (prev === role ? null : role));
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(260, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const pressedKeys = new Set<string>();
    const syncKeys = () => {
      let throttle = 0;
      let steer = 0;
      if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) throttle += 1;
      if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) throttle -= 1;
      if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) steer += 1;
      if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) steer -= 1;
      stateRef.current.throttleInput = throttle;
      stateRef.current.steerInput = steer;
      requestRender();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        pressedKeys.add(e.code);
        syncKeys();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (pressedKeys.delete(e.code)) {
        syncKeys();
      }
    };
    container.addEventListener('keydown', onKeyDown);
    container.addEventListener('keyup', onKeyUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
    };
    const onContextRestored = () => {
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((en) => en.isIntersecting);
        if (!visible) {
          stateRef.current.throttleInput = 0;
        } else {
          requestRender();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      io.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      container.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('keyup', onKeyUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      currentPlateTex.dispose();
      hubcapTex.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 p-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-bold flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-400" />
            <span>{brand} {model} · Vista 3D</span>
          </div>
          <p className="text-xs text-slate-400">
            WebGL non disponibile su questo dispositivo al momento.
          </p>
        </div>
      </section>
    );
  }

  const activeDetail = selectedPart ? partDetails[selectedPart] : null;
  const ActiveDetailIcon = activeDetail?.icon;

  return (
    <section
      aria-label="Modello 3D interattivo della tua auto"
      className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0c1424] shadow-sm"
    >
      {/* Isolated WebGL canvas container (zero sibling mixing inside ref) */}
      <div
        ref={mountRef}
        tabIndex={0}
        aria-label="Viewport 3D Fiat Panda — clicca su ruote, fari, cofano, batteria, motore, baule o bombola GPL"
        className="w-full h-[380px] sm:h-[440px] lg:h-[480px] focus:outline-none cursor-grab active:cursor-grabbing"
      />

      {/* Top Overlay: Vehicle Title + Toggle Controls */}
      <div className="pointer-events-none absolute top-3.5 left-4 right-4 flex items-start justify-between gap-3 z-10">
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
            {brand} {model.split('-')[0]?.trim() || model}
          </div>
          <div className="text-[11px] text-slate-300/90 tabular-nums flex flex-wrap items-center gap-x-1.5 mt-0.5">
            <span className="font-mono font-semibold text-sky-300">{plate}</span>
            <span aria-hidden="true">·</span>
            <span>{fuelType || 'Benzina / GPL'}</span>
            {lpgTankLiters !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>GPL {lpgTankLiters.toFixed(2).replace('.', ',')} L</span>
              </>
            )}
            {currentKm !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>{currentKm.toLocaleString('it-IT')} km</span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setControlsCollapsed((v) => !v)}
          className="pointer-events-auto min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0f172a]/92 border border-slate-700/80 text-[11px] font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Controlli</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Nascondi</span>
            </>
          )}
        </button>
      </div>

      {/* Selected 3D Component Detail Card */}
      {activeDetail && ActiveDetailIcon && (
        <div className="pointer-events-auto absolute top-14 left-3 right-3 sm:left-auto sm:right-4 sm:w-[300px] z-20 rounded-xl bg-[#0f172a]/95 border border-sky-500/40 p-3 shadow-2xl space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                <ActiveDetailIcon className={`w-4 h-4 ${activeDetail.accentClass}`} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{activeDetail.title}</div>
                <div className="text-[10.5px] text-slate-400 truncate">{activeDetail.subtitle}</div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Chiudi dettagli componente"
              onClick={() => setSelectedPart(null)}
              className="min-w-[28px] min-h-[28px] rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 inline-flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 pt-1 border-t border-slate-800 text-[11px]">
            {activeDetail.rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-2">
                <span className="text-slate-400 shrink-0">{row.label}</span>
                <span className="text-slate-100 font-semibold text-right tabular-nums truncate">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800">
            {selectedPart === 'lights' ? (
              <button
                type="button"
                onClick={() => setLightsOn((v) => !v)}
                className="min-h-[30px] px-2.5 rounded-lg bg-yellow-300 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Lightbulb className="w-3 h-3" />
                <span>{lightsOn ? 'Spegni fari' : 'Accendi fari'}</span>
              </button>
            ) : selectedPart === 'gpl' ? (
              <button
                type="button"
                onClick={() => setHatchOpen((v) => !v)}
                className="min-h-[30px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
              >
                {hatchOpen ? 'Chiudi baule' : 'Apri baule'}
              </button>
            ) : selectedPart === 'battery' || selectedPart === 'engine' ? (
              <button
                type="button"
                onClick={() => setHoodOpen((v) => !v)}
                className="min-h-[30px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
              >
                {hoodOpen ? 'Chiudi cofano' : 'Apri cofano'}
              </button>
            ) : (
              <span className="text-[10.5px] text-slate-400">Tocca un altro componente 3D</span>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedPart(null);
                triggerCameraPreset('threeQuarter');
              }}
              className="min-h-[30px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-semibold"
            >
              Vista 3/4
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      {!controlsCollapsed && (
        <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-10 flex justify-center">
          <div className="w-full max-w-[900px] rounded-xl bg-[#0f172a]/92 border border-slate-700/80 px-2.5 py-2 space-y-2 shadow-xl">
            {/* Row 1: Camera Views + Clickable Component Inspectors */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => {
                  const active = activePreset === pid && !selectedPart;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        setSelectedPart(null);
                        triggerCameraPreset(pid);
                      }}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800/90 text-slate-300 hover:text-white'
                      }`}
                    >
                      {CAMERA_PRESETS[pid].label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setAutoSpin((v) => !v)}
                  title="Rotazione automatica"
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    autoSpin
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Gira</span>
                </button>
              </div>

              {/* Direct Component Inspection Buttons (also clickable directly on the 3D mesh!) */}
              <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(
                  [
                    { id: 'gpl', label: 'Bombola GPL', activeClass: 'bg-teal-400 text-slate-950' },
                    { id: 'battery', label: 'Batteria', activeClass: 'bg-amber-400 text-slate-950' },
                    { id: 'engine', label: 'Motore', activeClass: 'bg-sky-400 text-slate-950' },
                    { id: 'wheels', label: 'Ruote', activeClass: 'bg-violet-400 text-slate-950' },
                    { id: 'lights', label: 'Fari', activeClass: 'bg-yellow-300 text-slate-950' },
                  ] as const
                ).map((item) => {
                  const isActive = selectedPart === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => inspectPart(item.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? item.activeClass
                          : 'bg-slate-800/90 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Paint Color Swatches + Hood/Hatch + Steer/Move Drive Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-0.5" />
                {PAINT_OPTIONS.map((opt) => {
                  const selected = opt.id === paintId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPaint(opt)}
                      title={opt.label}
                      aria-label={`Colore ${opt.label}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform shrink-0 ${
                        selected
                          ? 'border-sky-400 scale-110'
                          : 'border-slate-600 hover:border-slate-400'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setHoodOpen((v) => !v)}
                  className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    hoodOpen
                      ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  {hoodOpen ? 'Chiudi cofano' : 'Cofano'}
                </button>
                <button
                  type="button"
                  onClick={() => setHatchOpen((v) => !v)}
                  className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    hatchOpen
                      ? 'bg-teal-400/20 border border-teal-400/50 text-teal-200'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  {hatchOpen ? 'Chiudi baule' : 'Baule'}
                </button>
                <button
                  type="button"
                  aria-label="Sterza sinistra e avanza"
                  onPointerDown={() => setDriveInput(1, 1)}
                  onPointerUp={() => setDriveInput(0, 0)}
                  onPointerLeave={() => setDriveInput(0, 0)}
                  onPointerCancel={() => setDriveInput(0, 0)}
                  className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-500 active:text-slate-950 text-slate-200 inline-flex items-center justify-center touch-none select-none"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Avanza"
                  onPointerDown={() => setDriveInput(1, 0)}
                  onPointerUp={() => setDriveInput(0, 0)}
                  onPointerLeave={() => setDriveInput(0, 0)}
                  onPointerCancel={() => setDriveInput(0, 0)}
                  className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-500 active:text-slate-950 text-slate-200 inline-flex items-center justify-center touch-none select-none"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Retromarcia"
                  onPointerDown={() => setDriveInput(-1, 0)}
                  onPointerUp={() => setDriveInput(0, 0)}
                  onPointerLeave={() => setDriveInput(0, 0)}
                  onPointerCancel={() => setDriveInput(0, 0)}
                  className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-500 active:text-slate-950 text-slate-200 inline-flex items-center justify-center touch-none select-none"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Sterza destra e avanza"
                  onPointerDown={() => setDriveInput(1, -1)}
                  onPointerUp={() => setDriveInput(0, 0)}
                  onPointerLeave={() => setDriveInput(0, 0)}
                  onPointerCancel={() => setDriveInput(0, 0)}
                  className="min-w-[32px] min-h-[32px] rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-sky-500 active:text-slate-950 text-slate-200 inline-flex items-center justify-center touch-none select-none"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {carOffCenter && (
                  <button
                    type="button"
                    onClick={recenterCar}
                    title="Riporta auto al centro"
                    className="min-h-[32px] px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-sky-300 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
