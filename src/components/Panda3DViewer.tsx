import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BatteryCharging,
  Car,
  ChevronDown,
  ChevronUp,
  Cog,
  Disc,
  Fuel,
  Lightbulb,
  MousePointerClick,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import { CarProfile } from '../types/home';

export type CarInspectPartId = 'gpl' | 'battery' | 'engine' | 'wheels' | 'lights';
type HoverPartId = CarInspectPartId | 'hood' | 'hatch';

export interface Panda3DViewerProps {
  plate: string;
  brand: string;
  model: string;
  fuelType?: string;
  lpgTankLiters?: number;
  currentKm?: number;
  profile?: CarProfile;
  batteryReminderCapacity?: { pct: number; date?: string };
}

type CameraPresetId = 'threeQuarter' | 'front' | 'side' | 'rear';

// Authentic Fiat Panda Mk2 (169 / 2010) "Giallo Ginestra" gloss clearcoat paint
const PANDA_YELLOW_HEX = '#f0be18';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  threeQuarter: { label: 'Vista 3/4', pos: [3.15, 1.56, 3.28], target: [0, 0.62, 0] },
  front: { label: 'Fronte', pos: [0, 0.98, 4.0], target: [0, 0.56, 0.25] },
  side: { label: 'Lato', pos: [4.22, 1.04, 0.0], target: [0, 0.62, 0] },
  rear: { label: 'Retro', pos: [-0.24, 1.18, -3.95], target: [0, 0.62, -0.2] },
};

const PART_CAMERA_VIEWS: Record<
  CarInspectPartId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  gpl: { pos: [0.68, 1.42, -3.05], target: [0, 0.68, -1.25] },
  battery: { pos: [-1.05, 1.52, 2.28], target: [-0.34, 0.62, 1.24] },
  engine: { pos: [0.95, 1.54, 2.38], target: [0.02, 0.62, 1.26] },
  wheels: { pos: [2.18, 0.62, 1.65], target: [0.58, 0.34, 1.1] },
  lights: { pos: [1.52, 0.88, 3.0], target: [0, 0.56, 1.45] },
};

const HOVER_LABELS: Record<HoverPartId, string> = {
  hood: 'Cofano · Clicca per aprire/chiudere',
  hatch: 'Portellone Baule · Clicca per aprire/chiudere',
  engine: 'Motore 1.2 FIRE · Clicca per dettagli',
  battery: 'Batteria 12V · Clicca per dettagli',
  gpl: 'Bombola GPL Toroidale · Clicca per dettagli',
  wheels: 'Ruote & Pneumatici · Clicca per dettagli',
  lights: 'Fari & Luci · Clicca per dettagli',
};

// Reusable math scratch objects (zero per-frame allocations)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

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

/**
 * High-contrast 1024x256 Italian Europlate CanvasTexture ("EA 218 ES").
 */
function createItalianPlateTexture(rawPlate: string, maxAnisotropy: number): THREE.CanvasTexture {
  const clean = (rawPlate || 'EA218ES').replace(/\s+/g, '').toUpperCase();
  const formatted =
    clean.length === 7 ? `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5)}` : clean;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp bright reflective plate face
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle metallic border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 1014, 246);

    // Left EU strip
    ctx.fillStyle = '#0038a8';
    ctx.fillRect(10, 10, 96, 236);

    // 12 yellow EU stars circle
    ctx.fillStyle = '#ffd700';
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      const sx = 58 + Math.cos(a) * 26;
      const sy = 68 + Math.sin(a) * 26;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // White 'I'
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 66px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('I', 58, 178);

    // Right year/province Italian blue strip
    ctx.fillStyle = '#0038a8';
    ctx.fillRect(926, 10, 88, 236);

    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(970, 68, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('10', 970, 70);

    // Main license characters (deep crisp black)
    ctx.fillStyle = '#020617';
    ctx.font = '900 132px "Arial Narrow", "Helvetica Condensed", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatted, 516, 134);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Red/Silver Fiat 2007-2020 circular emblem texture.
 */
function createFiatRedEmblemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(c, c, 126, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(c, c, 108, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, 24, 0, 232);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(0.55, '#991b1b');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 98, 0, Math.PI * 2);
    ctx.fill();

    // Inner silver highlight ring
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c, c, 88, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 58px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIAT', c, c + 4);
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
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
    grad.addColorStop(0.56, 'rgba(2, 6, 23, 0.42)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Realistic Fiat Panda 169 silver 6-twin-spoke wheel cover with red Fiat center cap & steel lug recesses.
 */
function createPandaHubcapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;

    ctx.fillStyle = '#11151c';
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(c - 28, c - 28, 20, c, c, 244);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.58, '#dde4ec');
    grad.addColorStop(0.88, '#c0cad6');
    grad.addColorStop(1, '#9aa6b4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 244, 0, Math.PI * 2);
    ctx.fill();

    // Outer metallic groove
    ctx.strokeStyle = '#8b97a8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(c, c, 228, 0, Math.PI * 2);
    ctx.stroke();

    // 6 sculpted twin vent cutouts showing dark steel wheel behind
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a0);

      for (const s of [-1, 1]) {
        ctx.fillStyle = '#161b23';
        ctx.beginPath();
        ctx.moveTo(s * 16, -98);
        ctx.lineTo(s * 54, -192);
        ctx.quadraticCurveTo(s * 34, -206, s * 14, -202);
        ctx.lineTo(s * 6, -104);
        ctx.closePath();
        ctx.fill();
      }

      // Chrome lug bolt every 90°? Use 4 real Fiat Panda bolts around hub ring
      ctx.restore();
    }

    for (let b = 0; b < 4; b++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((b * Math.PI) / 2 + Math.PI / 4);
      ctx.fillStyle = '#7c8796';
      ctx.beginPath();
      ctx.arc(0, -64, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, -64, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c, c, 48, 0, Math.PI * 2);
    ctx.stroke();

    // Center red Fiat emblem
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(c, c, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(c, c, 29, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px Georgia, serif';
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
    curveSegments: 10,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates closed-hood outer top Y in chassisGroup coordinates for exact seam matching & engine clearance checks.
 */
function evalHoodProfile(u: number, xf: number): { x: number; yTop: number; z: number } {
  const z = THREE.MathUtils.lerp(1.005, 1.64, u);
  const halfW = THREE.MathUtils.lerp(0.585, 0.45, Math.pow(u, 1.08));
  const yBase = 0.668 - 0.118 * u - 0.068 * u * u;
  const crown = 0.022 * (1 - xf * xf) * (1 - 0.3 * u);
  const ribDist = Math.abs(Math.abs(xf) - 0.56);
  const creaseBoost = ribDist < 0.14 ? 0.006 * (1 - ribDist / 0.14) : 0;
  const edgeRoll = Math.pow(Math.abs(xf), 4) * 0.01;
  return {
    x: xf * halfW,
    yTop: yBase + crown + creaseBoost - edgeRoll,
    z,
  };
}

/**
 * Ultra-smooth sculpted Fiat Panda Mk2 (169) lower body shell (82 longitudinal stations x 22 ring vertices).
 * Features authentic Giugiaro horizontal shoulder crease, flared circular wheel arches, tucked sills,
 * sculpted nose & rear valance, and recessed engine/trunk compartments that sit cleanly below hood/hatch.
 */
function buildSmoothPandaLowerBodyGeometry(): THREE.BufferGeometry {
  const wheelArchR = 0.344;
  const wheelCenterY = 0.075;
  const frontWheelZ = 1.12;
  const rearWheelZ = -1.12;

  const rawZ: number[] = [];
  const pushRange = (a: number, b: number, steps: number) => {
    for (let s = 0; s <= steps; s++) {
      rawZ.push(THREE.MathUtils.lerp(a, b, s / steps));
    }
  };
  pushRange(-1.735, -1.685, 5);
  pushRange(-1.675, -1.46, 8);
  pushRange(-1.45, -0.78, 18); // Smooth circular rear arch
  pushRange(-0.76, 0.76, 12); // Side doors / rocker sill
  pushRange(0.78, 1.46, 18); // Smooth circular front arch
  pushRange(1.47, 1.685, 9);
  pushRange(1.695, 1.738, 5);

  const zStations: number[] = [];
  for (const val of rawZ) {
    const rounded = Math.round(val * 1000) / 1000;
    if (zStations.length === 0 || rounded - zStations[zStations.length - 1] >= 0.003) {
      zStations.push(rounded);
    }
  }

  const ringCount = 22;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < zStations.length; i++) {
    const z = zStations[i];

    // Smooth plan-view taper at nose & tail
    let planScale = 1.0;
    if (z > 1.32) {
      const t = (z - 1.32) / (1.738 - 1.32);
      planScale = 1.0 - 0.135 * Math.pow(t, 2.05);
      if (z > 1.692) {
        const capT = (z - 1.692) / (1.738 - 1.692);
        planScale *= 1.0 - 0.36 * capT * capT;
      }
    } else if (z < -1.34) {
      const t = (-1.34 - z) / (1.735 - 1.34);
      planScale = 1.0 - 0.105 * Math.pow(t, 2.05);
      if (z < -1.69) {
        const capT = (-1.69 - z) / (1.735 - 1.69);
        planScale *= 1.0 - 0.34 * capT * capT;
      }
    }

    const dFront = Math.abs(z - frontWheelZ);
    const dRear = Math.abs(z - rearWheelZ);
    const flare =
      (dFront < 0.44 ? 0.02 * (0.5 + 0.5 * Math.cos((dFront / 0.44) * Math.PI)) : 0) +
      (dRear < 0.44 ? 0.02 * (0.5 + 0.5 * Math.cos((dRear / 0.44) * Math.PI)) : 0);

    let yArch = 0.022;
    if (z > 1.44) {
      const t = (z - 1.44) / (1.738 - 1.44);
      yArch = 0.022 + 0.14 * Math.pow(t, 1.75);
    } else if (z < -1.44) {
      const t = (-1.44 - z) / (1.735 - 1.44);
      yArch = 0.022 + 0.15 * Math.pow(t, 1.75);
    }
    if (dFront < wheelArchR) {
      yArch = Math.max(yArch, wheelCenterY + Math.sqrt(wheelArchR * wheelArchR - dFront * dFront));
    }
    if (dRear < wheelArchR) {
      yArch = Math.max(yArch, wheelCenterY + Math.sqrt(wheelArchR * wheelArchR - dRear * dRear));
    }

    let yBelt = 0.67;
    if (z > 0.99) {
      const t = (z - 0.99) / (1.738 - 0.99);
      yBelt = 0.67 - 0.155 * t - 0.088 * t * t;
    } else if (z < -1.42) {
      const t = (-1.42 - z) / (1.735 - 1.42);
      yBelt = 0.67 - 0.045 * t * t;
    }

    if (z > 1.692) {
      const capT = (z - 1.692) / (1.738 - 1.692);
      yArch = THREE.MathUtils.lerp(yArch, 0.275, capT * 0.75);
      yBelt = THREE.MathUtils.lerp(yBelt, 0.37, capT * 0.68);
    } else if (z < -1.69) {
      const capT = (-1.69 - z) / (1.735 - 1.69);
      yArch = THREE.MathUtils.lerp(yArch, 0.295, capT * 0.72);
      yBelt = THREE.MathUtils.lerp(yBelt, 0.45, capT * 0.6);
    }

    const xInner = 0.48 * planScale;
    const xBelt = (0.734 + flare * 0.42) * planScale;
    const xBaseArch = (0.744 + flare) * planScale;

    // 8 smooth curved height samples along flank with subtle Giugiaro shoulder crease near u=0.82
    const sidePtsR: [number, number][] = [];
    const sideSamples = 8;
    for (let s = 0; s < sideSamples; s++) {
      const u = s / (sideSamples - 1);
      const y = THREE.MathUtils.lerp(yArch, yBelt, u);
      const barrel = Math.sin(u * Math.PI) * 0.036 + Math.sin(u * Math.PI * 0.62) * 0.011;
      const shoulderCrease =
        z < 1.56 && z > -1.56 ? Math.exp(-Math.pow((u - 0.82) / 0.11, 2)) * 0.011 : 0;
      const x = THREE.MathUtils.lerp(xBaseArch, xBelt, u * 0.86) + (barrel + shoulderCrease) * planScale;
      sidePtsR.push([x, y]);
    }

    // Recessed deck wells inside engine bay and trunk floor (below chassis floor)
    let xDeckEdge = xBelt - 0.045;
    let yDeck = yBelt - 0.008;
    let yDeckCenter = yBelt + 0.012;
    if (z > 1.0 && z < 1.64) {
      xDeckEdge = 0.53 * planScale;
      yDeck = 0.29;
      yDeckCenter = 0.29;
    } else if (z < -1.04 && z > -1.61) {
      xDeckEdge = 0.56 * planScale;
      yDeck = 0.34;
      yDeckCenter = 0.34;
    } else if (z <= 1.0 && z >= -1.04) {
      xDeckEdge = 0.66 * planScale;
      yDeck = 0.12;
      yDeckCenter = 0.12;
    }

    const yBotInner = Math.min(0.02, yArch - 0.005);

    const ring: [number, number][] = [
      [0, yBotInner],
      [xInner, yBotInner],
      ...sidePtsR, // 8 pts
      [xDeckEdge, yDeck],
      [0, yDeckCenter],
      [-xDeckEdge, yDeck],
      ...sidePtsR
        .slice()
        .reverse()
        .map(([px, py]): [number, number] => [-px, py]), // 8 pts
      [-xInner, yBotInner],
    ];
    if (ring.length !== ringCount) {
      throw new Error('Unexpected lower body ring vertex count');
    }
    for (let j = 0; j < ringCount; j++) {
      positions.push(ring[j][0], ring[j][1], z);
    }
  }

  for (let i = 0; i < zStations.length - 1; i++) {
    const r0 = i * ringCount;
    const r1 = (i + 1) * ringCount;
    for (let j = 0; j < ringCount; j++) {
      const jNext = (j + 1) % ringCount;
      const a = r0 + j;
      const b = r0 + jNext;
      const c = r1 + jNext;
      const d = r1 + j;
      indices.push(a, b, d, b, c, d);
    }
  }

  const rearCenterIdx = positions.length / 3;
  positions.push(0, 0.34, zStations[0] - 0.003);
  for (let j = 0; j < ringCount; j++) {
    const jNext = (j + 1) % ringCount;
    indices.push(rearCenterIdx, jNext, j);
  }

  const lastBase = (zStations.length - 1) * ringCount;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, 0.31, zStations[zStations.length - 1] + 0.003);
  for (let j = 0; j < ringCount; j++) {
    const jNext = (j + 1) % ringCount;
    indices.push(frontCenterIdx, lastBase + j, lastBase + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crowned Fiat Panda 169 roof panel with front/rear curvature and cantrail roll-off.
 */
function buildSmoothPandaRoofGeometry(): THREE.BufferGeometry {
  const zSteps = 22;
  const xSteps = 14;
  const zMin = -1.525;
  const zMax = 0.51;
  const cols = xSteps + 1;
  const rows = zSteps + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const thickness = 0.038;

  for (const isBottom of [false, true]) {
    for (let i = 0; i < rows; i++) {
      const uZ = i / zSteps;
      const z = THREE.MathUtils.lerp(zMin, zMax, uZ);

      let halfW = 0.628;
      if (z > 0.14) {
        const t = (z - 0.14) / (zMax - 0.14);
        halfW -= 0.048 * Math.pow(t, 1.5);
      } else if (z < -1.25) {
        const t = (-1.25 - z) / (-1.25 - zMin);
        halfW -= 0.035 * Math.pow(t, 1.6);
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
 * Curved clamshell Fiat Panda 169 hood centered at hinge (0, 0.668, 1.005).
 */
function buildCurvedHoodGeometry(): THREE.BufferGeometry {
  const zSteps = 14;
  const xSteps = 16;
  const cols = xSteps + 1;
  const rows = zSteps + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const thickness = 0.024;

  for (const isBottom of [false, true]) {
    for (let i = 0; i < rows; i++) {
      const u = i / zSteps;
      for (let j = 0; j < cols; j++) {
        const xf = -1 + (2 * j) / xSteps;
        const p = evalHoodProfile(u, xf);
        positions.push(p.x, p.yTop - 0.668 - (isBottom ? thickness : 0), p.z - 1.005);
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

function buildCurvedWindshieldGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1.22, 0.78, 16, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const uTop = THREE.MathUtils.clamp((y + 0.39) / 0.78, 0, 1);
    const xTaper = x * THREE.MathUtils.lerp(1.06, 0.92, uTop);
    const bowZ =
      0.044 * (1 - (x / 0.62) * (x / 0.62)) + 0.014 * Math.cos(uTop * Math.PI - Math.PI / 2);
    pos.setXYZ(i, xTaper, y, bowZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Iconic Fiat Panda 169 3-bay greenhouse side glass with upswept 3rd-quarter rear sill!
 */
function buildPandaSideGlassGeometry(sideSign: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.26, 0.745); // Upswept rear quarter sill (characteristic of Panda 169!)
  shape.lineTo(-1.02, 0.688);
  shape.lineTo(0.88, 0.688);
  shape.quadraticCurveTo(0.95, 0.688, 0.91, 0.755);
  shape.lineTo(0.49, 1.215);
  shape.quadraticCurveTo(0.44, 1.268, 0.34, 1.275);
  shape.lineTo(-1.21, 1.275);
  shape.quadraticCurveTo(-1.31, 1.275, -1.32, 1.18);
  shape.lineTo(-1.32, 0.79);
  shape.quadraticCurveTo(-1.32, 0.745, -1.26, 0.745);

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
    const t = THREE.MathUtils.clamp((y - 0.688) / (1.275 - 0.688), 0, 1);
    const xBase = THREE.MathUtils.lerp(0.722, 0.598, t);
    pos.setX(i, pos.getX(i) + sideSign * xBase);
  }
  geo.computeVertexNormals();
  return geo;
}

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
 * Adds crisp door, hood, and fuel-door shutline curves along the body shell so body panels read clearly.
 */
function buildBodyShutlinesGeometry(): THREE.BufferGeometry {
  const segs: number[] = [];
  const addPolyline = (pts: [number, number, number][]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push(...pts[i], ...pts[i + 1]);
    }
  };

  for (const sx of [-1, 1] as const) {
    // Front door vertical front edge & sill bottom & B-pillar rear edge
    addPolyline([
      [sx * 0.755, 0.64, 0.88],
      [sx * 0.772, 0.44, 0.88],
      [sx * 0.768, 0.24, 0.82],
      [sx * 0.766, 0.11, 0.74],
      [sx * 0.768, 0.11, -0.14],
      [sx * 0.774, 0.36, -0.14],
      [sx * 0.746, 0.665, -0.14],
    ]);
    // Rear door rear seam curving around rear wheel arch
    addPolyline([
      [sx * 0.746, 0.665, -0.96],
      [sx * 0.776, 0.45, -0.96],
      [sx * 0.774, 0.34, -0.84],
      [sx * 0.764, 0.21, -0.77],
      [sx * 0.764, 0.11, -0.77],
    ]);
  }

  // Fuel filler cap outline on rear right quarter (+X)
  addPolyline([
    [0.756, 0.53, -1.25],
    [0.752, 0.53, -1.39],
    [0.764, 0.42, -1.39],
    [0.768, 0.42, -1.25],
    [0.756, 0.53, -1.25],
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  return geo;
}

function buildDomedHubcapGeometry(
  radius = 0.188,
  bulge = 0.022,
  segs = 48,
  rings = 5
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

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

  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + s, 1 + next);
  }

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
  caliperMat: THREE.Material,
  sideSign: 1 | -1
): THREE.Group {
  const wheel = new THREE.Group();

  const tirePts = [
    new THREE.Vector2(0.185, -0.088),
    new THREE.Vector2(0.215, -0.095),
    new THREE.Vector2(0.248, -0.096),
    new THREE.Vector2(0.273, -0.085),
    new THREE.Vector2(0.285, -0.065),
    new THREE.Vector2(0.287, -0.032),
    new THREE.Vector2(0.287, 0.032),
    new THREE.Vector2(0.285, 0.065),
    new THREE.Vector2(0.273, 0.085),
    new THREE.Vector2(0.248, 0.096),
    new THREE.Vector2(0.215, 0.095),
    new THREE.Vector2(0.185, 0.088),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 48);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  tireMesh.userData.partRole = 'wheels';
  wheel.add(tireMesh);

  // Inner brake disc rotor + steel drum barrel
  const rotorGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.11, 32);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMesh = new THREE.Mesh(rotorGeo, brakeMat);
  rotorMesh.position.x = -sideSign * 0.015;
  rotorMesh.userData.partRole = 'wheels';
  wheel.add(rotorMesh);

  // Subtle caliper visible through vents
  const caliper = new THREE.Mesh(buildRoundedExtrudeBox(0.055, 0.085, 0.06, 0.012, 0.004), caliperMat);
  caliper.position.set(sideSign * 0.035, 0.055, 0.105);
  caliper.userData.partRole = 'wheels';
  wheel.add(caliper);

  // Domed 3D Fiat Panda 6-twin-spoke wheel cover disc
  const capGeo = buildDomedHubcapGeometry(0.188, 0.022, 48, 5);
  capGeo.rotateY(sideSign > 0 ? Math.PI / 2 : -Math.PI / 2);
  const capMesh = new THREE.Mesh(capGeo, hubcapMat);
  capMesh.position.x = sideSign * 0.072;
  capMesh.userData.partRole = 'wheels';
  wheel.add(capMesh);

  const lipGeo = new THREE.TorusGeometry(0.188, 0.01, 14, 48);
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
  const [lightsOn, setLightsOn] = useState(true);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [hatchOpen, setHatchOpen] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  // Controls start COLLAPSED by default as requested
  const [controlsCollapsed, setControlsCollapsed] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('threeQuarter');
  const [selectedPart, setSelectedPart] = useState<CarInspectPartId | null>(null);
  const [hoveredPart, setHoveredPart] = useState<HoverPartId | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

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
    lightsOn: true,
    hoodOpen: false,
    hatchOpen: false,
    autoSpin: false,
    selectedPart: null as CarInspectPartId | null,
    hoveredPart: null as HoverPartId | null,
    hoodAngle: 0,
    hatchAngle: 0,
    camAnimActive: false,
    camTargetPos: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.pos),
    camTargetLook: new THREE.Vector3(...CAMERA_PRESETS.threeQuarter.target),
  });

  stateRef.current.lightsOn = lightsOn;
  stateRef.current.hoodOpen = hoodOpen;
  stateRef.current.hatchOpen = hatchOpen;
  stateRef.current.autoSpin = autoSpin;
  stateRef.current.selectedPart = selectedPart;
  stateRef.current.hoveredPart = hoveredPart;

  const sceneRefs = useRef<{
    requestRender: () => void;
    headlightMat?: THREE.MeshStandardMaterial;
    taillightMat?: THREE.MeshStandardMaterial;
    headlightBeam?: THREE.SpotLight;
    lpgTankMat?: THREE.MeshStandardMaterial;
    copperMat?: THREE.MeshStandardMaterial;
    batteryCaseMat?: THREE.MeshStandardMaterial;
    engineBlockMat?: THREE.MeshStandardMaterial;
    tireMat?: THREE.MeshStandardMaterial;
    hubcapMat?: THREE.MeshStandardMaterial;
    hoodMat?: THREE.MeshPhysicalMaterial;
    hatchMat?: THREE.MeshPhysicalMaterial;
    hotspots?: Partial<Record<HoverPartId, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>>;
    updatePlateTexture?: (nextPlate: string) => void;
  }>({
    requestRender: () => {},
  });

  const focusCameraOnCoords = useCallback(
    (pos: [number, number, number], target: [number, number, number]) => {
      stateRef.current.camTargetPos.set(...pos);
      stateRef.current.camTargetLook.set(...target);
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

  // React state -> live Three.js materials, selection highlights & subtle hotspot rings
  useEffect(() => {
    const refs = sceneRefs.current;
    const isHot = (role: HoverPartId) => selectedPart === role || hoveredPart === role;

    if (refs.headlightMat) {
      refs.headlightMat.emissive.set(isHot('lights') ? '#fde047' : '#fef08a');
      refs.headlightMat.emissiveIntensity = lightsOn
        ? isHot('lights')
          ? 2.6
          : 1.85
        : isHot('lights')
          ? 0.55
          : 0.08;
    }
    if (refs.taillightMat) {
      refs.taillightMat.emissiveIntensity = lightsOn
        ? isHot('lights')
          ? 2.15
          : 1.45
        : isHot('lights')
          ? 0.45
          : 0.08;
    }
    if (refs.headlightBeam) {
      refs.headlightBeam.intensity = lightsOn ? 2.8 : 0;
    }
    if (refs.hoodMat) {
      refs.hoodMat.emissive.set('#fde047');
      refs.hoodMat.emissiveIntensity = hoveredPart === 'hood' ? 0.14 : 0;
    }
    if (refs.hatchMat) {
      refs.hatchMat.emissive.set('#2dd4bf');
      refs.hatchMat.emissiveIntensity = hoveredPart === 'hatch' ? 0.14 : 0;
    }
    if (refs.lpgTankMat) {
      refs.lpgTankMat.emissive.set('#2dd4bf');
      refs.lpgTankMat.emissiveIntensity = isHot('gpl') ? 0.42 : 0;
    }
    if (refs.copperMat) {
      refs.copperMat.emissive.set('#fbbf24');
      refs.copperMat.emissiveIntensity = isHot('gpl') ? 0.28 : 0;
    }
    if (refs.batteryCaseMat) {
      refs.batteryCaseMat.emissive.set('#f59e0b');
      refs.batteryCaseMat.emissiveIntensity = isHot('battery') ? 0.36 : 0;
    }
    if (refs.engineBlockMat) {
      refs.engineBlockMat.emissive.set('#38bdf8');
      refs.engineBlockMat.emissiveIntensity = isHot('engine') ? 0.32 : 0;
    }
    if (refs.tireMat) {
      refs.tireMat.emissive.set('#38bdf8');
      refs.tireMat.emissiveIntensity = isHot('wheels') ? 0.16 : 0;
    }
    if (refs.hubcapMat) {
      refs.hubcapMat.emissive.set('#7dd3fc');
      refs.hubcapMat.emissiveIntensity = isHot('wheels') ? 0.24 : 0;
    }

    if (refs.hotspots) {
      for (const [key, entry] of Object.entries(refs.hotspots) as [
        HoverPartId,
        { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial },
      ][]) {
        const hot = isHot(key);
        let visible = true;
        if (key === 'hood') visible = !hoodOpen;
        if (key === 'hatch') visible = !hatchOpen;
        if (key === 'engine' || key === 'battery') visible = hoodOpen;
        if (key === 'gpl') visible = hatchOpen;
        entry.mesh.visible = visible;
        entry.mat.opacity = hot ? 0.95 : 0.42;
        const sc = hot ? 1.2 : 1.0;
        entry.mesh.scale.setScalar(sc);
      }
    }

    refs.requestRender();
  }, [lightsOn, hoodOpen, hatchOpen, autoSpin, selectedPart, hoveredPart]);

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
    scene.background = new THREE.Color('#0c1424');
    scene.fog = new THREE.FogExp2('#0c1424', 0.05);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.threeQuarter.pos);
    renderer.setSize(width, height, false);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...CAMERA_PRESETS.threeQuarter.target);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 1.5;
    controls.maxDistance = 7.2;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotateSpeed = 1.05;

    const hemiLight = new THREE.HemisphereLight('#dbeafe', '#1e293b', 0.96);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.45);
    keyLight.position.set(4.8, 6.8, 4.4);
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

    const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.95);
    fillLight.position.set(-4.2, 2.8, -4.2);
    scene.add(fillLight);

    // Subtle floor stage
    const floorGeo = new THREE.CircleGeometry(18, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111a2b',
      roughness: 0.74,
      metalness: 0.12,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const padRingGeo = new THREE.RingGeometry(2.36, 2.42, 72);
    padRingGeo.rotateX(-Math.PI / 2);
    const padRingMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.45,
      metalness: 0.35,
      transparent: true,
      opacity: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const padRingMesh = new THREE.Mesh(padRingGeo, padRingMat);
    padRingMesh.position.y = 0.003;
    scene.add(padRingMesh);

    // ==================== FIAT PANDA MK2 (169) GIALLO GINESTRA 3D ====================
    const pandaRoot = new THREE.Group();
    scene.add(pandaRoot);

    const shadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(2.35, 4.18);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadowMesh.position.y = 0.005;
    pandaRoot.add(contactShadowMesh);

    const bodyPaintMat = new THREE.MeshPhysicalMaterial({
      color: PANDA_YELLOW_HEX,
      metalness: 0.06,
      roughness: 0.23,
      clearcoat: 1.0,
      clearcoatRoughness: 0.055,
    });
    const hoodMat = bodyPaintMat.clone();
    sceneRefs.current.hoodMat = hoodMat;
    const hatchMat = bodyPaintMat.clone();
    sceneRefs.current.hatchMat = hatchMat;

    const trimMat = new THREE.MeshStandardMaterial({
      color: '#161a22',
      roughness: 0.74,
      metalness: 0.06,
    });
    const innerLinerMat = new THREE.MeshStandardMaterial({
      color: '#0b0e14',
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: '#191e28',
      roughness: 0.85,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#142230',
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.76,
    });
    const clearLensMat = new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      roughness: 0.04,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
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
      metalness: 0.36,
      roughness: 0.26,
    });
    sceneRefs.current.hubcapMat = hubcapMat;

    const tireMat = new THREE.MeshStandardMaterial({
      color: '#14171d',
      roughness: 0.86,
      metalness: 0.04,
    });
    sceneRefs.current.tireMat = tireMat;

    const brakeMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.65,
      roughness: 0.42,
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      metalness: 0.55,
      roughness: 0.4,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fef08a',
      emissiveIntensity: 1.85,
      roughness: 0.12,
      metalness: 0.25,
    });
    sceneRefs.current.headlightMat = headlightMat;

    const indicatorMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.34,
      roughness: 0.24,
    });

    const taillightMat = new THREE.MeshStandardMaterial({
      color: '#991b1b',
      emissive: '#ef4444',
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.1,
    });
    sceneRefs.current.taillightMat = taillightMat;

    const reverseLensMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#f8fafc',
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.1,
    });

    const fiatRedTex = createFiatRedEmblemTexture(maxAniso);
    const fiatEmblemMat = new THREE.MeshStandardMaterial({
      map: fiatRedTex,
      roughness: 0.22,
      metalness: 0.18,
    });
    const fiatBlueMat = new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      metalness: 0.36,
      roughness: 0.26,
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
      opacity: 0.86,
    });

    const lpgTankMat = new THREE.MeshStandardMaterial({
      color: '#0f766e',
      metalness: 0.48,
      roughness: 0.28,
    });
    sceneRefs.current.lpgTankMat = lpgTankMat;

    const copperMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      metalness: 0.86,
      roughness: 0.25,
    });
    sceneRefs.current.copperMat = copperMat;

    let currentPlateTex = createItalianPlateTexture(plate, maxAniso);
    const plateMat = new THREE.MeshStandardMaterial({
      map: currentPlateTex,
      emissive: '#ffffff',
      emissiveMap: currentPlateTex,
      emissiveIntensity: 0.22,
      roughness: 0.34,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    sceneRefs.current.updatePlateTexture = (nextPlate: string) => {
      const nextTex = createItalianPlateTexture(nextPlate, maxAniso);
      plateMat.map = nextTex;
      plateMat.emissiveMap = nextTex;
      plateMat.needsUpdate = true;
      currentPlateTex.dispose();
      currentPlateTex = nextTex;
      sceneRefs.current.requestRender();
    };

    const chassisGroup = new THREE.Group();
    chassisGroup.position.y = 0.21;
    pandaRoot.add(chassisGroup);

    // 1. Sculpted Fiat Panda 169 Lower Body Shell + Panel Shutlines + Fender Arches
    const lowerBodyMesh = new THREE.Mesh(buildSmoothPandaLowerBodyGeometry(), bodyPaintMat);
    lowerBodyMesh.castShadow = true;
    lowerBodyMesh.receiveShadow = true;
    chassisGroup.add(lowerBodyMesh);

    const shutlines = new THREE.LineSegments(
      buildBodyShutlinesGeometry(),
      new THREE.LineBasicMaterial({ color: '#1f2937', transparent: true, opacity: 0.55 })
    );
    chassisGroup.add(shutlines);

    const archLipGeo = new THREE.TorusGeometry(0.344, 0.015, 12, 36, Math.PI);
    archLipGeo.rotateY(Math.PI / 2);
    const archTubGeo = new THREE.CylinderGeometry(0.338, 0.338, 0.31, 32, 1, true, 0, Math.PI);
    archTubGeo.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1] as const) {
      for (const sz of [1.12, -1.12]) {
        const lip = new THREE.Mesh(archLipGeo, bodyPaintMat);
        lip.position.set(sx * 0.744, 0.075, sz);
        chassisGroup.add(lip);

        const tub = new THREE.Mesh(archTubGeo, innerLinerMat);
        tub.position.set(sx * 0.61, 0.075, sz);
        chassisGroup.add(tub);
      }
    }

    // Smooth Cabin Interior Silhouette
    const interiorGroup = new THREE.Group();
    const dashBoard = new THREE.Mesh(buildRoundedExtrudeBox(1.18, 0.22, 0.34, 0.05, 0.02), cabinMat);
    dashBoard.position.set(0, 0.61, 0.62);
    interiorGroup.add(dashBoard);
    const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 12, 28), trimMat);
    steeringWheel.position.set(0.31, 0.72, 0.43);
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

    // 2. Smooth Subdivided Crowned Roof
    const roofMesh = new THREE.Mesh(buildSmoothPandaRoofGeometry(), bodyPaintMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    chassisGroup.add(roofMesh);

    // 3. Pillars, Signature Upswept Side Glass, Two-Tone Mirrors, Rub Strips & Roof Rails
    const interactiveLights: THREE.Object3D[] = [];
    for (const sx of [-1, 1] as const) {
      const aPillarCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.715, 0.652, 0.98),
        new THREE.Vector3(sx * 0.655, 0.97, 0.725),
        new THREE.Vector3(sx * 0.58, 1.26, 0.48),
      ]);
      const aPillar = new THREE.Mesh(
        new THREE.TubeGeometry(aPillarCurve, 20, 0.036, 14, false),
        bodyPaintMat
      );
      aPillar.castShadow = true;
      chassisGroup.add(aPillar);

      const dPillar = new THREE.Mesh(buildContouredDPillarGeometry(sx), bodyPaintMat);
      dPillar.castShadow = true;
      chassisGroup.add(dPillar);

      const sideGlass = new THREE.Mesh(buildPandaSideGlassGeometry(sx), glassMat);
      chassisGroup.add(sideGlass);

      // Flush matte black B & C pillars
      const bPillar = new THREE.Mesh(buildRoundedExtrudeBox(0.032, 0.615, 0.096, 0.012, 0.005), trimMat);
      bPillar.position.set(sx * 0.665, 0.975, -0.13);
      bPillar.rotation.z = sx * 0.205;
      chassisGroup.add(bPillar);

      const cPillar = new THREE.Mesh(buildRoundedExtrudeBox(0.032, 0.615, 0.092, 0.012, 0.005), trimMat);
      cPillar.position.set(sx * 0.665, 0.975, -0.98);
      cPillar.rotation.z = sx * 0.205;
      chassisGroup.add(cPillar);

      // Black protective door rub strip & rocker molding
      const doorRubStrip = new THREE.Mesh(buildRoundedExtrudeBox(0.034, 0.068, 1.48, 0.02, 0.008), trimMat);
      doorRubStrip.position.set(sx * 0.778, 0.265, -0.02);
      chassisGroup.add(doorRubStrip);

      // Corner bumper rub guards
      const fGuard = new THREE.Mesh(buildRoundedExtrudeBox(0.092, 0.05, 0.31, 0.02, 0.009), trimMat);
      fGuard.position.set(sx * 0.658, 0.315, 1.545);
      fGuard.rotation.y = -sx * 0.44;
      chassisGroup.add(fGuard);

      const rGuard = new THREE.Mesh(buildRoundedExtrudeBox(0.092, 0.05, 0.27, 0.02, 0.009), trimMat);
      rGuard.position.set(sx * 0.662, 0.32, -1.545);
      rGuard.rotation.y = sx * 0.42;
      chassisGroup.add(rGuard);

      // Oval fender clear repeater
      const sideBlinker = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), chromeMat);
      sideBlinker.scale.set(0.35, 0.42, 1.0);
      sideBlinker.position.set(sx * 0.772, 0.515, 0.64);
      chassisGroup.add(sideBlinker);

      // Door handles
      for (const hz of [0.06, -0.78]) {
        const handle = new THREE.Mesh(buildRoundedExtrudeBox(0.034, 0.04, 0.125, 0.015, 0.007), trimMat);
        handle.position.set(sx * 0.772, 0.565, hz);
        chassisGroup.add(handle);
      }

      // 2010 Panda larger aerodynamic wing mirrors (black base + yellow outer cap)
      const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.105, 14), trimMat);
      mirrorStalk.rotation.z = Math.PI / 2;
      mirrorStalk.position.set(sx * 0.772, 0.708, 0.66);
      chassisGroup.add(mirrorStalk);

      const mirrorHousing = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 18), trimMat);
      mirrorHousing.scale.set(0.7, 0.76, 0.52);
      mirrorHousing.position.set(sx * 0.844, 0.728, 0.625);
      mirrorHousing.rotation.y = sx * 0.18;
      mirrorHousing.castShadow = true;
      chassisGroup.add(mirrorHousing);

      const mirrorYellowCap = new THREE.Mesh(new THREE.SphereGeometry(0.091, 20, 14, 0, Math.PI), bodyPaintMat);
      mirrorYellowCap.scale.set(0.68, 0.72, 0.5);
      mirrorYellowCap.position.set(sx * 0.845, 0.73, 0.635);
      mirrorYellowCap.rotation.y = sx * 0.18;
      chassisGroup.add(mirrorYellowCap);

      // Black longitudinal roof rails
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

    // 4. Windshield, Cowl, Twin Wipers & Roof Antenna
    const windshield = new THREE.Mesh(buildCurvedWindshieldGeometry(), glassMat);
    windshield.position.set(0, 0.96, 0.732);
    windshield.rotation.x = -0.71;
    chassisGroup.add(windshield);

    const cowlTrim = new THREE.Mesh(buildRoundedExtrudeBox(1.24, 0.034, 0.1, 0.028, 0.007), trimMat);
    cowlTrim.position.set(0, 0.656, 0.985);
    chassisGroup.add(cowlTrim);

    for (const wx of [-0.26, 0.24]) {
      const wiper = new THREE.Mesh(buildRoundedExtrudeBox(0.45, 0.015, 0.022, 0.006, 0.003), trimMat);
      wiper.position.set(wx, 0.692, 0.955);
      wiper.rotation.y = 0.12;
      chassisGroup.add(wiper);
    }

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.24, 12), trimMat);
    antenna.position.set(0, 1.4, -1.3);
    antenna.rotation.x = -0.55;
    chassisGroup.add(antenna);

    // 5. 2010 Fiat Panda Facelift Front Fascia: Dark Grille, Chrome Bar + Red Fiat Emblem & Lower Intakes
    const upperGrilleBg = new THREE.Mesh(buildRoundedExtrudeBox(0.64, 0.128, 0.036, 0.024, 0.006), trimMat);
    upperGrilleBg.position.set(0, 0.39, 1.716);
    chassisGroup.add(upperGrilleBg);

    // Chrome top slat characteristic of 2007–2012 Panda 169
    const chromeGrilleBar = new THREE.Mesh(buildRoundedExtrudeBox(0.61, 0.016, 0.034, 0.006, 0.003), chromeMat);
    chromeGrilleBar.position.set(0, 0.422, 1.73);
    chassisGroup.add(chromeGrilleBar);

    const lowerSlat = new THREE.Mesh(buildRoundedExtrudeBox(0.58, 0.014, 0.03, 0.006, 0.003), trimMat);
    lowerSlat.position.set(0, 0.358, 1.73);
    chassisGroup.add(lowerSlat);

    // Red/Silver Fiat Roundel Front
    const emblemRing = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.022, 32), chromeMat);
    emblemRing.rotation.x = Math.PI / 2;
    emblemRing.position.set(0, 0.395, 1.744);
    chassisGroup.add(emblemRing);

    const emblemFace = new THREE.Mesh(new THREE.CircleGeometry(0.049, 32), fiatEmblemMat);
    emblemFace.position.set(0, 0.395, 1.756);
    chassisGroup.add(emblemFace);

    const lowerCenterIntake = new THREE.Mesh(buildRoundedExtrudeBox(0.56, 0.09, 0.04, 0.022, 0.006), trimMat);
    lowerCenterIntake.position.set(0, 0.15, 1.714);
    chassisGroup.add(lowerCenterIntake);

    for (const sx of [-0.46, 0.46]) {
      const sideIntake = new THREE.Mesh(buildRoundedExtrudeBox(0.24, 0.082, 0.046, 0.024, 0.007), trimMat);
      sideIntake.position.set(sx, 0.155, 1.688);
      sideIntake.rotation.y = -sx * 0.28;
      chassisGroup.add(sideIntake);
    }

    // 6. Sculpted Multi-Element Trapezoidal Headlights (clickable 'lights')
    for (const sx of [-0.49, 0.49]) {
      const lampHousing = new THREE.Mesh(buildRoundedExtrudeBox(0.275, 0.155, 0.072, 0.032, 0.01), chromeMat);
      lampHousing.position.set(sx, 0.405, 1.692);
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

      const lampLens = new THREE.Mesh(buildRoundedExtrudeBox(0.282, 0.162, 0.078, 0.034, 0.012), clearLensMat);
      lampLens.position.set(sx, 0.405, 1.702);
      lampLens.rotation.y = -sx * 0.22;
      lampLens.rotation.x = -0.14;
      lampLens.userData.partRole = 'lights';
      chassisGroup.add(lampLens);
      interactiveLights.push(lampLens);
    }

    // 7. Crisp Proud 3D Italian License Plates + Black Molded Holder Bezels ("EA 218 ES")
    const plateBezelGeo = buildRoundedExtrudeBox(0.53, 0.136, 0.024, 0.016, 0.005);
    const frontPlateBezel = new THREE.Mesh(plateBezelGeo, trimMat);
    frontPlateBezel.position.set(0, 0.258, 1.744);
    frontPlateBezel.rotation.x = 0.03;
    chassisGroup.add(frontPlateBezel);

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.505, 0.114), plateMat);
    frontPlate.position.set(0, 0.258, 1.758);
    frontPlate.rotation.x = 0.03;
    chassisGroup.add(frontPlate);

    const rearPlateBezel = new THREE.Mesh(plateBezelGeo, trimMat);
    rearPlateBezel.position.set(0, 0.295, -1.738);
    chassisGroup.add(rearPlateBezel);

    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.505, 0.114), plateMat);
    rearPlate.rotation.y = Math.PI;
    rearPlate.position.set(0, 0.295, -1.752);
    chassisGroup.add(rearPlate);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 18), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.45, 0.08, -1.685);
    chassisGroup.add(exhaust);

    // 8. Vertical Multi-Zone D-Pillar Taillights (clickable 'lights')
    for (const sx of [-0.642, 0.642]) {
      const tailMain = new THREE.Mesh(buildRoundedExtrudeBox(0.094, 0.44, 0.094, 0.028, 0.012), taillightMat);
      tailMain.position.set(sx, 0.93, -1.552);
      tailMain.rotation.x = 0.09;
      tailMain.rotation.z = sx * 0.16;
      tailMain.userData.partRole = 'lights';
      chassisGroup.add(tailMain);
      interactiveLights.push(tailMain);

      // Middle clear/amber segment inside vertical taillight column
      const tailRev = new THREE.Mesh(buildRoundedExtrudeBox(0.096, 0.095, 0.098, 0.016, 0.004), reverseLensMat);
      tailRev.position.set(sx * 1.005, 0.87, -1.56);
      tailRev.rotation.x = 0.09;
      tailRev.rotation.z = sx * 0.16;
      tailRev.userData.partRole = 'lights';
      chassisGroup.add(tailRev);
      interactiveLights.push(tailRev);

      const tailLower = new THREE.Mesh(buildRoundedExtrudeBox(0.11, 0.056, 0.044, 0.018, 0.007), taillightMat);
      tailLower.position.set(sx * 0.94, 0.23, -1.714);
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

    // ==================== HINGED CURVED HOOD + TUCKED ENGINE BAY (ZERO CLIPPING) ====================
    // Dark recessed engine bay firewall/pan + components strictly positioned >= 4.8cm below closed hood underside
    const engineBay = new THREE.Group();
    engineBay.position.set(0, 0.315, 1.255);

    const bayTub = new THREE.Mesh(buildRoundedExtrudeBox(0.98, 0.04, 0.48, 0.04, 0.008), innerLinerMat);
    bayTub.position.set(0, -0.02, 0.02);
    engineBay.add(bayTub);

    const radiatorCore = new THREE.Mesh(buildRoundedExtrudeBox(0.68, 0.11, 0.036, 0.014, 0.004), trimMat);
    radiatorCore.position.set(0, 0.055, 0.28);
    engineBay.add(radiatorCore);

    // Clickable 1.2L 8V FIRE Engine assembly (top y in bay <= 0.195 -> chassis y <= 0.51, hood underside >= 0.57)
    const engineBlock = new THREE.Mesh(buildRoundedExtrudeBox(0.46, 0.145, 0.32, 0.036, 0.012), engineBlockMat);
    engineBlock.position.set(0.02, 0.072, 0);
    engineBlock.userData.partRole = 'engine';
    engineBay.add(engineBlock);

    const airFilterBox = new THREE.Mesh(buildRoundedExtrudeBox(0.3, 0.055, 0.21, 0.024, 0.008), trimMat);
    airFilterBox.position.set(0.02, 0.168, -0.02);
    airFilterBox.userData.partRole = 'engine';
    engineBay.add(airFilterBox);

    const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 18), fiatRedMat);
    oilCap.position.set(0.14, 0.185, 0.07);
    oilCap.userData.partRole = 'engine';
    engineBay.add(oilCap);

    const coolantTank = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 14), coolantMat);
    coolantTank.scale.set(1.05, 0.85, 0.92);
    coolantTank.position.set(0.36, 0.09, -0.06);
    coolantTank.userData.partRole = 'engine';
    engineBay.add(coolantTank);

    // Clickable 12V Battery assembly tucked left (top pole chassis y = 0.475 vs hood underside 0.60)
    const batteryBox = new THREE.Mesh(buildRoundedExtrudeBox(0.21, 0.135, 0.16, 0.022, 0.008), batteryCaseMat);
    batteryBox.position.set(-0.35, 0.068, -0.02);
    batteryBox.userData.partRole = 'battery';
    engineBay.add(batteryBox);

    const batteryTopBand = new THREE.Mesh(buildRoundedExtrudeBox(0.19, 0.018, 0.135, 0.014, 0.004), fiatBlueMat);
    batteryTopBand.position.set(-0.35, 0.14, -0.02);
    batteryTopBand.userData.partRole = 'battery';
    engineBay.add(batteryTopBand);

    const batPosPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.026, 16), fiatRedMat);
    batPosPole.position.set(-0.29, 0.155, 0.02);
    batPosPole.userData.partRole = 'battery';
    engineBay.add(batPosPole);

    const batNegPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.026, 16), chromeMat);
    batNegPole.position.set(-0.41, 0.155, 0.02);
    batNegPole.userData.partRole = 'battery';
    engineBay.add(batNegPole);
    chassisGroup.add(engineBay);

    // Hinged Curved Clamshell Hood Panel
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(0, 0.668, 1.005);
    const hoodLid = new THREE.Mesh(buildCurvedHoodGeometry(), hoodMat);
    hoodLid.castShadow = true;
    hoodLid.userData.partRole = 'hood';
    hoodGroup.add(hoodLid);
    chassisGroup.add(hoodGroup);

    // ==================== HINGED REAR HATCH + TOROIDAL GPL TANK ====================
    const gplTrunkGroup = new THREE.Group();
    gplTrunkGroup.position.set(0, 0.34, -1.28);
    const trunkFloor = new THREE.Mesh(buildRoundedExtrudeBox(1.04, 0.04, 0.48, 0.04, 0.01), trimMat);
    gplTrunkGroup.add(trunkFloor);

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

    // Rear Hatch Door + Rear Glass + High Brake Light + Tailgate Handle + Fiat Badge + Rear Wiper
    const hatchGroup = new THREE.Group();
    hatchGroup.position.set(0, 1.29, -1.52);
    const hatchFrame = new THREE.Mesh(buildRoundedExtrudeBox(1.16, 0.64, 0.066, 0.05, 0.014), hatchMat);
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

    const thirdBrakeLight = new THREE.Mesh(buildRoundedExtrudeBox(0.26, 0.022, 0.022, 0.008, 0.003), taillightMat);
    thirdBrakeLight.position.set(0, -0.055, -0.094);
    thirdBrakeLight.rotation.x = 0.11;
    hatchGroup.add(thirdBrakeLight);

    // Tailgate handle bar + Red Fiat Roundel
    const hatchHandle = new THREE.Mesh(buildRoundedExtrudeBox(0.28, 0.036, 0.026, 0.012, 0.004), trimMat);
    hatchHandle.position.set(0, -0.56, -0.106);
    hatchHandle.rotation.x = 0.11;
    hatchHandle.userData.partRole = 'hatch';
    hatchGroup.add(hatchHandle);

    const rearBadgeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 28), chromeMat);
    rearBadgeRing.rotation.x = Math.PI / 2 + 0.11;
    rearBadgeRing.position.set(0, -0.45, -0.104);
    rearBadgeRing.userData.partRole = 'hatch';
    hatchGroup.add(rearBadgeRing);

    const rearBadgeFace = new THREE.Mesh(new THREE.CircleGeometry(0.038, 28), fiatEmblemMat);
    rearBadgeFace.rotation.y = Math.PI;
    rearBadgeFace.rotation.x = -0.11;
    rearBadgeFace.position.set(0, -0.45, -0.114);
    rearBadgeFace.userData.partRole = 'hatch';
    hatchGroup.add(rearBadgeFace);

    const rearWiper = new THREE.Mesh(buildRoundedExtrudeBox(0.28, 0.016, 0.018, 0.006, 0.003), trimMat);
    rearWiper.position.set(0.08, -0.37, -0.116);
    rearWiper.rotation.z = 0.15;
    hatchGroup.add(rearWiper);
    chassisGroup.add(hatchGroup);

    // ==================== 4 SCULPTED WHEELS (FLUSH AT Y = 0) ====================
    const wheelY = 0.285;
    const wheelTrackX = 0.672;
    const wheelFrontZ = 1.12;
    const wheelRearZ = -1.12;

    const wheelFL = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, caliperMat, 1);
    wheelFL.position.set(wheelTrackX, wheelY, wheelFrontZ);
    pandaRoot.add(wheelFL);

    const wheelFR = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, caliperMat, -1);
    wheelFR.position.set(-wheelTrackX, wheelY, wheelFrontZ);
    pandaRoot.add(wheelFR);

    const wheelRL = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, caliperMat, 1);
    wheelRL.position.set(wheelTrackX, wheelY, wheelRearZ);
    pandaRoot.add(wheelRL);

    const wheelRR = buildPandaWheelAssembly(tireMat, hubcapMat, trimMat, brakeMat, caliperMat, -1);
    wheelRR.position.set(-wheelTrackX, wheelY, wheelRearZ);
    pandaRoot.add(wheelRR);

    // ==================== TASTEFUL 3D INTERACTIVE HOTSPOT RINGS ====================
    // Clean non-pulsing metallic-glow rings marking clickable components
    const hotspots: Partial<Record<HoverPartId, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>> = {};
    const hotspotSpecs: Array<{
      id: HoverPartId;
      parent: THREE.Object3D;
      pos: [number, number, number];
      rot: [number, number, number];
      radius: number;
      color: string;
      visibleInit: boolean;
    }> = [
      {
        id: 'hood',
        parent: chassisGroup,
        pos: [0, 0.56, 1.5],
        rot: [Math.PI / 2 - 0.22, 0, 0],
        radius: 0.055,
        color: '#fde047',
        visibleInit: true,
      },
      {
        id: 'lights',
        parent: chassisGroup,
        pos: [0.51, 0.42, 1.755],
        rot: [0, 0.22, 0],
        radius: 0.052,
        color: '#fef08a',
        visibleInit: true,
      },
      {
        id: 'wheels',
        parent: pandaRoot,
        pos: [wheelTrackX + 0.095, wheelY, wheelFrontZ],
        rot: [0, Math.PI / 2, 0],
        radius: 0.068,
        color: '#a78bfa',
        visibleInit: true,
      },
      {
        id: 'hatch',
        parent: chassisGroup,
        pos: [0, 0.72, -1.66],
        rot: [0, 0, 0],
        radius: 0.055,
        color: '#2dd4bf',
        visibleInit: true,
      },
      {
        id: 'engine',
        parent: engineBay,
        pos: [0.04, 0.23, 0.02],
        rot: [Math.PI / 2, 0, 0],
        radius: 0.055,
        color: '#38bdf8',
        visibleInit: false,
      },
      {
        id: 'battery',
        parent: engineBay,
        pos: [-0.35, 0.22, -0.02],
        rot: [Math.PI / 2, 0, 0],
        radius: 0.05,
        color: '#fbbf24',
        visibleInit: false,
      },
      {
        id: 'gpl',
        parent: gplTrunkGroup,
        pos: [0, 0.24, -0.02],
        rot: [Math.PI / 2, 0, 0],
        radius: 0.06,
        color: '#2dd4bf',
        visibleInit: false,
      },
    ];

    for (const spec of hotspotSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(spec.radius * 0.7, spec.radius, 32),
        mat
      );
      mesh.position.set(...spec.pos);
      mesh.rotation.set(...spec.rot);
      mesh.visible = spec.visibleInit;
      mesh.userData.partRole = spec.id;
      spec.parent.add(mesh);
      hotspots[spec.id] = { mesh, mat };
    }
    sceneRefs.current.hotspots = hotspots;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== RENDER LOOP ====================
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
      hatchHandle,
      rearBadgeRing,
      rearBadgeFace,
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
      ...Object.values(hotspots).map((h) => h.mesh),
    ];

    const resolveClickableHit = (hits: THREE.Intersection[]): HoverPartId | null => {
      const s = stateRef.current;
      for (const hit of hits) {
        if (!hit.object.visible) continue;
        const role = hit.object.userData.partRole as HoverPartId | undefined;
        if (!role) continue;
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
      setHoveredPart((prev) => (prev === role ? prev : role));
    };

    const onPointerLeave = () => {
      setHoveredPart(null);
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
      } else {
        setSelectedPart((prev) => (prev === role ? null : role));
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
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
        if (entries.some((en) => en.isIntersecting)) {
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
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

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
      fiatRedTex.dispose();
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
            <span>
              {brand} {model} · Vista 3D
            </span>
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
        aria-label="Viewport 3D Fiat Panda Gialla — clicca su ruote, fari, cofano, batteria, motore, baule o bombola GPL"
        className="w-full h-[380px] sm:h-[440px] lg:h-[480px] focus:outline-none cursor-grab active:cursor-grabbing"
      />

      {/* Top Overlay: Vehicle Title + Toggle Controls */}
      <div className="pointer-events-none absolute top-3.5 left-4 right-4 flex items-start justify-between gap-3 z-10">
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
            {brand} {model.split('-')[0]?.trim() || model}
          </div>
          <div className="text-[11px] text-slate-300/90 tabular-nums flex flex-wrap items-center gap-x-1.5 mt-0.5">
            <span className="font-mono font-semibold text-amber-300">{plate}</span>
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
          className="pointer-events-auto min-h-[36px] px-3 py-1 rounded-xl bg-[#0f172a]/92 border border-slate-700/80 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
              <span>Componenti 3D</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
              <span>Chiudi</span>
            </>
          )}
        </button>
      </div>

      {/* Subtle Hover / Click Hint */}
      {!activeDetail && (
        <div className="pointer-events-none absolute bottom-3 left-3.5 z-10 hidden sm:flex items-center gap-1.5 rounded-lg bg-[#0f172a]/85 border border-slate-700/70 px-2.5 py-1 text-[11px] text-slate-300">
          <MousePointerClick className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <span>
            {hoveredPart
              ? HOVER_LABELS[hoveredPart]
              : 'Clicca sulle parti evidenziate (fari, ruote, cofano, baule)'}
          </span>
        </div>
      )}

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
              <span className="text-[10.5px] text-slate-400">Tocca un altro componente</span>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedPart(null);
                triggerCameraPreset('threeQuarter');
              }}
              className="min-h-[30px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Vista 3/4</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Streamlined Component Selector Dock (closed by default) */}
      {!controlsCollapsed && (
        <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 flex justify-center">
          <div className="w-full max-w-[780px] rounded-xl bg-[#0f172a]/94 border border-slate-700/80 px-2.5 py-2 space-y-2 shadow-xl">
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(
                [
                  { id: 'engine', label: 'Motore', activeClass: 'bg-sky-400 text-slate-950' },
                  { id: 'battery', label: 'Batteria', activeClass: 'bg-amber-400 text-slate-950' },
                  { id: 'gpl', label: 'Bombola GPL', activeClass: 'bg-teal-400 text-slate-950' },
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
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? item.activeClass
                        : 'bg-slate-800/90 text-slate-200 hover:text-white hover:bg-slate-700/80'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
              <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setHoodOpen((v) => {
                      const next = !v;
                      if (!next) {
                        setSelectedPart((cur) =>
                          cur === 'battery' || cur === 'engine' ? null : cur
                        );
                      }
                      return next;
                    });
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    hoodOpen
                      ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  {hoodOpen ? 'Chiudi cofano' : 'Apri cofano'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHatchOpen((v) => {
                      const next = !v;
                      if (!next) {
                        setSelectedPart((cur) => (cur === 'gpl' ? null : cur));
                      }
                      return next;
                    });
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    hatchOpen
                      ? 'bg-teal-400/20 border border-teal-400/50 text-teal-200'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  {hatchOpen ? 'Chiudi baule' : 'Apri baule'}
                </button>
                <button
                  type="button"
                  onClick={() => setLightsOn((v) => !v)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    lightsOn
                      ? 'bg-yellow-300/20 border border-yellow-300/45 text-yellow-200'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white'
                  }`}
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>{lightsOn ? 'Fari accesi' : 'Fari spenti'}</span>
                </button>
              </div>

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
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
