import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ALWAYS_VISIBLE_FURNITURE_IDS,
  findBestFaceForCompositeSpan,
  formatMappaMeasurement,
  getDisplayCompositeEntries,
  getMappaPhysicalOpeningKey,
  MappaClickableFace,
  MappaCompositeSegment,
  MappaCompositeWallGroup,
  MappaFurnitureItem,
  MappaModelState,
  MappaOpening,
  MappaRoomId,
  MappaSelection,
  resolveFurnitureEffectiveLinkedProductId,
} from '../utils/mappaModel';
import { computePadovaSun, getPadovaPresetMinute } from '../utils/padovaSun';
import { buildBoilerVmcCloset } from '../utils/boilerCloset3D';
import {
  applyRipostiglioPanelsAnimation,
  buildRipostiglioManifoldPanels,
  RipostiglioPanelCoverRig,
} from '../utils/ripostiglioManifold3D';
import {
  applyDehumidifierGrilleAnimation,
  buildCorridoioDehumidifierGrille,
} from '../utils/corridoioDehumidifier3D';
import {
  buildCorridoioTreePainting3D,
  buildCorridoioWallControls3D,
} from '../utils/corridoioWallDecor3D';
import {
  applyFreezerDrawerAnimations,
  buildFridgeAndFreezer3D,
} from '../utils/fridgeInterior3D';
import {
  applyInductionDrawerAnimations,
  buildDrawer40OilPotatoes3D,
  buildInductionDrawers3D,
  buildOvenDrawerBakingContents,
  buildOvenUpperPantryContents,
  buildPantryCabinet3D,
  buildUnderSinkDrawers3D,
} from '../utils/kitchenInteriors3D';
import {
  buildDishTowelMesh,
  buildKitchenEastDecor3D,
  buildKitchenWindowBoxes3D,
  populateParetinaDecor3D,
} from '../utils/kitchenDecor3D';
import {
  buildKitchenSouthDrawers3D,
  buildMadiaInterior3D,
  buildPensileCappaInterior3D,
  buildPensileSudInterior3D,
  buildTvLeftAlexa3D,
  buildTvLeftDecor3D,
  buildTvLeftPignaLamp3D,
  buildTvLowboardDrawerContents3D,
  buildTvWallUnitUpperContents3D,
} from '../utils/saloneInteriors3D';

export type MappaCameraPreset =
  | { type: 'maurizio'; nonce: number }
  | { type: 'house'; nonce: number }
  | { type: 'top'; nonce: number }
  | { type: 'door'; nonce: number }
  | { type: 'room'; roomId: MappaRoomId; nonce: number }
  | { type: 'furniture'; furnitureId: string; nonce: number; instant?: boolean }
  | { type: 'wallpaper'; wallpaperId: string; nonce: number; instant?: boolean };

export type MappaTimeOfDay = 'giorno' | 'pomeriggio' | 'sera' | 'notte';

interface MappaCanvas3DProps {
  model: MappaModelState;
  selection: MappaSelection | null;
  onSelect: (sel: MappaSelection | null) => void;
  doorOpenByKey: Record<string, boolean>;
  onToggleDoorKey?: (key: string, defaultOpen?: boolean) => void;
  vetrataOpenByKey: Record<string, boolean>;
  onToggleVetrataKey?: (key: string) => void;
  curtainOpenByKey?: Record<string, boolean>;
  onToggleCurtainKey?: (key: string) => void;
  onOpenPiano?: () => void;
  timeOfDay?: MappaTimeOfDay;
  sunMinute?: number;
  lightsOnByKey?: Record<string, boolean>;
  onToggleLightKey?: (key: string) => void;
  showRoomLabels: boolean;
  showFurniture?: boolean;
  isDark: boolean;
  cameraRequest: MappaCameraPreset | null;
  linkedProductTitles?: Record<string, string>;
  isActive?: boolean;
}

interface ProjectedOverlayItem {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'room' | 'measure' | 'total_span' | 'segment';
  isExact?: boolean;
  isFurnSegment?: boolean;
  segmentKind?: 'wall' | 'opening' | 'furniture';
}

const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();

const formatSimpleLabel = (label: string): string =>
  label
    .replace(/\s*\([^)]*\d[^)]*\)\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

function detectWebGLProfile(isMobileGpu: boolean): {
  isSoftwareGl: boolean;
  isLowEndMobile: boolean;
} {
  if (typeof document === 'undefined') {
    return { isSoftwareGl: false, isLowEndMobile: false };
  }
  let gpu = '';
  let hasContext = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { isSoftwareGl: true, isLowEndMobile: isMobileGpu };
    hasContext = true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return { isSoftwareGl: !hasContext, isLowEndMobile: isMobileGpu };
  }
  const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  if (!isMobileGpu || isSoftwareGl) {
    return { isSoftwareGl, isLowEndMobile: false };
  }
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const lowMemOrCores =
    (typeof nav?.deviceMemory === 'number' && nav.deviceMemory > 0 && nav.deviceMemory <= 4) ||
    (typeof nav?.hardwareConcurrency === 'number' &&
      nav.hardwareConcurrency > 0 &&
      nav.hardwareConcurrency <= 4);
  const olderMobileGpu =
    /Adreno\s*\(TM\)\s*(?:[2345]\d\d|61\d)\b|Mali-(?:4\d\d|T\d+|G31|G51|G52|G57)\b|PowerVR|VideoCore|Vivante/i.test(
      gpu
    );
  return { isSoftwareGl: false, isLowEndMobile: lowMemOrCores || olderMobileGpu };
}

function createWoodParquetTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Muted warm oak-greige / oatmeal-taupe porcelain stoneware matching the bedroom photo
    ctx.fillStyle = isDark ? '#786956' : '#a49179';
    ctx.fillRect(0, 0, size, size);

    let seed = 91827;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const rows = 8;
    const rowH = size / rows; // 128 px = 20 cm in world Z (tileSpanZ = 1.60 m)
    const plankW = size / 2; // 512 px = 120 cm in world X (tileSpanX = 2.40 m)
    const rowOffsets = [164, 588, 326, 772, 92, 504, 248, 696];

    // Desaturated warm taupe-oak palette derived from the uploaded bedroom photo
    const lightPalette: [number, number, number][] = [
      [172, 154, 131],
      [164, 146, 123],
      [178, 161, 138],
      [156, 139, 117],
      [168, 151, 128],
    ];
    const darkPalette: [number, number, number][] = lightPalette.map(([r, g, b]) => [
      Math.round(r * 0.74),
      Math.round(g * 0.74),
      Math.round(b * 0.74),
    ]);
    const palette = isDark ? darkPalette : lightPalette;

    const drawSinglePlank = (
      px: number,
      py: number,
      w: number,
      h: number,
      rgb: [number, number, number],
      plankSeed: number
    ) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, w, h);
      ctx.clip();

      const [br, bg, bb] = rgb;
      const toneGrad = ctx.createLinearGradient(px, py, px + w, py + h);
      toneGrad.addColorStop(0, `rgb(${br + 4},${bg + 3},${bb + 2})`);
      toneGrad.addColorStop(0.55, `rgb(${br},${bg},${bb})`);
      toneGrad.addColorStop(1, `rgb(${br - 5},${bg - 4},${bb - 4})`);
      ctx.fillStyle = toneGrad;
      ctx.fillRect(px, py, w, h);

      // Subtle vertical pillow lighting inside plank bevel
      const crossGrad = ctx.createLinearGradient(px, py, px, py + h);
      crossGrad.addColorStop(0, 'rgba(255,248,236,0.06)');
      crossGrad.addColorStop(0.18, 'rgba(255,248,236,0.0)');
      crossGrad.addColorStop(0.85, 'rgba(40,32,24,0.0)');
      crossGrad.addColorStop(1, 'rgba(40,32,24,0.08)');
      ctx.fillStyle = crossGrad;
      ctx.fillRect(px, py, w, h);

      // Fine longitudinal East-West oak grain fibers
      const grainDark = isDark ? 'rgba(42, 34, 26, 0.14)' : 'rgba(98, 82, 63, 0.11)';
      const grainSoft = isDark ? 'rgba(54, 44, 34, 0.08)' : 'rgba(116, 98, 76, 0.07)';
      const grainLight = isDark ? 'rgba(182, 166, 144, 0.06)' : 'rgba(226, 214, 194, 0.09)';

      for (let g = 0; g < 26; g++) {
        const gy = py + 4 + ((g + 0.5) / 26) * (h - 8) + (rand() - 0.5) * 3;
        const amp = 1.5 + rand() * 4.5;
        const phase = rand() * Math.PI * 2;
        ctx.strokeStyle = g % 4 === 0 ? grainLight : g % 2 === 0 ? grainDark : grainSoft;
        ctx.lineWidth = g % 5 === 0 ? 1.4 : 0.85;
        ctx.beginPath();
        ctx.moveTo(px - 8, gy);
        ctx.bezierCurveTo(
          px + w * 0.33,
          gy + Math.sin(phase) * amp,
          px + w * 0.67,
          gy - Math.cos(phase) * amp,
          px + w + 8,
          gy + (rand() - 0.5) * 2
        );
        ctx.stroke();
      }

      // Elongated soft cathedral oak streak in ~60% of planks
      if (plankSeed % 3 !== 0) {
        const cy = py + h * (0.28 + rand() * 0.44);
        const cx = px + w * (0.25 + rand() * 0.5);
        for (let ring = 1; ring <= 3; ring++) {
          ctx.strokeStyle = isDark ? 'rgba(48, 38, 28, 0.09)' : 'rgba(104, 86, 66, 0.075)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(cx, cy, ring * 48, ring * 6.5, (rand() - 0.5) * 0.03, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Occasional tiny realistic muted oak knots as seen in the foreground of the photo
      const knotCount = (plankSeed % 4 === 1) ? 2 : plankSeed % 2;
      for (let k = 0; k < knotCount; k++) {
        const kx = px + 46 + rand() * (w - 92);
        const ky = py + 18 + rand() * (h - 36);
        const krx = 3.5 + rand() * 3.5;
        const kry = 2.0 + rand() * 1.8;

        ctx.fillStyle = isDark ? 'rgba(46, 36, 26, 0.22)' : 'rgba(92, 74, 54, 0.18)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, krx * 1.7, kry * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isDark ? 'rgba(32, 24, 18, 0.42)' : 'rgba(72, 57, 41, 0.34)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, krx, kry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner crisp chamfer highlight on top & left edge
      ctx.fillStyle = isDark ? 'rgba(205, 190, 168, 0.07)' : 'rgba(232, 222, 204, 0.18)';
      ctx.fillRect(px + 1, py + 1, w - 2, 1);
      ctx.fillRect(px + 1, py + 1, 1, h - 2);

      // Rectified porcelain grout seam (top & end joint)
      const seamColor = isDark ? 'rgba(26, 21, 16, 0.62)' : 'rgba(72, 60, 48, 0.48)';
      ctx.fillStyle = seamColor;
      ctx.fillRect(px, py + h - 2, w, 2);
      ctx.fillRect(px + w - 2, py, 2, h);

      ctx.restore();
    };

    for (let r = 0; r < rows; r++) {
      const py = r * rowH;
      const off = rowOffsets[r];
      // Two 512px planks per row; tile at -size and +0 for seamless horizontal wrap
      for (let col = 0; col < 2; col++) {
        const pal = palette[(r * 3 + col * 2) % palette.length];
        const baseX = off + col * plankW;
        for (const wrapShift of [-size, 0, size]) {
          const sx = baseX + wrapShift;
          if (sx + plankW < 0 || sx > size) continue;
          drawSinglePlank(sx, py, plankW, rowH, pal, r * 7 + col * 3 + 1);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // World-space floor UVs handle exact physical plank scale (2.40 m x 1.60 m)
  tex.repeat.set(1, 1);
  return tex;
}

/**
 * Projects continuous world-space UVs onto a floor BoxGeometry so porcelain oak planks
 * run strictly East–West (+X / -X) with identical 120×20 cm dimensions and seamless
 * alignment across all rooms and doorways.
 */
function applyEastWestFloorUVs(
  geo: THREE.BufferGeometry,
  centerX: number,
  centerY: number,
  centerZ: number
): void {
  const tileSpanX = 2.4; // 2 planks of 120 cm along East-West (X)
  const tileSpanZ = 1.6; // 8 rows of 20 cm along North-South (Z)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const wx = centerX + pos.getX(i);
    const wy = centerY + pos.getY(i);
    const wz = centerZ + pos.getZ(i);
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, wx / tileSpanX, wz / tileSpanZ);
    } else {
      uv.setXY(i, (wx + wz) / tileSpanX, wy / tileSpanZ);
    }
  }
  uv.needsUpdate = true;
}

function createTerraceTileTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#8b8e92' : '#d8dada';
    ctx.fillRect(0, 0, size, size);

    let seed = 5521;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const grid = 4; // 4x4 tiles in 1.80 m => 45 cm cool light-grey outdoor porcelain tiles
    const cell = size / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const delta = Math.round((rand() - 0.5) * 8);
        const baseR = (isDark ? 140 : 217) + delta;
        const baseG = (isDark ? 142 : 219) + delta;
        const baseB = (isDark ? 145 : 220) + delta;
        const px = c * cell;
        const py = r * cell;
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(px, py, cell, cell);

        // Subtle outdoor stoneware micro-speckling
        for (let k = 0; k < 28; k++) {
          const sx = px + rand() * cell;
          const sy = py + rand() * cell;
          ctx.fillStyle =
            rand() > 0.5
              ? isDark
                ? 'rgba(215,218,222,0.08)'
                : 'rgba(255,255,255,0.22)'
              : isDark
                ? 'rgba(54,56,60,0.09)'
                : 'rgba(110,114,118,0.07)';
          ctx.fillRect(sx, sy, 2, 2);
        }

        // Crisp dark-grey outdoor grout lines
        ctx.fillStyle = isDark ? 'rgba(42,45,49,0.72)' : 'rgba(92,96,102,0.62)';
        ctx.fillRect(px, py + cell - 2, cell, 2);
        ctx.fillRect(px + cell - 2, py, 2, cell);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

function applyTerraceTileUVs(
  geo: THREE.BufferGeometry,
  centerX: number,
  centerY: number,
  centerZ: number
): void {
  const tileSpan = 1.8; // 4 x 45cm square outdoor porcelain tiles per repeat
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const wx = centerX + pos.getX(i);
    const wy = centerY + pos.getY(i);
    const wz = centerZ + pos.getZ(i);
    if (Math.abs(norm.getY(i)) > 0.5) {
      uv.setXY(i, wx / tileSpan, wz / tileSpan);
    } else {
      uv.setXY(i, (wx + wz) / tileSpan, wy / tileSpan);
    }
  }
  uv.needsUpdate = true;
}

function createBathTileTexture(isDark: boolean): THREE.CanvasTexture {
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#706e6a' : '#cfccc6';
    ctx.fillRect(0, 0, width, height);

    const tileW = width / 2; // 2x2 tall portrait slabs (~60x117cm each: 1.20m x ~2.34m repeat)
    const tileH = height / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = c * tileW;
        const ty = r * tileH;
        const shade = ((r * 3 + c * 5) % 4) - 1.5;
        const grad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + tileH);
        if (isDark) {
          grad.addColorStop(0, `rgb(${112 + shade}, ${110 + shade}, ${106 + shade})`);
          grad.addColorStop(0.55, `rgb(${107 + shade}, ${105 + shade}, ${101 + shade})`);
          grad.addColorStop(1, `rgb(${103 + shade}, ${101 + shade}, ${97 + shade})`);
        } else {
          grad.addColorStop(0, `rgb(${210 + shade}, ${207 + shade}, ${201 + shade})`);
          grad.addColorStop(0.55, `rgb(${204 + shade}, ${201 + shade}, ${195 + shade})`);
          grad.addColorStop(1, `rgb(${199 + shade}, ${196 + shade}, ${190 + shade})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(tx, ty, tileW, tileH);

        // Subtle stone/concrete mineral clouding inside each slab
        for (let i = 0; i < 28; i++) {
          const sx = tx + ((i * 79 + c * 43 + r * 29) % tileW);
          const sy = ty + ((i * 113 + r * 67 + c * 17) % tileH);
          const sr = 20 + ((i * 19 + c * 11) % 38);
          ctx.fillStyle =
            i % 2 === 0
              ? isDark
                ? 'rgba(255,255,255,0.025)'
                : 'rgba(255,255,255,0.075)'
              : isDark
                ? 'rgba(0,0,0,0.035)'
                : 'rgba(100,96,90,0.045)';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fine rectified grout joints
    ctx.strokeStyle = isDark ? '#54524e' : '#b2aea7';
    ctx.lineWidth = 1.8;
    for (let k = 0; k <= 2; k++) {
      const px = k === 0 ? 1 : k === 2 ? width - 1 : tileW;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();

      const py = k === 0 ? 1 : k === 2 ? height - 1 : tileH;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, 1);
  return tex;
}

function createMainBathMarbleTexture(isDark: boolean): THREE.CanvasTexture {
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#4a4f55' : '#71767d';
    ctx.fillRect(0, 0, width, height);

    let seed = 3197;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const tileW = width / 2; // 2x2 tall portrait slabs (~60x117cm each: 1.20m x ~2.34m repeat)
    const tileH = height / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = c * tileW;
        const ty = r * tileH;
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx, ty, tileW, tileH);
        ctx.clip();

        const shade = ((r * 3 + c * 5) % 4) - 1.5;
        const baseL = isDark ? 72 + shade * 2 : 112 + shade * 2;
        const grad = ctx.createLinearGradient(tx, ty, tx + tileW, ty + tileH);
        grad.addColorStop(0, `rgb(${baseL + 5}, ${baseL + 7}, ${baseL + 10})`);
        grad.addColorStop(0.5, `rgb(${baseL}, ${baseL + 2}, ${baseL + 5})`);
        grad.addColorStop(1, `rgb(${baseL - 7}, ${baseL - 5}, ${baseL - 2})`);
        ctx.fillStyle = grad;
        ctx.fillRect(tx, ty, tileW, tileH);

        // Mottled slate & quartz mineral clouds inside marble slab
        for (let i = 0; i < 36; i++) {
          const sx = tx + rand() * tileW;
          const sy = ty + rand() * tileH;
          const sr = 20 + rand() * 52;
          const cloud = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
          const bright = rand() > 0.45;
          cloud.addColorStop(
            0,
            bright
              ? isDark
                ? 'rgba(180, 188, 196, 0.10)'
                : 'rgba(226, 232, 240, 0.16)'
              : isDark
                ? 'rgba(30, 34, 38, 0.15)'
                : 'rgba(55, 60, 68, 0.14)'
          );
          cloud.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cloud;
          ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        }

        // Crisp white & dark charcoal diagonal marble veins
        for (let v = 0; v < 9; v++) {
          const isWhiteVein = v % 3 !== 0;
          ctx.strokeStyle = isWhiteVein
            ? isDark
              ? `rgba(226, 232, 240, ${0.18 + rand() * 0.18})`
              : `rgba(248, 250, 252, ${0.28 + rand() * 0.24})`
            : isDark
              ? 'rgba(28, 32, 36, 0.24)'
              : 'rgba(52, 58, 66, 0.18)';
          ctx.lineWidth = isWhiteVein ? 0.9 + rand() * 1.4 : 1.2 + rand() * 1.6;
          ctx.beginPath();
          let vx = tx + (v % 2 === 0 ? -10 : rand() * tileW * 0.6);
          let vy = ty + rand() * tileH;
          ctx.moveTo(vx, vy);
          const steps = 7;
          for (let s = 1; s <= steps; s++) {
            vx += (tileW / steps) * (0.75 + rand() * 0.5);
            vy += (rand() - 0.44) * 78;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    // Fine dark-grey rectified grout joints
    ctx.strokeStyle = isDark ? '#32363b' : '#52575e';
    ctx.lineWidth = 1.8;
    for (let k = 0; k <= 2; k++) {
      const px = k === 0 ? 1 : k === 2 ? width - 1 : tileW;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();

      const py = k === 0 ? 1 : k === 2 ? height - 1 : tileH;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, 1);
  return tex;
}

function setPlanarTileUVs(
  geo: THREE.PlaneGeometry,
  uOffset: number,
  vOffset: number,
  wM: number,
  hM: number,
  tileRepeatUM: number,
  tileRepeatVM: number = tileRepeatUM
): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (uOffset + u * wM) / tileRepeatUM, (vOffset + v * hM) / tileRepeatVM);
  }
  uv.needsUpdate = true;
}

function createBotanicalWallpaperTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich deep burgundy / oxblood plaster background
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#2c0e11');
    bgGrad.addColorStop(0.45, '#411519');
    bgGrad.addColorStop(0.75, '#4d1a1d');
    bgGrad.addColorStop(1, '#260b0e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Deterministic pseudo-random patina & mottled fresco depth
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 140; i++) {
      const rx = rand() * w;
      const ry = rand() * h;
      const rad = 35 + rand() * 110;
      const g = ctx.createRadialGradient(rx, ry, 4, rx, ry, rad);
      const isWarm = rand() > 0.48;
      g.addColorStop(0, isWarm ? 'rgba(98, 34, 34, 0.16)' : 'rgba(18, 5, 8, 0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }

    // Subtle linen vertical micro-grain
    ctx.strokeStyle = 'rgba(255, 225, 210, 0.025)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    const drawLeaf = (
      lx: number,
      ly: number,
      angle: number,
      len: number,
      wid: number,
      fill: string
    ) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.fill();
      ctx.restore();
    };

    const drawBranchCluster = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      ctrlX: number,
      ctrlY: number,
      leafCount: number,
      leafScale: number,
      stemColor: string,
      leafColors: string[]
    ) => {
      ctx.strokeStyle = stemColor;
      ctx.lineWidth = Math.max(1.2, 2.6 * leafScale);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(ctrlX, ctrlY, ex, ey);
      ctx.stroke();

      for (let i = 1; i <= leafCount; i++) {
        const t = i / (leafCount + 1);
        const it = 1 - t;
        const bx = it * it * sx + 2 * it * t * ctrlX + t * t * ex;
        const by = it * it * sy + 2 * it * t * ctrlY + t * t * ey;
        const twigAngle = Math.atan2(ey - sy, ex - sx) + (rand() - 0.5) * 0.9;
        const fanCount = 4 + Math.floor(rand() * 5);
        for (let k = 0; k < fanCount; k++) {
          const ang = twigAngle + (k - fanCount / 2) * 0.24 + (rand() - 0.5) * 0.16;
          const lLen = (24 + rand() * 34) * leafScale;
          const lWid = (4.2 + rand() * 3.6) * leafScale;
          const col = leafColors[Math.floor(rand() * leafColors.length)];
          drawLeaf(bx, by, ang, lLen, lWid, col);
        }
      }
    };

    // Background misted botanical silhouettes
    const backCols = ['rgba(145, 136, 118, 0.34)', 'rgba(116, 108, 94, 0.28)'];
    drawBranchCluster(80, 0, 290, 340, 140, 170, 9, 0.85, 'rgba(118, 104, 88, 0.35)', backCols);
    drawBranchCluster(960, 0, 740, 390, 880, 160, 10, 0.9, 'rgba(118, 104, 88, 0.35)', backCols);
    drawBranchCluster(420, 0, 240, 290, 350, 140, 7, 0.78, 'rgba(118, 104, 88, 0.30)', backCols);

    // Hero foreground ivory/parchment/sage bamboo cascades (right & center-top like the photo)
    const heroCols = [
      'rgba(216, 206, 184, 0.86)',
      'rgba(186, 177, 154, 0.78)',
      'rgba(150, 144, 125, 0.72)',
    ];
    drawBranchCluster(690, 0, 440, 470, 620, 240, 14, 1.05, 'rgba(176, 164, 142, 0.7)', heroCols);
    drawBranchCluster(580, 0, 330, 390, 500, 180, 11, 0.92, 'rgba(165, 152, 132, 0.65)', heroCols);
    drawBranchCluster(990, 40, 690, 440, 840, 210, 12, 1.0, 'rgba(176, 164, 142, 0.65)', heroCols);
    drawBranchCluster(210, 0, 340, 360, 240, 180, 8, 0.82, 'rgba(152, 140, 120, 0.55)', heroCols);

    // Subtle coral/terracotta botanical accents (matching the tiny warm petals in the photo)
    const coralCols = ['rgba(186, 104, 92, 0.75)', 'rgba(158, 82, 72, 0.68)'];
    for (let i = 0; i < 16; i++) {
      const cx = 300 + rand() * 520;
      const cy = 220 + rand() * 340;
      drawLeaf(cx, cy, rand() * Math.PI * 2, 12 + rand() * 14, 3.2 + rand() * 2, coralCols[i % 2]);
    }

    // Stylized flying ivory birds in upper-right clearing (matching the photo)
    const drawBird = (bx: number, by: number, scale: number, tilt: number) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(226, 218, 198, 0.88)';
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.quadraticCurveTo(-6, -2, 0, 2);
      ctx.quadraticCurveTo(10, -14, 24, -18);
      ctx.quadraticCurveTo(12, -2, 4, 6);
      ctx.quadraticCurveTo(-8, 4, -18, -8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-2, 1);
      ctx.quadraticCurveTo(8, 12, 14, 20);
      ctx.quadraticCurveTo(2, 12, -4, 4);
      ctx.fill();
      ctx.restore();
    };
    drawBird(730, 128, 1.15, -0.15);
    drawBird(702, 178, 0.85, 0.12);
    drawBird(765, 182, 0.92, -0.22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createUpholsteryTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d6cfc5';
    ctx.fillRect(0, 0, size, size);
    let seed = 1091;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const v = Math.round((rand() - 0.5) * 18);
        ctx.fillStyle = `rgb(${214 + v},${207 + v},${197 + v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.fillStyle = 'rgba(130, 120, 108, 0.08)';
    for (let x = 0; x < size; x += 4) {
      ctx.fillRect(x, 0, 1, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
    g.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNarwalFrontTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep smoked frosted-glass vertical sheen
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1e222b');
    grad.addColorStop(0.28, '#262b36');
    grad.addColorStop(0.7, '#1b1e26');
    grad.addColorStop(1, '#12151b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle frosted micro-texture
    let seed = 7331;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const d = Math.round((rand() - 0.5) * 10);
        ctx.fillStyle = `rgba(${180 + d},${190 + d},${210 + d},0.03)`;
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Subtle upper lid reveal line & metallic accent strip
    ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
    ctx.fillRect(10, Math.round(h * 0.22), w - 20, 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(10, Math.round(h * 0.22) + 2, w - 20, 1);

    // Vertical smoked glass division cue between clean/dirty tanks behind frosted panel
    ctx.fillStyle = 'rgba(15, 18, 24, 0.32)';
    ctx.fillRect(w / 2 - 1, Math.round(h * 0.25), 2, Math.round(h * 0.65));

    // Minimalist brushed silver NARWAL wordmark
    ctx.fillStyle = 'rgba(203, 213, 225, 0.56)';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N A R W A L', w / 2, Math.round(h * 0.36));

    // Subtle soft edge frame highlight
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedRectShape(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  r: number
): THREE.Shape {
  const rad = Math.max(0.002, Math.min(r, (xMax - xMin) / 2 - 0.001, (yMax - yMin) / 2 - 0.001));
  const s = new THREE.Shape();
  s.moveTo(xMin + rad, yMin);
  s.lineTo(xMax - rad, yMin);
  s.quadraticCurveTo(xMax, yMin, xMax, yMin + rad);
  s.lineTo(xMax, yMax - rad);
  s.quadraticCurveTo(xMax, yMax, xMax - rad, yMax);
  s.lineTo(xMin + rad, yMax);
  s.quadraticCurveTo(xMin, yMax, xMin, yMax - rad);
  s.lineTo(xMin, yMin + rad);
  s.quadraticCurveTo(xMin, yMin, xMin + rad, yMin);
  s.closePath();
  return s;
}

function disposeObjectSubtree(
  root: THREE.Object3D,
  protectedTextures?: ReadonlySet<THREE.Texture>
): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m && materials.add(m));
    } else if (mat) {
      materials.add(mat);
    }
  });

  materials.forEach((m) => {
    const std = m as THREE.MeshStandardMaterial;
    const maps = [
      std.map,
      std.normalMap,
      std.roughnessMap,
      std.metalnessMap,
      std.emissiveMap,
      std.aoMap,
      std.bumpMap,
      std.alphaMap,
      std.lightMap,
    ];
    for (const tex of maps) {
      if (tex && !protectedTextures?.has(tex)) textures.add(tex);
    }
    m.dispose();
  });
  textures.forEach((t) => t.dispose());
  geometries.forEach((g) => g.dispose());
}

export function MappaCanvas3D({
  model,
  selection,
  onSelect,
  doorOpenByKey,
  onToggleDoorKey,
  vetrataOpenByKey,
  onToggleVetrataKey,
  curtainOpenByKey = {},
  onToggleCurtainKey,
  onOpenPiano,
  timeOfDay = 'giorno',
  sunMinute,
  lightsOnByKey = {},
  onToggleLightKey,
  showRoomLabels,
  showFurniture = false,
  isDark,
  cameraRequest,
  linkedProductTitles,
  isActive = true,
}: MappaCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [overlays, setOverlays] = useState<ProjectedOverlayItem[]>([]);

  // Live refs so scene listeners never tear down WebGL context
  const modelRef = useRef(model);
  modelRef.current = model;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const doorOpenByKeyRef = useRef(doorOpenByKey);
  doorOpenByKeyRef.current = doorOpenByKey;
  const onToggleDoorKeyRef = useRef(onToggleDoorKey);
  onToggleDoorKeyRef.current = onToggleDoorKey;
  const vetrataOpenByKeyRef = useRef(vetrataOpenByKey);
  vetrataOpenByKeyRef.current = vetrataOpenByKey;
  const onToggleVetrataKeyRef = useRef(onToggleVetrataKey);
  onToggleVetrataKeyRef.current = onToggleVetrataKey;
  const curtainOpenByKeyRef = useRef(curtainOpenByKey);
  curtainOpenByKeyRef.current = curtainOpenByKey;
  const onToggleCurtainKeyRef = useRef(onToggleCurtainKey);
  onToggleCurtainKeyRef.current = onToggleCurtainKey;
  const onOpenPianoRef = useRef(onOpenPiano);
  onOpenPianoRef.current = onOpenPiano;
  const timeOfDayRef = useRef<MappaTimeOfDay>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const sunMinuteRef = useRef<number | undefined>(sunMinute);
  sunMinuteRef.current = sunMinute;
  const lightsOnByKeyRef = useRef<Record<string, boolean>>(lightsOnByKey);
  lightsOnByKeyRef.current = lightsOnByKey;
  const onToggleLightKeyRef = useRef(onToggleLightKey);
  onToggleLightKeyRef.current = onToggleLightKey;
  const showLabelsRef = useRef(showRoomLabels);
  showLabelsRef.current = showRoomLabels;
  const showFurnitureRef = useRef(showFurniture);
  showFurnitureRef.current = showFurniture;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const linkedProductTitlesRef = useRef<Record<string, string>>(linkedProductTitles || {});
  linkedProductTitlesRef.current = linkedProductTitles || {};
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  const didInitialBuildRef = useRef(false);

  // Imperative handles exposed to reactive effects
  const sceneHandlesRef = useRef<{
    rebuildGeometry: () => void;
    warmUpFurniture: () => void;
    syncSelectionVisuals: () => void;
    syncFurnitureVisibility: () => void;
    syncTheme: () => void;
    syncLighting: () => void;
    applyCameraTarget: (pos: THREE.Vector3, target: THREE.Vector3, instant?: boolean) => void;
    handleResize: () => void;
    triggerAnimationStep: () => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobileGpu =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const { isSoftwareGl, isLowEndMobile } = detectWebGLProfile(isMobileGpu);
    const isLowCostGlass = isSoftwareGl || isMobileGpu;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLowEndMobile,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    const maxDpr = isSoftwareGl ? 1 : isLowEndMobile ? 1 : isMobileGpu ? 1.15 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = isLowEndMobile
      ? THREE.BasicShadowMap
      : isMobileGpu
        ? THREE.PCFShadowMap
        : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const readViewportSize = () => {
      const rect = container.getBoundingClientRect();
      return {
        w: Math.max(1, Math.round(rect.width || container.clientWidth)),
        h: Math.max(1, Math.round(rect.height || container.clientHeight)),
      };
    };
    const { w: width, h: height } = readViewportSize();
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    // Start centered nicely on Camera Maurizio + surrounding home
    camera.position.set(1.8, 5.4, 7.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = isLowEndMobile ? 0.14 : isMobileGpu ? 0.1 : 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(1.8, 0.9, 1.5);
    controls.update();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x78716c, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    keyLight.position.set(7.5, 13.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    const shadowSize = isLowEndMobile ? 512 : isMobileGpu ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    const shadowBound = 13;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.45);
    rimLight.position.set(-8, 7, -9);
    scene.add(rimLight);

    // Procedural Sky Dome + Visible Sun & Moon for Padova solar simulation
    const sunOrbitCenter = new THREE.Vector3(1.8, 0.5, 2.0);
    keyLight.target.position.copy(sunOrbitCenter);
    keyLight.target.updateMatrixWorld();

    const skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x93c5fd) },
      uHorizonColor: { value: new THREE.Color(0xf1f5f9) },
      uSunGlowColor: { value: new THREE.Color(0xfff3c4) },
      uSunDir: { value: new THREE.Vector3(1, 0.45, 0.25).normalize() },
      uSunGlowStrength: { value: 0.75 },
      uSunsetBand: { value: 0.25 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunGlowColor;
        uniform vec3 uSunDir;
        uniform float uSunGlowStrength;
        uniform float uSunsetBand;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.56));
          vec3 flatDir = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z) + vec3(1e-5, 0.0, 0.0));
          vec3 flatSun = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.0), uSunDir.z) + vec3(1e-5, 0.0, 0.0));
          float align = max(dot(dir, uSunDir), 0.0);
          float azAlign = max(dot(flatDir, flatSun), 0.0);
          float horizonBand = pow(1.0 - h, 2.7);
          float directGlow = pow(align, 10.0) * 0.62;
          float horizonGlow = pow(azAlign, 2.6) * horizonBand * (0.42 + 0.92 * uSunsetBand);
          float glow = clamp((directGlow + horizonGlow) * uSunGlowStrength, 0.0, 0.94);
          sky = mix(sky, uSunGlowColor, glow);
          if (dir.y < 0.0) {
            sky = mix(uHorizonColor, uZenithColor * 0.58, clamp(-dir.y * 2.4, 0.0, 0.6));
          }
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(72, 32, 20), skyMat);
    skyDome.position.copy(sunOrbitCenter);
    skyDome.renderOrder = -10;
    scene.add(skyDome);

    const createCelestialDiscTexture = (kind: 'sun' | 'moon'): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(64, 64, kind === 'sun' ? 10 : 12, 64, 64, 64);
        if (kind === 'sun') {
          g.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
          g.addColorStop(0.22, 'rgba(255, 242, 184, 0.95)');
          g.addColorStop(0.45, 'rgba(255, 198, 105, 0.42)');
          g.addColorStop(1.0, 'rgba(255, 160, 70, 0.0)');
        } else {
          g.addColorStop(0.0, 'rgba(241, 245, 249, 0.98)');
          g.addColorStop(0.28, 'rgba(203, 213, 225, 0.9)');
          g.addColorStop(0.46, 'rgba(148, 163, 216, 0.25)');
          g.addColorStop(1.0, 'rgba(99, 122, 185, 0.0)');
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const sunSpriteMat = new THREE.SpriteMaterial({
      map: createCelestialDiscTexture('sun'),
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const sunSprite = new THREE.Sprite(sunSpriteMat);
    sunSprite.scale.set(16, 16, 1);
    sunSprite.renderOrder = -5;
    scene.add(sunSprite);

    const moonSpriteMat = new THREE.SpriteMaterial({
      map: createCelestialDiscTexture('moon'),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const moonSprite = new THREE.Sprite(moonSpriteMat);
    moonSprite.scale.set(9, 9, 1);
    moonSprite.renderOrder = -5;
    scene.add(moonSprite);

    // Subtle ground ring + cardinal hint ticks (N/E/S/O) outside apartment footprint
    const groundGroup = new THREE.Group();
    scene.add(groundGroup);

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.94,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, -0.008, 4);
    groundMesh.receiveShadow = true;
    groundGroup.add(groundMesh);

    let gridHelper: THREE.GridHelper = new THREE.GridHelper(36, 36, 0xcbd5e1, 0xe2e8f0);
    gridHelper.position.set(0, -0.005, 5);
    groundGroup.add(gridHelper);

    const rawMaxAniso = renderer.capabilities.getMaxAnisotropy();
    const maxAniso = isLowEndMobile
      ? Math.min(rawMaxAniso, 2)
      : isMobileGpu
        ? Math.min(rawMaxAniso, 4)
        : rawMaxAniso;
    const cachedWallpaperTex = createBotanicalWallpaperTexture();
    cachedWallpaperTex.anisotropy = maxAniso;
    const cachedFabricTex = createUpholsteryTexture();
    cachedFabricTex.anisotropy = maxAniso;
    const cachedContactShadowTex = createContactShadowTexture();
    const cachedNarwalFrontTex = createNarwalFrontTexture();
    cachedNarwalFrontTex.anisotropy = maxAniso;
    const protectedTextures = new Set<THREE.Texture>([
      cachedWallpaperTex,
      cachedFabricTex,
      cachedContactShadowTex,
      cachedNarwalFrontTex,
    ]);
    let cachedWoodLightTex: THREE.CanvasTexture | null = null;
    let cachedWoodDarkTex: THREE.CanvasTexture | null = null;
    let cachedTerraceTileLightTex: THREE.CanvasTexture | null = null;
    let cachedTerraceTileDarkTex: THREE.CanvasTexture | null = null;
    let cachedBathTileLightTex: THREE.CanvasTexture | null = null;
    let cachedBathTileDarkTex: THREE.CanvasTexture | null = null;
    let cachedMainBathMarbleLightTex: THREE.CanvasTexture | null = null;
    let cachedMainBathMarbleDarkTex: THREE.CanvasTexture | null = null;
    const registerProtectedTex = (t: THREE.CanvasTexture) => {
      t.anisotropy = maxAniso;
      protectedTextures.add(t);
      return t;
    };
    const getWoodParquetTex = (darkTheme: boolean) => {
      if (darkTheme) {
        if (!cachedWoodDarkTex) cachedWoodDarkTex = registerProtectedTex(createWoodParquetTexture(true));
        return cachedWoodDarkTex;
      }
      if (!cachedWoodLightTex) cachedWoodLightTex = registerProtectedTex(createWoodParquetTexture(false));
      return cachedWoodLightTex;
    };
    const getTerraceTileTex = (darkTheme: boolean) => {
      if (darkTheme) {
        if (!cachedTerraceTileDarkTex) cachedTerraceTileDarkTex = registerProtectedTex(createTerraceTileTexture(true));
        return cachedTerraceTileDarkTex;
      }
      if (!cachedTerraceTileLightTex) cachedTerraceTileLightTex = registerProtectedTex(createTerraceTileTexture(false));
      return cachedTerraceTileLightTex;
    };
    const getBathTileTex = (darkTheme: boolean) => {
      if (darkTheme) {
        if (!cachedBathTileDarkTex) cachedBathTileDarkTex = registerProtectedTex(createBathTileTexture(true));
        return cachedBathTileDarkTex;
      }
      if (!cachedBathTileLightTex) cachedBathTileLightTex = registerProtectedTex(createBathTileTexture(false));
      return cachedBathTileLightTex;
    };
    const getMainBathMarbleTex = (darkTheme: boolean) => {
      if (darkTheme) {
        if (!cachedMainBathMarbleDarkTex) cachedMainBathMarbleDarkTex = registerProtectedTex(createMainBathMarbleTexture(true));
        return cachedMainBathMarbleDarkTex;
      }
      if (!cachedMainBathMarbleLightTex) cachedMainBathMarbleLightTex = registerProtectedTex(createMainBathMarbleTexture(false));
      return cachedMainBathMarbleLightTex;
    };

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);
    let spotlightsRoot: THREE.Group | null = null;
    let furnitureRoot: THREE.Group | null = null;
    let kitchenSouthPaintingGroup: THREE.Group | null = null;
    let saloneEastSouthPhotosGroup: THREE.Group | null = null;
    let saloneWestSouthPaintingGroup: THREE.Group | null = null;

    // Live controllable home lighting circuits & BTicino switches
    let saloneFarettoBulbMat: THREE.MeshStandardMaterial | null = null;
    let saloneChandelierBulbMat: THREE.MeshStandardMaterial | null = null;
    let cucinaSnackBulbMat: THREE.MeshStandardMaterial | null = null;
    let cucinaFarettoBulbMat: THREE.MeshStandardMaterial | null = null;
    let saloneFarettiLights: THREE.PointLight[] = [];
    let saloneChandelierLight: THREE.PointLight | null = null;
    let cucinaSnackLight: THREE.PointLight | null = null;
    let cucinaFarettiLight: THREE.PointLight | null = null;
    const lightSwitchControls = new Map<
      string,
      { btn: THREE.Mesh; ledMat: THREE.MeshStandardMaterial }
    >();

    // Interactive state registries rebuilt on geometry rebuild
    let baseClickableTargets: THREE.Object3D[] = [];
    let compositeFurnitureClickables: THREE.Object3D[] = [];
    let bareWallClickables: THREE.Object3D[] = [];
    let furnitureClickableTargets: THREE.Object3D[] = [];
    let clickableTargets: THREE.Object3D[] = [];
    const faceVisuals = new Map<
      string,
      {
        plane: THREE.Mesh;
        planeMat: THREE.MeshStandardMaterial;
        outline: THREE.LineLoop;
        outlineMat: THREE.LineBasicMaterial;
        topCapMat: THREE.MeshStandardMaterial;
        face: MappaClickableFace;
        labelWorldPos: THREE.Vector3;
        midWallLabelPos: THREE.Vector3;
      }
    >();
    const segmentHighlightVisuals = new Map<
      string,
      {
        planeMat: THREE.MeshStandardMaterial;
        outlineMat: THREE.LineBasicMaterial;
        topCapMat: THREE.MeshStandardMaterial;
        segment: MappaCompositeSegment;
        group: MappaCompositeWallGroup;
        midWallLabelPos: THREE.Vector3;
      }
    >();
    const compositeWallHighlightVisuals = new Map<
      string,
      {
        planeMat: THREE.MeshStandardMaterial;
        outlineMat: THREE.LineBasicMaterial;
        topCapMat: THREE.MeshStandardMaterial;
        group: MappaCompositeWallGroup;
        midWallLabelPos: THREE.Vector3;
      }
    >();
    const wallpaperVisuals = new Map<
      string,
      {
        planeMat: THREE.MeshStandardMaterial;
        outlineMat: THREE.LineBasicMaterial;
        labelWorldPos: THREE.Vector3;
      }
    >();
    const openingVisuals = new Map<
      string,
      {
        highlightBox: THREE.LineSegments;
        highlightMat: THREE.LineBasicMaterial;
        wallThickMat?: THREE.MeshStandardMaterial;
        wallThickLineMat?: THREE.LineBasicMaterial;
        corniceTickMat?: THREE.LineBasicMaterial;
        floorThickMat?: THREE.MeshStandardMaterial;
        upperPlaneMat?: THREE.MeshStandardMaterial;
        upperOutlineMat?: THREE.LineBasicMaterial;
        upperDoorColumnMat?: THREE.MeshStandardMaterial;
        opening: MappaOpening;
        labelWorldPos: THREE.Vector3;
        midLabelPos: THREE.Vector3;
        segmentWallLabelPos: THREE.Vector3;
        segmentMidWallLabelPos: THREE.Vector3;
        doorPivot?: THREE.Group;
        doorSwingSign?: 1 | -1;
        doorMaxOpenRad?: number;
        doorSlideAxisSign?: 1 | -1;
        doorSlideMaxM?: number;
        vetrataLeftPivot?: THREE.Group;
        vetrataRightPivot?: THREE.Group;
        vetrataSlidePivot?: THREE.Group;
        vetrataSlideStartX?: number;
        vetrataSlideMaxM?: number;
        vetrataSlideAxisSign?: 1 | -1;
        vetrataInwardSign?: 1 | -1;
      }
    >();
    const compositeVisuals = new Map<
      string,
      {
        root: THREE.Group;
        group: MappaCompositeWallGroup;
        labelWorldPos: THREE.Vector3;
        segmentMarkers: Array<{
          id: string;
          shortLabel: string;
          lengthM: number;
          kind: 'wall' | 'opening' | 'furniture';
          isFurn: boolean;
          isExact: boolean;
          worldPos: THREE.Vector3;
        }>;
      }
    >();
    const furnitureVisuals = new Map<
      string,
      {
        highlightMats: THREE.LineBasicMaterial[];
        topGlowMats: THREE.MeshStandardMaterial[];
        furniture: MappaFurnitureItem;
        labelWorldPos: THREE.Vector3;
      }
    >();

    // Animated targets (per physical door / vetrata / curtain key)
    const currentOpenRatios = new Map<string, number>();
    const curtainVisuals = new Map<
      string,
      {
        panelPivot: THREE.Group;
        axis: 'x' | 'y' | 'z';
        openScale: number;
        hemBar?: THREE.Object3D;
        hemTopY?: number;
        hemBottomY?: number;
      }
    >();
    let laundryCabinetDoorPivot: THREE.Group | null = null;
    let boilerDoorLeftPivot: THREE.Group | null = null;
    let boilerDoorRightPivot: THREE.Group | null = null;
    let ovenDrawerSlideGroup: THREE.Group | null = null;
    let ovenUpperDoorPivot: THREE.Group | null = null;
    let ovenDoorPivot: THREE.Group | null = null;
    let microwaveDoorPivot: THREE.Group | null = null;
    let fridgeUpperDoorPivot: THREE.Group | null = null;
    let fridgeLowerDoorPivot: THREE.Group | null = null;
    let fridgeFreezerDrawers: THREE.Group[] = [];
    let pantryUpperDoorPivot: THREE.Group | null = null;
    let pantryLowerDoorPivot: THREE.Group | null = null;
    let inductionTopDrawerSlide: THREE.Group | null = null;
    let inductionBotDrawerSlide: THREE.Group | null = null;
    let inductionCutleryTraySlide: THREE.Group | null = null;
    let dishwasherDoorPivot: THREE.Group | null = null;
    let peninsulaPantryDoorPivot: THREE.Group | null = null;
    let kitchenHoodDoorPivot: THREE.Group | null = null;
    let kitchenPensileSudDoorPivot: THREE.Group | null = null;
    let kitchenWindowLeftPivot: THREE.Group | null = null;
    let kitchenWindowRightPivot: THREE.Group | null = null;
    let kitchenWindowLeftCurtainGroup: THREE.Object3D | null = null;
    let kitchenWindowRightCurtainGroup: THREE.Object3D | null = null;
    let bathWindowCurtainGroups: THREE.Group[] = [];
    let sideboardLeftDoorPivot: THREE.Group | null = null;
    let sideboardRightDoorPivot: THREE.Group | null = null;
    let tvLowboardLeftDrawerSlide: THREE.Group | null = null;
    let tvLowboardRightDrawerSlide: THREE.Group | null = null;
    let tvWallLeftFlapPivot: THREE.Group | null = null;
    let tvWallRightFlapPivot: THREE.Group | null = null;
    let kitchenSouthTopDrawerSlide: THREE.Group | null = null;
    let kitchenSouthBotDrawerSlide: THREE.Group | null = null;
    let kitchenDrawer40Slide: THREE.Group | null = null;
    let kitchenSinkTopDrawerSlide: THREE.Group | null = null;
    let kitchenSinkBotDrawerSlide: THREE.Group | null = null;
    let wardrobeDoorPivots: Array<{ pivot: THREE.Group; side: 'left' | 'right' }> = [];
    let ripostiglioHookPivots: THREE.Group[] = [];
    let mauJunctionCoverGroup: THREE.Group | null = null;
    let mauJunctionScrewGroups: THREE.Group[] = [];
    let ripPanelsCoverRigs: RipostiglioPanelCoverRig[] = [];
    let corrDehumidGrillePivot: THREE.Group | null = null;
    let corrDehumidFilterGroup: THREE.Group | null = null;
    let bedLiftPivot: THREE.Group | null = null;
    const nightstandDrawersById = new Map<string, THREE.Group[]>();
    let dresserDrawerGroups: THREE.Group[] = [];
    let bathPrincipaleDrawerGroups: THREE.Group[] = [];
    let bathOspitiDrawerGroups: THREE.Group[] = [];
    let camAnimPos: THREE.Vector3 | null = null;
    let camAnimTarget: THREE.Vector3 | null = null;

    // On-demand render scheduler with software-GL fence pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();

    function updateOverlaysNow() {
      const host = mountRef.current;
      if (!host) return;
      const curModel = modelRef.current;
      const curSel = selectionRef.current;
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w < 10 || h < 10) return;

      const items: ProjectedOverlayItem[] = [];
      if (showLabelsRef.current) {
        for (const rm of curModel.rooms) {
          _vec3.set(rm.centerX, 0.06, rm.centerZ);
          _vec3.project(camera);
          const vis = _vec3.z >= -1 && _vec3.z <= 1;
          const sx = ((_vec3.x + 1) / 2) * w;
          const sy = ((-_vec3.y + 1) / 2) * h;
          if (vis && sx > 20 && sx < w - 20 && sy > 20 && sy < h - 20) {
            items.push({
              id: `room:${rm.id}`,
              label: rm.shortName,
              sublabel: `${rm.areaSqm.toFixed(1).replace('.', ',')} m²`,
              x: sx,
              y: sy,
              visible: true,
              kind: 'room',
              isExact: rm.isExact,
            });
          }
        }
      }

      let activeCompositeId: string | undefined;
      const activeSegEntry = curSel?.compositeSegmentId
        ? segmentHighlightVisuals.get(curSel.compositeSegmentId)
        : undefined;
      const activeSegRoomName = activeSegEntry
        ? curModel.rooms.find((r) => r.id === activeSegEntry.group.roomId)?.name
        : undefined;

      if (curSel?.kind === 'face') {
        activeCompositeId = curSel.compositeGroupId ?? curSel.face.compositeGroupId;
        if (activeSegEntry) {
          _vec3.copy(activeSegEntry.midWallLabelPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            items.push({
              id: `sel:${activeSegEntry.segment.id}`,
              label: formatMappaMeasurement(activeSegEntry.segment.lengthM),
              sublabel: `${activeSegRoomName ?? curSel.face.roomName} · ${formatSimpleLabel(activeSegEntry.segment.label)}`,
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: Boolean(activeSegEntry.segment.isExact),
            });
          }
        } else {
          const entry = faceVisuals.get(curSel.face.id);
          if (entry) {
            const anchor = activeCompositeId ? entry.midWallLabelPos : entry.labelWorldPos;
            _vec3.copy(anchor).project(camera);
            if (_vec3.z >= -1 && _vec3.z <= 1) {
              items.push({
                id: `sel:${curSel.face.id}`,
                label: formatMappaMeasurement(curSel.face.lengthM),
                sublabel: `${curSel.face.roomName} · ${formatSimpleLabel(curSel.face.label)}`,
                x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
                y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
                visible: true,
                kind: 'measure',
                isExact: curSel.face.isExact,
              });
            }
          }
        }
      } else if (curSel?.kind === 'opening') {
        const isUpperFocus = curSel.focusPart === 'upper';
        activeCompositeId = isUpperFocus
          ? (curSel.compositeGroupId ?? curSel.opening.compositeGroupId)
          : undefined;
        if (activeSegEntry) {
          _vec3.copy(activeSegEntry.midWallLabelPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            items.push({
              id: `sel:${activeSegEntry.segment.id}`,
              label: formatMappaMeasurement(activeSegEntry.segment.lengthM),
              sublabel: `${activeSegRoomName ?? curSel.opening.roomName} · ${formatSimpleLabel(activeSegEntry.segment.label)}`,
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: Boolean(activeSegEntry.segment.isExact),
            });
          }
        } else {
          const entry = openingVisuals.get(curSel.opening.id);
          if (entry) {
            const anchor = isUpperFocus
              ? activeCompositeId
                ? entry.segmentMidWallLabelPos
                : entry.segmentWallLabelPos
              : entry.midLabelPos;
            _vec3.copy(anchor).project(camera);
            if (_vec3.z >= -1 && _vec3.z <= 1) {
              if (isUpperFocus) {
                items.push({
                  id: `sel:${curSel.opening.id}`,
                  label: formatMappaMeasurement(curSel.opening.widthM),
                  sublabel: `${curSel.opening.roomName} · ${curSel.opening.label}`,
                  x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
                  y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
                  visible: true,
                  kind: 'measure',
                  isExact: curSel.opening.isExact,
                });
              } else {
                const wallSp = formatMappaMeasurement(curSel.opening.wallThicknessM);
                const corniceSuffix = curSel.opening.corniceDepthM
                  ? ` (con cornici ${formatMappaMeasurement(curSel.opening.corniceDepthM)})`
                  : '';
                const antaSp = formatMappaMeasurement(curSel.opening.leafThicknessM);
                items.push({
                  id: `sel:${curSel.opening.id}`,
                  label: `${formatMappaMeasurement(curSel.opening.widthM)} × ${formatMappaMeasurement(curSel.opening.heightM)}`,
                  sublabel: `${curSel.opening.label} · Spessore ${wallSp}${corniceSuffix} · Anta ${antaSp}`,
                  x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 140, w - 140),
                  y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 52, Math.max(88, h - 160)),
                  visible: true,
                  kind: 'measure',
                  isExact: curSel.opening.isExact,
                });
              }
            }
          }
        }
      } else if (curSel?.kind === 'furniture') {
        activeCompositeId = curSel.compositeGroupId ?? curSel.furniture.compositeGroupId;
        if (activeSegEntry) {
          _vec3.copy(activeSegEntry.midWallLabelPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            items.push({
              id: `sel:${activeSegEntry.segment.id}`,
              label: formatMappaMeasurement(activeSegEntry.segment.lengthM),
              sublabel: `${activeSegRoomName ?? curSel.furniture.roomName} · ${formatSimpleLabel(activeSegEntry.segment.label)}`,
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: Boolean(activeSegEntry.segment.isExact),
            });
          }
        } else {
          const entry = furnitureVisuals.get(curSel.furniture.id);
          if (entry) {
            _vec3.copy(entry.labelWorldPos).project(camera);
            if (_vec3.z >= -1 && _vec3.z <= 1) {
              const effectiveLink = resolveFurnitureEffectiveLinkedProductId(
                curSel.furniture,
                curModel.furniture
              );
              const linkedTitle = effectiveLink.productId
                ? linkedProductTitlesRef.current[effectiveLink.productId]
                : undefined;
              const groupSuffix =
                curSel.furniture.groupLabel &&
                curSel.furniture.groupPrimaryId !== curSel.furniture.id
                  ? curSel.furniture.groupLabel
                  : undefined;
              const isCurtain = curSel.furniture.kind === 'curtain';
              const sublabelParts = [
                curSel.furniture.label,
                groupSuffix,
                linkedTitle ?? (isCurtain ? undefined : `H ${formatMappaMeasurement(curSel.furniture.heightM)}`),
              ].filter(Boolean);
              items.push({
                id: `sel:${curSel.furniture.id}`,
                label: isCurtain
                  ? `${formatMappaMeasurement(curSel.furniture.widthM)} × ${formatMappaMeasurement(curSel.furniture.heightM)}`
                  : `${formatMappaMeasurement(curSel.furniture.widthM)} × ${formatMappaMeasurement(curSel.furniture.depthM)}`,
                sublabel: sublabelParts.join(' · '),
                x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 96, w - 96),
                y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
                visible: true,
                kind: 'measure',
                isExact: Boolean(
                  curSel.furniture.confirmedAxes?.w &&
                    (isCurtain || curSel.furniture.confirmedAxes?.d) &&
                    curSel.furniture.confirmedAxes?.h
                ),
              });
            }
          }
        }
      } else if (curSel?.kind === 'composite_wall') {
        activeCompositeId = curSel.compositeWall.id;
        const cwEntry = compositeWallHighlightVisuals.get(curSel.compositeWall.id);
        if (cwEntry) {
          _vec3.copy(cwEntry.midWallLabelPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            items.push({
              id: `sel:${curSel.compositeWall.id}`,
              label: formatMappaMeasurement(curSel.compositeWall.totalLengthM),
              sublabel: formatSimpleLabel(curSel.compositeWall.title),
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: curSel.compositeWall.segments.every((s) => Boolean(s.isExact)),
            });
          }
        }
      } else if (curSel?.kind === 'wallpaper') {
        const wpEntry = wallpaperVisuals.get(curSel.wallpaper.id);
        if (wpEntry) {
          _vec3.copy(wpEntry.labelWorldPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            const linkedTitle = curSel.wallpaper.linkedProductId
              ? linkedProductTitlesRef.current[curSel.wallpaper.linkedProductId]
              : undefined;
            items.push({
              id: `sel:${curSel.wallpaper.id}`,
              label: `${formatMappaMeasurement(curSel.wallpaper.widthM)} × ${formatMappaMeasurement(curSel.wallpaper.heightM)}`,
              sublabel: [curSel.wallpaper.label, linkedTitle ?? curSel.wallpaper.wallLabel]
                .filter(Boolean)
                .join(' · '),
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 96, w - 96),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: Boolean(curSel.wallpaper.linkedProductId),
            });
          }
        }
      }

      const overlayNowMs = performance.now();
      const overlayMinIntervalMs = isLowEndMobile ? 36 : isMobileGpu ? 24 : 0;
      const overlayMinMovePx = isLowEndMobile ? 1.5 : isMobileGpu ? 1.0 : 0.5;
      setOverlays((prev) => {
        if (prev.length === 0 && items.length === 0) return prev;
        if (prev.length === items.length) {
          let same = true;
          let metaChanged = false;
          for (let i = 0; i < prev.length; i++) {
            const a = prev[i];
            const b = items[i];
            if (a.id !== b.id || a.label !== b.label || a.sublabel !== b.sublabel) {
              same = false;
              metaChanged = true;
              break;
            }
            if (
              Math.abs(a.x - b.x) > overlayMinMovePx ||
              Math.abs(a.y - b.y) > overlayMinMovePx
            ) {
              same = false;
            }
          }
          if (same) return prev;
          if (!metaChanged && overlayMinIntervalMs > 0 && overlayNowMs - lastOverlayCommitMs < overlayMinIntervalMs) {
            return prev;
          }
        }
        lastOverlayCommitMs = overlayNowMs;
        return items;
      });
    }
    let lastOverlayCommitMs = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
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
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed || !isActiveRef.current) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed || !isActiveRef.current) {
          renderBusy = false;
          renderDirty = false;
          return;
        }
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min(0.1, Math.max(0.001, (now - lastTickMs) / 1000));
        lastTickMs = now;

        let needsMoreFrames = false;

        // Smoothly damp camera preset flight
        if (camAnimPos && camAnimTarget) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camAnimPos.x, 7.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camAnimPos.y, 7.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, camAnimPos.z, 7.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, camAnimTarget.x, 7.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, camAnimTarget.y, 7.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, camAnimTarget.z, 7.5, delta);
          if (
            camera.position.distanceTo(camAnimPos) < 0.015 &&
            controls.target.distanceTo(camAnimTarget) < 0.015
          ) {
            camera.position.copy(camAnimPos);
            controls.target.copy(camAnimTarget);
            camAnimPos = null;
            camAnimTarget = null;
          } else {
            needsMoreFrames = true;
          }
        }

        // Smoothly damp each door & vetrata opening angle independently
        openingVisuals.forEach((ov) => {
          const physKey = getMappaPhysicalOpeningKey(ov.opening);
          const isOpen =
            ov.opening.kind === 'door'
              ? doorOpenByKeyRef.current[physKey] ?? !(ov.opening.defaultClosed ?? false)
              : vetrataOpenByKeyRef.current[physKey] ?? false;
          const target = isOpen ? 1 : 0;
          let curRatio = currentOpenRatios.get(physKey);
          if (curRatio === undefined) {
            curRatio = target;
            currentOpenRatios.set(physKey, curRatio);
          } else if (Math.abs(curRatio - target) > 0.003) {
            curRatio = isSoftwareGl
              ? target
              : THREE.MathUtils.damp(curRatio, target, 9, delta);
            if (Math.abs(curRatio - target) > 0.003) needsMoreFrames = true;
            else curRatio = target;
            currentOpenRatios.set(physKey, curRatio);
          }

          if (ov.doorPivot) {
            if (ov.opening.doorStyle === 'sliding' && ov.doorSlideMaxM) {
              ov.doorPivot.position.x =
                (ov.doorSlideAxisSign ?? -1) * curRatio * ov.doorSlideMaxM;
            } else {
              ov.doorPivot.rotation.y =
                (ov.doorSwingSign ?? 1) * curRatio * (ov.doorMaxOpenRad ?? Math.PI * 0.5);
            }
          }
          if (ov.vetrataSlidePivot && ov.vetrataSlideMaxM !== undefined) {
            const startX = ov.vetrataSlideStartX ?? ov.vetrataSlidePivot.position.x;
            ov.vetrataSlidePivot.position.x =
              startX + (ov.vetrataSlideAxisSign ?? 1) * curRatio * ov.vetrataSlideMaxM;
          } else if (ov.vetrataLeftPivot) {
            const inwardSign = ov.vetrataInwardSign ?? 1;
            const maxAng = ov.vetrataRightPivot ? Math.PI * 0.42 : Math.PI * 0.28;
            const openAng = curRatio * maxAng;
            ov.vetrataLeftPivot.rotation.y = -openAng * inwardSign;
            if (ov.vetrataRightPivot) {
              ov.vetrataRightPivot.rotation.y = openAng * inwardSign;
            }
          }
        });

        if (laundryCabinetDoorPivot) {
          const isCabOpen = doorOpenByKeyRef.current['bagno_ospiti_lavanderia'] ?? false;
          const targetCab = isCabOpen ? 1 : 0;
          let curCabRatio = currentOpenRatios.get('bagno_ospiti_lavanderia');
          if (curCabRatio === undefined) {
            curCabRatio = targetCab;
            currentOpenRatios.set('bagno_ospiti_lavanderia', curCabRatio);
          } else if (Math.abs(curCabRatio - targetCab) > 0.003) {
            curCabRatio = isSoftwareGl
              ? targetCab
              : THREE.MathUtils.damp(curCabRatio, targetCab, 9, delta);
            if (Math.abs(curCabRatio - targetCab) > 0.003) needsMoreFrames = true;
            else curCabRatio = targetCab;
            currentOpenRatios.set('bagno_ospiti_lavanderia', curCabRatio);
          }
          laundryCabinetDoorPivot.rotation.y = -curCabRatio * (Math.PI * 0.53);
        }

        const animateKitchenPivot = (
          key: string,
          pivot: THREE.Group | null,
          apply: (ratio: number) => void
        ) => {
          if (!pivot) return;
          const isOpen = doorOpenByKeyRef.current[key] ?? false;
          const target = isOpen ? 1 : 0;
          let curRatio = currentOpenRatios.get(key);
          if (curRatio === undefined) {
            curRatio = target;
            currentOpenRatios.set(key, curRatio);
          } else if (Math.abs(curRatio - target) > 0.003) {
            curRatio = isSoftwareGl
              ? target
              : THREE.MathUtils.damp(curRatio, target, 9, delta);
            if (Math.abs(curRatio - target) > 0.003) needsMoreFrames = true;
            else curRatio = target;
            currentOpenRatios.set(key, curRatio);
          }
          apply(curRatio);
        };

        animateKitchenPivot('terrazza_caldaia_sportelli', boilerDoorLeftPivot, (r) => {
          const swingRad = r * (Math.PI * 0.56);
          if (boilerDoorLeftPivot) boilerDoorLeftPivot.rotation.y = swingRad;
          if (boilerDoorRightPivot) boilerDoorRightPivot.rotation.y = -swingRad;
        });

        animateKitchenPivot('cucina_forno_cassettone', ovenDrawerSlideGroup, (r) => {
          if (ovenDrawerSlideGroup) ovenDrawerSlideGroup.position.z = r * 0.36;
        });
        animateKitchenPivot('cucina_forno_dispensa', ovenUpperDoorPivot, (r) => {
          if (ovenUpperDoorPivot) ovenUpperDoorPivot.rotation.y = r * (Math.PI * 0.55);
        });
        animateKitchenPivot('cucina_forno_anta', ovenDoorPivot, (r) => {
          if (ovenDoorPivot) ovenDoorPivot.rotation.x = r * (Math.PI * 0.46);
        });
        animateKitchenPivot('cucina_microonde_anta', microwaveDoorPivot, (r) => {
          if (microwaveDoorPivot) microwaveDoorPivot.rotation.y = -r * (Math.PI * 0.55);
        });
        animateKitchenPivot('cucina_frigo_sup', fridgeUpperDoorPivot, (r) => {
          if (fridgeUpperDoorPivot) fridgeUpperDoorPivot.rotation.y = -r * (Math.PI * 0.48);
        });
        animateKitchenPivot('cucina_frigo_inf', fridgeLowerDoorPivot, (r) => {
          if (fridgeLowerDoorPivot) fridgeLowerDoorPivot.rotation.y = -r * (Math.PI * 0.48);
        });
        if (fridgeFreezerDrawers.length === 3) {
          const freezerDoorR =
            currentOpenRatios.get('cucina_frigo_inf') ??
            (doorOpenByKeyRef.current['cucina_frigo_inf'] ? 1 : 0);
          animateKitchenPivot(
            'cucina_freezer_cassetto_1',
            fridgeFreezerDrawers[2],
            () => {}
          );
          animateKitchenPivot(
            'cucina_freezer_cassetto_2',
            fridgeFreezerDrawers[1],
            () => {}
          );
          animateKitchenPivot(
            'cucina_freezer_cassetto_3',
            fridgeFreezerDrawers[0],
            () => {}
          );
          applyFreezerDrawerAnimations(
            fridgeFreezerDrawers,
            [
              currentOpenRatios.get('cucina_freezer_cassetto_3') ?? 0,
              currentOpenRatios.get('cucina_freezer_cassetto_2') ?? 0,
              currentOpenRatios.get('cucina_freezer_cassetto_1') ?? 0,
            ],
            freezerDoorR
          );
        }
        animateKitchenPivot('cucina_dispensa_sup', pantryUpperDoorPivot, (r) => {
          if (pantryUpperDoorPivot) pantryUpperDoorPivot.rotation.y = r * (Math.PI * 0.55);
        });
        animateKitchenPivot('cucina_dispensa_inf', pantryLowerDoorPivot, (r) => {
          if (pantryLowerDoorPivot) pantryLowerDoorPivot.rotation.y = r * (Math.PI * 0.55);
        });
        if (inductionTopDrawerSlide || inductionBotDrawerSlide) {
          animateKitchenPivot(
            'cucina_induzione_sup',
            inductionTopDrawerSlide,
            () => {}
          );
          animateKitchenPivot(
            'cucina_induzione_inf',
            inductionBotDrawerSlide,
            () => {}
          );
          animateKitchenPivot(
            'cucina_induzione_posate',
            inductionCutleryTraySlide,
            () => {}
          );
          applyInductionDrawerAnimations(
            inductionTopDrawerSlide,
            inductionBotDrawerSlide,
            inductionCutleryTraySlide,
            currentOpenRatios.get('cucina_induzione_sup') ?? 0,
            currentOpenRatios.get('cucina_induzione_inf') ?? 0,
            currentOpenRatios.get('cucina_induzione_posate') ?? 0
          );
        }
        animateKitchenPivot('cucina_lavastoviglie_anta', dishwasherDoorPivot, (r) => {
          if (dishwasherDoorPivot) dishwasherDoorPivot.rotation.x = r * (Math.PI * 0.45);
        });
        animateKitchenPivot('cucina_penisola_dispensa', peninsulaPantryDoorPivot, (r) => {
          if (peninsulaPantryDoorPivot) peninsulaPantryDoorPivot.rotation.y = r * (Math.PI * 0.45);
        });
        animateKitchenPivot('cucina_pensile_cappa', kitchenHoodDoorPivot, (r) => {
          if (kitchenHoodDoorPivot) kitchenHoodDoorPivot.rotation.x = -r * (Math.PI * 0.48);
        });
        animateKitchenPivot('cucina_pensile_sud', kitchenPensileSudDoorPivot, (r) => {
          if (kitchenPensileSudDoorPivot) kitchenPensileSudDoorPivot.rotation.x = -r * (Math.PI * 0.48);
        });
        animateKitchenPivot('cucina_finestra', kitchenWindowLeftPivot, (r) => {
          if (kitchenWindowLeftPivot) kitchenWindowLeftPivot.rotation.y = -r * (Math.PI * 0.44);
          if (kitchenWindowRightPivot) kitchenWindowRightPivot.rotation.y = r * (Math.PI * 0.44);
        });
        animateKitchenPivot('salone_madia_ante', sideboardLeftDoorPivot, (r) => {
          if (sideboardLeftDoorPivot) sideboardLeftDoorPivot.rotation.y = -r * (Math.PI * 0.56);
          if (sideboardRightDoorPivot) sideboardRightDoorPivot.rotation.y = r * (Math.PI * 0.56);
        });
        animateKitchenPivot('salone_tv_cassetto_sx', tvLowboardLeftDrawerSlide, (r) => {
          if (tvLowboardLeftDrawerSlide) tvLowboardLeftDrawerSlide.position.z = r * 0.34;
        });
        animateKitchenPivot('salone_tv_cassetto_dx', tvLowboardRightDrawerSlide, (r) => {
          if (tvLowboardRightDrawerSlide) tvLowboardRightDrawerSlide.position.z = r * 0.34;
        });
        animateKitchenPivot('salone_tv_pensile_sx', tvWallLeftFlapPivot, (r) => {
          if (tvWallLeftFlapPivot) tvWallLeftFlapPivot.rotation.x = -r * (Math.PI * 0.48);
        });
        animateKitchenPivot('salone_tv_pensile_dx', tvWallRightFlapPivot, (r) => {
          if (tvWallRightFlapPivot) tvWallRightFlapPivot.rotation.x = -r * (Math.PI * 0.48);
        });
        animateKitchenPivot('cucina_sud_cassetto_sup', kitchenSouthTopDrawerSlide, (r) => {
          if (kitchenSouthTopDrawerSlide) kitchenSouthTopDrawerSlide.position.z = r * 0.36;
        });
        animateKitchenPivot('cucina_sud_cassetto_inf', kitchenSouthBotDrawerSlide, (r) => {
          if (kitchenSouthBotDrawerSlide) kitchenSouthBotDrawerSlide.position.z = r * 0.36;
        });
        animateKitchenPivot('cucina_cassettone_40', kitchenDrawer40Slide, (r) => {
          if (kitchenDrawer40Slide) kitchenDrawer40Slide.position.z = r * 0.38;
        });
        animateKitchenPivot('cucina_lavello_sup', kitchenSinkTopDrawerSlide, (r) => {
          if (kitchenSinkTopDrawerSlide) kitchenSinkTopDrawerSlide.position.z = r * 0.36;
        });
        animateKitchenPivot('cucina_lavello_inf', kitchenSinkBotDrawerSlide, (r) => {
          if (kitchenSinkBotDrawerSlide) kitchenSinkBotDrawerSlide.position.z = r * 0.41;
        });
        animateKitchenPivot(
          'matrimoniale_armadio_ante',
          wardrobeDoorPivots[0]?.pivot ?? null,
          (r) => {
            for (const entry of wardrobeDoorPivots) {
              entry.pivot.rotation.y =
                (entry.side === 'left' ? -1 : 1) * r * (Math.PI * 0.44);
            }
          }
        );
        animateKitchenPivot(
          'ripostiglio_ganci',
          ripostiglioHookPivots[0] ?? null,
          (r) => {
            for (const hp of ripostiglioHookPivots) {
              hp.rotation.x = -r * (Math.PI * 0.42);
            }
          }
        );
        animateKitchenPivot(
          'maurizio_scatola_derivazione',
          mauJunctionCoverGroup,
          (r) => {
            if (mauJunctionCoverGroup) {
              mauJunctionCoverGroup.position.set(r * 0.048, 0, r * 0.63);
              mauJunctionCoverGroup.rotation.y = r * 0.08;
            }
            for (const sg of mauJunctionScrewGroups) {
              sg.position.x = 0.0118 + r * 0.026;
              sg.rotation.x = r * Math.PI * 2.5;
            }
          }
        );
        animateKitchenPivot(
          'ripostiglio_pannelli_derivazione',
          ripPanelsCoverRigs[0]?.pivot ?? null,
          (r) => {
            applyRipostiglioPanelsAnimation(ripPanelsCoverRigs, r);
          }
        );
        animateKitchenPivot(
          'corridoio_grata_deumidificatore',
          corrDehumidGrillePivot,
          (r) => {
            applyDehumidifierGrilleAnimation(
              corrDehumidGrillePivot,
              corrDehumidFilterGroup,
              r
            );
          }
        );
        animateKitchenPivot('matrimoniale_letto_contenitore', bedLiftPivot, (r) => {
          if (bedLiftPivot) bedLiftPivot.rotation.x = -r * (Math.PI * 0.24);
        });
        nightstandDrawersById.forEach((drawers, nsId) => {
          if (drawers.length === 0) return;
          animateKitchenPivot(`comodino_${nsId}`, drawers[0], (r) => {
            if (drawers[0]) drawers[0].position.z = r * 0.14;
            if (drawers[1]) drawers[1].position.z = r * 0.22;
          });
        });
        animateKitchenPivot(
          'matrimoniale_como_cassetti',
          dresserDrawerGroups[0] ?? null,
          (r) => {
            if (dresserDrawerGroups[0]) dresserDrawerGroups[0].position.z = r * 0.12;
            if (dresserDrawerGroups[1]) dresserDrawerGroups[1].position.z = r * 0.20;
            if (dresserDrawerGroups[2]) dresserDrawerGroups[2].position.z = r * 0.28;
          }
        );
        animateKitchenPivot(
          'bagno_principale_mobile',
          bathPrincipaleDrawerGroups[0] ?? null,
          (r) => {
            if (bathPrincipaleDrawerGroups[0]) bathPrincipaleDrawerGroups[0].position.z = r * 0.16;
            if (bathPrincipaleDrawerGroups[1]) bathPrincipaleDrawerGroups[1].position.z = r * 0.26;
          }
        );
        animateKitchenPivot(
          'bagno_ospiti_mobile',
          bathOspitiDrawerGroups[0] ?? null,
          (r) => {
            if (bathOspitiDrawerGroups[0]) bathOspitiDrawerGroups[0].position.z = r * 0.16;
            if (bathOspitiDrawerGroups[1]) bathOspitiDrawerGroups[1].position.z = r * 0.26;
          }
        );

        curtainVisuals.forEach((cv, curtainId) => {
          const isCurtainOpen = curtainOpenByKeyRef.current[curtainId] ?? true;
          const targetCur = isCurtainOpen ? 1 : 0;
          const ratioKey = `curtain_${curtainId}`;
          let curRatio = currentOpenRatios.get(ratioKey);
          if (curRatio === undefined) {
            curRatio = targetCur;
            currentOpenRatios.set(ratioKey, curRatio);
          } else if (Math.abs(curRatio - targetCur) > 0.003) {
            curRatio = isSoftwareGl
              ? targetCur
              : THREE.MathUtils.damp(curRatio, targetCur, 9, delta);
            if (Math.abs(curRatio - targetCur) > 0.003) needsMoreFrames = true;
            else curRatio = targetCur;
            currentOpenRatios.set(ratioKey, curRatio);
          }
          cv.panelPivot.scale[cv.axis] = 1 - curRatio * (1 - cv.openScale);
          if (cv.hemBar && cv.hemTopY !== undefined && cv.hemBottomY !== undefined) {
            cv.hemBar.position.y = cv.hemTopY + (1 - curRatio) * (cv.hemBottomY - cv.hemTopY);
          }
        });

        const dampingChanged = controls.update();
        if (dampingChanged) needsMoreFrames = true;

        renderer.render(scene, camera);
        updateOverlaysNow();

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function syncLighting() {
      const dark = isDarkRef.current;
      const tod = timeOfDayRef.current;
      const lights = lightsOnByKeyRef.current;
      const effectiveMinute =
        typeof sunMinuteRef.current === 'number' && Number.isFinite(sunMinuteRef.current)
          ? sunMinuteRef.current
          : getPadovaPresetMinute(tod);
      const sun = computePadovaSun(effectiveMinute);
      const el = sun.elevationDeg;

      const smoothstep = (e0: number, e1: number, x: number) => {
        const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      };
      const lerpHex = (a: number, b: number, t: number) =>
        new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

      // Coordinate system: +X = Est, -X = Ovest, +Z = Sud, -Z = Nord
      const dayFactor = smoothstep(-2, 16, el);
      const twilightFactor = smoothstep(-13, -1.5, el) * (1 - smoothstep(-1.5, 7, el));
      const goldenFactor = Math.exp(-Math.pow((el - 1.5) / 8.5, 2));
      const nightFactor = 1 - smoothstep(-12, 0.5, el);

      // Zenith & Horizon colors blend smoothly from Night -> Twilight/Sunset -> Day
      const nightZenith = new THREE.Color(0x0b1530);
      const twilightZenith = new THREE.Color(0x283566);
      const dayZenith = new THREE.Color(dark ? 0x2b3e5c : 0x7cb8f0);
      const zenithColor = nightZenith
        .clone()
        .lerp(twilightZenith, Math.max(0, twilightFactor * 1.15))
        .lerp(dayZenith, dayFactor);

      const nightHorizon = new THREE.Color(0x111d38);
      const sunsetHorizon = new THREE.Color(dark ? 0x5f3430 : 0xf09c67);
      const dayHorizon = new THREE.Color(dark ? 0x242934 : 0xebf3fa);
      const horizonColor = nightHorizon
        .clone()
        .lerp(sunsetHorizon, Math.max(0, Math.min(1, goldenFactor * 0.95 + twilightFactor * 0.55)))
        .lerp(dayHorizon, dayFactor * (1 - goldenFactor * 0.35));

      const sunGlowColor = lerpHex(0xff7e3e, 0xfff3c4, smoothstep(-3, 20, el));
      const sunGlowStrength = Math.max(
        0,
        Math.min(1.15, dayFactor * 0.55 + goldenFactor * 0.85 + twilightFactor * 0.92)
      );
      const sunsetBand = Math.max(0, Math.min(1, goldenFactor * 0.85 + twilightFactor * 0.95));

      skyUniforms.uZenithColor.value.copy(zenithColor);
      skyUniforms.uHorizonColor.value.copy(horizonColor);
      skyUniforms.uSunGlowColor.value.copy(sunGlowColor);
      // Keep directional glow aligned with the true Padova sun azimuth (east at dawn/morning, west at sunset/17:xx)
      const glowDirY = Math.max(-0.08, sun.direction.y);
      skyUniforms.uSunDir.value.set(sun.direction.x, glowDirY, sun.direction.z).normalize();
      skyUniforms.uSunGlowStrength.value = sunGlowStrength;
      skyUniforms.uSunsetBand.value = sunsetBand;

      // Visible glowing sun disc in real Padova direction (+X = Est, -X = Ovest, +Z = Sud)
      const sunVis = smoothstep(-2.2, 2.0, el);
      sunSprite.visible = sunVis > 0.02;
      if (sunSprite.visible) {
        const sunDist = 52;
        const sy = Math.max(0.025, sun.direction.y);
        const sDir = new THREE.Vector3(sun.direction.x, sy, sun.direction.z).normalize();
        sunSprite.position.set(
          sunOrbitCenter.x + sDir.x * sunDist,
          sunOrbitCenter.y + sDir.y * sunDist,
          sunOrbitCenter.z + sDir.z * sunDist
        );
        const discScale = 14 + goldenFactor * 8;
        sunSprite.scale.set(discScale, discScale, 1);
        sunSpriteMat.color.copy(lerpHex(0xff8e47, 0xfffbe8, smoothstep(-0.5, 16, el)));
        sunSpriteMat.opacity = Math.min(1, sunVis * (0.9 + goldenFactor * 0.1));
      }

      // Subtle moon opposite the sun at night & deep twilight
      const moonVis = smoothstep(2.5, -7.5, el);
      moonSprite.visible = moonVis > 0.02;
      if (moonSprite.visible) {
        const moonDist = 54;
        const mDir = new THREE.Vector3(
          -sun.direction.x,
          Math.max(0.28, Math.abs(sun.direction.y) * 0.72 + 0.2),
          -sun.direction.z
        ).normalize();
        moonSprite.position.set(
          sunOrbitCenter.x + mDir.x * moonDist,
          sunOrbitCenter.y + mDir.y * moonDist,
          sunOrbitCenter.z + mDir.z * moonDist
        );
        moonSpriteMat.opacity = Math.min(0.95, moonVis * 0.92);
      }

      // Directional sunlight / moonlight matching Padova sun vector
      const useSunLight = el > -9.5;
      const lightDist = 22;
      let keyDirX = sun.direction.x;
      let keyDirY = Math.max(0.16, sun.direction.y);
      let keyDirZ = sun.direction.z;
      if (!useSunLight) {
        keyDirX = -sun.direction.x * 0.65;
        keyDirY = 0.76;
        keyDirZ = -0.38;
      }
      const keyDir = new THREE.Vector3(keyDirX, keyDirY, keyDirZ).normalize();
      keyLight.position.set(
        sunOrbitCenter.x + keyDir.x * lightDist,
        sunOrbitCenter.y + keyDir.y * lightDist,
        sunOrbitCenter.z + keyDir.z * lightDist
      );
      keyLight.target.position.copy(sunOrbitCenter);
      keyLight.target.updateMatrixWorld();

      const keyColor = new THREE.Color(0x8ab4f8)
        .lerp(new THREE.Color(0xff9a58), Math.max(0, Math.min(1, twilightFactor * 0.95 + goldenFactor * 0.85)))
        .lerp(new THREE.Color(0xfff8eb), dayFactor * (1 - goldenFactor * 0.45));
      const keyInt = 0.22 * nightFactor + 1.15 * twilightFactor + (1.38 + 0.42 * dayFactor) * Math.max(dayFactor, goldenFactor * 0.88);
      keyLight.color.copy(keyColor);
      keyLight.intensity = Math.max(0.22, Math.min(1.88, keyInt));

      const hemiSky = new THREE.Color(0x4c628a)
        .lerp(new THREE.Color(0xffb48a), Math.max(0, Math.min(1, twilightFactor * 0.85 + goldenFactor * 0.65)))
        .lerp(new THREE.Color(0xdbeafe), dayFactor);
      const hemiGround = new THREE.Color(0x161b26)
        .lerp(new THREE.Color(0x5a4640), twilightFactor)
        .lerp(new THREE.Color(0x78716c), dayFactor);
      const hemiInt = 0.26 * nightFactor + 0.56 * twilightFactor + 0.94 * dayFactor;
      hemiLight.color.copy(hemiSky);
      hemiLight.groundColor.copy(hemiGround);
      hemiLight.intensity = Math.max(0.24, hemiInt);

      const rimColor = new THREE.Color(0x64748b)
        .lerp(new THREE.Color(0x94a3d8), twilightFactor)
        .lerp(new THREE.Color(0xc7d2fe), dayFactor);
      rimLight.color.copy(rimColor);
      rimLight.intensity = 0.14 * nightFactor + 0.26 * twilightFactor + 0.4 * dayFactor;
      rimLight.position.set(
        sunOrbitCenter.x - keyDir.x * 14,
        sunOrbitCenter.y + 8,
        sunOrbitCenter.z - keyDir.z * 14
      );

      const groundColor = new THREE.Color(0x10182a)
        .lerp(new THREE.Color(dark ? 0x261d1c : 0xdcb39b), Math.max(0, Math.min(1, twilightFactor * 0.85 + goldenFactor * 0.45)))
        .lerp(new THREE.Color(dark ? 0x1c1b18 : 0xf1f5f9), dayFactor * (1 - goldenFactor * 0.35));
      groundMat.color.copy(groundColor);

      const bgColor = horizonColor.clone();
      scene.background = bgColor;
      const fogDensity = 0.0085 + nightFactor * 0.004 + twilightFactor * 0.0025;
      scene.fog = new THREE.FogExp2(bgColor.getHex(), fogDensity);

      const exposure = 0.96 * nightFactor + 1.0 * twilightFactor + 1.06 * dayFactor;
      const lightScale = 1.55 * nightFactor + 1.26 * twilightFactor + 0.72 * dayFactor;
      renderer.toneMappingExposure = Math.max(0.95, exposure);
      renderer.shadowMap.needsUpdate = true;

      const isCucFaretti = Boolean(lights.cucina_faretti);
      const isCucSnack = Boolean(lights.cucina_snack);
      const isSalLamp = Boolean(lights.salone_lampadario);
      const isSalFaretti = Boolean(lights.salone_faretti);

      if (cucinaFarettoBulbMat) {
        cucinaFarettoBulbMat.color.setHex(isCucFaretti ? 0xfffbeb : 0xcbd5e1);
        cucinaFarettoBulbMat.emissive.setHex(isCucFaretti ? 0xfff3c4 : 0x000000);
        cucinaFarettoBulbMat.emissiveIntensity = isCucFaretti ? 2.4 : 0;
      }
      if (cucinaFarettiLight) {
        cucinaFarettiLight.intensity = isCucFaretti ? 5.2 * lightScale : 0;
      }

      if (cucinaSnackBulbMat) {
        cucinaSnackBulbMat.color.setHex(isCucSnack ? 0xfffbeb : 0xd6d3d1);
        cucinaSnackBulbMat.emissive.setHex(isCucSnack ? 0xffd27d : 0x000000);
        cucinaSnackBulbMat.emissiveIntensity = isCucSnack ? 2.8 : 0;
      }
      if (cucinaSnackLight) {
        cucinaSnackLight.intensity = isCucSnack ? 4.6 * lightScale : 0;
      }

      if (saloneChandelierBulbMat) {
        saloneChandelierBulbMat.color.setHex(isSalLamp ? 0xfffbeb : 0xd6d3d1);
        saloneChandelierBulbMat.emissive.setHex(isSalLamp ? 0xfef08a : 0x000000);
        saloneChandelierBulbMat.emissiveIntensity = isSalLamp ? 2.8 : 0;
      }
      if (saloneChandelierLight) {
        saloneChandelierLight.intensity = isSalLamp ? 8.5 * lightScale : 0;
      }

      if (saloneFarettoBulbMat) {
        saloneFarettoBulbMat.color.setHex(isSalFaretti ? 0xfffbeb : 0xcbd5e1);
        saloneFarettoBulbMat.emissive.setHex(isSalFaretti ? 0xfef3c7 : 0x000000);
        saloneFarettoBulbMat.emissiveIntensity = isSalFaretti ? 2.4 : 0;
      }
      for (const pl of saloneFarettiLights) {
        pl.intensity = isSalFaretti ? 5.2 * lightScale : 0;
      }

      lightSwitchControls.forEach(({ btn, ledMat }, key) => {
        const on = Boolean(lights[key]);
        btn.rotation.x = on ? 0.14 : -0.14;
        ledMat.color.setHex(on ? 0x4ade80 : 0x94a3b8);
        ledMat.emissive.setHex(on ? 0x22c55e : 0x000000);
        ledMat.emissiveIntensity = on ? 1.8 : 0;
      });

      requestRender();
    }

    function syncTheme() {
      const dark = isDarkRef.current;
      const tod = timeOfDayRef.current;
      const darkGrid = dark || tod === 'notte';
      groundGroup.remove(gridHelper);
      gridHelper.dispose();
      gridHelper = new THREE.GridHelper(
        36,
        36,
        darkGrid ? 0x3f3d38 : 0xcbd5e1,
        darkGrid ? 0x262522 : 0xe2e8f0
      );
      gridHelper.position.set(0, -0.005, 5);
      groundGroup.add(gridHelper);
      syncLighting();
    }

    function rebuildGeometry() {
      const cur = modelRef.current;
      const dark = isDarkRef.current;
      while (modelRoot.children.length > 0) {
        const child = modelRoot.children[0];
        modelRoot.remove(child);
        disposeObjectSubtree(child, protectedTextures);
      }
      renderer.renderLists.dispose();
      spotlightsRoot = null;
      furnitureRoot = null;
      kitchenSouthPaintingGroup = null;
      saloneEastSouthPhotosGroup = null;
      saloneWestSouthPaintingGroup = null;
      saloneFarettoBulbMat = null;
      saloneChandelierBulbMat = null;
      cucinaSnackBulbMat = null;
      cucinaFarettoBulbMat = null;
      saloneFarettiLights = [];
      saloneChandelierLight = null;
      cucinaSnackLight = null;
      cucinaFarettiLight = null;
      lightSwitchControls.clear();
      baseClickableTargets = [];
      compositeFurnitureClickables = [];
      bareWallClickables = [];
      furnitureClickableTargets = [];
      clickableTargets = [];
      faceVisuals.clear();
      segmentHighlightVisuals.clear();
      compositeWallHighlightVisuals.clear();
      wallpaperVisuals.clear();
      openingVisuals.clear();
      compositeVisuals.clear();
      furnitureVisuals.clear();
      curtainVisuals.clear();
      laundryCabinetDoorPivot = null;
      boilerDoorLeftPivot = null;
      boilerDoorRightPivot = null;
      ovenDrawerSlideGroup = null;
      ovenUpperDoorPivot = null;
      ovenDoorPivot = null;
      microwaveDoorPivot = null;
      fridgeUpperDoorPivot = null;
      fridgeLowerDoorPivot = null;
      fridgeFreezerDrawers = [];
      pantryUpperDoorPivot = null;
      pantryLowerDoorPivot = null;
      inductionTopDrawerSlide = null;
      inductionBotDrawerSlide = null;
      inductionCutleryTraySlide = null;
      dishwasherDoorPivot = null;
      peninsulaPantryDoorPivot = null;
      kitchenHoodDoorPivot = null;
      kitchenPensileSudDoorPivot = null;
      kitchenWindowLeftPivot = null;
      kitchenWindowRightPivot = null;
      kitchenWindowLeftCurtainGroup = null;
      kitchenWindowRightCurtainGroup = null;
      bathWindowCurtainGroups = [];
      sideboardLeftDoorPivot = null;
      sideboardRightDoorPivot = null;
      tvLowboardLeftDrawerSlide = null;
      tvLowboardRightDrawerSlide = null;
      tvWallLeftFlapPivot = null;
      tvWallRightFlapPivot = null;
      kitchenSouthTopDrawerSlide = null;
      kitchenSouthBotDrawerSlide = null;
      kitchenDrawer40Slide = null;
      kitchenSinkTopDrawerSlide = null;
      kitchenSinkBotDrawerSlide = null;
      wardrobeDoorPivots = [];
      ripostiglioHookPivots = [];
      mauJunctionCoverGroup = null;
      mauJunctionScrewGroups = [];
      ripPanelsCoverRigs = [];
      corrDehumidGrillePivot = null;
      corrDehumidFilterGroup = null;
      bedLiftPivot = null;
      nightstandDrawersById.clear();
      dresserDrawerGroups = [];
      bathPrincipaleDrawerGroups = [];
      bathOspitiDrawerGroups = [];
      const renderedBaseboardFaceIds = new Set<string>();

      const houseWoodTex = getWoodParquetTex(dark);
      const terraceTileTex = getTerraceTileTex(dark);

      // Materials
      const exactWallMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xd6d3ce : 0xf7f5f0,
        roughness: 0.88,
        metalness: 0.0,
      });
      const exactWallTopMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xa8a29e : 0xd6d3d1,
        roughness: 0.82,
        metalness: 0.0,
      });
      const exactEdgeLineMat = new THREE.LineBasicMaterial({
        color: dark ? 0x78716c : 0x94a3b8,
        transparent: true,
        opacity: 0.6,
      });

      const estWallMat = new THREE.MeshStandardMaterial({
        color: dark ? 0x7dd3fc : 0x64748b,
        roughness: 0.35,
        metalness: 0.04,
        transparent: true,
        opacity: dark ? 0.16 : 0.18,
        depthWrite: false,
      });
      const estEdgeLineMat = new THREE.LineBasicMaterial({
        color: dark ? 0x7dd3fc : 0x475569,
        transparent: true,
        opacity: dark ? 0.42 : 0.36,
      });

      const houseFloorMat = new THREE.MeshStandardMaterial({
        map: houseWoodTex,
        roughness: 0.68,
        metalness: 0.02,
      });
      const terraceFloorMat = new THREE.MeshStandardMaterial({
        map: terraceTileTex,
        roughness: 0.78,
        metalness: 0.02,
      });
      const terraceSlabEdgeMat = new THREE.MeshStandardMaterial({
        color: dark ? 0x78716c : 0xd6d0c6,
        roughness: 0.86,
      });
      const baseboardMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xf1f5f9 : 0xffffff,
        roughness: 0.38,
        metalness: 0.03,
      });

      // 1. Floors for the entire house (East-West wood-effect planks indoors + outdoor ceramic tiles on Terrazza)
      for (const rm of cur.rooms) {
        const isOutdoor = Boolean(rm.isOutdoor);
        for (const rect of rm.floorRects) {
          const rw = rect.x2 - rect.x1;
          const rd = rect.z2 - rect.z1;
          if (rw < 0.02 || rd < 0.02) continue;
          const cx = (rect.x1 + rect.x2) / 2;
          const cz = (rect.z1 + rect.z2) / 2;
          if (isOutdoor) {
            const slabH = 0.11;
            const cy = 0.012 - slabH / 2;
            const geo = new THREE.BoxGeometry(rw, slabH, rd);
            applyTerraceTileUVs(geo, cx, cy, cz);
            const mesh = new THREE.Mesh(geo, [
              terraceSlabEdgeMat,
              terraceSlabEdgeMat,
              terraceFloorMat,
              terraceSlabEdgeMat,
              terraceSlabEdgeMat,
              terraceSlabEdgeMat,
            ]);
            mesh.position.set(cx, cy, cz);
            mesh.receiveShadow = true;
            modelRoot.add(mesh);
          } else {
            const cy = 0.008;
            const geo = new THREE.BoxGeometry(rw, 0.016, rd);
            applyEastWestFloorUVs(geo, cx, cy, cz);
            const mesh = new THREE.Mesh(geo, houseFloorMat);
            mesh.position.set(cx, cy, cz);
            mesh.receiveShadow = true;
            modelRoot.add(mesh);
          }
        }
        if (rm.floorQuads) {
          for (const quad of rm.floorQuads) {
            if (quad.length < 3) continue;
            const shape = new THREE.Shape();
            shape.moveTo(quad[0].x, -quad[0].z);
            for (let qi = 1; qi < quad.length; qi++) {
              shape.lineTo(quad[qi].x, -quad[qi].z);
            }
            shape.closePath();
            const geo = new THREE.ExtrudeGeometry(shape, {
              depth: 0.016,
              bevelEnabled: false,
            });
            geo.rotateX(-Math.PI / 2);
            applyEastWestFloorUVs(geo, 0, 0, 0);
            const mesh = new THREE.Mesh(geo, houseFloorMat);
            mesh.receiveShadow = true;
            modelRoot.add(mesh);
          }
        }
      }

      // 2. Wall volumes (exact opaque vs estimated transparent; supports skewed quads via x1South/x2South)
      for (const wb of cur.walls) {
        const h = wb.y2 - wb.y1;
        const isSkewed =
          (wb.x1South !== undefined && Math.abs(wb.x1South - wb.x1) > 0.0005) ||
          (wb.x2South !== undefined && Math.abs(wb.x2South - wb.x2) > 0.0005);

        let geo: THREE.BufferGeometry;
        let meshPos: THREE.Vector3;

        if (isSkewed) {
          const x1S = wb.x1South ?? wb.x1;
          const x2S = wb.x2South ?? wb.x2;
          const shape = new THREE.Shape();
          shape.moveTo(x1S, -wb.z2);
          shape.lineTo(x2S, -wb.z2);
          shape.lineTo(wb.x2, -wb.z1);
          shape.lineTo(wb.x1, -wb.z1);
          shape.closePath();
          geo = new THREE.ExtrudeGeometry(shape, {
            depth: h,
            bevelEnabled: false,
          });
          geo.rotateX(-Math.PI / 2);
          meshPos = new THREE.Vector3(0, wb.y1, 0);
        } else {
          const w = wb.x2 - wb.x1;
          const d = wb.z2 - wb.z1;
          geo = new THREE.BoxGeometry(w, h, d);
          meshPos = new THREE.Vector3(
            (wb.x1 + wb.x2) / 2,
            (wb.y1 + wb.y2) / 2,
            (wb.z1 + wb.z2) / 2
          );
        }

        const mesh = wb.isExact
          ? new THREE.Mesh(
              geo,
              isSkewed
                ? [exactWallTopMat, exactWallMat]
                : [
                    exactWallMat,
                    exactWallMat,
                    exactWallTopMat,
                    exactWallMat,
                    exactWallMat,
                    exactWallMat,
                  ]
            )
          : new THREE.Mesh(geo, estWallMat);
        mesh.position.copy(meshPos);
        mesh.castShadow = wb.isExact && !isSoftwareGl;
        mesh.receiveShadow = wb.isExact;
        modelRoot.add(mesh);

        const edges = new THREE.EdgesGeometry(geo, 20);
        const edgeLines = new THREE.LineSegments(
          edges,
          wb.isExact ? exactEdgeLineMat : estEdgeLineMat
        );
        edgeLines.position.copy(mesh.position);
        modelRoot.add(edgeLines);
      }

      // 3. White baseboard trim (7.5 cm H x 1 cm D) inside confirmed or structurally built indoor wall faces
      for (const face of cur.faces) {
        if (
          face.roomId === 'terrazza_est' ||
          face.roomId === 'bagno_ospiti' ||
          face.roomId === 'bagno_principale'
        ) {
          continue;
        }
        const fMinX = Math.min(face.x1, face.x2);
        const fMaxX = Math.max(face.x1, face.x2);
        const fMinZ = Math.min(face.z1, face.z2);
        const fMaxZ = Math.max(face.z1, face.z2);
        const hasSolidBacking =
          face.isExact ||
          cur.walls.some((wb) => {
            if (!wb.isExact || wb.y1 > 0.1) return false;
            const wbMinX = Math.min(wb.x1, wb.x1South ?? wb.x1);
            const wbMaxX = Math.max(wb.x2, wb.x2South ?? wb.x2);
            if (Math.abs(face.nx) > 0.5) {
              const sideMatch =
                face.nx > 0 ? Math.abs(wbMaxX - fMinX) < 0.05 : Math.abs(wbMinX - fMinX) < 0.05;
              return sideMatch && fMinZ < wb.z2 - 0.02 && fMaxZ > wb.z1 + 0.02;
            }
            if (Math.abs(face.nz) > 0.5) {
              const sideMatch =
                face.nz > 0 ? Math.abs(wb.z2 - fMinZ) < 0.05 : Math.abs(wb.z1 - fMinZ) < 0.05;
              return sideMatch && fMinX < wbMaxX - 0.02 && fMaxX > wbMinX + 0.02;
            }
            return false;
          });
        if (!hasSolidBacking) continue;
        const dx = face.x2 - face.x1;
        const dz = face.z2 - face.z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.04) continue;
        renderedBaseboardFaceIds.add(face.id);
        const angle = Math.atan2(dz, dx);
        const trimGeo = new THREE.BoxGeometry(len, 0.075, 0.01);
        const trim = new THREE.Mesh(trimGeo, baseboardMat);
        trim.position.set(
          (face.x1 + face.x2) / 2 + face.nx * 0.005,
          0.016 + 0.075 / 2,
          (face.z1 + face.z2) / 2 + face.nz * 0.005
        );
        trim.rotation.y = -angle;
        trim.receiveShadow = true;
        modelRoot.add(trim);
      }

      // 4. Composite Architectural Openings (Porta & Vetrata di Camera Maurizio)
      const whiteWoodMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.36,
        metalness: 0.02,
      });
      const whiteTrimMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.42,
        metalness: 0.02,
      });
      const brushedMetalMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        roughness: 0.24,
        metalness: 0.9,
      });
      const vetrataOuterBeigeMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xc7aa8b : 0xc2a586,
        roughness: 0.44,
        metalness: 0.06,
      });
      const glassFrameMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xb59574 : 0xb08f6e,
        roughness: 0.34,
        metalness: 0.14,
      });
      const glassPaneMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.14,
        roughness: 0.08,
        transparent: true,
        opacity: isLowCostGlass ? 0.34 : 0.38,
      });
      const swingArcMat = new THREE.LineBasicMaterial({
        color: dark ? 0x94a3b8 : 0x64748b,
        transparent: true,
        opacity: 0.55,
      });

      const faceById = new Map(cur.faces.map((f) => [f.id, f]));
      const openingById = new Map(cur.openings.map((o) => [o.id, o]));
      const furnitureById = new Map<string, MappaFurnitureItem>(
        cur.furniture.map((f) => [f.id, f])
      );
      const uniqueSegmentByTargetKey = new Map<
        string,
        { group: MappaCompositeWallGroup; segment: MappaCompositeSegment }
      >();
      const corniceSegsByOpeningId = new Map<
        string,
        Array<{
          group: MappaCompositeWallGroup;
          segment: MappaCompositeSegment;
          midX: number;
          midZ: number;
        }>
      >();
      const segMultiKeys = new Set<string>();
      for (const cg of cur.compositeWalls) {
        const cgDx = cg.x2 - cg.x1;
        const cgDz = cg.z2 - cg.z1;
        const cgLen = Math.hypot(cgDx, cgDz) || 1;
        const cgUx = cgDx / cgLen;
        const cgUz = cgDz / cgLen;
        const segSum = cg.segments.reduce((s, item) => s + item.lengthM, 0) || cgLen;
        const scale = cgLen / segSum;
        let acc = 0;
        for (const seg of cg.segments) {
          const isCorniceOpeningSeg =
            seg.kind === 'opening' && seg.id.includes('cornice');
          if (!isCorniceOpeningSeg) {
            const targetKey = `${seg.targetKind}:${seg.targetId}`;
            if (uniqueSegmentByTargetKey.has(targetKey)) {
              segMultiKeys.add(targetKey);
            } else {
              uniqueSegmentByTargetKey.set(targetKey, { group: cg, segment: seg });
            }
          }
          if (isCorniceOpeningSeg) {
            const segMid = (acc + seg.lengthM / 2) * scale;
            const list = corniceSegsByOpeningId.get(seg.targetId) ?? [];
            list.push({
              group: cg,
              segment: seg,
              midX: cg.x1 + cgUx * segMid,
              midZ: cg.z1 + cgUz * segMid,
            });
            corniceSegsByOpeningId.set(seg.targetId, list);
          }
          acc += seg.lengthM;
        }
      }
      segMultiKeys.forEach((k) => uniqueSegmentByTargetKey.delete(k));

      const pointToSegmentDist = (
        px: number,
        pz: number,
        ax: number,
        az: number,
        bx: number,
        bz: number
      ): number => {
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz;
        if (lenSq < 1e-8) return Math.hypot(px - ax, pz - az);
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
        return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
      };

      const resolveOpeningCorniceSel = (
        targetOp: MappaOpening,
        localX: number,
        rotY: number,
        maxDist = 0.25
      ): MappaSelection | null => {
        const opCorniceSegs = corniceSegsByOpeningId.get(targetOp.id);
        if (!opCorniceSegs || opCorniceSegs.length === 0) return null;
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);
        const wx = targetOp.cx + localX * cosR;
        const wz = targetOp.cz - localX * sinR;
        let bestMatch: (typeof opCorniceSegs)[number] | null = null;
        let bestDist = maxDist;
        for (const entry of opCorniceSegs) {
          const d = Math.hypot(entry.midX - wx, entry.midZ - wz);
          if (d < bestDist) {
            bestDist = d;
            bestMatch = entry;
          }
        }
        if (!bestMatch) return null;
        return {
          kind: 'opening',
          opening: targetOp,
          focusPart: 'upper',
          compositeGroupId: bestMatch.group.id,
          compositeSegmentId: bestMatch.segment.id,
        };
      };

      const getOrderedOpeningSegs = (targetOp: MappaOpening, rotY: number) => {
        const preferredCg = targetOp.compositeGroupId
          ? cur.compositeWalls.find((c) => c.id === targetOp.compositeGroupId)
          : undefined;
        const cg =
          preferredCg &&
          preferredCg.segments.some(
            (s) => s.targetKind === 'opening' && s.targetId === targetOp.id
          )
            ? preferredCg
            : cur.compositeWalls.find((c) =>
                c.segments.some((s) => s.targetKind === 'opening' && s.targetId === targetOp.id)
              );
        if (!cg) return null;
        const dx = cg.x2 - cg.x1;
        const dz = cg.z2 - cg.z1;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len;
        const uz = dz / len;
        const segSum = cg.segments.reduce((sum, s) => sum + s.lengthM, 0) || len;
        const scale = len / segSum;
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);
        const items: Array<{
          seg: MappaCompositeSegment;
          cgId: MappaCompositeWallGroup['id'];
          localX: number;
        }> = [];
        let acc = 0;
        for (const seg of cg.segments) {
          if (seg.targetKind === 'opening' && seg.targetId === targetOp.id) {
            const mid = (acc + seg.lengthM / 2) * scale;
            const wx = cg.x1 + ux * mid;
            const wz = cg.z1 + uz * mid;
            const lx = (wx - targetOp.cx) * cosR - (wz - targetOp.cz) * sinR;
            items.push({ seg, cgId: cg.id, localX: lx });
          }
          acc += seg.lengthM;
        }
        items.sort((a, b) => a.localX - b.localX);
        return items.length > 0 ? { cgId: cg.id, items } : null;
      };

      for (const op of cur.openings) {
        const group = new THREE.Group();
        group.position.set(op.cx, 0, op.cz);
        group.rotation.y =
          (op.orientation === 'v' ? -Math.PI / 2 : 0) + (op.yawOffsetRad ?? 0);
        modelRoot.add(group);

        const wallD = op.wallThicknessM;
        const cSide = op.corniceSideM;
        const cTop = op.corniceTopM;
        const halfW = op.widthM / 2;
        const orderedOpSegs = getOrderedOpeningSegs(op, group.rotation.y);

        if (op.kind === 'door') {
          const uniqueOpSeg = uniqueSegmentByTargetKey.get(`opening:${op.id}`);
          const doorLeafSel: MappaSelection = {
            kind: 'opening',
            opening: op,
            focusPart: uniqueOpSeg ? 'upper' : 'leaf',
            compositeGroupId: uniqueOpSeg?.group.id ?? op.compositeGroupId,
            compositeSegmentId: uniqueOpSeg?.segment.id,
          };
          const doorUpperSel: MappaSelection = {
            ...doorLeafSel,
            focusPart: 'upper',
          };
          let doorPivot: THREE.Group | undefined;
          const isSliding = op.doorStyle === 'sliding';
          const nLocal =
            op.orientation === 'v' ? -(op.inwardNormalX || 1) : op.inwardNormalZ || -1;
          const hingeSign = op.hingeAtStart ? -1 : 1;
          const leafDir: 1 | -1 = op.hingeAtStart ? 1 : -1;
          const swingSign: 1 | -1 = -leafDir * nLocal >= 0 ? 1 : -1;
          const slideAxisSign: 1 | -1 = op.slideDirection ?? -1;
          const jambT = 0.024;
          const leafW = op.widthM - jambT * 2;
          const slideMaxM = isSliding ? Math.max(0.1, leafW - 0.07) : 0;
          const corniceDepth = op.corniceDepthM ?? wallD + 0.032;
          const isWideOpenDoor = op.id === 'op_porta_ripostiglio';
          const doorMaxOpenRad = isWideOpenDoor ? Math.PI : Math.PI * 0.5;

          if (!op.skipPhysicalMesh) {
            const corniceTrimMat = op.corniceColorHex
              ? new THREE.MeshStandardMaterial({
                  color: new THREE.Color(op.corniceColorHex),
                  roughness: 0.36,
                  metalness: 0.38,
                })
              : whiteTrimMat;

            // Jamb reveals inside wall thickness
            const leftJamb = new THREE.Mesh(
              new THREE.BoxGeometry(jambT, op.heightM, wallD + 0.008),
              corniceTrimMat
            );
            leftJamb.position.set(-halfW + jambT / 2, op.heightM / 2, 0);
            leftJamb.layers.enable(1);
            leftJamb.userData.selection = doorLeafSel;
            group.add(leftJamb);
            clickableTargets.push(leftJamb);

            const rightJamb = new THREE.Mesh(
              new THREE.BoxGeometry(jambT, op.heightM, wallD + 0.008),
              corniceTrimMat
            );
            rightJamb.position.set(halfW - jambT / 2, op.heightM / 2, 0);
            rightJamb.layers.enable(1);
            rightJamb.userData.selection = doorLeafSel;
            group.add(rightJamb);
            clickableTargets.push(rightJamb);

            const topJamb = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, jambT, wallD + 0.008),
              corniceTrimMat
            );
            topJamb.position.set(0, op.heightM - jambT / 2, 0);
            topJamb.layers.enable(1);
            topJamb.userData.selection = doorLeafSel;
            group.add(topJamb);
            clickableTargets.push(topJamb);

            // Exterior & interior cornici driven by exact measured segment widths (left/right may differ)
            const doorSegs = orderedOpSegs && orderedOpSegs.items.length === 3 ? orderedOpSegs : null;
            const leftCorniceW = doorSegs ? Math.max(0.0005, doorSegs.items[0].seg.lengthM) : cSide;
            const rightCorniceW = doorSegs ? Math.max(0.0005, doorSegs.items[2].seg.lengthM) : cSide;
            if (leftCorniceW >= 0.0005) {
              const leftCornice = new THREE.Mesh(
                new THREE.BoxGeometry(leftCorniceW, op.heightM + cTop, corniceDepth),
                corniceTrimMat
              );
              leftCornice.position.set(-halfW - leftCorniceW / 2, (op.heightM + cTop) / 2, 0);
              leftCornice.castShadow = !isSoftwareGl;
              if (doorSegs) {
                leftCornice.layers.enable(1);
                leftCornice.userData.selection = {
                  kind: 'opening',
                  opening: op,
                  focusPart: 'upper',
                  compositeGroupId: doorSegs.cgId,
                  compositeSegmentId: doorSegs.items[0].seg.id,
                } satisfies MappaSelection;
                clickableTargets.push(leftCornice);
              }
              group.add(leftCornice);
            }

            if (rightCorniceW >= 0.0005) {
              const rightCornice = new THREE.Mesh(
                new THREE.BoxGeometry(rightCorniceW, op.heightM + cTop, corniceDepth),
                corniceTrimMat
              );
              rightCornice.position.set(halfW + rightCorniceW / 2, (op.heightM + cTop) / 2, 0);
              rightCornice.castShadow = !isSoftwareGl;
              if (doorSegs) {
                rightCornice.layers.enable(1);
                rightCornice.userData.selection = {
                  kind: 'opening',
                  opening: op,
                  focusPart: 'upper',
                  compositeGroupId: doorSegs.cgId,
                  compositeSegmentId: doorSegs.items[2].seg.id,
                } satisfies MappaSelection;
                clickableTargets.push(rightCornice);
              }
              group.add(rightCornice);
            }

            const topCornice = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, cTop, corniceDepth),
              corniceTrimMat
            );
            topCornice.position.set(0, op.heightM + cTop / 2, 0);
            topCornice.castShadow = !isSoftwareGl;
            topCornice.layers.enable(1);
            topCornice.userData.selection = doorUpperSel;
            group.add(topCornice);
            clickableTargets.push(topCornice);

            if (isSliding) {
              // Sliding Pocket Door Leaf (centered inside pocket wall thickness, slides along local X)
              doorPivot = new THREE.Group();
              doorPivot.position.set(0, 0, 0);
              group.add(doorPivot);

              const leafH = op.heightM - jambT;
              const leafMesh = new THREE.Mesh(
                new THREE.BoxGeometry(leafW, leafH, op.leafThicknessM),
                whiteWoodMat
              );
              leafMesh.position.set(0, leafH / 2, 0);
              leafMesh.castShadow = !isSoftwareGl;
              leafMesh.receiveShadow = true;
              leafMesh.layers.enable(1);
              leafMesh.userData.selection = doorLeafSel;
              doorPivot.add(leafMesh);
              clickableTargets.push(leafMesh);

              const insetMat = new THREE.MeshStandardMaterial({
                color: 0xe2e8f0,
                roughness: 0.45,
              });
              const groove = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 0.18, op.heightM - 0.34, op.leafThicknessM + 0.004),
                insetMat
              );
              groove.position.copy(leafMesh.position);
              doorPivot.add(groove);

              const innerPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 0.22, op.heightM - 0.38, op.leafThicknessM + 0.006),
                whiteWoodMat
              );
              innerPanel.position.copy(leafMesh.position);
              doorPivot.add(innerPanel);

              // Flush pocket-door pulls on both sides near trailing edge (South side when slideDirection=-1)
              const pullX = -slideAxisSign * (leafW / 2 - 0.052);
              for (const sideSign of [-1, 1]) {
                const pocketPull = new THREE.Mesh(
                  new THREE.BoxGeometry(0.036, 0.125, 0.008),
                  brushedMetalMat
                );
                pocketPull.position.set(pullX, 1.02, sideSign * (op.leafThicknessM / 2 + 0.003));
                doorPivot.add(pocketPull);
              }

              // Subtle top aluminum rail & floor sliding guide line
              const railBar = new THREE.Mesh(
                new THREE.BoxGeometry(op.widthM - jambT * 2, 0.012, 0.036),
                brushedMetalMat
              );
              railBar.position.set(0, op.heightM - jambT - 0.006, 0);
              group.add(railBar);

              const guideLine = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(-leafW / 2, 0.019, 0),
                  new THREE.Vector3(leafW / 2, 0.019, 0),
                ]),
                swingArcMat
              );
              group.add(guideLine);
            } else {
              // Pivoted White Door Leaf (thick 4.5 cm) opening inward (nLocal * Z in local space)
              const basePivotZ = nLocal * (wallD / 2 - op.leafThicknessM / 2);
              const proudPivotZ = isWideOpenDoor
                ? nLocal * ((wallD / 2 + corniceDepth / 2 + 0.002) / 2)
                : basePivotZ;
              doorPivot = new THREE.Group();
              doorPivot.position.set(hingeSign * (halfW - jambT), 0, proudPivotZ);
              group.add(doorPivot);

              const doorLeafMount = new THREE.Group();
              doorLeafMount.position.z = basePivotZ - proudPivotZ;
              doorPivot.add(doorLeafMount);

              const leafMesh = new THREE.Mesh(
                new THREE.BoxGeometry(leafW, op.heightM - jambT, op.leafThicknessM),
                whiteWoodMat
              );
              leafMesh.position.set(leafDir * (leafW / 2), (op.heightM - jambT) / 2, 0);
              leafMesh.castShadow = !isSoftwareGl;
              leafMesh.receiveShadow = true;
              leafMesh.layers.enable(1);
              leafMesh.userData.selection = doorLeafSel;
              doorLeafMount.add(leafMesh);
              clickableTargets.push(leafMesh);

              // Subtle recessed door panels for architectural craft
              const insetMat = new THREE.MeshStandardMaterial({
                color: 0xe2e8f0,
                roughness: 0.45,
              });
              const groove = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 0.18, op.heightM - 0.34, op.leafThicknessM + 0.004),
                insetMat
              );
              groove.position.copy(leafMesh.position);
              doorLeafMount.add(groove);

              const innerPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 0.22, op.heightM - 0.38, op.leafThicknessM + 0.006),
                whiteWoodMat
              );
              innerPanel.position.copy(leafMesh.position);
              doorLeafMount.add(innerPanel);

              // Metallic handles (both sides) + hinge barrels
              for (const sideSign of [-1, 1]) {
                const rose = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.025, 0.025, 0.008, 16),
                  brushedMetalMat
                );
                rose.rotation.x = Math.PI / 2;
                rose.position.set(
                  leafDir * (leafW - 0.075),
                  1.02,
                  sideSign * (op.leafThicknessM / 2 + 0.004)
                );
                doorLeafMount.add(rose);

                const lever = new THREE.Mesh(
                  new THREE.BoxGeometry(0.115, 0.016, 0.018),
                  brushedMetalMat
                );
                lever.position.set(
                  leafDir * (leafW - 0.12),
                  1.02,
                  sideSign * (op.leafThicknessM / 2 + 0.028)
                );
                doorLeafMount.add(lever);
              }

              for (const hy of [0.28, 1.05, 1.82]) {
                const hinge = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12),
                  brushedMetalMat
                );
                hinge.position.set(0, hy, isWideOpenDoor ? 0 : nLocal * (op.leafThicknessM / 2));
                doorPivot.add(hinge);
              }

              if (op.id === 'op_porta_ingresso') {
                // Armored door peephole + upper lock escutcheon
                const peephole = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.011, 0.011, op.leafThicknessM + 0.014, 14),
                  brushedMetalMat
                );
                peephole.rotation.x = Math.PI / 2;
                peephole.position.set(leafDir * (leafW * 0.5), 1.56, 0);
                doorLeafMount.add(peephole);

                const secCylinder = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.022, 0.022, op.leafThicknessM + 0.012, 16),
                  brushedMetalMat
                );
                secCylinder.rotation.x = Math.PI / 2;
                secCylinder.position.set(leafDir * (leafW - 0.075), 1.44, 0);
                doorLeafMount.add(secCylinder);
              }

              if (op.id === 'op_porta_ripostiglio') {
                // 3-panel vertical mirror on the door face visible from Salone when open (-nLocal)
                const mirrorZ = -nLocal * (op.leafThicknessM / 2 + 0.005);
                const mirrorW = Math.min(0.32, leafW * 0.4);
                const panelH = 0.36;
                const mirrorGap = 0.006;
                const mirrorMat = new THREE.MeshStandardMaterial({
                  color: 0xdbeafe,
                  roughness: 0.06,
                  metalness: 0.92,
                });
                const mirrorBackMat = new THREE.MeshStandardMaterial({
                  color: 0x94a3b8,
                  roughness: 0.35,
                  metalness: 0.5,
                });
                for (let pi = 0; pi < 3; pi++) {
                  const py = 0.72 + pi * (panelH + mirrorGap) + panelH / 2;
                  const back = new THREE.Mesh(
                    new THREE.BoxGeometry(mirrorW + 0.008, panelH + 0.004, 0.006),
                    mirrorBackMat
                  );
                  back.position.set(leafDir * (leafW * 0.5), py, mirrorZ);
                  doorLeafMount.add(back);
                  const glass = new THREE.Mesh(
                    new THREE.BoxGeometry(mirrorW, panelH, 0.004),
                    mirrorMat
                  );
                  glass.position.set(leafDir * (leafW * 0.5), py, mirrorZ - nLocal * 0.002);
                  doorLeafMount.add(glass);
                }

                // Ripostiglio room details: 2 lower white flush hatches, and 4 grey wall clips on South wall (ceiling plafoniera is rendered as linkable furniture furn_rip_plafoniera)
                const ripRoom = cur.rooms.find((r) => r.id === 'ripostiglio');
                const ripRect = ripRoom?.floorRects?.[0];
                if (ripRect) {

                  const hatchMat = new THREE.MeshStandardMaterial({
                    color: 0xf8fafc,
                    roughness: 0.35,
                  });
                  const hatchEdgeMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });
                  for (const [hx, hw, hy, hh] of [
                    [ripRect.x2 - 0.72, 0.62, 0.28, 0.24],
                    [ripRect.x1 + 0.56, 0.44, 0.34, 0.22],
                  ]) {
                    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 0.008), hatchMat);
                    hMesh.position.set(hx, hy, ripRect.z2 - 0.005);
                    modelRoot.add(hMesh);
                    const hEdges = new THREE.LineSegments(
                      new THREE.EdgesGeometry(new THREE.BoxGeometry(hw, hh, 0.01)),
                      hatchEdgeMat
                    );
                    hEdges.position.copy(hMesh.position);
                    modelRoot.add(hEdges);
                  }
                }
              }

              if (op.id === 'op_porta_roberta') {
                // Outside/corridor-facing sky-blue/sunflower "Roberta" plaque + small wood crucifix under handle (-nLocal)
                const outLocal = -nLocal;
                const plaqueZ = outLocal * (op.leafThicknessM / 2 + 0.006);
                const plaqueX = leafDir * (leafW * 0.5);
                const plaqueBg = new THREE.Mesh(
                  new THREE.BoxGeometry(0.19, 0.11, 0.008),
                  new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.62 })
                );
                plaqueBg.position.set(plaqueX, 1.58, plaqueZ);
                doorLeafMount.add(plaqueBg);
                const plaqueGrass = new THREE.Mesh(
                  new THREE.BoxGeometry(0.19, 0.036, 0.009),
                  new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 })
                );
                plaqueGrass.position.set(plaqueX, 1.543, plaqueZ + outLocal * 0.001);
                doorLeafMount.add(plaqueGrass);
                for (const fx of [-0.068, 0.068]) {
                  const flower = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.016, 0.016, 0.006, 10),
                    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 })
                  );
                  flower.rotation.x = Math.PI / 2;
                  flower.position.set(plaqueX + fx, 1.568, plaqueZ + outLocal * 0.004);
                  doorLeafMount.add(flower);
                }
                const nameBar = new THREE.Mesh(
                  new THREE.BoxGeometry(0.11, 0.018, 0.005),
                  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
                );
                nameBar.position.set(plaqueX, 1.588, plaqueZ + outLocal * 0.004);
                doorLeafMount.add(nameBar);

                const crossMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.58 });
                const crossZ = outLocal * (op.leafThicknessM / 2 + 0.006);
                const crossX = leafDir * (leafW - 0.075);
                const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.095, 0.008), crossMat);
                crossV.position.set(crossX, 0.875, crossZ);
                doorLeafMount.add(crossV);
                const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.008), crossMat);
                crossH.position.set(crossX, 0.896, crossZ);
                doorLeafMount.add(crossH);
              }

              // Floor swing arc (nLocal * Z inward)
              const arcPts: THREE.Vector3[] = [new THREE.Vector3(0, 0.019, 0)];
              const arcSegs = isWideOpenDoor ? 48 : 24;
              for (let i = 0; i <= arcSegs; i++) {
                const th = (i / arcSegs) * doorMaxOpenRad;
                arcPts.push(
                  new THREE.Vector3(
                    leafDir * Math.cos(th) * leafW,
                    0.019,
                    nLocal * Math.sin(th) * leafW
                  )
                );
              }
              const swingArc = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints(arcPts),
                swingArcMat
              );
              swingArc.position.copy(doorPivot.position);
              group.add(swingArc);
            }
          }

          // Side-scoped raycast proxy & wall-thickness-only portion highlight.
          // Keep door/upper proxies close to the wall face so they don't protrude ~5cm into the room
          // and block neighboring narrow cornice trims from oblique camera angles.
          const wallHalf = wallD / 2;
          const corniceHalf = corniceDepth / 2;
          const sideDepth = wallHalf + 0.021;
          const sideCenterZ = nLocal * (sideDepth / 2 + 0.001);
          const corniceProxyDepth = Math.max(corniceHalf + 0.006, wallHalf + 0.025);
          const corniceProxyCenterZ = nLocal * (corniceProxyDepth / 2 + 0.001);
          const opNormal2D = {
            nx: op.orientation === 'v' ? (op.inwardNormalX || 1) : 0,
            nz: op.orientation === 'v' ? 0 : (op.inwardNormalZ || -1),
          };

          const proxyGeo = new THREE.BoxGeometry(op.widthM, op.heightM, sideDepth);
          const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
          const proxy = new THREE.Mesh(proxyGeo, proxyMat);
          proxy.position.set(0, op.heightM / 2, sideCenterZ);
          proxy.layers.enable(1);
          proxy.userData.selection = doorLeafSel;
          proxy.userData.normal2D = opNormal2D;
          group.add(proxy);
          clickableTargets.push(proxy);

          if (cSide > 0.002) {
            const opCorniceSegs = corniceSegsByOpeningId.get(op.id);
            const rotY = group.rotation.y;
            const cosR = Math.cos(rotY);
            const sinR = Math.sin(rotY);
            const roomFaces = cur.faces.filter((f) => f.roomId === op.roomId);

            for (const lx of [-halfW - cSide / 2, halfW + cSide / 2]) {
              const wx = op.cx + lx * cosR;
              const wz = op.cz - lx * sinR;

              let corniceSel: MappaSelection | null = null;
              if (opCorniceSegs && opCorniceSegs.length > 0) {
                let bestMatch: (typeof opCorniceSegs)[number] | null = null;
                let bestDist = 0.25;
                for (const entry of opCorniceSegs) {
                  const d = Math.hypot(entry.midX - wx, entry.midZ - wz);
                  if (d < bestDist) {
                    bestDist = d;
                    bestMatch = entry;
                  }
                }
                if (bestMatch) {
                  corniceSel = {
                    kind: 'opening',
                    opening: op,
                    focusPart: 'upper',
                    compositeGroupId: bestMatch.group.id,
                    compositeSegmentId: bestMatch.segment.id,
                  };
                }
              }

              if (!corniceSel) {
                let bestFace: MappaClickableFace | null = null;
                let bestFaceDist = 0.08;
                for (const rf of roomFaces) {
                  const d = pointToSegmentDist(wx, wz, rf.x1, rf.z1, rf.x2, rf.z2);
                  if (d < bestFaceDist) {
                    bestFaceDist = d;
                    bestFace = rf;
                  }
                }
                if (bestFace) {
                  const uSeg = uniqueSegmentByTargetKey.get(`face:${bestFace.id}`);
                  corniceSel = {
                    kind: 'face',
                    face: bestFace,
                    compositeGroupId: uSeg?.group.id ?? bestFace.compositeGroupId,
                    compositeSegmentId: uSeg?.segment.id,
                  };
                }
              }

              if (corniceSel) {
                const cProxy = new THREE.Mesh(
                  new THREE.BoxGeometry(cSide, op.heightM + cTop, corniceProxyDepth),
                  proxyMat
                );
                cProxy.position.set(lx, (op.heightM + cTop) / 2, corniceProxyCenterZ);
                cProxy.layers.enable(1);
                cProxy.userData.selection = corniceSel;
                cProxy.userData.normal2D = opNormal2D;
                group.add(cProxy);
                clickableTargets.push(cProxy);
              }
            }
          }

          const opPrimaryHex = op.isExact ? 0x4f46e5 : 0x0ea5e9;
          const opFillHex = op.isExact ? 0x4f46e5 : 0x0284c7;
          const opEmissiveHex = op.isExact ? 0x4338ca : 0x0284c7;
          const opUpperEmissiveHex = op.isExact ? 0x4338ca : 0x0369a1;
          const opLineLightHex = op.isExact ? 0x818cf8 : 0x38bdf8;

          // Exact wall-thickness perimeter wireframe (no door-face overlay or solid opening volume)
          const hlGeo = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(op.widthM - 0.004, op.heightM - 0.028, wallD + 0.002)
          );
          const hlMat = new THREE.LineBasicMaterial({
            color: opPrimaryHex,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(hlGeo, hlMat);
          hlBox.position.set(0, op.heightM / 2 + 0.008, 0);
          hlBox.renderOrder = 6;
          group.add(hlBox);

          // Wall-thickness reveal strips (left jamb, right jamb, top lintel soffit) matching exact wallD
          const wallThickMat = new THREE.MeshStandardMaterial({
            color: opPrimaryHex,
            emissive: opEmissiveHex,
            emissiveIntensity: 0.72,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            side: THREE.DoubleSide,
          });

          const revealH = op.heightM - jambT;
          const jambRevealGeo = new THREE.PlaneGeometry(wallD, revealH);
          const leftJambReveal = new THREE.Mesh(jambRevealGeo, wallThickMat);
          leftJambReveal.rotation.y = Math.PI / 2;
          leftJambReveal.position.set(-halfW + jambT + 0.002, revealH / 2, 0);
          leftJambReveal.renderOrder = 5;
          group.add(leftJambReveal);

          const rightJambReveal = new THREE.Mesh(jambRevealGeo, wallThickMat);
          rightJambReveal.rotation.y = Math.PI / 2;
          rightJambReveal.position.set(halfW - jambT - 0.002, revealH / 2, 0);
          rightJambReveal.renderOrder = 5;
          group.add(rightJambReveal);

          const soffitReveal = new THREE.Mesh(
            new THREE.PlaneGeometry(op.widthM - jambT * 2, wallD),
            wallThickMat
          );
          soffitReveal.rotation.x = Math.PI / 2;
          soffitReveal.position.set(0, revealH - 0.002, 0);
          soffitReveal.renderOrder = 5;
          group.add(soffitReveal);

          // Floor threshold band showing exact wall thickness (e.g. 13 cm)
          const floorThickMat = new THREE.MeshStandardMaterial({
            color: opPrimaryHex,
            emissive: opEmissiveHex,
            emissiveIntensity: 0.85,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const floorThickStrip = new THREE.Mesh(
            new THREE.PlaneGeometry(op.widthM, wallD),
            floorThickMat
          );
          floorThickStrip.rotation.x = -Math.PI / 2;
          floorThickStrip.position.set(0, 0.022, 0);
          floorThickStrip.renderOrder = 5;
          group.add(floorThickStrip);

          // Caliper cross-bars across wall thickness (floor threshold + top lintel soffit)
          const wallThickLineMat = new THREE.LineBasicMaterial({
            color: opLineLightHex,
            transparent: true,
            opacity: 0,
          });
          const caliperPts: THREE.Vector3[] = [];
          for (const cy of [0.025, revealH - 0.004]) {
            caliperPts.push(
              new THREE.Vector3(0, cy, -wallD / 2),
              new THREE.Vector3(0, cy, wallD / 2),
              new THREE.Vector3(-0.085, cy, -wallD / 2),
              new THREE.Vector3(0.085, cy, -wallD / 2),
              new THREE.Vector3(-0.085, cy, wallD / 2),
              new THREE.Vector3(0.085, cy, wallD / 2),
              // Outline of the threshold / top thickness band
              new THREE.Vector3(-halfW, cy, -wallD / 2),
              new THREE.Vector3(halfW, cy, -wallD / 2),
              new THREE.Vector3(-halfW, cy, wallD / 2),
              new THREE.Vector3(halfW, cy, wallD / 2)
            );
          }
          const thickCaliper = new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(caliperPts),
            wallThickLineMat
          );
          thickCaliper.renderOrder = 7;
          group.add(thickCaliper);

          // Secondary subtle ticks showing full thickness including cornici (e.g. 15 cm)
          let corniceTickMat: THREE.LineBasicMaterial | undefined;
          if (op.corniceDepthM) {
            const cHalf = op.corniceDepthM / 2;
            corniceTickMat = new THREE.LineBasicMaterial({
              color: 0xfbbf24,
              transparent: true,
              opacity: 0,
            });
            const cPts: THREE.Vector3[] = [];
            for (const cy of [0.026, revealH - 0.006]) {
              cPts.push(
                new THREE.Vector3(-0.06, cy, -cHalf),
                new THREE.Vector3(0.06, cy, -cHalf),
                new THREE.Vector3(-0.06, cy, cHalf),
                new THREE.Vector3(0.06, cy, cHalf),
                new THREE.Vector3(0, cy, wallD / 2),
                new THREE.Vector3(0, cy, cHalf),
                new THREE.Vector3(0, cy, -wallD / 2),
                new THREE.Vector3(0, cy, -cHalf)
              );
            }
            const corniceCalipers = new THREE.LineSegments(
              new THREE.BufferGeometry().setFromPoints(cPts),
              corniceTickMat
            );
            corniceCalipers.renderOrder = 7;
            group.add(corniceCalipers);
          }

          // Upper wall architrave portion (y = op.heightM .. ceilingHeightM) highlight + raycast scoped to this side
          let upperPlaneMat: THREE.MeshStandardMaterial | undefined;
          let upperOutlineMat: THREE.LineBasicMaterial | undefined;
          let upperDoorColumnMat: THREE.MeshStandardMaterial | undefined;
          const upperH = cur.config.ceilingHeightM - op.heightM;
          if (upperH > 0.02) {
            const upperY = op.heightM + upperH / 2;
            const upperProxyGeo = new THREE.BoxGeometry(op.widthM, upperH, sideDepth);
            const upperProxy = new THREE.Mesh(
              upperProxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            upperProxy.position.set(0, upperY, sideCenterZ);
            upperProxy.layers.enable(1);
            upperProxy.userData.selection = doorUpperSel;
            upperProxy.userData.normal2D = opNormal2D;
            group.add(upperProxy);
            clickableTargets.push(upperProxy);

            upperPlaneMat = new THREE.MeshStandardMaterial({
              color: opFillHex,
              emissive: opUpperEmissiveHex,
              emissiveIntensity: 0.5,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperPlane = new THREE.Mesh(new THREE.PlaneGeometry(op.widthM, upperH), upperPlaneMat);
            upperPlane.position.set(0, upperY, nLocal * (wallD / 2 + 0.014));
            upperPlane.renderOrder = 5;
            group.add(upperPlane);

            upperOutlineMat = new THREE.LineBasicMaterial({
              color: opPrimaryHex,
              transparent: true,
              opacity: 0,
            });
            const upperEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, upperH, wallD)),
              upperOutlineMat
            );
            upperEdges.position.set(0, upperY, 0);
            upperEdges.renderOrder = 6;
            group.add(upperEdges);

            upperDoorColumnMat = new THREE.MeshStandardMaterial({
              color: opPrimaryHex,
              emissive: opEmissiveHex,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperDoorColumnPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(op.widthM, op.heightM),
              upperDoorColumnMat
            );
            upperDoorColumnPlane.position.set(
              0,
              op.heightM / 2,
              nLocal * (Math.max(wallD, corniceDepth) / 2 + 0.008)
            );
            upperDoorColumnPlane.renderOrder = 5;
            group.add(upperDoorColumnPlane);
          }

          const nxWorld = op.orientation === 'v' ? op.inwardNormalX || 1 : 0;
          const nzWorld = op.orientation === 'v' ? 0 : op.inwardNormalZ || -1;
          openingVisuals.set(op.id, {
            highlightBox: hlBox,
            highlightMat: hlMat,
            wallThickMat,
            wallThickLineMat,
            corniceTickMat,
            floorThickMat,
            upperPlaneMat,
            upperOutlineMat,
            upperDoorColumnMat,
            opening: op,
            labelWorldPos: new THREE.Vector3(
              op.cx + nxWorld * (wallD / 2 + 0.08),
              op.heightM + 0.28,
              op.cz + nzWorld * (wallD / 2 + 0.08)
            ),
            midLabelPos: new THREE.Vector3(
              op.cx + nxWorld * (wallD / 2 + 0.08),
              op.heightM * 0.78,
              op.cz + nzWorld * (wallD / 2 + 0.08)
            ),
            segmentWallLabelPos: new THREE.Vector3(
              op.cx + nxWorld * (wallD / 2 + 0.08),
              cur.config.ceilingHeightM + 0.16,
              op.cz + nzWorld * (wallD / 2 + 0.08)
            ),
            segmentMidWallLabelPos: new THREE.Vector3(
              op.cx + nxWorld * (wallD / 2 + 0.12),
              Math.min(1.45, cur.config.ceilingHeightM * 0.54),
              op.cz + nzWorld * (wallD / 2 + 0.12)
            ),
            doorPivot,
            doorSwingSign: swingSign,
            doorMaxOpenRad,
            doorSlideAxisSign: slideAxisSign,
            doorSlideMaxM: slideMaxM,
          });
        } else if (op.kind === 'window') {
          // FINESTRA SINGOLA CON TENDA A VETRO (Bagno Principale / Bagno Ospiti Est)
          const sillY = op.sillM ?? 1.04;
          const winH = op.heightM;
          const topY = sillY + winH;
          const nLocalVetrata: 1 | -1 =
            (op.orientation === 'v' ? -(op.inwardNormalX || 1) : op.inwardNormalZ || 1) >= 0
              ? 1
              : -1;
          // Bathroom windows: outer frame sits just a few millimeters proud of the wall (4 mm relief);
          // inner sash frame is 2 cm deep resting on top of the outer frame (total 2.4 cm from wall).
          const outerReliefM = 0.004;
          const outerExtReliefM = 0.004;
          const frameDepth = wallD + outerReliefM + outerExtReliefM;
          const sashDepth = 0.02;
          const sashRail = 0.064;
          const oakTopH = cTop >= 0.1 ? Math.max(0.02, cTop - sashRail) : cTop;

          // Outer and inner frames share the exact same color (inner frame beige); relief reads via edges & shadows
          const winOuterFrameMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcfb496 : 0xdcc4a8,
            roughness: 0.34,
            metalness: 0.08,
          });
          const winInnerFrameMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcfb496 : 0xdcc4a8,
            roughness: 0.34,
            metalness: 0.08,
          });
          const winOuterEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x3b2c1e : 0x4f3b2a,
            transparent: true,
            opacity: 0.72,
          });
          const winInnerEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x4a3726 : 0x5c4632,
            transparent: true,
            opacity: 0.8,
          });
          const addBathWinEdges = (mesh: THREE.Mesh, edgeMat: THREE.LineBasicMaterial) => {
            const rawEdges = new THREE.EdgesGeometry(mesh.geometry);
            const pos = rawEdges.attributes.position as THREE.BufferAttribute;
            const vertCoords: number[] = [];
            for (let i = 0; i < pos.count; i += 2) {
              const x1 = pos.getX(i), y1 = pos.getY(i), z1 = pos.getZ(i);
              const x2 = pos.getX(i + 1), y2 = pos.getY(i + 1), z2 = pos.getZ(i + 1);
              if (Math.abs(y2 - y1) > Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1))) {
                vertCoords.push(x1, y1, z1, x2, y2, z2);
              }
            }
            rawEdges.dispose();
            if (vertCoords.length === 0) return;
            const vertGeo = new THREE.BufferGeometry();
            vertGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertCoords, 3));
            const edges = new THREE.LineSegments(vertGeo, edgeMat);
            edges.position.copy(mesh.position);
            mesh.parent?.add(edges);
          };

          // Read exact 5 horizontal segments from compositeWalls: [outerStart, innerStart, glass, innerEnd, outerEnd]
          const winSegs = orderedOpSegs && orderedOpSegs.items.length === 5 ? orderedOpSegs : null;
          let outerStartW: number;
          let innerStartW: number;
          let paneWExact: number;
          let innerEndW: number;
          let outerEndW: number;
          if (winSegs) {
            const rawSum = winSegs.items.reduce((s, it) => s + it.seg.lengthM, 0);
            const scale = rawSum > 0.01 ? op.widthM / rawSum : 1;
            outerStartW = winSegs.items[0].seg.lengthM * scale;
            innerStartW = winSegs.items[1].seg.lengthM * scale;
            paneWExact = winSegs.items[2].seg.lengthM * scale;
            innerEndW = winSegs.items[3].seg.lengthM * scale;
            outerEndW = winSegs.items[4].seg.lengthM * scale;
          } else {
            const defStile = 0.064;
            const defOuter = cSide >= 0.1 ? Math.max(0.02, cSide - defStile) : cSide;
            outerStartW = defOuter;
            outerEndW = defOuter;
            innerStartW = defStile;
            innerEndW = defStile;
            paneWExact = Math.max(0.12, op.widthM - outerStartW - outerEndW - innerStartW - innerEndW);
          }
          const winSegSel = (idx: number): MappaSelection =>
            winSegs
              ? {
                  kind: 'opening',
                  opening: op,
                  focusPart: 'upper',
                  compositeGroupId: winSegs.cgId,
                  compositeSegmentId: winSegs.items[idx].seg.id,
                }
              : { kind: 'opening', opening: op, focusPart: 'upper' };

          const innerOpeningH = Math.max(0.12, winH - oakTopH * 2);
          if (outerStartW >= 0.0005) {
            const leftOuter = new THREE.Mesh(
              new THREE.BoxGeometry(outerStartW, innerOpeningH, frameDepth),
              winOuterFrameMat
            );
            leftOuter.position.set(-halfW + outerStartW / 2, sillY + winH / 2, 0);
            leftOuter.castShadow = !isSoftwareGl;
            leftOuter.receiveShadow = true;
            leftOuter.layers.enable(1);
            leftOuter.userData.selection = winSegs
              ? winSegSel(0)
              : (resolveOpeningCorniceSel(op, -halfW + outerStartW / 2, group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            group.add(leftOuter);
            addBathWinEdges(leftOuter, winOuterEdgeMat);
            clickableTargets.push(leftOuter);
          }

          if (outerEndW >= 0.0005) {
            const rightOuter = new THREE.Mesh(
              new THREE.BoxGeometry(outerEndW, innerOpeningH, frameDepth),
              winOuterFrameMat
            );
            rightOuter.position.set(halfW - outerEndW / 2, sillY + winH / 2, 0);
            rightOuter.castShadow = !isSoftwareGl;
            rightOuter.receiveShadow = true;
            rightOuter.layers.enable(1);
            rightOuter.userData.selection = winSegs
              ? winSegSel(4)
              : (resolveOpeningCorniceSel(op, halfW - outerEndW / 2, group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            group.add(rightOuter);
            addBathWinEdges(rightOuter, winOuterEdgeMat);
            clickableTargets.push(rightOuter);
          }

          const topOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, oakTopH, frameDepth),
            winOuterFrameMat
          );
          topOuter.position.set(0, topY - oakTopH / 2, 0);
          topOuter.castShadow = !isSoftwareGl;
          topOuter.receiveShadow = true;
          group.add(topOuter);
          addBathWinEdges(topOuter, winOuterEdgeMat);

          const botOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, oakTopH, frameDepth),
            winOuterFrameMat
          );
          botOuter.position.set(0, sillY + oakTopH / 2, 0);
          botOuter.castShadow = !isSoftwareGl;
          botOuter.receiveShadow = true;
          group.add(botOuter);
          addBathWinEdges(botOuter, winOuterEdgeMat);

          // Single tilt-turn glazed sash (cornice interna): 2 cm deep resting on top of the 4 mm outer frame
          const sashW = innerStartW + paneWExact + innerEndW;
          const sashH = innerOpeningH;
          const paneW = paneWExact;
          const paneH = Math.max(0.08, sashH - sashRail * 2);
          const hingeStart = op.hingeAtStart !== false;
          const dir: 1 | -1 = hingeStart ? 1 : -1;
          const pivotX = hingeStart ? -halfW + outerStartW : halfW - outerEndW;
          // Hinge sits at the front (innermost) face of the 2 cm sash so it swings inward cleanly off the outer frame
          const pivotZ = nLocalVetrata * (wallD / 2 + outerReliefM + sashDepth);
          const sashLocalZ = -nLocalVetrata * (sashDepth / 2);
          const paneLocalZ = -nLocalVetrata * (sashDepth - 0.005);
          const startStileW = hingeStart ? innerStartW : innerEndW;
          const endStileW = hingeStart ? innerEndW : innerStartW;
          const startSegIdx = hingeStart ? 1 : 3;
          const endSegIdx = hingeStart ? 3 : 1;
          const paneCenterLocalInPivot = dir * (startStileW + paneW / 2);
          const paneCenterInGroupX = -halfW + outerStartW + innerStartW + paneW / 2;

          const sashPivot = new THREE.Group();
          sashPivot.position.set(pivotX, sillY + oakTopH, pivotZ);
          group.add(sashPivot);

          let leftStile: THREE.Mesh | null = null;
          if (startStileW >= 0.0005) {
            leftStile = new THREE.Mesh(
              new THREE.BoxGeometry(startStileW, paneH, sashDepth),
              winInnerFrameMat
            );
            leftStile.position.set(dir * (startStileW / 2), sashH / 2, sashLocalZ);
            leftStile.castShadow = !isSoftwareGl;
            leftStile.receiveShadow = true;
            leftStile.layers.enable(1);
            leftStile.userData.selection = winSegs
              ? winSegSel(startSegIdx)
              : (resolveOpeningCorniceSel(op, pivotX + dir * (startStileW / 2), group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            sashPivot.add(leftStile);
            addBathWinEdges(leftStile, winInnerEdgeMat);
            clickableTargets.push(leftStile);
          }

          let rightStile: THREE.Mesh | null = null;
          if (endStileW >= 0.0005) {
            rightStile = new THREE.Mesh(
              new THREE.BoxGeometry(endStileW, paneH, sashDepth),
              winInnerFrameMat
            );
            rightStile.position.set(dir * (startStileW + paneW + endStileW / 2), sashH / 2, sashLocalZ);
            rightStile.castShadow = !isSoftwareGl;
            rightStile.receiveShadow = true;
            rightStile.layers.enable(1);
            rightStile.userData.selection = winSegs
              ? winSegSel(endSegIdx)
              : (resolveOpeningCorniceSel(
                  op,
                  pivotX + dir * (startStileW + paneW + endStileW / 2),
                  group.rotation.y
                ) ?? ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            sashPivot.add(rightStile);
            addBathWinEdges(rightStile, winInnerEdgeMat);
            clickableTargets.push(rightStile);
          }

          const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.02, sashW), sashRail, sashDepth),
            winInnerFrameMat
          );
          topRail.position.set(dir * (sashW / 2), sashH - sashRail / 2, sashLocalZ);
          topRail.castShadow = !isSoftwareGl;
          topRail.receiveShadow = true;
          sashPivot.add(topRail);
          addBathWinEdges(topRail, winInnerEdgeMat);

          const botRail = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.02, sashW), sashRail, sashDepth),
            winInnerFrameMat
          );
          botRail.position.set(dir * (sashW / 2), sashRail / 2, sashLocalZ);
          botRail.castShadow = !isSoftwareGl;
          botRail.receiveShadow = true;
          sashPivot.add(botRail);
          addBathWinEdges(botRail, winInnerEdgeMat);

          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.02, paneW), paneH, 0.006),
            glassPaneMat
          );
          pane.position.set(paneCenterLocalInPivot, sashH / 2, paneLocalZ);
          sashPivot.add(pane);

          // White sheer pleated/linen cafe blind (tenda a vetro) with top & bottom tension rods
          const blindMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe5e7eb : 0xfafafa,
            roughness: 0.92,
            metalness: 0.0,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
          });
          const rodMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.35,
            metalness: 0.15,
          });
          const blindW = Math.max(0.02, paneW);
          // Curtain rests on top of the 2 cm inner frame (y = sashH) and hangs down covering the upper rail + glass
          const blindH = Math.max(0.08, sashH - sashRail);
          const blindZ = nLocalVetrata * 0.004;
          const bathCurtainGroup = new THREE.Group();
          bathCurtainGroup.visible = showFurnitureRef.current;
          sashPivot.add(bathCurtainGroup);
          bathWindowCurtainGroups.push(bathCurtainGroup);

          const blindHeadRail = new THREE.Mesh(
            new THREE.BoxGeometry(blindW, 0.016, sashDepth + 0.006),
            rodMat
          );
          blindHeadRail.position.set(
            paneCenterLocalInPivot,
            sashH + 0.008,
            sashLocalZ + nLocalVetrata * 0.003
          );
          bathCurtainGroup.add(blindHeadRail);

          const blindMesh = new THREE.Mesh(new THREE.BoxGeometry(blindW, blindH, 0.004), blindMat);
          blindMesh.position.set(paneCenterLocalInPivot, sashRail + blindH / 2, blindZ);
          bathCurtainGroup.add(blindMesh);

          const botRod = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, blindW + 0.012, 12),
            rodMat
          );
          botRod.rotation.z = Math.PI / 2;
          botRod.position.set(paneCenterLocalInPivot, sashRail, blindZ + nLocalVetrata * 0.004);
          bathCurtainGroup.add(botRod);

          // Silver window handle on stile opposite hinge (flush on front face of 2 cm inner sash)
          const handleStileOffset = dir * (startStileW + paneW + Math.max(endStileW * 0.5, 0.01));
          const esc = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.068, 0.012),
            brushedMetalMat
          );
          esc.position.set(
            handleStileOffset,
            sashH * 0.44,
            nLocalVetrata * 0.006
          );
          sashPivot.add(esc);

          const lever = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.12, 0.024),
            brushedMetalMat
          );
          lever.position.set(
            handleStileOffset,
            sashH * 0.44 - 0.045,
            nLocalVetrata * 0.024
          );
          sashPivot.add(lever);

          const paneSel: MappaSelection = winSegs
            ? winSegSel(2)
            : { kind: 'opening', opening: op, focusPart: 'upper' };
          for (const sashPart of [topRail, botRail, pane]) {
            sashPart.layers.enable(1);
            sashPart.userData.selection = paneSel;
            clickableTargets.push(sashPart);
          }

          const isTerraceWin =
            op.id === 'op_finestra_bagno_principale' || op.id === 'op_finestra_bagno_ospiti';
          const winTotalInnerRelief = outerReliefM + sashDepth;
          const winProxyDepth = isTerraceWin ? wallD + outerExtReliefM + winTotalInnerRelief : wallD + 0.16;
          const winOuterProxyDepth = isTerraceWin ? frameDepth : wallD + 0.12;
          const winProxyCenterZ = isTerraceWin ? nLocalVetrata * ((winTotalInnerRelief - outerExtReliefM) / 2) : 0;
          const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
          const proxyGeo = new THREE.BoxGeometry(Math.max(0.02, paneW), winH, winProxyDepth);
          const proxy = new THREE.Mesh(proxyGeo, proxyMat);
          proxy.position.set(paneCenterInGroupX, sillY + winH / 2, winProxyCenterZ);
          proxy.layers.enable(1);
          proxy.userData.selection = paneSel;
          group.add(proxy);
          clickableTargets.push(proxy);

          for (const [cxFrame, cwFrame, segIdx, isOuter] of [
            [-halfW + outerStartW / 2, outerStartW, 0, true],
            [-halfW + outerStartW + innerStartW / 2, innerStartW, 1, false],
            [halfW - outerEndW - innerEndW / 2, innerEndW, 3, false],
            [halfW - outerEndW / 2, outerEndW, 4, true],
          ] as const) {
            if (cwFrame < 0.0005) continue;
            const cSel = winSegs
              ? winSegSel(segIdx)
              : resolveOpeningCorniceSel(op, cxFrame, group.rotation.y);
            if (!cSel) continue;
            const cProxy = new THREE.Mesh(
              new THREE.BoxGeometry(cwFrame, winH, isOuter ? winOuterProxyDepth : winProxyDepth),
              proxyMat
            );
            cProxy.position.set(cxFrame, sillY + winH / 2, isOuter ? 0 : winProxyCenterZ);
            cProxy.layers.enable(1);
            cProxy.userData.selection = cSel;
            group.add(cProxy);
            clickableTargets.push(cProxy);
          }

          const wPrimaryHex = op.isExact ? 0x4f46e5 : 0x0ea5e9;
          const wFillHex = op.isExact ? 0x4f46e5 : 0x0284c7;
          const wEmissiveHex = op.isExact ? 0x4338ca : 0x0284c7;
          const wUpperEmissiveHex = op.isExact ? 0x4338ca : 0x0369a1;

          const winHasCorniceSegs = corniceSegsByOpeningId.has(op.id);
          const winHlW = winHasCorniceSegs ? paneW : op.widthM;

          const hlMat = new THREE.LineBasicMaterial({
            color: wPrimaryHex,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(winHlW, winH, wallD + winTotalInnerRelief)),
            hlMat
          );
          hlBox.position.set(0, sillY + winH / 2, nLocalVetrata * (winTotalInnerRelief / 2));
          group.add(hlBox);

          let upperPlaneMat: THREE.MeshStandardMaterial | undefined;
          let upperOutlineMat: THREE.LineBasicMaterial | undefined;
          let upperDoorColumnMat: THREE.MeshStandardMaterial | undefined;
          const upperH = cur.config.ceilingHeightM - topY;
          if (upperH > 0.02) {
            const upperY = topY + upperH / 2;
            const winUpperProxyDepth = isTerraceWin ? wallD + 0.008 : wallD + 0.04;
            const upperProxy = new THREE.Mesh(
              new THREE.BoxGeometry(winHlW, upperH, winUpperProxyDepth),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            upperProxy.position.set(0, upperY, winProxyCenterZ);
            upperProxy.layers.enable(1);
            upperProxy.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
            group.add(upperProxy);
            clickableTargets.push(upperProxy);

            upperPlaneMat = new THREE.MeshStandardMaterial({
              color: wFillHex,
              emissive: wUpperEmissiveHex,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(winHlW, upperH),
              upperPlaneMat
            );
            upperPlane.position.set(0, upperY, nLocalVetrata * (wallD / 2 + 0.005));
            upperPlane.renderOrder = 4;
            group.add(upperPlane);

            upperOutlineMat = new THREE.LineBasicMaterial({
              color: wPrimaryHex,
              transparent: true,
              opacity: 0,
            });
            const upperEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(winHlW, upperH, wallD)),
              upperOutlineMat
            );
            upperEdges.position.set(0, upperY, 0);
            upperEdges.renderOrder = 5;
            group.add(upperEdges);

            upperDoorColumnMat = new THREE.MeshStandardMaterial({
              color: wPrimaryHex,
              emissive: wEmissiveHex,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperDoorColumnPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(winHlW, topY),
              upperDoorColumnMat
            );
            upperDoorColumnPlane.position.set(
              0,
              topY / 2,
              nLocalVetrata * (wallD / 2 + 0.014)
            );
            upperDoorColumnPlane.renderOrder = 5;
            group.add(upperDoorColumnPlane);
          }

          const nxWin = op.orientation === 'v' ? op.inwardNormalX || 1 : 0;
          const nzWin = op.orientation === 'v' ? 0 : op.inwardNormalZ || 1;
          openingVisuals.set(op.id, {
            highlightBox: hlBox,
            highlightMat: hlMat,
            upperPlaneMat,
            upperOutlineMat,
            upperDoorColumnMat,
            opening: op,
            labelWorldPos: new THREE.Vector3(op.cx, topY + 0.22, op.cz),
            midLabelPos: new THREE.Vector3(op.cx, sillY + winH * 0.54, op.cz),
            segmentWallLabelPos: new THREE.Vector3(
              op.cx + nxWin * (wallD / 2 + 0.08),
              cur.config.ceilingHeightM + 0.16,
              op.cz + nzWin * (wallD / 2 + 0.08)
            ),
            segmentMidWallLabelPos: new THREE.Vector3(
              op.cx + nxWin * (wallD / 2 + 0.12),
              Math.min(1.5, cur.config.ceilingHeightM * 0.54),
              op.cz + nzWin * (wallD / 2 + 0.12)
            ),
            vetrataLeftPivot: sashPivot,
            vetrataInwardSign: (dir * nLocalVetrata) as 1 | -1,
          });
        } else {
          // VETRATA: built strictly from its 8 exact measured segments in compositeWalls
          const spec = op.vetrataSpec;
          const isVetrataSliding = op.doorStyle === 'sliding';
          const vetrataSlideSign: 1 | -1 = op.slideDirection ?? 1;
          const nLocalVetrata: 1 | -1 =
            (op.orientation === 'v' ? -(op.inwardNormalX || 1) : op.inwardNormalZ || 1) >= 0
              ? 1
              : -1;
          const frameDepth = wallD + 0.02;

          const vetSegs = orderedOpSegs && orderedOpSegs.items.length === 8 ? orderedOpSegs : null;
          let outerStartW: number;
          let innerStartW: number;
          let stileStartW: number;
          let pane1W: number;
          let center1W: number;
          let center2W: number;
          let pane2W: number;
          let stileEndW: number;
          let outerEndW: number;

          if (vetSegs) {
            const rawSum = vetSegs.items.reduce((s, it) => s + it.seg.lengthM, 0);
            const scale = rawSum > 0.01 ? op.widthM / rawSum : 1;
            outerStartW = vetSegs.items[0].seg.lengthM * scale;
            const combinedInnerStartW = vetSegs.items[1].seg.lengthM * scale;
            if (spec && spec.innerStartM > 0 && spec.innerStartM + spec.stileStartM > 0.001) {
              const fracInner = spec.innerStartM / (spec.innerStartM + spec.stileStartM);
              innerStartW = combinedInnerStartW * fracInner;
              stileStartW = combinedInnerStartW - innerStartW;
            } else {
              innerStartW = 0;
              stileStartW = combinedInnerStartW;
            }
            pane1W = vetSegs.items[2].seg.lengthM * scale;
            center1W = vetSegs.items[3].seg.lengthM * scale;
            center2W = vetSegs.items[4].seg.lengthM * scale;
            pane2W = vetSegs.items[5].seg.lengthM * scale;
            stileEndW = vetSegs.items[6].seg.lengthM * scale;
            outerEndW = vetSegs.items[7].seg.lengthM * scale;
          } else {
            outerStartW = spec ? spec.outerStartM : cSide;
            outerEndW = spec ? spec.outerEndM : cSide;
            innerStartW = spec ? spec.innerStartM : 0;
            stileStartW = spec ? spec.stileStartM : 0.05;
            stileEndW = spec ? spec.stileEndM : 0.05;
            if (spec) {
              pane1W = spec.pane1WidthM;
              pane2W = spec.pane2WidthM;
              center1W = spec.centerMullionM / 2;
              center2W = spec.centerMullionM - center1W;
            } else {
              const innerW = Math.max(0.2, op.widthM - outerStartW - outerEndW);
              center1W = 0.05;
              center2W = 0.05;
              pane1W = Math.max(0.05, (innerW - stileStartW - stileEndW - center1W - center2W) / 2);
              pane2W = pane1W;
            }
          }

          const vetSegSel = (idx: number): MappaSelection =>
            vetSegs
              ? {
                  kind: 'opening',
                  opening: op,
                  focusPart: 'upper',
                  compositeGroupId: vetSegs.cgId,
                  compositeSegmentId: vetSegs.items[idx].seg.id,
                }
              : { kind: 'opening', opening: op, focusPart: 'upper' };

          if (outerStartW >= 0.0005) {
            const leftOuter = new THREE.Mesh(
              new THREE.BoxGeometry(outerStartW, op.heightM - cTop, frameDepth),
              vetrataOuterBeigeMat
            );
            leftOuter.position.set(-halfW + outerStartW / 2, (op.heightM - cTop) / 2, 0);
            leftOuter.layers.enable(1);
            leftOuter.userData.selection = vetSegs
              ? vetSegSel(0)
              : (resolveOpeningCorniceSel(op, -halfW + outerStartW / 2, group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            group.add(leftOuter);
            clickableTargets.push(leftOuter);
          }

          if (outerEndW >= 0.0005) {
            const rightOuter = new THREE.Mesh(
              new THREE.BoxGeometry(outerEndW, op.heightM - cTop, frameDepth),
              vetrataOuterBeigeMat
            );
            rightOuter.position.set(halfW - outerEndW / 2, (op.heightM - cTop) / 2, 0);
            rightOuter.layers.enable(1);
            rightOuter.userData.selection = vetSegs
              ? vetSegSel(7)
              : (resolveOpeningCorniceSel(op, halfW - outerEndW / 2, group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            group.add(rightOuter);
            clickableTargets.push(rightOuter);
          }

          const topOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, cTop, frameDepth),
            vetrataOuterBeigeMat
          );
          topOuter.position.set(0, op.heightM - cTop / 2, 0);
          group.add(topOuter);

          const sashH = op.heightM - cTop;
          const leafCenterZ = nLocalVetrata * (wallD / 2 - (isVetrataSliding ? 0.07 : 0.04));

          if (innerStartW >= 0.0005) {
            const innerFrameDepth = Math.max(0.09, wallD * 0.56);
            const innerStartLocalX = -halfW + outerStartW + innerStartW / 2;
            const innerCombinedMidX = -halfW + outerStartW + (innerStartW + stileStartW) / 2;
            const innerStartMesh = new THREE.Mesh(
              new THREE.BoxGeometry(innerStartW, sashH, innerFrameDepth),
              glassFrameMat
            );
            innerStartMesh.position.set(
              innerStartLocalX,
              sashH / 2,
              nLocalVetrata * Math.max(0, wallD / 2 - innerFrameDepth / 2 - 0.01)
            );
            innerStartMesh.layers.enable(1);
            innerStartMesh.userData.selection = vetSegs
              ? vetSegSel(1)
              : (resolveOpeningCorniceSel(op, innerCombinedMidX, group.rotation.y) ??
                ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
            group.add(innerStartMesh);
            clickableTargets.push(innerStartMesh);
          }

          if (isVetrataSliding) {
            const trackSpanW = Math.max(0.2, op.widthM - outerStartW - outerEndW);
            const trackRail = new THREE.Mesh(
              new THREE.BoxGeometry(trackSpanW, 0.014, op.leafThicknessM * 2.35),
              glassFrameMat
            );
            trackRail.position.set(
              (outerStartW - outerEndW) / 2,
              0.007,
              leafCenterZ
            );
            group.add(trackRail);
          }

          const buildSash = (opts: {
            pivotX: number;
            pivotZ: number;
            dirSign: 1 | -1;
            outerStileW: number;
            paneW: number;
            innerStileW: number;
            outerSegIdx: number;
            paneSegIdx: number;
            innerSegIdx: number;
          }): { pivot: THREE.Group; totalW: number } => {
            const { pivotX, pivotZ, dirSign, outerStileW, paneW, innerStileW, outerSegIdx, paneSegIdx, innerSegIdx } = opts;
            const sashW = outerStileW + paneW + innerStileW;
            const pivot = new THREE.Group();
            pivot.position.set(pivotX, 0, pivotZ);
            group.add(pivot);

            const railH = Math.min(0.055, sashH * 0.12);
            const glassH = Math.max(0.08, sashH - railH * 2);

            if (sashW >= 0.0005) {
              const railGeo = new THREE.BoxGeometry(sashW, railH, op.leafThicknessM);
              const topRail = new THREE.Mesh(railGeo, glassFrameMat);
              topRail.position.set(dirSign * (sashW / 2), sashH - railH / 2, 0);
              topRail.layers.enable(1);
              topRail.userData.selection = vetSegSel(paneSegIdx);
              pivot.add(topRail);
              clickableTargets.push(topRail);

              const botRail = new THREE.Mesh(railGeo, glassFrameMat);
              botRail.position.set(dirSign * (sashW / 2), railH / 2, 0);
              botRail.layers.enable(1);
              botRail.userData.selection = vetSegSel(paneSegIdx);
              pivot.add(botRail);
              clickableTargets.push(botRail);
            }

            if (outerStileW >= 0.0005) {
              const outerStile = new THREE.Mesh(
                new THREE.BoxGeometry(outerStileW, glassH, op.leafThicknessM),
                glassFrameMat
              );
              outerStile.position.set(dirSign * (outerStileW / 2), sashH / 2, 0);
              outerStile.layers.enable(1);
              outerStile.userData.selection = vetSegs
                ? vetSegSel(outerSegIdx)
                : (resolveOpeningCorniceSel(
                    op,
                    pivotX + dirSign * (outerStileW / 2),
                    group.rotation.y
                  ) ?? ({ kind: 'opening', opening: op, focusPart: 'upper' } satisfies MappaSelection));
              pivot.add(outerStile);
              clickableTargets.push(outerStile);
            }

            if (paneW >= 0.0005) {
              const pane = new THREE.Mesh(
                new THREE.BoxGeometry(paneW, glassH, 0.014),
                glassPaneMat
              );
              pane.position.set(dirSign * (outerStileW + paneW / 2), sashH / 2, 0);
              pane.layers.enable(1);
              pane.userData.selection = vetSegSel(paneSegIdx);
              pivot.add(pane);
              clickableTargets.push(pane);
            }

            if (innerStileW >= 0.0005) {
              const innerStile = new THREE.Mesh(
                new THREE.BoxGeometry(innerStileW, glassH, op.leafThicknessM),
                glassFrameMat
              );
              innerStile.position.set(
                dirSign * (outerStileW + paneW + innerStileW / 2),
                sashH / 2,
                0
              );
              innerStile.layers.enable(1);
              innerStile.userData.selection = vetSegSel(innerSegIdx);
              pivot.add(innerStile);
              clickableTargets.push(innerStile);
            }

            // Handle near center meeting stile (or outer pull side for sliding)
            const handleX = isVetrataSliding
              ? dirSign * Math.max(0.01, Math.min(outerStileW * 0.55, 0.045))
              : dirSign * (outerStileW + paneW + Math.min(0.028, Math.max(0.008, innerStileW * 0.45)));
            const handle = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, 0.14, 0.032),
              brushedMetalMat
            );
            handle.position.set(handleX, 1.08, nLocalVetrata * (op.leafThicknessM / 2 + 0.016));
            pivot.add(handle);

            return { pivot, totalW: sashW };
          };

          const leftPivotX = -halfW + outerStartW + innerStartW;
          const rightPivotX = halfW - outerEndW;
          const trackHalfOffset = isVetrataSliding ? op.leafThicknessM * 0.58 : 0;
          const leftTrackZ =
            leafCenterZ + nLocalVetrata * (vetrataSlideSign === 1 ? trackHalfOffset : -trackHalfOffset);
          const rightTrackZ =
            leafCenterZ + nLocalVetrata * (vetrataSlideSign === 1 ? -trackHalfOffset : trackHalfOffset);
          const leftBuilt = buildSash({
            pivotX: leftPivotX,
            pivotZ: leftTrackZ,
            dirSign: 1,
            outerStileW: stileStartW,
            paneW: pane1W,
            innerStileW: center1W,
            outerSegIdx: 1,
            paneSegIdx: 2,
            innerSegIdx: 3,
          });
          const rightBuilt = buildSash({
            pivotX: rightPivotX,
            pivotZ: rightTrackZ,
            dirSign: -1,
            outerStileW: stileEndW,
            paneW: pane2W,
            innerStileW: center2W,
            outerSegIdx: 6,
            paneSegIdx: 5,
            innerSegIdx: 4,
          });
          const leftPivot = leftBuilt.pivot;
          const rightPivot = rightBuilt.pivot;
          const leftSashW = leftBuilt.totalW;
          const rightSashW = rightBuilt.totalW;

          if (isVetrataSliding) {
            // Subtle directional sliding arrow on the interior floor showing slideDirection (e.g., Nord -> Sud)
            const arrowLen = Math.min(leftSashW, rightSashW) * 0.72;
            const arrowZ = nLocalVetrata * (wallD / 2 + 0.12);
            const xFrom = vetrataSlideSign === 1 ? leftPivotX + 0.14 : rightPivotX - 0.14;
            const xTo = xFrom + vetrataSlideSign * arrowLen;
            const arrowTipBack = xTo - vetrataSlideSign * 0.085;
            const arrowLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(xFrom, 0.019, arrowZ),
                new THREE.Vector3(xTo, 0.019, arrowZ),
                new THREE.Vector3(arrowTipBack, 0.019, arrowZ - 0.055),
                new THREE.Vector3(xTo, 0.019, arrowZ),
                new THREE.Vector3(arrowTipBack, 0.019, arrowZ + 0.055),
              ]),
              swingArcMat
            );
            group.add(arrowLine);
          } else {
            // Double inward swing arcs on the floor
            for (const [px, sign, arcR] of [
              [leftPivotX, 1, leftSashW],
              [rightPivotX, -1, rightSashW],
            ] as const) {
              const pts: THREE.Vector3[] = [new THREE.Vector3(0, 0.019, 0)];
              for (let i = 0; i <= 20; i++) {
                const th = (i / 20) * (Math.PI * 0.42);
                pts.push(
                  new THREE.Vector3(
                    sign * Math.cos(th) * arcR,
                    0.019,
                    nLocalVetrata * Math.sin(th) * arcR
                  )
                );
              }
              const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), swingArcMat);
              arc.position.set(px, 0, leafCenterZ);
              group.add(arc);
            }
          }

          const vetrataProxyMat = new THREE.MeshBasicMaterial({ visible: false });
          const innerLeftStileW = innerStartW + stileStartW;
          const innerRightStileW = stileEndW;
          const glassMinX = -halfW + outerStartW + innerLeftStileW;
          const glassMaxX = halfW - outerEndW - innerRightStileW;
          const glassSpanW = Math.max(0.2, glassMaxX - glassMinX);
          const hasTerraceSideSegPlanes =
            op.id === 'op_vetrata_salone' ||
            op.id === 'op_vetrata_salone_ovest' ||
            op.id === 'op_vetrata_matrimoniale' ||
            op.id === 'op_vetrata_roberta' ||
            op.id === 'op_vetrata_maurizio';
          const vetrataProxyDepth = hasTerraceSideSegPlanes ? Math.max(0.08, wallD - 0.02) : wallD + 0.16;
          const vetrataFrameProxyDepth = hasTerraceSideSegPlanes ? Math.max(0.08, wallD - 0.02) : wallD + 0.12;
          const proxyEntries: Array<[number, number, number]> = [
            [-halfW + outerStartW / 2, outerStartW, 0],
            [-halfW + outerStartW + innerLeftStileW / 2, innerLeftStileW, 1],
            [-halfW + outerStartW + innerLeftStileW + pane1W / 2, pane1W, 2],
            [-halfW + outerStartW + innerLeftStileW + pane1W + center1W / 2, center1W, 3],
            [-halfW + outerStartW + innerLeftStileW + pane1W + center1W + center2W / 2, center2W, 4],
            [halfW - outerEndW - innerRightStileW - pane2W / 2, pane2W, 5],
            [halfW - outerEndW - innerRightStileW / 2, innerRightStileW, 6],
            [halfW - outerEndW / 2, outerEndW, 7],
          ];
          if (vetSegs) {
            for (const [fx, fw, segIdx] of proxyEntries) {
              if (fw < 0.0005) continue;
              const fProxy = new THREE.Mesh(
                new THREE.BoxGeometry(fw, op.heightM, vetrataFrameProxyDepth),
                vetrataProxyMat
              );
              fProxy.position.set(fx, op.heightM / 2, 0);
              fProxy.layers.enable(1);
              fProxy.userData.selection = vetSegSel(segIdx);
              group.add(fProxy);
              clickableTargets.push(fProxy);
            }
          } else {
            const proxyGeo = new THREE.BoxGeometry(glassSpanW, op.heightM, vetrataProxyDepth);
            const proxy = new THREE.Mesh(proxyGeo, vetrataProxyMat);
            proxy.position.set((glassMinX + glassMaxX) / 2, op.heightM / 2, 0);
            proxy.layers.enable(1);
            proxy.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
            group.add(proxy);
            clickableTargets.push(proxy);

            for (const [fx, fw] of [
              [-halfW + outerStartW / 2, outerStartW],
              [-halfW + outerStartW + innerLeftStileW / 2, innerLeftStileW],
              [halfW - outerEndW - innerRightStileW / 2, innerRightStileW],
              [halfW - outerEndW / 2, outerEndW],
            ] as const) {
              if (fw < 0.0005) continue;
              const fSel = resolveOpeningCorniceSel(op, fx, group.rotation.y);
              if (!fSel) continue;
              const fProxy = new THREE.Mesh(
                new THREE.BoxGeometry(fw, op.heightM, vetrataFrameProxyDepth),
                vetrataProxyMat
              );
              fProxy.position.set(fx, op.heightM / 2, 0);
              fProxy.layers.enable(1);
              fProxy.userData.selection = fSel;
              group.add(fProxy);
              clickableTargets.push(fProxy);
            }
          }

          const vPrimaryHex = op.isExact ? 0x4f46e5 : 0x0ea5e9;
          const vFillHex = op.isExact ? 0x4f46e5 : 0x0284c7;
          const vEmissiveHex = op.isExact ? 0x4338ca : 0x0284c7;
          const vUpperEmissiveHex = op.isExact ? 0x4338ca : 0x0369a1;

          const vetrataHasCorniceSegs = corniceSegsByOpeningId.has(op.id);
          const vetrataHlW = vetrataHasCorniceSegs ? glassSpanW : op.widthM;
          const vetrataHlX = vetrataHasCorniceSegs ? (glassMinX + glassMaxX) / 2 : 0;

          const hlGeo = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(vetrataHlW, op.heightM, wallD)
          );
          const hlMat = new THREE.LineBasicMaterial({
            color: vPrimaryHex,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(hlGeo, hlMat);
          hlBox.position.set(vetrataHlX, op.heightM / 2, 0);
          group.add(hlBox);

          const floorThickMat = new THREE.MeshStandardMaterial({
            color: vPrimaryHex,
            emissive: vEmissiveHex,
            emissiveIntensity: 0.75,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const floorThickStrip = new THREE.Mesh(
            new THREE.PlaneGeometry(vetrataHlW, wallD),
            floorThickMat
          );
          floorThickStrip.rotation.x = -Math.PI / 2;
          floorThickStrip.position.set(vetrataHlX, 0.022, 0);
          floorThickStrip.renderOrder = 5;
          group.add(floorThickStrip);

          // Upper wall architrave portion (y = op.heightM .. ceilingHeightM) highlight + raycast
          let upperPlaneMat: THREE.MeshStandardMaterial | undefined;
          let upperOutlineMat: THREE.LineBasicMaterial | undefined;
          let upperDoorColumnMat: THREE.MeshStandardMaterial | undefined;
          const upperH = cur.config.ceilingHeightM - op.heightM;
          if (upperH > 0.02) {
            const upperY = op.heightM + upperH / 2;
            const upperProxyDepth = hasTerraceSideSegPlanes ? Math.max(0.08, wallD - 0.02) : wallD + 0.04;
            const upperProxyGeo = new THREE.BoxGeometry(vetrataHlW, upperH, upperProxyDepth);
            const upperProxy = new THREE.Mesh(
              upperProxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            upperProxy.position.set(vetrataHlX, upperY, 0);
            upperProxy.layers.enable(1);
            upperProxy.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
            group.add(upperProxy);
            clickableTargets.push(upperProxy);

            upperPlaneMat = new THREE.MeshStandardMaterial({
              color: vFillHex,
              emissive: vUpperEmissiveHex,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(vetrataHlW, upperH),
              upperPlaneMat
            );
            upperPlane.position.set(vetrataHlX, upperY, nLocalVetrata * (wallD / 2 + 0.005));
            upperPlane.renderOrder = 4;
            group.add(upperPlane);

            upperOutlineMat = new THREE.LineBasicMaterial({
              color: vPrimaryHex,
              transparent: true,
              opacity: 0,
            });
            const upperEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(vetrataHlW, upperH, wallD)),
              upperOutlineMat
            );
            upperEdges.position.set(vetrataHlX, upperY, 0);
            upperEdges.renderOrder = 5;
            group.add(upperEdges);

            upperDoorColumnMat = new THREE.MeshStandardMaterial({
              color: vPrimaryHex,
              emissive: vEmissiveHex,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
              side: THREE.DoubleSide,
            });
            const upperDoorColumnPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(vetrataHlW, op.heightM),
              upperDoorColumnMat
            );
            upperDoorColumnPlane.position.set(
              vetrataHlX,
              op.heightM / 2,
              nLocalVetrata * (wallD / 2 + 0.01)
            );
            upperDoorColumnPlane.renderOrder = 5;
            group.add(upperDoorColumnPlane);
          }

          const nxVetrata = op.orientation === 'v' ? op.inwardNormalX || 1 : 0;
          const nzVetrata = op.orientation === 'v' ? 0 : op.inwardNormalZ || 1;
          openingVisuals.set(op.id, {
            highlightBox: hlBox,
            highlightMat: hlMat,
            floorThickMat,
            upperPlaneMat,
            upperOutlineMat,
            upperDoorColumnMat,
            opening: op,
            labelWorldPos: new THREE.Vector3(op.cx, op.heightM + 0.25, op.cz),
            midLabelPos: new THREE.Vector3(op.cx, op.heightM * 0.54, op.cz),
            segmentWallLabelPos: new THREE.Vector3(
              op.cx + nxVetrata * (wallD / 2 + 0.08),
              cur.config.ceilingHeightM + 0.16,
              op.cz + nzVetrata * (wallD / 2 + 0.08)
            ),
            segmentMidWallLabelPos: new THREE.Vector3(
              op.cx + nxVetrata * (wallD / 2 + 0.12),
              Math.min(1.45, cur.config.ceilingHeightM * 0.54),
              op.cz + nzVetrata * (wallD / 2 + 0.12)
            ),
            vetrataLeftPivot: isVetrataSliding ? undefined : leftPivot,
            vetrataRightPivot: isVetrataSliding ? undefined : rightPivot,
            vetrataSlidePivot: isVetrataSliding
              ? vetrataSlideSign === 1
                ? leftPivot
                : rightPivot
              : undefined,
            vetrataSlideStartX: isVetrataSliding
              ? vetrataSlideSign === 1
                ? leftPivotX
                : rightPivotX
              : undefined,
            vetrataSlideMaxM: isVetrataSliding
              ? Math.max(0.2, Math.min(leftSashW, rightSashW) - 0.04)
              : undefined,
            vetrataSlideAxisSign: isVetrataSliding ? vetrataSlideSign : undefined,
            vetrataInwardSign: nLocalVetrata,
          });
        }
      }

      // 4b. Structural Kitchen Window (always visible even when furniture is hidden)
      {
        const wbWinBot = cur.walls.find((w) => w.id === 'wb_cucina_est_sottopiano');
        const wbWinTop = cur.walls.find((w) => w.id === 'wb_cucina_est_architrave');
        if (wbWinBot && wbWinTop) {
          const cucEastX = wbWinBot.x1;
          const extWallT = Math.max(0.18, wbWinBot.x2 - wbWinBot.x1);
          const winCutW = Math.max(0.5, wbWinBot.z2 - wbWinBot.z1);
          const winCutCenterZ = (wbWinBot.z1 + wbWinBot.z2) / 2;
          const winBottomY = wbWinBot.y2;
          const winCutH = Math.max(0.4, wbWinTop.y1 - wbWinBot.y2);
          const winY = winBottomY + winCutH / 2;
          const kWinFurn = cur.furniture.find((f) => f.id === 'furn_cuc_finestra');
          // Two stepped 2 cm frames starting from the interior wall face (local z = 0, +Z points inward into kitchen):
          // - Outer frame (cornice esterna): z = 0.00 -> 0.02 (2 cm depth from wall)
          // - Inner frame (cornice interna / ante): rests on outer frame, z = 0.02 -> 0.04 (2 cm deep, 4 cm total from wall)
          const outerFrameDepth = 0.02;
          const innerFrameDepth = 0.02;
          const winDepth = outerFrameDepth + innerFrameDepth;
          const outerFrameZ = outerFrameDepth / 2;
          const winZ = winDepth / 2;
          const winOuterFrameY = Math.min(0.055, winCutH * 0.15);

          // Derive exact horizontal frame & glass widths from the 8 segments of composite_cuc_est (North → South)
          const cucEstComp = cur.compositeWalls.find((c) => c.id === 'composite_cuc_est');
          const readWinSeg = (segId: string): number =>
            cucEstComp?.segments.find((s) => s.id === segId)?.lengthM ?? 0;

          let outerN: number;
          let innerN: number;
          let pane1: number;
          let center1: number;
          let center2: number;
          let pane2: number;
          let innerS: number;
          let outerS: number;

          if (cucEstComp) {
            const rawOuterN = readWinSeg('seg_cuc_est_cornice_est_n');
            const rawInnerN = readWinSeg('seg_cuc_est_cornice_int_n');
            const rawPane1 = readWinSeg('seg_cuc_est_finestra_vetro1');
            const rawCenter1 = readWinSeg('seg_cuc_est_finestra_cornice_vetro1');
            const rawCenter2 = readWinSeg('seg_cuc_est_finestra_cornice_vetro2');
            const rawPane2 = readWinSeg('seg_cuc_est_finestra_vetro2');
            const rawInnerS = readWinSeg('seg_cuc_est_cornice_int_s');
            const rawOuterS = readWinSeg('seg_cuc_est_cornice_est_s');
            const rawSum =
              rawOuterN +
              rawInnerN +
              rawPane1 +
              rawCenter1 +
              rawCenter2 +
              rawPane2 +
              rawInnerS +
              rawOuterS;
            const scale = rawSum > 0.01 ? winCutW / rawSum : 1;
            outerN = rawOuterN * scale;
            innerN = rawInnerN * scale;
            pane1 = rawPane1 * scale;
            center1 = rawCenter1 * scale;
            center2 = rawCenter2 * scale;
            pane2 = rawPane2 * scale;
            innerS = rawInnerS * scale;
            outerS = rawOuterS * scale;
          } else {
            outerN = Math.min(0.055, winCutW * 0.06);
            outerS = outerN;
            innerN = Math.min(0.032, winCutW * 0.04);
            innerS = innerN;
            center1 = Math.min(0.055, winCutW * 0.06) / 2;
            center2 = center1;
            const remGlass = Math.max(0.04, winCutW - outerN - innerN - center1 - center2 - innerS - outerS);
            pane1 = remGlass / 2;
            pane2 = remGlass / 2;
          }

          // Outer and inner frames share the exact same color (inner frame beige); the 2 cm step reads via edges & shadows
          const winOuterFrameMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcfb496 : 0xdcc4a8,
            roughness: 0.34,
            metalness: 0.08,
          });
          const winInnerFrameMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcfb496 : 0xdcc4a8,
            roughness: 0.34,
            metalness: 0.08,
          });
          const winOuterEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x3b2c1e : 0x4f3b2a,
            transparent: true,
            opacity: 0.72,
          });
          const winInnerEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x4a3726 : 0x5c4632,
            transparent: true,
            opacity: 0.8,
          });
          const winMarbleMat = new THREE.MeshStandardMaterial({
            color: 0xf5f5f4,
            roughness: 0.24,
            metalness: 0.04,
          });
          const winSteelMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.25,
            metalness: 0.86,
          });

          const addFrameEdges = (mesh: THREE.Mesh, edgeMat: THREE.LineBasicMaterial) => {
            const rawEdges = new THREE.EdgesGeometry(mesh.geometry);
            const pos = rawEdges.attributes.position as THREE.BufferAttribute;
            const vertCoords: number[] = [];
            for (let i = 0; i < pos.count; i += 2) {
              const x1 = pos.getX(i), y1 = pos.getY(i), z1 = pos.getZ(i);
              const x2 = pos.getX(i + 1), y2 = pos.getY(i + 1), z2 = pos.getZ(i + 1);
              if (Math.abs(y2 - y1) > Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1))) {
                vertCoords.push(x1, y1, z1, x2, y2, z2);
              }
            }
            rawEdges.dispose();
            if (vertCoords.length === 0) return;
            const vertGeo = new THREE.BufferGeometry();
            vertGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertCoords, 3));
            const edges = new THREE.LineSegments(vertGeo, edgeMat);
            edges.position.copy(mesh.position);
            mesh.parent?.add(edges);
          };

          const kitchenWindowGroup = new THREE.Group();
          kitchenWindowGroup.position.set(cucEastX, 0, winCutCenterZ);
          kitchenWindowGroup.rotation.y = -Math.PI / 2;
          modelRoot.add(kitchenWindowGroup);

          const registerStructWinHit = (mesh: THREE.Object3D, segmentId?: string) => {
            if (!kWinFurn) return;
            mesh.layers.enable(1);
            mesh.userData.selection = {
              kind: 'furniture',
              furniture: kWinFurn,
              compositeGroupId: 'composite_cuc_est',
              ...(segmentId ? { compositeSegmentId: segmentId } : {}),
            } satisfies MappaSelection;
            clickableTargets.push(mesh);
          };

          const topBar = new THREE.Mesh(
            new THREE.BoxGeometry(winCutW, winOuterFrameY, outerFrameDepth),
            winOuterFrameMat
          );
          topBar.position.set(0, winY + winCutH / 2 - winOuterFrameY / 2, outerFrameZ);
          topBar.castShadow = !isSoftwareGl;
          topBar.receiveShadow = true;
          kitchenWindowGroup.add(topBar);
          addFrameEdges(topBar, winOuterEdgeMat);
          registerStructWinHit(topBar);

          const botBar = new THREE.Mesh(
            new THREE.BoxGeometry(winCutW, winOuterFrameY, outerFrameDepth),
            winOuterFrameMat
          );
          botBar.position.set(0, winY - winCutH / 2 + winOuterFrameY / 2, outerFrameZ);
          botBar.castShadow = !isSoftwareGl;
          botBar.receiveShadow = true;
          kitchenWindowGroup.add(botBar);
          addFrameEdges(botBar, winOuterEdgeMat);
          registerStructWinHit(botBar);

          // Exterior stone windowsill (davanzale) recessed behind the interior wall face so the 1 cm mattoncino gap above lowSplash stays visible
          const winSillDepth = extWallT + 0.018;
          const winSill = new THREE.Mesh(
            new THREE.BoxGeometry(winCutW + 0.02, 0.028, winSillDepth),
            winMarbleMat
          );
          winSill.position.set(0, winBottomY - 0.014, -winSillDepth / 2 - 0.002);
          winSill.castShadow = !isSoftwareGl;
          winSill.receiveShadow = true;
          kitchenWindowGroup.add(winSill);
          registerStructWinHit(winSill);

          buildKitchenWindowBoxes3D({
            kitchenWindowGroup,
            winBottomY,
            winCutW,
            extWallT,
            outerN,
            innerN,
            pane1,
            center1,
            center2,
            pane2,
          });

          const innerOpeningH = Math.max(0.08, winCutH - winOuterFrameY * 2);
          if (outerN >= 0.0005) {
            const leftJamb = new THREE.Mesh(
              new THREE.BoxGeometry(outerN, innerOpeningH, outerFrameDepth),
              winOuterFrameMat
            );
            leftJamb.position.set(-winCutW / 2 + outerN / 2, winY, outerFrameZ);
            leftJamb.castShadow = !isSoftwareGl;
            leftJamb.receiveShadow = true;
            kitchenWindowGroup.add(leftJamb);
            addFrameEdges(leftJamb, winOuterEdgeMat);
            registerStructWinHit(leftJamb, 'seg_cuc_est_cornice_est_n');
          }
          if (outerS >= 0.0005) {
            const rightJamb = new THREE.Mesh(
              new THREE.BoxGeometry(outerS, innerOpeningH, outerFrameDepth),
              winOuterFrameMat
            );
            rightJamb.position.set(winCutW / 2 - outerS / 2, winY, outerFrameZ);
            rightJamb.castShadow = !isSoftwareGl;
            rightJamb.receiveShadow = true;
            kitchenWindowGroup.add(rightJamb);
            addFrameEdges(rightJamb, winOuterEdgeMat);
            registerStructWinHit(rightJamb, 'seg_cuc_est_cornice_est_s');
          }

          // Two hinged inward-opening casement sashes (cornice interna): 2 cm deep resting on top of the 2 cm outer frame (total 4 cm from wall)
          const sashH = innerOpeningH;
          const sashRailY = Math.min(0.09, sashH * 0.25);
          const glassH = Math.max(0.06, sashH - sashRailY * 2);
          const sashDepth = innerFrameDepth;
          const sashHingeZ = outerFrameDepth + innerFrameDepth; // 0.04 m from interior wall face

          const buildKitchenWindowSash = (opts: {
            dir: 1 | -1;
            outerStile: number;
            glassW: number;
            innerStile: number;
            outerSegId: string;
            glassSegId: string;
            innerSegId: string;
            withHandle: boolean;
          }) => {
            const { dir, outerStile, glassW, innerStile, outerSegId, glassSegId, innerSegId, withHandle } = opts;
            const sashW = outerStile + glassW + innerStile;
            const pivot = new THREE.Group();
            const centerX = dir * (sashW / 2);
            const zCenter = -sashDepth / 2;
            const glassLocalZ = -sashDepth + 0.005; // z ≈ 0.025 in group (0.022..0.028), cleanly behind roman curtain

            if (sashW >= 0.0005) {
              const sTop = new THREE.Mesh(
                new THREE.BoxGeometry(sashW, sashRailY, sashDepth),
                winInnerFrameMat
              );
              sTop.position.set(centerX, sashH / 2 - sashRailY / 2, zCenter);
              sTop.castShadow = !isSoftwareGl;
              sTop.receiveShadow = true;
              pivot.add(sTop);
              addFrameEdges(sTop, winInnerEdgeMat);
              registerStructWinHit(sTop);

              const sBot = new THREE.Mesh(
                new THREE.BoxGeometry(sashW, sashRailY, sashDepth),
                winInnerFrameMat
              );
              sBot.position.set(centerX, -sashH / 2 + sashRailY / 2, zCenter);
              sBot.castShadow = !isSoftwareGl;
              sBot.receiveShadow = true;
              pivot.add(sBot);
              addFrameEdges(sBot, winInnerEdgeMat);
              registerStructWinHit(sBot);
            }

            if (outerStile >= 0.0005) {
              const sOuter = new THREE.Mesh(
                new THREE.BoxGeometry(outerStile, glassH, sashDepth),
                winInnerFrameMat
              );
              sOuter.position.set(dir * (outerStile / 2), 0, zCenter);
              sOuter.castShadow = !isSoftwareGl;
              sOuter.receiveShadow = true;
              pivot.add(sOuter);
              addFrameEdges(sOuter, winInnerEdgeMat);
              registerStructWinHit(sOuter, outerSegId);
            }

            if (glassW >= 0.0005) {
              const sGlass = new THREE.Mesh(
                new THREE.BoxGeometry(glassW, glassH, 0.006),
                glassPaneMat
              );
              sGlass.position.set(dir * (outerStile + glassW / 2), 0, glassLocalZ);
              pivot.add(sGlass);
              registerStructWinHit(sGlass, glassSegId);
            }

            if (innerStile >= 0.0005) {
              const sInner = new THREE.Mesh(
                new THREE.BoxGeometry(innerStile, glassH, sashDepth),
                winInnerFrameMat
              );
              sInner.position.set(dir * (outerStile + glassW + innerStile / 2), 0, zCenter);
              sInner.castShadow = !isSoftwareGl;
              sInner.receiveShadow = true;
              pivot.add(sInner);
              addFrameEdges(sInner, winInnerEdgeMat);
              registerStructWinHit(sInner, innerSegId);
            }

            if (withHandle) {
              const handleX = dir * (outerStile + glassW + Math.max(innerStile / 2, 0.01));
              const handleBase = new THREE.Mesh(
                new THREE.BoxGeometry(0.016, 0.056, 0.01),
                winSteelMat
              );
              handleBase.position.set(handleX, -0.02, 0.005);
              pivot.add(handleBase);
              registerStructWinHit(handleBase, innerSegId);

              const handleGrip = new THREE.Mesh(
                new THREE.BoxGeometry(0.012, 0.1, 0.014),
                winSteelMat
              );
              handleGrip.position.set(handleX, -0.055, 0.024);
              pivot.add(handleGrip);
              registerStructWinHit(handleGrip, innerSegId);
            }

            return pivot;
          };

          const leftSashPivot = buildKitchenWindowSash({
            dir: 1,
            outerStile: innerN,
            glassW: pane1,
            innerStile: center1,
            outerSegId: 'seg_cuc_est_cornice_int_n',
            glassSegId: 'seg_cuc_est_finestra_vetro1',
            innerSegId: 'seg_cuc_est_finestra_cornice_vetro1',
            withHandle: false,
          });
          leftSashPivot.position.set(-winCutW / 2 + outerN, winY, sashHingeZ);
          kitchenWindowGroup.add(leftSashPivot);
          kitchenWindowLeftPivot = leftSashPivot;

          const rightSashPivot = buildKitchenWindowSash({
            dir: -1,
            outerStile: innerS,
            glassW: pane2,
            innerStile: center2,
            outerSegId: 'seg_cuc_est_cornice_int_s',
            glassSegId: 'seg_cuc_est_finestra_vetro2',
            innerSegId: 'seg_cuc_est_finestra_cornice_vetro2',
            withHandle: true,
          });
          rightSashPivot.position.set(winCutW / 2 - outerS, winY, sashHingeZ);
          kitchenWindowGroup.add(rightSashPivot);
          kitchenWindowRightPivot = rightSashPivot;

          if (kWinFurn) {
            const hlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const boxGeo = new THREE.BoxGeometry(winCutW + 0.02, winCutH + 0.02, winDepth + 0.02);
            const hlBox = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), hlMat);
            hlBox.position.set(0, winY, winZ);
            kitchenWindowGroup.add(hlBox);

            const glowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(winCutW, winDepth), glowMat);
            glow.rotation.x = -Math.PI / 2;
            glow.position.set(0, winY + winCutH / 2 + 0.006, winZ);
            glow.renderOrder = 4;
            kitchenWindowGroup.add(glow);

            furnitureVisuals.set(kWinFurn.id, {
              highlightMats: [hlMat],
              topGlowMats: [glowMat],
              furniture: kWinFurn,
              labelWorldPos: new THREE.Vector3(cucEastX - winZ, winY + winCutH / 2 + 0.2, winCutCenterZ),
            });
          }
        }
      }

      // 5. Room-Scoped Clickable Surfaces (ONLY highlight when clicked!)
      for (const face of cur.faces) {
        const dx = face.x2 - face.x1;
        const dz = face.z2 - face.z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.02) continue;
        const yaw = Math.atan2(-dz, dx);

        const planeGeo = new THREE.PlaneGeometry(len, face.heightM);
        const planeMat = new THREE.MeshStandardMaterial({
          color: face.isExact ? 0x4f46e5 : 0x0284c7,
          emissive: face.isExact ? 0x4338ca : 0x0369a1,
          emissiveIntensity: 0.5,
          transparent: true,
          opacity: 0, // strictly invisible until clicked!
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          side: THREE.DoubleSide,
        });
        const plane = new THREE.Mesh(planeGeo, planeMat);
        // Offset door shoulder faces just past the 1.6 cm cornice so segments left/right stay crisp when selected
        const isDoorShoulder =
          face.compositeGroupId === 'composite_salone_nord' ||
          face.compositeGroupId === 'composite_salone_est' ||
          face.compositeGroupId === 'composite_salone_sud' ||
          face.compositeGroupId === 'composite_salone_rip_est' ||
          face.compositeGroupId === 'composite_salone_ovest' ||
          face.compositeGroupId === 'composite_mau_porta' ||
          face.compositeGroupId === 'composite_corr_porta' ||
          face.compositeGroupId === 'composite_corr_est' ||
          face.compositeGroupId === 'composite_corr_ovest' ||
          face.compositeGroupId === 'composite_corr_sud' ||
          face.compositeGroupId === 'composite_mat_est' ||
          face.compositeGroupId === 'composite_rob_est' ||
          face.compositeGroupId === 'composite_bagno_ovest' ||
          face.compositeGroupId === 'composite_ospiti_ovest';
        const isTerraceOuterFace =
          face.id === 'face_terrazza_est' ||
          face.id === 'face_terrazza_nord' ||
          face.id === 'face_terrazza_ovest_nord' ||
          face.id === 'face_terrazza_sud' ||
          face.id === 'face_tovest_ovest' ||
          face.id === 'face_tovest_nord' ||
          face.id === 'face_tovest_sud';
        const faceOffset =
          face.id === 'face_terrazza_est'
            ? 0.22
            : face.id === 'face_terrazza_nord'
              ? 0.14
              : face.id === 'face_terrazza_ovest_nord'
                ? 0.14
                : face.id === 'face_terrazza_sud'
                  ? 0.175
                  : face.id === 'face_tovest_ovest' ||
                      face.id === 'face_tovest_nord' ||
                      face.id === 'face_tovest_sud'
                    ? 0.14
                    : face.id === 'face_terrazza_cuc_nord' ||
                        face.id === 'face_terrazza_salone_nord' ||
                        face.id === 'face_terrazza_ovest_salone' ||
                        face.id === 'face_terrazza_casa_est' ||
                        face.id === 'face_terrazza_casa_nord' ||
                        face.id === 'face_tovest_casa_nord' ||
                        face.id === 'face_tovest_rientro' ||
                        face.id === 'face_tovest_casa_salone'
                      ? 0.018
                      : isDoorShoulder
                        ? 0.019
                        : 0.005;
        const baseMidX = (face.x1 + face.x2) / 2;
        const baseMidZ = (face.z1 + face.z2) / 2;
        const midX = baseMidX + face.nx * faceOffset;
        const midZ = baseMidZ + face.nz * faceOffset;
        const isSegmentedTerraceFace =
          face.id === 'face_terrazza_est' ||
          face.id === 'face_terrazza_nord' ||
          face.id === 'face_terrazza_ovest_nord' ||
          face.id === 'face_terrazza_sud' ||
          face.id === 'face_terrazza_ovest_salone' ||
          face.id === 'face_terrazza_casa_est' ||
          face.id === 'face_terrazza_casa_nord' ||
          face.id === 'face_tovest_ovest' ||
          face.id === 'face_tovest_nord' ||
          face.id === 'face_tovest_sud' ||
          face.id === 'face_tovest_casa_nord' ||
          face.id === 'face_tovest_casa_salone';
        plane.position.set(midX, face.heightM / 2, midZ);
        plane.rotation.y = yaw;
        plane.renderOrder = 4;
        plane.userData.selection = { kind: 'face', face } satisfies MappaSelection;
        plane.userData.normal2D = { nx: face.nx, nz: face.nz };
        modelRoot.add(plane);
        if (!isSegmentedTerraceFace) {
          plane.layers.enable(1);
          clickableTargets.push(plane);
        }

        const dotLocalZ = (-dz / len) * face.nx + (dx / len) * face.nz;
        const borderZSign = dotLocalZ >= 0 ? 1 : -1;
        const hw = len / 2;
        const hh = face.heightM / 2;
        const borderPts = [
          new THREE.Vector3(-hw, -hh, borderZSign * 0.004),
          new THREE.Vector3(hw, -hh, borderZSign * 0.004),
          new THREE.Vector3(hw, hh, borderZSign * 0.004),
          new THREE.Vector3(-hw, hh, borderZSign * 0.004),
        ];
        const outlineMat = new THREE.LineBasicMaterial({
          color: face.isExact ? 0x4f46e5 : 0x0ea5e9,
          transparent: true,
          opacity: 0,
        });
        const outline = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(borderPts),
          outlineMat
        );
        outline.position.copy(plane.position);
        outline.rotation.copy(plane.rotation);
        outline.renderOrder = 5;
        modelRoot.add(outline);

        const topCapDepth = Math.min(0.11, Math.max(0.055, face.thicknessM * 0.72));
        const topCapMat = new THREE.MeshStandardMaterial({
          color: face.isExact ? 0x4f46e5 : 0x0ea5e9,
          emissive: face.isExact ? 0x4338ca : 0x0284c7,
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const topCap = new THREE.Mesh(
          new THREE.PlaneGeometry(len, topCapDepth),
          topCapMat
        );
        const topCapDir = isTerraceOuterFace ? 1 : -1;
        topCap.position.set(
          baseMidX + topCapDir * face.nx * (topCapDepth / 2),
          face.heightM + 0.005,
          baseMidZ + topCapDir * face.nz * (topCapDepth / 2)
        );
        topCap.rotation.order = 'YXZ';
        topCap.rotation.y = yaw;
        topCap.rotation.x = -Math.PI / 2;
        topCap.renderOrder = 5;
        modelRoot.add(topCap);

        faceVisuals.set(face.id, {
          plane,
          planeMat,
          outline,
          outlineMat,
          topCapMat,
          face,
          labelWorldPos: new THREE.Vector3(
            midX + face.nx * 0.08,
            face.heightM + 0.16,
            midZ + face.nz * 0.08
          ),
          midWallLabelPos: new THREE.Vector3(
            midX + face.nx * 0.12,
            Math.min(1.45, face.heightM * 0.54),
            midZ + face.nz * 0.12
          ),
        });
      }

      // 6. Architectural Total-Span Dimension Brackets for 3-Segment Walls (shown ONLY on click)
      const bracketLineMat = new THREE.LineBasicMaterial({
        color: dark ? 0xfbbf24 : 0xd97706,
      });
      const subTickMat = new THREE.LineBasicMaterial({
        color: dark ? 0xfde68a : 0xb45309,
        transparent: true,
        opacity: 0.78,
      });
      for (const cg of cur.compositeWalls) {
        const root = new THREE.Group();
        root.visible = false;
        const isTerraceCg =
          cg.id === 'composite_terrazza_est' ||
          cg.id === 'composite_terrazza_nord' ||
          cg.id === 'composite_terrazza_ovest_nord' ||
          cg.id === 'composite_terrazza_sud' ||
          cg.id === 'composite_terrazza_ovest_salone' ||
          cg.id === 'composite_terrazza_casa_est' ||
          cg.id === 'composite_terrazza_casa_nord' ||
          cg.id === 'composite_tovest_ovest' ||
          cg.id === 'composite_tovest_nord' ||
          cg.id === 'composite_tovest_sud' ||
          cg.id === 'composite_tovest_casa_nord' ||
          cg.id === 'composite_tovest_casa_salone';
        const isTerraceHouseWallCg =
          cg.id === 'composite_terrazza_ovest_salone' ||
          cg.id === 'composite_terrazza_casa_est' ||
          cg.id === 'composite_terrazza_casa_nord' ||
          cg.id === 'composite_tovest_casa_nord' ||
          cg.id === 'composite_tovest_casa_salone';
        const bracketOff = isTerraceCg
          ? isTerraceHouseWallCg
            ? 0.06
            : cg.id === 'composite_terrazza_est'
              ? 0.26
              : cg.id === 'composite_terrazza_sud'
                ? 0.20
                : 0.18
          : 0.06;
        const offX = cg.nx * bracketOff;
        const offZ = cg.nz * bracketOff;
        const ax = cg.x1 + offX;
        const az = cg.z1 + offZ;
        const bx = cg.x2 + offX;
        const bz = cg.z2 + offZ;
        const dx = bx - ax;
        const dz = bz - az;
        const totalD = Math.hypot(dx, dz) || 1;
        const ux = dx / totalD;
        const uz = dz / totalD;

        const yTopEdge = cg.heightM + 0.015;
        const yBar = cg.heightM + 0.24;
        const yTickTop = cg.heightM + 0.30;

        // Top-edge highlight connecting all 3 segments along full wall span
        root.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(ax, yTopEdge, az),
              new THREE.Vector3(bx, yTopEdge, bz),
            ]),
            subTickMat
          )
        );
        // Elevated horizontal dimension bar
        root.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(ax, yBar, az),
              new THREE.Vector3(bx, yBar, bz),
            ]),
            bracketLineMat
          )
        );
        // Start & end architectural extension ticks
        for (const [tx, tz] of [
          [ax, az],
          [bx, bz],
        ]) {
          root.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(tx, cg.heightM + 0.04, tz),
                new THREE.Vector3(tx, yTickTop, tz),
              ]),
              bracketLineMat
            )
          );
        }
        // Intermediate segment divider ticks & markers
        const noFurnEntries = getDisplayCompositeEntries(cg, false);
        const isWallPillBreakdown =
          cg.id === 'composite_ospiti_nord' ||
          cg.id === 'composite_ospiti_est' ||
          cg.id === 'composite_ospiti_sud' ||
          cg.id === 'composite_ospiti_ovest' ||
          cg.id === 'composite_bagno_nord' ||
          cg.id === 'composite_bagno_est' ||
          cg.id === 'composite_bagno_sud' ||
          cg.id === 'composite_bagno_ovest' ||
          cg.id === 'composite_rob_nord' ||
          cg.id === 'composite_rob_est' ||
          cg.id === 'composite_rob_sud' ||
          cg.id === 'composite_rob_ovest' ||
          cg.id === 'composite_corr_porta' ||
          cg.id === 'composite_corr_est' ||
          cg.id === 'composite_corr_sud' ||
          cg.id === 'composite_corr_ovest' ||
          cg.id === 'composite_mat_nord' ||
          cg.id === 'composite_mat_est' ||
          cg.id === 'composite_mat_sud' ||
          cg.id === 'composite_mat_ovest' ||
          cg.id === 'composite_mau_nord' ||
          cg.id === 'composite_mau_est' ||
          cg.id === 'composite_mau_sud' ||
          cg.id === 'composite_mau_ovest' ||
          cg.id === 'composite_mau_porta' ||
          cg.id === 'composite_salone_nord' ||
          cg.id === 'composite_salone_est' ||
          cg.id === 'composite_salone_sud' ||
          cg.id === 'composite_salone_rip_est' ||
          cg.id === 'composite_salone_rip_nord' ||
          cg.id === 'composite_salone_ovest' ||
          cg.id === 'composite_cuc_nord' ||
          cg.id === 'composite_cuc_est' ||
          cg.id === 'composite_cuc_sud' ||
          cg.id === 'composite_cuc_ovest' ||
          cg.id === 'composite_terrazza_est' ||
          cg.id === 'composite_terrazza_nord' ||
          cg.id === 'composite_terrazza_ovest_nord' ||
          cg.id === 'composite_terrazza_sud' ||
          cg.id === 'composite_terrazza_ovest_salone' ||
          cg.id === 'composite_terrazza_casa_est' ||
          cg.id === 'composite_terrazza_casa_nord' ||
          cg.id === 'composite_tovest_ovest' ||
          cg.id === 'composite_tovest_nord' ||
          cg.id === 'composite_tovest_sud' ||
          cg.id === 'composite_tovest_casa_nord' ||
          cg.id === 'composite_tovest_casa_salone';
        const segTotalLen = cg.segments.reduce((sum, s) => sum + s.lengthM, 0) || totalD;
        const segScale = totalD / segTotalLen;
        const segmentMarkers: Array<{
          id: string;
          shortLabel: string;
          lengthM: number;
          kind: 'wall' | 'opening' | 'furniture';
          isFurn: boolean;
          isExact: boolean;
          worldPos: THREE.Vector3;
        }> = [];

        const cgRawDx = cg.x2 - cg.x1;
        const cgRawDz = cg.z2 - cg.z1;
        const cgRawLen = Math.hypot(cgRawDx, cgRawDz) || 1;
        const cgUx = cgRawDx / cgRawLen;
        const cgUz = cgRawDz / cgRawLen;
        const cgSegScale = cgRawLen / segTotalLen;
        const cgYaw = Math.atan2(-cgRawDz, cgRawDx);
        const cgDotLocalZ = (-cgRawDz / cgRawLen) * cg.nx + (cgRawDx / cgRawLen) * cg.nz;
        const cgBorderZSign = cgDotLocalZ >= 0 ? 1 : -1;

        const getCorniceSurfaceOff = (targetSeg: MappaCompositeSegment): number | null => {
          if (
            targetSeg.targetKind !== 'opening' ||
            !targetSeg.id.includes('cornice') ||
            targetSeg.id.includes('cornice_vetro')
          ) {
            return null;
          }
          const opMatch = openingById.get(targetSeg.targetId);
          if (!opMatch) return null;
          const cDepth = opMatch.corniceDepthM ?? opMatch.wallThicknessM + 0.032;
          const cProtrude = Math.max(0, (cDepth - opMatch.wallThicknessM) / 2);
          // Stay ahead of door-shoulder wall face planes (0.019) and wall segPlanes (0.022)
          return Math.max(cProtrude + 0.004, 0.024);
        };

        let accum = 0;
        for (let i = 0; i < cg.segments.length; i++) {
          const seg = cg.segments[i];
          const segWorldLen = seg.lengthM * segScale;
          const midDist = accum + segWorldLen / 2;
          const isFurn = seg.kind === 'furniture';
          const isOpening = seg.kind === 'opening';
          const markerY = isWallPillBreakdown
            ? isOpening
              ? cg.id === 'composite_bagno_ovest' ||
                cg.id === 'composite_ospiti_ovest' ||
                cg.id === 'composite_rob_est' ||
                cg.id === 'composite_corr_porta' ||
                cg.id === 'composite_corr_est' ||
                cg.id === 'composite_corr_sud' ||
                cg.id === 'composite_corr_ovest' ||
                cg.id === 'composite_mat_est' ||
                cg.id === 'composite_mau_porta' ||
                cg.id === 'composite_salone_sud' ||
                cg.id === 'composite_salone_rip_est'
                ? seg.id.includes('cornice')
                  ? 1.48
                  : 0.98
                : cg.id === 'composite_bagno_est' ||
                    cg.id === 'composite_ospiti_est' ||
                    cg.id === 'composite_mau_nord' ||
                    cg.id === 'composite_mat_ovest' ||
                    cg.id === 'composite_rob_ovest' ||
                    cg.id === 'composite_salone_est' ||
                    cg.id === 'composite_salone_ovest' ||
                    cg.id === 'composite_terrazza_ovest_salone' ||
                    cg.id === 'composite_terrazza_casa_est' ||
                    cg.id === 'composite_terrazza_casa_nord' ||
                    cg.id === 'composite_tovest_casa_nord' ||
                    cg.id === 'composite_tovest_casa_salone'
                  ? seg.id.includes('cornice_est')
                    ? 2.18
                    : seg.id.includes('cornice_int')
                      ? 1.22
                      : seg.id.includes('cornice_vetro1')
                        ? 0.92
                        : seg.id.includes('cornice_vetro2')
                          ? 1.42
                          : 1.72
                  : cg.id === 'composite_cuc_est'
                    ? seg.id.includes('cornice_est')
                      ? 2.08
                      : seg.id.includes('cornice_int')
                        ? 1.22
                        : seg.id.includes('cornice_vetro1')
                          ? 0.92
                          : seg.id.includes('cornice_vetro2')
                            ? 1.42
                            : 1.66
                    : cg.id === 'composite_salone_nord'
                      ? 1.25
                      : cg.id === 'composite_terrazza_est' ||
                          cg.id === 'composite_terrazza_nord' ||
                          cg.id === 'composite_tovest_ovest' ||
                          cg.id === 'composite_tovest_nord' ||
                          cg.id === 'composite_tovest_sud'
                        ? seg.id.includes('frangisole')
                          ? 1.32
                          : i % 2 === 0
                            ? 0.68
                            : 1.08
                        : cg.id === 'composite_terrazza_ovest_nord'
                          ? 1.18
                          : cg.id === 'composite_terrazza_sud'
                            ? 1.66
                            : 1.9
              : isFurn
                ? cg.id === 'composite_bagno_est'
                  ? 1.72
                  : cg.id === 'composite_cuc_est'
                    ? 1.86
                    : cg.id === 'composite_cuc_sud'
                      ? 2.28
                      : cg.id === 'composite_cuc_ovest'
                        ? 1.18
                        : cg.id === 'composite_salone_nord' ||
                            cg.id === 'composite_salone_rip_nord'
                          ? 1.02
                          : cg.id === 'composite_mat_sud'
                            ? seg.id.includes('gola')
                              ? 1.94
                              : seg.id.includes('anta_2') ||
                                  seg.id.includes('anta_4') ||
                                  seg.id.includes('anta_6')
                                ? 1.46
                                : 1.04
                            : 0.98
                : cg.id === 'composite_cuc_est'
                  ? 2.34
                  : cg.id === 'composite_cuc_sud'
                    ? seg.id === 'seg_cuc_sud_bordino'
                      ? 2.34
                      : 0.95
                    : cg.id === 'composite_cuc_nord'
                      ? 1.85
                      : cg.id === 'composite_cuc_ovest'
                        ? 0.55
                        : cg.id === 'composite_salone_nord'
                          ? 0.65
                          : cg.id === 'composite_terrazza_est' ||
                              cg.id === 'composite_terrazza_nord' ||
                              cg.id === 'composite_tovest_ovest' ||
                              cg.id === 'composite_tovest_nord' ||
                              cg.id === 'composite_tovest_sud'
                            ? seg.id.includes('pilastro')
                              ? 1.62
                              : seg.id.includes('gap')
                                ? 2.02
                                : 0.68
                            : cg.id === 'composite_terrazza_ovest_nord'
                              ? 1.72
                              : cg.id === 'composite_terrazza_sud'
                                ? seg.id === 'seg_terr_sud_dopo_vetro'
                                  ? 1.38
                                  : 0.92
                                : cg.id === 'composite_terrazza_ovest_salone' ||
                                    cg.id === 'composite_terrazza_casa_est' ||
                                    cg.id === 'composite_terrazza_casa_nord' ||
                                    cg.id === 'composite_tovest_casa_nord' ||
                                    cg.id === 'composite_tovest_casa_salone'
                                  ? seg.id.includes('caldaia')
                                    ? 1.25
                                    : seg.id.includes('tra_finestre')
                                      ? 2.05
                                      : 0.68
                                  : 0.42
            : cg.heightM + 0.24;
          const markerForward = isWallPillBreakdown
            ? isOpening
              ? cg.id === 'composite_bagno_est' ||
                cg.id === 'composite_ospiti_est' ||
                cg.id === 'composite_mau_nord' ||
                cg.id === 'composite_mat_ovest' ||
                cg.id === 'composite_rob_ovest' ||
                cg.id === 'composite_salone_est' ||
                cg.id === 'composite_salone_ovest' ||
                cg.id === 'composite_terrazza_ovest_salone' ||
                cg.id === 'composite_terrazza_casa_est' ||
                cg.id === 'composite_terrazza_casa_nord' ||
                cg.id === 'composite_tovest_casa_nord' ||
                cg.id === 'composite_tovest_casa_salone'
                ? seg.id.includes('cornice_est')
                  ? 0.24
                  : seg.id.includes('cornice_int') || seg.id.includes('cornice_vetro')
                    ? 0.14
                    : 0.2
                : cg.id === 'composite_cuc_est'
                  ? seg.id.includes('cornice_int') || seg.id.includes('cornice_vetro')
                    ? 0.14
                    : 0.22
                  : cg.id === 'composite_terrazza_est' ||
                      cg.id === 'composite_terrazza_nord' ||
                      cg.id === 'composite_terrazza_ovest_nord' ||
                      cg.id === 'composite_terrazza_sud' ||
                      cg.id === 'composite_tovest_ovest' ||
                      cg.id === 'composite_tovest_nord' ||
                      cg.id === 'composite_tovest_sud'
                    ? 0.22
                    : 0.18
              : isFurn
                ? cg.id === 'composite_cuc_est'
                  ? 0.42
                  : cg.id === 'composite_cuc_ovest'
                    ? 0.7
                    : cg.id === 'composite_cuc_sud'
                      ? 0.14
                      : cg.id === 'composite_salone_nord'
                        ? 0.56
                        : cg.id === 'composite_salone_rip_nord'
                          ? 0.66
                          : cg.id === 'composite_ospiti_sud' ||
                              cg.id === 'composite_ospiti_ovest' ||
                              cg.id === 'composite_ospiti_nord' ||
                              cg.id === 'composite_bagno_ovest' ||
                              cg.id === 'composite_bagno_nord' ||
                              cg.id === 'composite_bagno_sud' ||
                              cg.id === 'composite_rob_nord' ||
                              cg.id === 'composite_rob_est' ||
                              cg.id === 'composite_rob_sud' ||
                              cg.id === 'composite_rob_ovest' ||
                              cg.id === 'composite_mat_nord' ||
                              cg.id === 'composite_mat_est' ||
                              cg.id === 'composite_mau_nord' ||
                              cg.id === 'composite_mau_est' ||
                              cg.id === 'composite_mau_sud' ||
                              cg.id === 'composite_mau_ovest'
                            ? 0.34
                            : cg.id === 'composite_mat_sud'
                              ? 0.64
                              : cg.id === 'composite_terrazza_est' ||
                                cg.id === 'composite_terrazza_casa_est' ||
                                cg.id === 'composite_terrazza_ovest_salone'
                              ? 0.44
                              : 0.26
                : cg.id === 'composite_cuc_est' || cg.id === 'composite_cuc_ovest'
                  ? 0.14
                  : cg.id === 'composite_cuc_nord'
                    ? 0.22
                    : cg.id === 'composite_terrazza_est' ||
                        cg.id === 'composite_terrazza_nord' ||
                        cg.id === 'composite_terrazza_ovest_nord' ||
                        cg.id === 'composite_terrazza_sud' ||
                        cg.id === 'composite_terrazza_ovest_salone' ||
                        cg.id === 'composite_terrazza_casa_est' ||
                        cg.id === 'composite_terrazza_casa_nord' ||
                        cg.id === 'composite_tovest_ovest' ||
                        cg.id === 'composite_tovest_nord' ||
                        cg.id === 'composite_tovest_sud' ||
                        cg.id === 'composite_tovest_casa_nord' ||
                        cg.id === 'composite_tovest_casa_salone'
                      ? 0.32
                      : 0.08
            : 0;
          segmentMarkers.push({
            id: seg.id,
            shortLabel: seg.shortLabel,
            lengthM: seg.lengthM,
            kind: seg.kind,
            isFurn,
            isExact: Boolean(seg.isExact),
            worldPos: new THREE.Vector3(
              ax + ux * midDist + cg.nx * (isTerraceCg ? Math.max(0, markerForward - bracketOff) : markerForward),
              markerY,
              az + uz * midDist + cg.nz * (isTerraceCg ? Math.max(0, markerForward - bracketOff) : markerForward)
            ),
          });

          if (
            seg.kind === 'wall' ||
            seg.id.includes('cornice') ||
            seg.id.includes('_vetro1') ||
            seg.id.includes('_vetro2') ||
            (isTerraceCg && (seg.targetKind === 'face' || seg.targetKind === 'opening'))
          ) {
            const segRawLen = Math.max(0.01, seg.lengthM * cgSegScale);
            const segRawMid = (accum / segScale + seg.lengthM / 2) * cgSegScale;
            const baseMidX = cg.x1 + cgUx * segRawMid;
            const baseMidZ = cg.z1 + cgUz * segRawMid;
            const corniceSurfaceOff = !isTerraceCg ? getCorniceSurfaceOff(seg) : null;
            let segOffset =
              corniceSurfaceOff !== null
                ? corniceSurfaceOff
                : seg.id.includes('cornice') || cg.id.includes('porta') || cg.id.includes('ovest') || cg.id.includes('nord') || cg.id.includes('sud') || cg.id.includes('est')
                  ? 0.022
                  : 0.014;
            let segH = cg.heightM;
            let segTopCapDepth = 0.095;
            if (isTerraceCg) {
              const ceilH = cur.config.ceilingHeightM;
              if (cg.id === 'composite_terrazza_est') {
                if (seg.id === 'seg_terr_est_pilastro_ne') {
                  segOffset = 0.245;
                  segH = ceilH;
                  segTopCapDepth = 0.24;
                } else if (seg.id === 'seg_terr_est_pilastro_bm' || seg.id === 'seg_terr_est_pilastro_bagni') {
                  segOffset = 0.215;
                  segH = ceilH;
                  segTopCapDepth = 0.22;
                } else if (seg.id === 'seg_terr_est_pilastro_sal') {
                  segOffset = 0.265;
                  segH = ceilH;
                  segTopCapDepth = 0.26;
                } else if (seg.id.includes('vetro')) {
                  segOffset = 0.135;
                  segH = Math.round((0.29 + (cur.config.terrazzaGlassHeightM ?? 0.77)) * 1000) / 1000;
                  segTopCapDepth = 0.12;
                } else if (seg.id.includes('frangisole')) {
                  segOffset = 0.245;
                  segH = Math.max(0.5, ceilH - 0.22);
                  segTopCapDepth = 0.2;
                } else if (seg.id === 'seg_terr_est_muro_sud') {
                  segOffset = 0.13;
                  segH = 1.09;
                  segTopCapDepth = 0.12;
                } else {
                  segOffset = 0.215;
                  segH = 1.01;
                  segTopCapDepth = 0.2;
                }
              } else if (cg.id === 'composite_terrazza_nord') {
                if (seg.id === 'seg_terr_nord_pilastro_no') {
                  segOffset = 0.245;
                  segH = ceilH;
                  segTopCapDepth = 0.24;
                } else if (seg.id === 'seg_terr_nord_pilastro_ne') {
                  segOffset = 0.285;
                  segH = ceilH;
                  segTopCapDepth = 0.28;
                } else {
                  segOffset = 0.135;
                  segH = Math.round((0.29 + (cur.config.terrazzaGlassHeightM ?? 0.77)) * 1000) / 1000;
                  segTopCapDepth = 0.12;
                }
              } else if (cg.id === 'composite_terrazza_ovest_nord') {
                if (seg.id.includes('pilastro')) {
                  segOffset = 0.265;
                  segH = ceilH;
                  segTopCapDepth = 0.26;
                } else {
                  segOffset = 0.135;
                  segH = Math.max(0.5, ceilH - 0.22);
                  segTopCapDepth = 0.12;
                }
              } else if (cg.id === 'composite_terrazza_sud') {
                segOffset = 0.175;
                segH = 1.097;
                segTopCapDepth = 0.16;
              } else if (
                cg.id === 'composite_tovest_ovest' ||
                cg.id === 'composite_tovest_nord' ||
                cg.id === 'composite_tovest_sud'
              ) {
                if (seg.id.includes('pilastro')) {
                  segOffset = 0.185;
                  segH = ceilH;
                  segTopCapDepth = 0.18;
                } else {
                  segOffset = 0.135;
                  segH = Math.round((0.29 + (cur.config.terrazzaGlassHeightM ?? 0.77)) * 1000) / 1000;
                  segTopCapDepth = 0.12;
                }
              } else if (
                cg.id === 'composite_terrazza_ovest_salone' ||
                cg.id === 'composite_terrazza_casa_est' ||
                cg.id === 'composite_terrazza_casa_nord' ||
                cg.id === 'composite_tovest_casa_nord' ||
                cg.id === 'composite_tovest_casa_salone'
              ) {
                segOffset = seg.id.includes('caldaia')
                  ? 0.028
                  : seg.kind === 'opening'
                    ? 0.022
                    : 0.018;
                segH = ceilH;
                segTopCapDepth = 0.14;
              }
            }
            const segExact = Boolean(seg.isExact);
            const isDualFaceScreen =
              (cg.id === 'composite_terrazza_ovest_nord' && !seg.id.includes('pilastro')) ||
              (cg.id === 'composite_terrazza_est' && seg.id.includes('frangisole')) ||
              ((cg.id === 'composite_tovest_ovest' ||
                cg.id === 'composite_tovest_nord' ||
                cg.id === 'composite_tovest_sud') &&
                !seg.id.includes('pilastro'));
            const segPlaneMat = new THREE.MeshStandardMaterial({
              color: segExact ? 0x4f46e5 : 0x0284c7,
              emissive: segExact ? 0x4338ca : 0x0369a1,
              emissiveIntensity: 0.52,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -3,
              polygonOffsetUnits: -3,
              side: isDualFaceScreen ? THREE.FrontSide : THREE.DoubleSide,
            });
            const segPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(segRawLen, segH),
              segPlaneMat
            );
            segPlane.position.set(
              baseMidX + cg.nx * segOffset,
              segH / 2,
              baseMidZ + cg.nz * segOffset
            );
            segPlane.rotation.y = cgYaw;
            segPlane.renderOrder = 5;
            if (!isDualFaceScreen) {
              segPlane.userData.normal2D = { nx: cg.nx, nz: cg.nz };
            }
            if (seg.targetKind === 'face') {
              const faceMatch = faceById.get(seg.targetId);
              if (faceMatch) {
                segPlane.layers.enable(1);
                segPlane.userData.selection = {
                  kind: 'face',
                  face: faceMatch,
                  compositeGroupId: cg.id,
                  compositeSegmentId: seg.id,
                } satisfies MappaSelection;
                const segVisibleWithoutFurniture = noFurnEntries.some(
                  (e) => !e.isMerged && e.segment.id === seg.id
                );
                (segVisibleWithoutFurniture ? clickableTargets : compositeFurnitureClickables).push(segPlane);
              }
            } else if (seg.targetKind === 'opening') {
              const opMatch = openingById.get(seg.targetId);
              if (opMatch) {
                segPlane.layers.enable(1);
                segPlane.userData.selection = {
                  kind: 'opening',
                  opening: opMatch,
                  focusPart: 'upper',
                  compositeGroupId: cg.id,
                  compositeSegmentId: seg.id,
                } satisfies MappaSelection;
                clickableTargets.push(segPlane);
              }
            } else if (seg.targetKind === 'furniture') {
              const furnMatch = furnitureById.get(seg.targetId);
              if (furnMatch) {
                segPlane.layers.enable(1);
                segPlane.userData.selection = {
                  kind: 'furniture',
                  furniture: furnMatch,
                  compositeGroupId: cg.id,
                  compositeSegmentId: seg.id,
                } satisfies MappaSelection;
                clickableTargets.push(segPlane);
              }
            }
            modelRoot.add(segPlane);

            const shw = segRawLen / 2;
            const shh = segH / 2;
            const segOutlineMat = new THREE.LineBasicMaterial({
              color: segExact ? 0x4f46e5 : 0x0ea5e9,
              transparent: true,
              opacity: 0,
            });
            const segOutline = new THREE.LineLoop(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(-shw, -shh, cgBorderZSign * 0.004),
                new THREE.Vector3(shw, -shh, cgBorderZSign * 0.004),
                new THREE.Vector3(shw, shh, cgBorderZSign * 0.004),
                new THREE.Vector3(-shw, shh, cgBorderZSign * 0.004),
              ]),
              segOutlineMat
            );
            segOutline.position.copy(segPlane.position);
            segOutline.rotation.copy(segPlane.rotation);
            segOutline.renderOrder = 6;
            modelRoot.add(segOutline);

            if (isDualFaceScreen) {
              const segOuterOffset =
                cg.id === 'composite_terrazza_est' ? 0.025 : 0.015;
              const segOuterPlane = new THREE.Mesh(
                new THREE.PlaneGeometry(segRawLen, segH),
                segPlaneMat
              );
              segOuterPlane.position.set(
                baseMidX - cg.nx * segOuterOffset,
                segH / 2,
                baseMidZ - cg.nz * segOuterOffset
              );
              segOuterPlane.rotation.y = cgYaw + Math.PI;
              segOuterPlane.renderOrder = 5;
              if (segPlane.userData.selection) {
                segOuterPlane.layers.enable(1);
                segOuterPlane.userData.selection = segPlane.userData.selection;
                const outerVisibleWithoutFurn =
                  seg.kind === 'opening' ||
                  noFurnEntries.some((e) => !e.isMerged && e.segment.id === seg.id);
                (outerVisibleWithoutFurn ? clickableTargets : compositeFurnitureClickables).push(segOuterPlane);
              }
              modelRoot.add(segOuterPlane);

              const segOuterOutline = new THREE.LineLoop(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(-shw, -shh, 0.004),
                  new THREE.Vector3(shw, -shh, 0.004),
                  new THREE.Vector3(shw, shh, 0.004),
                  new THREE.Vector3(-shw, shh, 0.004),
                ]),
                segOutlineMat
              );
              segOuterOutline.position.copy(segOuterPlane.position);
              segOuterOutline.rotation.copy(segOuterPlane.rotation);
              segOuterOutline.renderOrder = 6;
              modelRoot.add(segOuterOutline);
            }

            const segTopCapMat = new THREE.MeshStandardMaterial({
              color: segExact ? 0x4f46e5 : 0x0ea5e9,
              emissive: segExact ? 0x4338ca : 0x0284c7,
              emissiveIntensity: 0.65,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              side: THREE.DoubleSide,
            });
            const segTopCap = new THREE.Mesh(
              new THREE.PlaneGeometry(segRawLen, segTopCapDepth),
              segTopCapMat
            );
            const segCapDir =
              isTerraceCg &&
              cg.id !== 'composite_terrazza_ovest_salone' &&
              cg.id !== 'composite_terrazza_casa_est' &&
              cg.id !== 'composite_terrazza_casa_nord' &&
              cg.id !== 'composite_tovest_casa_nord' &&
              cg.id !== 'composite_tovest_casa_salone'
                ? 1
                : -1;
            segTopCap.position.set(
              baseMidX + segCapDir * cg.nx * (segTopCapDepth / 2),
              segH + 0.006,
              baseMidZ + segCapDir * cg.nz * (segTopCapDepth / 2)
            );
            segTopCap.rotation.order = 'YXZ';
            segTopCap.rotation.y = cgYaw;
            segTopCap.rotation.x = -Math.PI / 2;
            segTopCap.renderOrder = 6;
            modelRoot.add(segTopCap);

            segmentHighlightVisuals.set(seg.id, {
              planeMat: segPlaneMat,
              outlineMat: segOutlineMat,
              topCapMat: segTopCapMat,
              segment: seg,
              group: cg,
              midWallLabelPos: new THREE.Vector3(
                baseMidX + cg.nx * (segOffset + 0.12),
                Math.min(1.45, segH * 0.54),
                baseMidZ + cg.nz * (segOffset + 0.12)
              ),
            });
          } else if (seg.targetKind === 'furniture') {
            const furnMatch = furnitureById.get(seg.targetId);
            if (furnMatch) {
              const isMatWardrobeSeg =
                cg.id === 'composite_mat_sud' && furnMatch.id === 'furn_mat_armadio';
              const segRawLen = Math.max(0.01, seg.lengthM * cgSegScale);
              const segRawMid = (accum / segScale + seg.lengthM / 2) * cgSegScale;
              const baseMidX = cg.x1 + cgUx * segRawMid;
              const baseMidZ = cg.z1 + cgUz * segRawMid;
              const furnBotY = Math.max(0, furnMatch.baseY ?? 0);
              const furnTopY = Math.min(cg.heightM, furnBotY + furnMatch.heightM);
              const segOffset = isMatWardrobeSeg
                ? Math.max(0.022, cg.z1 - (furnMatch.cz - furnMatch.depthM / 2) + 0.012)
                : 0.022;
              const segH = isMatWardrobeSeg ? furnTopY - furnBotY : cg.heightM;
              const segCenterY = isMatWardrobeSeg ? furnBotY + segH / 2 : segH / 2;
              const segExact = Boolean(seg.isExact);

              const segPlaneMat = new THREE.MeshStandardMaterial({
                color: segExact ? 0x4f46e5 : 0x0284c7,
                emissive: segExact ? 0x4338ca : 0x0369a1,
                emissiveIntensity: 0.52,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -3,
                polygonOffsetUnits: -3,
                side: THREE.DoubleSide,
              });
              const segPlane = new THREE.Mesh(
                new THREE.PlaneGeometry(segRawLen, segH),
                segPlaneMat
              );
              segPlane.position.set(
                baseMidX + cg.nx * segOffset,
                segCenterY,
                baseMidZ + cg.nz * segOffset
              );
              segPlane.rotation.y = cgYaw;
              segPlane.renderOrder = 5;
              modelRoot.add(segPlane);

              const shw = segRawLen / 2;
              const shh = segH / 2;
              const segOutlineMat = new THREE.LineBasicMaterial({
                color: segExact ? 0x4f46e5 : 0x0ea5e9,
                transparent: true,
                opacity: 0,
              });
              const segOutline = new THREE.LineLoop(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(-shw, -shh, cgBorderZSign * 0.004),
                  new THREE.Vector3(shw, -shh, cgBorderZSign * 0.004),
                  new THREE.Vector3(shw, shh, cgBorderZSign * 0.004),
                  new THREE.Vector3(-shw, shh, cgBorderZSign * 0.004),
                ]),
                segOutlineMat
              );
              segOutline.position.copy(segPlane.position);
              segOutline.rotation.copy(segPlane.rotation);
              segOutline.renderOrder = 6;
              modelRoot.add(segOutline);

              const segTopCapDepth = 0.095;
              const segTopCapMat = new THREE.MeshStandardMaterial({
                color: segExact ? 0x4f46e5 : 0x0ea5e9,
                emissive: segExact ? 0x4338ca : 0x0284c7,
                emissiveIntensity: 0.65,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
              const segTopCap = new THREE.Mesh(
                new THREE.PlaneGeometry(segRawLen, segTopCapDepth),
                segTopCapMat
              );
              segTopCap.position.set(
                baseMidX + cg.nx * (isMatWardrobeSeg ? segOffset - segTopCapDepth / 2 : -segTopCapDepth / 2),
                isMatWardrobeSeg ? furnTopY + 0.006 : segH + 0.006,
                baseMidZ + cg.nz * (isMatWardrobeSeg ? segOffset - segTopCapDepth / 2 : -segTopCapDepth / 2)
              );
              segTopCap.rotation.order = 'YXZ';
              segTopCap.rotation.y = cgYaw;
              segTopCap.rotation.x = -Math.PI / 2;
              segTopCap.renderOrder = 6;
              modelRoot.add(segTopCap);

              segmentHighlightVisuals.set(seg.id, {
                planeMat: segPlaneMat,
                outlineMat: segOutlineMat,
                topCapMat: segTopCapMat,
                segment: seg,
                group: cg,
                midWallLabelPos: new THREE.Vector3(
                  baseMidX + cg.nx * (segOffset + 0.12),
                  isMatWardrobeSeg
                    ? seg.id.includes('gola')
                      ? 1.94
                      : seg.id.includes('anta_2') ||
                          seg.id.includes('anta_4') ||
                          seg.id.includes('anta_6')
                        ? 1.46
                        : 1.04
                    : furnTopY < cg.heightM - 0.18
                      ? (furnTopY + cg.heightM) / 2
                      : Math.min(1.45, segH * 0.54),
                  baseMidZ + cg.nz * (segOffset + 0.12)
                ),
              });

              const bandSel: MappaSelection = {
                kind: 'furniture',
                furniture: furnMatch,
                compositeGroupId: cg.id,
                compositeSegmentId: seg.id,
              };
              if (isMatWardrobeSeg) {
                const wallHitProxy = new THREE.Mesh(
                  new THREE.PlaneGeometry(segRawLen, cg.heightM),
                  new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
                );
                wallHitProxy.position.set(
                  baseMidX + cg.nx * 0.022,
                  cg.heightM / 2,
                  baseMidZ + cg.nz * 0.022
                );
                wallHitProxy.rotation.y = cgYaw;
                wallHitProxy.layers.enable(1);
                wallHitProxy.userData.selection = bandSel;
                modelRoot.add(wallHitProxy);
                compositeFurnitureClickables.push(wallHitProxy);

                const frontProxy = new THREE.Mesh(
                  new THREE.PlaneGeometry(segRawLen, segH),
                  new THREE.MeshBasicMaterial({ visible: false, side: THREE.FrontSide })
                );
                frontProxy.position.set(
                  baseMidX + cg.nx * (segOffset + 0.003),
                  segCenterY,
                  baseMidZ + cg.nz * (segOffset + 0.003)
                );
                frontProxy.rotation.y = cgYaw + (cgDotLocalZ < 0 ? Math.PI : 0);
                frontProxy.layers.enable(1);
                frontProxy.userData.selection = bandSel;
                modelRoot.add(frontProxy);
                compositeFurnitureClickables.push(frontProxy);
              } else {
                segPlane.layers.enable(1);
                segPlane.userData.selection = bandSel;
                (seg.kind === 'furniture' && !ALWAYS_VISIBLE_FURNITURE_IDS.has(seg.targetId)
                  ? compositeFurnitureClickables
                  : clickableTargets
                ).push(segPlane);
              }
            }
          }

          accum += segWorldLen;
          if (i < cg.segments.length - 1) {
            const isMatWardrobeTick =
              cg.id === 'composite_mat_sud' &&
              (seg.id.startsWith('seg_mat_sud_armadio_') ||
                cg.segments[i + 1]?.id.startsWith('seg_mat_sud_armadio_'));
            const tickForward = isMatWardrobeTick ? 0.61 : 0;
            const px = ax + ux * accum + cg.nx * tickForward;
            const pz = az + uz * accum + cg.nz * tickForward;
            const isInternalMergedTick =
              noFurnEntries.length === 0 ||
              noFurnEntries.some((e) => e.isMerged && e.startIdx <= i && i + 1 < e.endIdx);
            const prevCorniceOff = !isTerraceCg ? getCorniceSurfaceOff(seg) : null;
            const nextCorniceOff =
              !isTerraceCg && i + 1 < cg.segments.length
                ? getCorniceSurfaceOff(cg.segments[i + 1])
                : null;
            const isFlushWallTick =
              isWallPillBreakdown && !isTerraceCg && !isMatWardrobeTick;
            if (isFlushWallTick) {
              const wallTickOff =
                prevCorniceOff !== null || nextCorniceOff !== null
                  ? Math.max(prevCorniceOff ?? 0, nextCorniceOff ?? 0)
                  : 0.008;
              const wx = cg.x1 + cg.nx * wallTickOff + ux * accum;
              const wz = cg.z1 + cg.nz * wallTickOff + uz * accum;
              const wallTickLine = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(wx, 0.04, wz),
                  new THREE.Vector3(wx, cg.heightM + 0.015, wz),
                ]),
                subTickMat
              );
              wallTickLine.userData.furnitureOnly = isInternalMergedTick;
              root.add(wallTickLine);

              const topTickLine = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(px, cg.heightM + 0.04, pz),
                  new THREE.Vector3(px, cg.heightM + 0.28, pz),
                ]),
                subTickMat
              );
              topTickLine.userData.furnitureOnly = isInternalMergedTick;
              root.add(topTickLine);
            } else {
              const tickLine = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(
                    px,
                    isWallPillBreakdown ? 0.04 : cg.heightM + 0.14,
                    pz
                  ),
                  new THREE.Vector3(px, cg.heightM + 0.28, pz),
                ]),
                subTickMat
              );
              tickLine.userData.furnitureOnly = isInternalMergedTick;
              root.add(tickLine);
            }
          }
        }

        // Merged bare-wall clickable & highlight planes (active ONLY when furniture is hidden)
        for (const entry of noFurnEntries) {
          if (!entry.isMerged) continue;
          const mSeg = entry.segment;
          const faceMatch = findBestFaceForCompositeSpan(
            cg,
            entry.startIdx,
            entry.endIdx,
            cur.faces,
            mSeg.targetKind === 'face' ? mSeg.targetId : undefined
          );
          if (!faceMatch) continue;
          let startSum = 0;
          for (let k = 0; k < entry.startIdx; k++) startSum += cg.segments[k].lengthM;
          const segRawLen = Math.max(0.01, mSeg.lengthM * cgSegScale);
          const segRawMid = (startSum + mSeg.lengthM / 2) * cgSegScale;
          const baseMidX = cg.x1 + cgUx * segRawMid;
          const baseMidZ = cg.z1 + cgUz * segRawMid;
          const segOffset =
            cg.id === 'composite_terrazza_est'
              ? 0.215
              : cg.id === 'composite_terrazza_casa_est'
                ? 0.02
                : 0.022;
          const segH = cg.heightM;
          const segExact = Boolean(mSeg.isExact);
          const mPlaneMat = new THREE.MeshStandardMaterial({
            color: segExact ? 0x4f46e5 : 0x0284c7,
            emissive: segExact ? 0x4338ca : 0x0369a1,
            emissiveIntensity: 0.52,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
            side: THREE.DoubleSide,
          });
          const mPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(segRawLen, segH),
            mPlaneMat
          );
          mPlane.position.set(
            baseMidX + cg.nx * segOffset,
            segH / 2,
            baseMidZ + cg.nz * segOffset
          );
          mPlane.rotation.y = cgYaw;
          mPlane.renderOrder = 5;
          mPlane.layers.enable(1);
          mPlane.userData.selection = {
            kind: 'face',
            face: faceMatch,
            compositeGroupId: cg.id,
            compositeSegmentId: mSeg.id,
          } satisfies MappaSelection;
          modelRoot.add(mPlane);
          bareWallClickables.push(mPlane);

          const mhw = segRawLen / 2;
          const mhh = segH / 2;
          const mOutlineMat = new THREE.LineBasicMaterial({
            color: segExact ? 0x4f46e5 : 0x0ea5e9,
            transparent: true,
            opacity: 0,
          });
          const mOutline = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(-mhw, -mhh, cgBorderZSign * 0.004),
              new THREE.Vector3(mhw, -mhh, cgBorderZSign * 0.004),
              new THREE.Vector3(mhw, mhh, cgBorderZSign * 0.004),
              new THREE.Vector3(-mhw, mhh, cgBorderZSign * 0.004),
            ]),
            mOutlineMat
          );
          mOutline.position.copy(mPlane.position);
          mOutline.rotation.copy(mPlane.rotation);
          mOutline.renderOrder = 6;
          modelRoot.add(mOutline);

          const mTopCapDepth = 0.095;
          const mTopCapMat = new THREE.MeshStandardMaterial({
            color: segExact ? 0x4f46e5 : 0x0ea5e9,
            emissive: segExact ? 0x4338ca : 0x0284c7,
            emissiveIntensity: 0.65,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const mTopCap = new THREE.Mesh(
            new THREE.PlaneGeometry(segRawLen, mTopCapDepth),
            mTopCapMat
          );
          const mCapDir =
            isTerraceCg &&
            cg.id !== 'composite_terrazza_ovest_salone' &&
            cg.id !== 'composite_terrazza_casa_est' &&
            cg.id !== 'composite_terrazza_casa_nord' &&
            cg.id !== 'composite_tovest_casa_nord' &&
            cg.id !== 'composite_tovest_casa_salone'
              ? 1
              : -1;
          mTopCap.position.set(
            baseMidX + mCapDir * cg.nx * (mTopCapDepth / 2),
            segH + 0.006,
            baseMidZ + mCapDir * cg.nz * (mTopCapDepth / 2)
          );
          mTopCap.rotation.order = 'YXZ';
          mTopCap.rotation.y = cgYaw;
          mTopCap.rotation.x = -Math.PI / 2;
          mTopCap.renderOrder = 6;
          modelRoot.add(mTopCap);

          segmentHighlightVisuals.set(mSeg.id, {
            planeMat: mPlaneMat,
            outlineMat: mOutlineMat,
            topCapMat: mTopCapMat,
            segment: mSeg,
            group: cg,
            midWallLabelPos: new THREE.Vector3(
              baseMidX + cg.nx * (segOffset + 0.12),
              Math.min(1.45, segH * 0.54),
              baseMidZ + cg.nz * (segOffset + 0.12)
            ),
          });
        }

        const cwExact = cg.segments.every((s) => Boolean(s.isExact));
        const cwMidX = (cg.x1 + cg.x2) / 2;
        const cwMidZ = (cg.z1 + cg.z2) / 2;
        const cwOffset =
          cg.id === 'composite_terrazza_est'
            ? 0.22
            : cg.id === 'composite_terrazza_nord' ||
                cg.id === 'composite_terrazza_ovest_nord' ||
                cg.id === 'composite_tovest_ovest' ||
                cg.id === 'composite_tovest_nord' ||
                cg.id === 'composite_tovest_sud'
              ? 0.14
              : cg.id === 'composite_terrazza_sud'
                ? 0.175
                : 0.026;
        const cwPlaneMat = new THREE.MeshStandardMaterial({
          color: cwExact ? 0x4f46e5 : 0x0284c7,
          emissive: cwExact ? 0x4338ca : 0x0369a1,
          emissiveIntensity: 0.48,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          side: THREE.DoubleSide,
        });
        const cwPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(cgRawLen, cg.heightM),
          cwPlaneMat
        );
        cwPlane.position.set(
          cwMidX + cg.nx * cwOffset,
          cg.heightM / 2,
          cwMidZ + cg.nz * cwOffset
        );
        cwPlane.rotation.y = cgYaw;
        cwPlane.renderOrder = 5;
        modelRoot.add(cwPlane);

        const cwhw = cgRawLen / 2;
        const cwhh = cg.heightM / 2;
        const cwOutlineMat = new THREE.LineBasicMaterial({
          color: cwExact ? 0x4f46e5 : 0x0ea5e9,
          transparent: true,
          opacity: 0,
        });
        const cwOutline = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-cwhw, -cwhh, cgBorderZSign * 0.005),
            new THREE.Vector3(cwhw, -cwhh, cgBorderZSign * 0.005),
            new THREE.Vector3(cwhw, cwhh, cgBorderZSign * 0.005),
            new THREE.Vector3(-cwhw, cwhh, cgBorderZSign * 0.005),
          ]),
          cwOutlineMat
        );
        cwOutline.position.copy(cwPlane.position);
        cwOutline.rotation.copy(cwPlane.rotation);
        cwOutline.renderOrder = 6;
        modelRoot.add(cwOutline);

        const cwTopCapDepth = 0.095;
        const cwTopCapMat = new THREE.MeshStandardMaterial({
          color: cwExact ? 0x4f46e5 : 0x0ea5e9,
          emissive: cwExact ? 0x4338ca : 0x0284c7,
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const cwTopCap = new THREE.Mesh(
          new THREE.PlaneGeometry(cgRawLen, cwTopCapDepth),
          cwTopCapMat
        );
        const cwCapDir =
          isTerraceCg &&
          cg.id !== 'composite_terrazza_ovest_salone' &&
          cg.id !== 'composite_terrazza_casa_est' &&
          cg.id !== 'composite_terrazza_casa_nord' &&
          cg.id !== 'composite_tovest_casa_nord' &&
          cg.id !== 'composite_tovest_casa_salone'
            ? 1
            : -1;
        cwTopCap.position.set(
          cwMidX + cwCapDir * cg.nx * (cwTopCapDepth / 2),
          cg.heightM + 0.007,
          cwMidZ + cwCapDir * cg.nz * (cwTopCapDepth / 2)
        );
        cwTopCap.rotation.order = 'YXZ';
        cwTopCap.rotation.y = cgYaw;
        cwTopCap.rotation.x = -Math.PI / 2;
        cwTopCap.renderOrder = 6;
        modelRoot.add(cwTopCap);

        compositeWallHighlightVisuals.set(cg.id, {
          planeMat: cwPlaneMat,
          outlineMat: cwOutlineMat,
          topCapMat: cwTopCapMat,
          group: cg,
          midWallLabelPos: new THREE.Vector3(
            cwMidX + cg.nx * (cwOffset + 0.14),
            Math.min(1.5, cg.heightM * 0.54),
            cwMidZ + cg.nz * (cwOffset + 0.14)
          ),
        });

        modelRoot.add(root);
        compositeVisuals.set(cg.id, {
          root,
          group: cg,
          labelWorldPos: new THREE.Vector3(
            (ax + bx) / 2,
            isWallPillBreakdown ? cg.heightM + 0.44 : cg.heightM + 0.36,
            (az + bz) / 2
          ),
          segmentMarkers,
        });
      }

      // 7. Botanical Wallpaper behind Bed in Camera Matrimoniale
      const wallpaperMat = new THREE.MeshStandardMaterial({
        map: cachedWallpaperTex,
        roughness: 0.9,
        metalness: 0.0,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });

      for (const wp of cur.wallpapers) {
        const dx = wp.x2 - wp.x1;
        const dz = wp.z2 - wp.z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.1) continue;
        const yaw = Math.atan2(-dz, dx);
        const wpGeo = new THREE.PlaneGeometry(len, wp.heightM);
        const wpMesh = new THREE.Mesh(wpGeo, wallpaperMat);
        wpMesh.position.set(
          (wp.x1 + wp.x2) / 2 + wp.nx * 0.002,
          wp.heightM / 2,
          (wp.z1 + wp.z2) / 2 + wp.nz * 0.002
        );
        wpMesh.rotation.y = yaw;
        wpMesh.receiveShadow = true;
        wpMesh.renderOrder = 2;
        wpMesh.layers.enable(1);
        wpMesh.userData.selection = {
          kind: 'wallpaper',
          wallpaper: wp,
        } satisfies MappaSelection;
        baseClickableTargets.push(wpMesh);
        modelRoot.add(wpMesh);

        const wpHlMat = new THREE.MeshStandardMaterial({
          color: 0x4f46e5,
          emissive: 0x4338ca,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          side: THREE.DoubleSide,
        });
        const wpHlPlane = new THREE.Mesh(new THREE.PlaneGeometry(len, wp.heightM), wpHlMat);
        wpHlPlane.position.set(
          (wp.x1 + wp.x2) / 2 + wp.nx * 0.006,
          wp.heightM / 2,
          (wp.z1 + wp.z2) / 2 + wp.nz * 0.006
        );
        wpHlPlane.rotation.y = yaw;
        wpHlPlane.renderOrder = 6;
        modelRoot.add(wpHlPlane);

        const wpOutlineMat = new THREE.LineBasicMaterial({
          color: 0x6366f1,
          transparent: true,
          opacity: 0,
        });
        const wpHw = len / 2;
        const wpHh = wp.heightM / 2;
        const wpOutline = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-wpHw, -wpHh, 0.004),
            new THREE.Vector3(wpHw, -wpHh, 0.004),
            new THREE.Vector3(wpHw, wpHh, 0.004),
            new THREE.Vector3(-wpHw, wpHh, 0.004),
          ]),
          wpOutlineMat
        );
        wpOutline.position.set(
          (wp.x1 + wp.x2) / 2 + wp.nx * 0.008,
          wp.heightM / 2,
          (wp.z1 + wp.z2) / 2 + wp.nz * 0.008
        );
        wpOutline.rotation.y = yaw;
        wpOutline.renderOrder = 7;
        modelRoot.add(wpOutline);

        wallpaperVisuals.set(wp.id, {
          planeMat: wpHlMat,
          outlineMat: wpOutlineMat,
          labelWorldPos: new THREE.Vector3(
            (wp.x1 + wp.x2) / 2 + wp.nx * 0.12,
            Math.max(1.5, wp.heightM * 0.72),
            (wp.z1 + wp.z2) / 2 + wp.nz * 0.12
          ),
        });

        // White baseboard along wallpaper base (7.5 cm H x 1 cm D, skip if wall face already has baseboard)
        const wpWallFaceConfirmed = cur.faces.some(
          (f) =>
            renderedBaseboardFaceIds.has(f.id) &&
            f.roomId === wp.roomId &&
            Math.abs(f.nx - wp.nx) < 0.1 &&
            Math.abs(f.nz - wp.nz) < 0.1
        );
        if (!wpWallFaceConfirmed) {
          const wpBase = new THREE.Mesh(
            new THREE.BoxGeometry(len, 0.075, 0.01),
            baseboardMat
          );
          wpBase.position.set(
            (wp.x1 + wp.x2) / 2 + wp.nx * 0.005,
            0.016 + 0.075 / 2,
            (wp.z1 + wp.z2) / 2 + wp.nz * 0.005
          );
          wpBase.rotation.y = yaw;
          wpBase.receiveShadow = true;
          modelRoot.add(wpBase);
        }
      }

      // 7b. Accent Wall Paint Finishes & Ceramic Tiles (Salone, Cucina, Bagno Ospiti, Bagno Principale)
      const bathTileTex = getBathTileTex(dark);
      const bathTileMat = new THREE.MeshStandardMaterial({
        map: bathTileTex,
        roughness: 0.72,
        metalness: 0.03,
        side: THREE.FrontSide,
      });
      const mainBathMarbleTex = getMainBathMarbleTex(dark);
      const mainBathMarbleMat = new THREE.MeshStandardMaterial({
        map: mainBathMarbleTex,
        roughness: 0.36,
        metalness: 0.06,
        side: THREE.FrontSide,
      });

      for (const wf of cur.wallFinishes) {
        const bw = Math.max(0, wf.borderWidthM ?? 0);
        const isMainBathMarble = wf.style === 'tiles_bagno_principale';
        const isBathTile = wf.style === 'tiles_bagno_ospiti' || isMainBathMarble;
        const tileRepeatU = 1.2;
        const tileRepeatV = isBathTile ? Math.max(0.5, wf.yTop - wf.yBottom) : 1.2;
        const baseMat = isMainBathMarble
          ? mainBathMarbleMat
          : isBathTile
            ? bathTileMat
            : new THREE.MeshStandardMaterial({
                color: new THREE.Color(wf.colorHex),
                roughness: 0.88,
                metalness: 0.0,
                side: THREE.FrontSide,
              });

        if (wf.orientation === 'v' && wf.x !== undefined && wf.z1 !== undefined && wf.z2 !== undefined) {
          const zMin = Math.min(wf.z1, wf.z2);
          const zMax = Math.max(wf.z1, wf.z2);
          const iz1 = zMin + (wf.skipLeftBorder ? 0 : bw);
          const iz2 = zMax - (wf.skipRightBorder ? 0 : bw);
          const iyBot = wf.yBottom;
          const iyTop = wf.yTop - bw;
          const x1Ref = wf.x1 ?? wf.x;
          const x2Ref = wf.x2 ?? wf.x;
          const rotY = Math.atan2(wf.nx, wf.nz);

          const addVPaintRect = (rz1: number, rz2: number, ry1: number, ry2: number, mat: THREE.Material) => {
            const zSpanTotal = Math.max(0.001, wf.z2! - wf.z1!);
            const tMid = ((rz1 + rz2) / 2 - wf.z1!) / zSpanTotal;
            const rxCenter = x1Ref + tMid * (x2Ref - x1Ref);
            const t1 = (rz1 - wf.z1!) / zSpanTotal;
            const t2 = (rz2 - wf.z1!) / zSpanTotal;
            const rw = Math.hypot((t2 - t1) * (x2Ref - x1Ref), rz2 - rz1);
            const rh = ry2 - ry1;
            if (rw < 0.004 || rh < 0.004) return;
            const geo = new THREE.PlaneGeometry(rw, rh);
            if (isBathTile) {
              setPlanarTileUVs(geo, rz1 - zMin, ry1 - wf.yBottom, rw, rh, tileRepeatU, tileRepeatV);
            }
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(
              rxCenter + wf.nx * 0.0025,
              (ry1 + ry2) / 2,
              (rz1 + rz2) / 2 + wf.nz * 0.0025
            );
            mesh.rotation.y = rotY;
            mesh.receiveShadow = true;
            mesh.renderOrder = 2;
            modelRoot.add(mesh);
          };

          if (wf.cutoutZ) {
            const cz1 = Math.max(iz1, Math.min(iz2, wf.cutoutZ.z1));
            const cz2 = Math.max(cz1, Math.min(iz2, wf.cutoutZ.z2));
            const cyB = Math.max(iyBot, Math.min(iyTop, wf.cutoutZ.yBottom));
            const cyT = Math.max(cyB, Math.min(iyTop, wf.cutoutZ.yTop));
            addVPaintRect(iz1, cz1, iyBot, iyTop, baseMat);
            addVPaintRect(cz2, iz2, iyBot, iyTop, baseMat);
            addVPaintRect(cz1, cz2, iyBot, cyB, baseMat);
            addVPaintRect(cz1, cz2, cyT, iyTop, baseMat);
          } else {
            addVPaintRect(iz1, iz2, iyBot, iyTop, baseMat);
          }

          if (bw > 0.002 && wf.borderColorHex) {
            const borderMat = new THREE.MeshStandardMaterial({
              color: new THREE.Color(wf.borderColorHex),
              roughness: 0.84,
              metalness: 0.0,
              side: THREE.FrontSide,
            });
            addVPaintRect(zMin, zMax, iyTop, wf.yTop, borderMat);
            if (!wf.skipLeftBorder) addVPaintRect(zMin, iz1, iyBot, iyTop, borderMat);
            if (!wf.skipRightBorder) addVPaintRect(iz2, zMax, iyBot, iyTop, borderMat);
          }
          continue;
        }

        const ix1 = wf.x1 + (wf.skipLeftBorder ? 0 : bw);
        const ix2 = wf.x2 - (wf.skipRightBorder ? 0 : bw);
        const iyBot = wf.yBottom;
        const iyTop = wf.yTop - bw;
        const zFace = wf.z + wf.nz * 0.0025;

        const addPaintRect = (rx1: number, rx2: number, ry1: number, ry2: number, mat: THREE.Material) => {
          const rw = rx2 - rx1;
          const rh = ry2 - ry1;
          if (rw < 0.004 || rh < 0.004) return;
          const geo = new THREE.PlaneGeometry(rw, rh);
          if (isBathTile) {
            setPlanarTileUVs(geo, rx1 - wf.x1, ry1 - wf.yBottom, rw, rh, tileRepeatU, tileRepeatV);
          }
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set((rx1 + rx2) / 2, (ry1 + ry2) / 2, zFace);
          if (wf.nz < 0) mesh.rotation.y = Math.PI;
          mesh.receiveShadow = true;
          mesh.renderOrder = 2;
          modelRoot.add(mesh);
        };

        if (wf.cutout) {
          const cx1 = Math.max(ix1, Math.min(ix2, wf.cutout.x1));
          const cx2 = Math.max(cx1, Math.min(ix2, wf.cutout.x2));
          const cyTop = Math.max(iyBot, Math.min(iyTop, wf.cutout.yTop));
          addPaintRect(ix1, cx1, iyBot, iyTop, baseMat);
          addPaintRect(cx1, cx2, cyTop, iyTop, baseMat);
          addPaintRect(cx2, ix2, iyBot, iyTop, baseMat);
        } else {
          addPaintRect(ix1, ix2, iyBot, iyTop, baseMat);
        }

        if (bw > 0.002 && wf.borderColorHex) {
          const borderMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(wf.borderColorHex),
            roughness: 0.84,
            metalness: 0.0,
            side: THREE.FrontSide,
          });
          // Top 2.7 cm white border along ceiling + left & right vertical 2.7 cm borders
          addPaintRect(wf.x1, wf.x2, iyTop, wf.yTop, borderMat);
          if (!wf.skipLeftBorder) addPaintRect(wf.x1, ix1, iyBot, iyTop, borderMat);
          if (!wf.skipRightBorder) addPaintRect(ix2, wf.x2, iyBot, iyTop, borderMat);
        }

        if (wf.id === 'wf_cuc_sud_pesca') {
          const midX = (wf.x1 + wf.x2) / 2;
          const wallZ = wf.z + wf.nz * 0.008;
          // Square red poppies painting centered on South kitchen wall (hidden with furniture)
          const paintGroup = new THREE.Group();
          kitchenSouthPaintingGroup = paintGroup;
          modelRoot.add(paintGroup);
          const pSize = 0.46;
          const canvasBg = new THREE.Mesh(
            new THREE.BoxGeometry(pSize, pSize, 0.018),
            new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.78 })
          );
          canvasBg.position.set(midX, 1.66, wallZ);
          canvasBg.castShadow = !isSoftwareGl;
          paintGroup.add(canvasBg);

          const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.8 });
          const petalMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
          const centerMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });
          const flowers = [
            { x: -0.09, y: 0.07, r: 0.072 },
            { x: 0.06, y: 0.11, r: 0.068 },
            { x: -0.02, y: -0.02, r: 0.066 },
            { x: 0.09, y: -0.07, r: 0.058 },
          ];
          for (const fl of flowers) {
            const stem = new THREE.Mesh(
              new THREE.BoxGeometry(0.012, 0.22 + fl.y, 0.004),
              stemMat
            );
            stem.position.set(midX + fl.x, 1.66 + (fl.y - 0.11), wallZ - 0.011);
            paintGroup.add(stem);
            const blossom = new THREE.Mesh(
              new THREE.CylinderGeometry(fl.r, fl.r, 0.005, 16),
              petalMat
            );
            blossom.rotation.x = Math.PI / 2;
            blossom.position.set(midX + fl.x, 1.66 + fl.y, wallZ - 0.012);
            paintGroup.add(blossom);
            const core = new THREE.Mesh(
              new THREE.CylinderGeometry(fl.r * 0.28, fl.r * 0.28, 0.006, 12),
              centerMat
            );
            core.rotation.x = Math.PI / 2;
            core.position.set(midX + fl.x, 1.66 + fl.y, wallZ - 0.013);
            paintGroup.add(core);
          }

          // Top-east white ventilation grille + south-east wall switch plate
          const ventMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
          const ventPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.008), ventMat);
          ventPlate.position.set(wf.x2 - 0.34, wf.yTop - 0.22, wallZ);
          modelRoot.add(ventPlate);

          const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.008), ventMat);
          switchPlate.position.set(wf.x2 - 0.22, 1.18, wallZ);
          modelRoot.add(switchPlate);
        }
      }

      // 7b. Salone Fixed Wall Decor, Videocitofono, Switches & Recessed Ceiling Spotlights
      {
        const sPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
        const sScreenMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.18,
          metalness: 0.2,
        });
        const sWoodFrameMat = new THREE.MeshStandardMaterial({ color: 0x5c402c, roughness: 0.56 });
        const sBlackFrameMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.48 });
        const sMatBoardMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.85 });
        const sArtTone1 = new THREE.MeshStandardMaterial({ color: 0xd6c7b4, roughness: 0.82 });
        const sArtTone2 = new THREE.MeshStandardMaterial({ color: 0x9c826b, roughness: 0.82 });

        // Gallery cluster + wire heart on Parete Est Salone (south of Vetrata Est)
        const eastSudFace = cur.faces.find((f) => f.id === 'face_salone_est_sud');
        if (eastSudFace && eastSudFace.lengthM > 0.6) {
          const photosGroup = new THREE.Group();
          saloneEastSouthPhotosGroup = photosGroup;
          modelRoot.add(photosGroup);
          const wallX = eastSudFace.x1 - 0.006;
          const zBase = Math.min(eastSudFace.z1, eastSudFace.z2);
          const gallerySpecs = [
            { dz: 0.24, y: 1.72, w: 0.22, h: 0.28, frameMat: sWoodFrameMat, artMat: sArtTone1 },
            { dz: 0.46, y: 1.84, w: 0.18, h: 0.22, frameMat: sBlackFrameMat, artMat: sArtTone2 },
            { dz: 0.47, y: 1.54, w: 0.17, h: 0.2, frameMat: sWoodFrameMat, artMat: sArtTone1 },
            { dz: 0.68, y: 1.74, w: 0.19, h: 0.24, frameMat: sBlackFrameMat, artMat: sArtTone1 },
            { dz: 0.86, y: 1.62, w: 0.14, h: 0.18, frameMat: sWoodFrameMat, artMat: sArtTone2 },
          ];
          for (const fr of gallerySpecs) {
            const gz = zBase + fr.dz;
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.016, fr.h, fr.w), fr.frameMat);
            frame.position.set(wallX, fr.y, gz);
            frame.castShadow = !isSoftwareGl;
            photosGroup.add(frame);

            const passepartout = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, fr.h - 0.026, fr.w - 0.026),
              sMatBoardMat
            );
            passepartout.position.set(wallX - 0.007, fr.y, gz);
            photosGroup.add(passepartout);

            const inner = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, fr.h - 0.065, fr.w - 0.065),
              fr.artMat
            );
            inner.position.set(wallX - 0.01, fr.y, gz);
            photosGroup.add(inner);
          }

          // Delicate wire heart accent beside frames
          const heartRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.048, 0.003, 6, 18),
            sBlackFrameMat
          );
          heartRing.rotation.y = Math.PI / 2;
          heartRing.position.set(wallX - 0.004, 1.44, zBase + 0.16);
          photosGroup.add(heartRing);
        }

        // Videocitofono + 2 stacked white BTicino switch plates (each with 2 clickable rockers) east of Porta blindata d'ingresso
        const ingrEstFace = cur.faces.find((f) => f.id === 'face_salone_sud_centro');
        if (ingrEstFace && ingrEstFace.lengthM >= 0.3) {
          const vX = (ingrEstFace.x1 + ingrEstFace.x2) / 2;
          const vZ = ingrEstFace.z1 - 0.008;
          const citofonoBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.145, 0.185, 0.018),
            sPlateMat
          );
          citofonoBody.position.set(vX, 1.48, vZ);
          citofonoBody.castShadow = !isSoftwareGl;
          modelRoot.add(citofonoBody);

          const citofonoScreen = new THREE.Mesh(
            new THREE.BoxGeometry(0.105, 0.095, 0.004),
            sScreenMat
          );
          citofonoScreen.position.set(vX, 1.505, vZ - 0.009);
          modelRoot.add(citofonoScreen);

          const bticinoPlateMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.32,
            metalness: 0.04,
          });
          const bticinoBezelMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.45,
          });
          const switchSpecs: Array<{
            y: number;
            buttons: Array<{ dx: number; key: string }>;
          }> = [
            {
              y: 1.15,
              buttons: [
                { dx: -0.0185, key: 'cucina_faretti' },
                { dx: 0.0185, key: 'cucina_snack' },
              ],
            },
            {
              y: 1.03,
              buttons: [
                { dx: -0.0185, key: 'salone_lampadario' },
                { dx: 0.0185, key: 'salone_faretti' },
              ],
            },
          ];

          for (const plate of switchSpecs) {
            const swPlate = new THREE.Mesh(
              new THREE.BoxGeometry(0.092, 0.09, 0.01),
              bticinoPlateMat
            );
            swPlate.position.set(vX, plate.y, vZ);
            modelRoot.add(swPlate);

            const swFrame = new THREE.Mesh(
              new THREE.BoxGeometry(0.074, 0.06, 0.004),
              bticinoBezelMat
            );
            swFrame.position.set(vX, plate.y, vZ - 0.006);
            modelRoot.add(swFrame);

            for (const bSpec of plate.buttons) {
              const btnMat = new THREE.MeshStandardMaterial({
                color: 0xf8fafc,
                roughness: 0.28,
                metalness: 0.05,
              });
              const btn = new THREE.Mesh(
                new THREE.BoxGeometry(0.032, 0.052, 0.016),
                btnMat
              );
              btn.position.set(vX + bSpec.dx, plate.y, vZ - 0.008);
              btn.layers.enable(1);
              btn.userData.toggleLightKey = bSpec.key;
              modelRoot.add(btn);
              baseClickableTargets.push(btn);

              const ledMat = new THREE.MeshStandardMaterial({
                color: 0x94a3b8,
                emissive: 0x000000,
                emissiveIntensity: 0,
                roughness: 0.25,
              });
              const led = new THREE.Mesh(
                new THREE.BoxGeometry(0.007, 0.003, 0.003),
                ledMat
              );
              led.position.set(0, -0.016, -0.0085);
              btn.add(led);

              lightSwitchControls.set(bSpec.key, { btn, ledMat });
            }
          }
        }

        // 3 recessed square ceiling spotlights (faretti) in Cucina (always visible on ceiling)
        {
          const cucRoom = cur.rooms.find((r) => r.id === 'cucina');
          const cucRect = cucRoom?.floorRects?.[0];
          if (cucRoom && cucRect) {
            const ceilY = cur.config.ceilingHeightM - 0.003;
            const cucTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
            const cucBulbMat = new THREE.MeshStandardMaterial({
              color: 0xcbd5e1,
              emissive: 0x000000,
              emissiveIntensity: 0,
            });
            cucinaFarettoBulbMat = cucBulbMat;
            const cucSpotX = (cucRect.x1 + cucRect.x2) / 2;
            const cucLenZ = cucRect.z2 - cucRect.z1;
            const cucSpotZs = [
              cucRect.z1 + cucLenZ * 0.28,
              cucRect.z1 + cucLenZ * 0.54,
              cucRect.z1 + cucLenZ * 0.80,
            ];
            for (const fz of cucSpotZs) {
              const trim = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.006, 0.085), cucTrimMat);
              trim.position.set(cucSpotX, ceilY, fz);
              modelRoot.add(trim);
              const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.05), cucBulbMat);
              bulb.position.set(cucSpotX, ceilY - 0.002, fz);
              modelRoot.add(bulb);
            }
            const cLight = new THREE.PointLight(0xfff1d0, 0, 6.8, 1.4);
            cLight.position.set(cucSpotX, ceilY - 0.25, cucSpotZs[1]);
            modelRoot.add(cLight);
            cucinaFarettiLight = cLight;
          }
        }

        // Framed botanical print (42 cm wide) on West wall between Vetrata Ovest and Piano/Medallion
        const westSudFace = cur.faces.find((f) => f.id === 'face_salone_ovest_sud');
        if (westSudFace && westSudFace.lengthM >= 0.45) {
          const westPaintGroup = new THREE.Group();
          saloneWestSouthPaintingGroup = westPaintGroup;
          modelRoot.add(westPaintGroup);
          const fWallX = westSudFace.x1 + 0.008;
          const fMidZ = (westSudFace.z1 + westSudFace.z2) / 2;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.52, 0.42), sBlackFrameMat);
          frame.position.set(fWallX, 1.72, fMidZ);
          frame.castShadow = !isSoftwareGl;
          westPaintGroup.add(frame);
          const matBoard = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.47, 0.37), sMatBoardMat);
          matBoard.position.set(fWallX + 0.007, 1.72, fMidZ);
          westPaintGroup.add(matBoard);
          const artCenter = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.24, 0.2), sArtTone2);
          artCenter.position.set(fWallX + 0.01, 1.73, fMidZ);
          westPaintGroup.add(artCenter);
        }

        const vetOvest = cur.openings.find((o) => o.id === 'op_vetrata_salone_ovest');
        if (vetOvest) {
          const sw = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.08, 0.11), sPlateMat);
          sw.position.set(
            vetOvest.cx + vetOvest.wallThicknessM / 2 + 0.006,
            1.08,
            vetOvest.cz - vetOvest.widthM / 2 - 0.18
          );
          modelRoot.add(sw);
        }

        // Flush square recessed ceiling spotlights (faretti) in Salone
        spotlightsRoot = new THREE.Group();
        modelRoot.add(spotlightsRoot);
        {
          const saloneNordO = cur.faces.find((f) => f.id === 'face_salone_nord_o');
          const ripNord = cur.faces.find((f) => f.id === 'face_salone_rip_nord');
          if (saloneNordO && ripNord) {
            const ceilY = cur.config.ceilingHeightM - 0.003;
            const farettoTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
            const farettoBulbMat = new THREE.MeshStandardMaterial({
              color: 0xcbd5e1,
              emissive: 0x000000,
              emissiveIntensity: 0,
            });
            saloneFarettoBulbMat = farettoBulbMat;
            const farettoCoords = [
              { x: 0.32, z: ripNord.z1 - 0.25 },
              { x: 0.32, z: ripNord.z1 + 0.15 },
              { x: saloneNordO.x1 + 0.78, z: saloneNordO.z1 + 1.55 },
              { x: saloneNordO.x1 + 0.78, z: saloneNordO.z1 + 1.95 },
              // North Salone ceiling faretti (pairs visible above TV/Sofa and in front of Corridoio door)
              { x: saloneNordO.x1 + 0.65, z: saloneNordO.z1 + 0.56 },
              { x: saloneNordO.x1 + 1.05, z: saloneNordO.z1 + 0.56 },
              { x: 0.24, z: saloneNordO.z1 + 0.45 },
              { x: 0.66, z: saloneNordO.z1 + 0.45 },
            ];
            for (const fc of farettoCoords) {
              const trim = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.005, 0.075), farettoTrimMat);
              trim.position.set(fc.x, ceilY, fc.z);
              spotlightsRoot.add(trim);
              const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.044), farettoBulbMat);
              bulb.position.set(fc.x, ceilY - 0.001, fc.z);
              spotlightsRoot.add(bulb);
            }
            const sLightNorth = new THREE.PointLight(0xfff1d0, 0, 7.6, 1.4);
            sLightNorth.position.set(saloneNordO.x1 + 0.85, ceilY - 0.28, saloneNordO.z1 + 1.15);
            modelRoot.add(sLightNorth);
            const sLightSouth = new THREE.PointLight(0xfff1d0, 0, 7.6, 1.4);
            sLightSouth.position.set(0.32, ceilY - 0.28, ripNord.z1 - 0.05);
            modelRoot.add(sLightSouth);
            saloneFarettiLights = [sLightNorth, sLightSouth];
          }
        }

        // Thermostat, stacked light switches & lower socket on Parete Nord-Est between Porta Corridoio and Madia Bianca
        const saloneNordE = cur.faces.find((f) => f.id === 'face_salone_nord_e');
        if (saloneNordE && saloneNordE.lengthM >= 1.2) {
          const px = saloneNordE.x1 + 0.23;
          const pz = saloneNordE.z1 + 0.008;
          const thermostat = new THREE.Mesh(
            new THREE.BoxGeometry(0.088, 0.088, 0.014),
            sPlateMat
          );
          thermostat.position.set(px, 1.48, pz);
          modelRoot.add(thermostat);

          for (const sy of [1.24, 1.12]) {
            const sw = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.082, 0.01), sPlateMat);
            sw.position.set(px, sy, pz);
            modelRoot.add(sw);
          }

          const lowOutlet = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.072, 0.01), sPlateMat);
          lowOutlet.position.set(px - 0.04, 0.34, pz);
          modelRoot.add(lowOutlet);
        }
      }

      // 7c. Terrazza Est: Salone frosted-glass patio + Bagni/Maurizio cocoa-brown loggia + North turn behind Camera Maurizio
      {
        const terrRm = cur.rooms.find((r) => r.id === 'terrazza_est');
        if (terrRm && terrRm.floorRects.length >= 4) {
          const saloneRect = terrRm.floorRects[0];
          const cucSeRect = terrRm.floorRects[1];
          const eastLoggiaRect = terrRm.floorRects[2];
          const northArmRect = terrRm.floorRects[3];

          const tWestX = saloneRect.x1; // Salone East exterior face (3.015 m)
          const tCucEastX = cucSeRect.x1; // Cucina East exterior face (3.895 m)
          const tMaurEastX = eastLoggiaRect.x1; // Bagni / Camera Maurizio East exterior face (3.905 m)
          const tEastX = saloneRect.x2; // Outer East terrace edge (~4.865 m)
          const tSaloneStartZ = saloneRect.z1; // Step transition Salone / Bagno Ospiti
          const tCucNorthZ = saloneRect.z2; // Cucina North exterior face
          const tSouthZ = cucSeRect.z2; // South terrace outer edge (saloneEndZ)
          const tMaurNorthExtZ = northArmRect.z2; // Camera Maurizio North exterior face (-tExt)
          const tNorthZ = northArmRect.z1; // North terrace outer edge behind Camera Maurizio (~ -1.30 m)
          const tNorthWestX = northArmRect.x1; // West end of North gallery (0)
          const H = cur.config.ceilingHeightM;
          const mauSouthFace = cur.faces.find((f) => f.id === 'face_mau_sud');
          const mSouthZ = mauSouthFace?.z1 ?? 3.04;

          const cocoaTerracottaMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x5c3f30 : 0x724f3c,
            roughness: 0.88,
            metalness: 0.02,
          });
          const lightStuccoMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xc2bdb4 : 0xece9e2,
            roughness: 0.84,
            metalness: 0.02,
          });
          const parapetGreyStuccoMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x55595e : 0x6f7378,
            roughness: 0.82,
            metalness: 0.02,
          });
          const marbleSillMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xa39c90 : 0xdad4c8,
            roughness: 0.36,
            metalness: 0.04,
          });
          const copingStoneMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x9c968d : 0xd7d2c8,
            roughness: 0.56,
            metalness: 0.04,
          });
          const skirtingTileMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x7c8084 : 0xc6c9cc,
            roughness: 0.72,
          });
          const aluChannelMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x94a3b8 : 0xcbd5e1,
            roughness: 0.34,
            metalness: 0.6,
          });
          const blackLouverMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x111827 : 0x1f2428,
            roughness: 0.42,
            metalness: 0.45,
          });
          const frostedBlueGlassMat = new THREE.MeshPhysicalMaterial({
            color: dark ? 0x89d6f8 : 0xafe0f7,
            emissive: dark ? 0x0c4a6e : 0xbae6fd,
            emissiveIntensity: dark ? 0.14 : 0.1,
            roughness: 0.32,
            metalness: 0.08,
            transparent: true,
            opacity: 0.78,
          });
          const drainMetalMat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.28,
            metalness: 0.78,
          });
          const drainSlotMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.7,
          });
          const boilerDoorMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xdad7d0 : 0xf6f4ef,
            roughness: 0.46,
            metalness: 0.08,
          });
          const seamLineMat = new THREE.LineBasicMaterial({
            color: dark ? 0xe0f2fe : 0x7dd3fc,
            transparent: true,
            opacity: 0.55,
          });

          // Helper for 7 cm grey outdoor porcelain tile skirting (zoccolino)
          const addZoccolino = (x1: number, z1: number, x2: number, z2: number, nx: number, nz: number) => {
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.04) return;
            const zoc = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.012), skirtingTileMat);
            zoc.position.set((x1 + x2) / 2 + nx * 0.006, 0.012 + 0.035, (z1 + z2) / 2 + nz * 0.006);
            zoc.rotation.y = Math.atan2(-dz, dx);
            modelRoot.add(zoc);
          };

          // Helper for small square inox floor drain grilles (caditoie 13x13 cm)
          const addFloorDrain = (dx: number, dz: number) => {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.004, 0.13), drainMetalMat);
            frame.position.set(dx, 0.013, dz);
            modelRoot.add(frame);
            for (let si = -1; si <= 1; si++) {
              const slot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.005, 0.014), drainSlotMat);
              slot.position.set(dx, 0.0135, dz + si * 0.032);
              modelRoot.add(slot);
            }
          };

          addFloorDrain(tWestX + 0.85, (tSaloneStartZ + tCucNorthZ) / 2);
          addFloorDrain((tMaurEastX + tEastX) / 2, (tSaloneStartZ + mSouthZ) * 0.58);
          addFloorDrain((tMaurEastX + tEastX) / 2, mSouthZ + 0.85);
          addFloorDrain(Math.min(tEastX - 0.52, tMaurEastX + 0.42), (tNorthZ + tMaurNorthExtZ) / 2 + 0.18);
          addFloorDrain(2.25, (tNorthZ + tMaurNorthExtZ) / 2);
          addFloorDrain(0.95, (tNorthZ + tMaurNorthExtZ) / 2);

          // Threshold marble sill outside Salone Vetrata Est + exterior tap on Cucina North wall
          const vetEst = cur.openings.find((o) => o.id === 'op_vetrata_salone');
          if (vetEst) {
            const sillMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.1, 0.016, vetEst.widthM),
              marbleSillMat
            );
            sillMesh.position.set(tWestX + 0.045, 0.015, vetEst.cz);
            sillMesh.receiveShadow = true;
            modelRoot.add(sillMesh);
            addZoccolino(tWestX, tSaloneStartZ, tWestX, vetEst.cz - vetEst.widthM / 2, 1, 0);
            addZoccolino(tWestX, vetEst.cz + vetEst.widthM / 2, tWestX, tCucNorthZ, 1, 0);
          } else {
            addZoccolino(tWestX, tSaloneStartZ, tWestX, tCucNorthZ, 1, 0);
          }

          // Cucina North exterior stucco cladding + small chrome outdoor faucet (seen in terrazzaest1)
          const cucNorthW = Math.max(0.2, tCucEastX - tWestX);
          const cucFacade = new THREE.Mesh(
            new THREE.BoxGeometry(cucNorthW, H, 0.012),
            lightStuccoMat
          );
          cucFacade.position.set(tWestX + cucNorthW / 2, H / 2, tCucNorthZ - 0.004);
          cucFacade.receiveShadow = true;
          modelRoot.add(cucFacade);
          addZoccolino(tWestX, tCucNorthZ, tCucEastX, tCucNorthZ, 0, -1);

          // Outdoor steel wall faucet with red lever handle (matching Terrazza Ovest furn_tovest_rubinetto)
          const cucTapX = tWestX + 0.24;
          const cucTapY = 0.72;
          const cucTapWallZ = tCucNorthZ - 0.01;
          const cucTapSx = 0.14;
          const cucTapH = 0.11;
          const cucTapSteelMat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.28,
            metalness: 0.85,
          });
          const cucTapRedMat = new THREE.MeshStandardMaterial({
            color: 0xdc2626,
            roughness: 0.4,
          });
          const tapFlange = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.016, 12),
            cucTapSteelMat
          );
          tapFlange.rotation.x = Math.PI / 2;
          tapFlange.position.set(cucTapX, cucTapY, cucTapWallZ - 0.008);
          modelRoot.add(tapFlange);
          const tapPipe = new THREE.Mesh(
            new THREE.CylinderGeometry(0.013, 0.013, cucTapSx * 0.82, 10),
            cucTapSteelMat
          );
          tapPipe.rotation.x = Math.PI / 2;
          tapPipe.position.set(cucTapX, cucTapY, cucTapWallZ - (cucTapSx / 2 - 0.005));
          modelRoot.add(tapPipe);
          const tapHandle = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.016, 0.055),
            cucTapRedMat
          );
          tapHandle.position.set(
            cucTapX,
            cucTapY + cucTapH * 0.32,
            cucTapWallZ - (cucTapSx / 2 - 0.005)
          );
          modelRoot.add(tapHandle);

          // Corner return zoccolino at Salone/Bagno Ospiti step & along Bagni/Maurizio East wall
          if (tMaurEastX > tWestX + 0.02) {
            addZoccolino(tWestX, tSaloneStartZ, tMaurEastX, tSaloneStartZ, 0, 1);
          }
          addZoccolino(tMaurEastX, tMaurNorthExtZ, tMaurEastX, tSaloneStartZ, 1, 0);

          // Exterior marble window sills for Bagno Principale & Bagno Ospiti (terrazzaest5-6)
          for (const winId of ['op_finestra_bagno_principale', 'op_finestra_bagno_ospiti']) {
            const win = cur.openings.find((o) => o.id === winId);
            if (!win) continue;
            const winSill = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.03, win.widthM + 0.06),
              marbleSillMat
            );
            winSill.position.set(tMaurEastX + 0.02, win.sillM - 0.015, win.cz);
            modelRoot.add(winSill);
          }

          // Camera Maurizio North facade (z = tMaurNorthExtZ): marble threshold sill at Vetrata Nord + recessed white boiler closet doors (terrazzaest10)
          const vetMau = cur.openings.find((o) => o.id === 'op_vetrata_maurizio');
          if (vetMau) {
            const vStart = vetMau.cx - vetMau.widthM / 2;
            const vEnd = vetMau.cx + vetMau.widthM / 2;
            const mauSill = new THREE.Mesh(
              new THREE.BoxGeometry(vetMau.widthM, 0.016, 0.12),
              marbleSillMat
            );
            mauSill.position.set(vetMau.cx, 0.015, tMaurNorthExtZ - 0.055);
            mauSill.receiveShadow = true;
            modelRoot.add(mauSill);
            addZoccolino(tNorthWestX, tMaurNorthExtZ, vStart, tMaurNorthExtZ, 0, -1);
            addZoccolino(vEnd, tMaurNorthExtZ, tMaurEastX, tMaurNorthExtZ, 0, -1);

            // Recessed openable boiler & VMC utility closet West of Vetrata Maurizio (terrazzaest10)
            const utilSpan = Math.max(0.4, vStart - tNorthWestX - 0.18);
            if (utilSpan > 0.45) {
              const utilCx = tNorthWestX + 0.09 + utilSpan / 2;
              const tExtVal = cur.config.exteriorWallThicknessM;
              const backWallT = Math.min(0.05, tExtVal * 0.25);
              const nicheBackZ = -backWallT;
              const closet = buildBoilerVmcCloset({
                utilCx,
                utilSpan,
                baseY: 0.12,
                heightM: 2.08,
                frontZ: tMaurNorthExtZ,
                nicheBackZ,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
                aluChannelMat,
                boilerDoorMat,
              });
              modelRoot.add(closet.group);
              boilerDoorLeftPivot = closet.leftDoorPivot;
              boilerDoorRightPivot = closet.rightDoorPivot;

              const boilerFace = cur.faces.find((f) => f.id === 'face_terrazza_casa_nord');
              const boilerSelection: MappaSelection | undefined = boilerFace
                ? {
                    kind: 'face',
                    face: boilerFace,
                    compositeGroupId: 'composite_terrazza_casa_nord',
                    compositeSegmentId: 'seg_terr_casa_nord_caldaia',
                  }
                : undefined;
              for (const dm of closet.doorClickMeshes) {
                dm.layers.enable(1);
                dm.userData.selection = boilerSelection;
                dm.userData.toggleDoorKey = 'terrazza_caldaia_sportelli';
                clickableTargets.push(dm);
              }
            }
          } else {
            addZoccolino(tNorthWestX, tMaurNorthExtZ, tMaurEastX, tMaurNorthExtZ, 0, -1);
          }

          // Helper for frameless frosted pale-blue glass balustrade on dark-grey curb + coping
          const buildGlassBalustradeRun = (
            x1: number,
            z1: number,
            x2: number,
            z2: number,
            inwardNx: number,
            inwardNz: number
          ) => {
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.15) return;
            const runGroup = new THREE.Group();
            runGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
            runGroup.rotation.y = Math.atan2(-dz, dx);
            modelRoot.add(runGroup);

            const curbT = 0.12;
            const curbH = 0.22;
            const curbBaseY = 0.012;
            const curb = new THREE.Mesh(
              new THREE.BoxGeometry(len, curbH, curbT),
              parapetGreyStuccoMat
            );
            curb.position.set(0, curbBaseY + curbH / 2, 0);
            curb.castShadow = !isSoftwareGl;
            curb.receiveShadow = true;
            runGroup.add(curb);

            const copingH = 0.026;
            const coping = new THREE.Mesh(
              new THREE.BoxGeometry(len + 0.01, copingH, curbT + 0.022),
              copingStoneMat
            );
            coping.position.set(0, curbBaseY + curbH + copingH / 2, 0);
            coping.receiveShadow = true;
            runGroup.add(coping);

            const curbZoc = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.065, 0.012),
              skirtingTileMat
            );
            const innerSideSign =
              Math.abs(dx) >= Math.abs(dz) ? (inwardNz >= 0 ? 1 : -1) : inwardNx >= 0 ? -1 : 1;
            curbZoc.position.set(0, curbBaseY + 0.032, innerSideSign * (curbT / 2 + 0.006));
            runGroup.add(curbZoc);

            const tGlassT = Math.max(0.005, cur.config.terrazzaGlassThicknessM ?? 0.016);
            const tGlassH = Math.max(0.3, cur.config.terrazzaGlassHeightM ?? 0.77);
            const glassBaseY = curbBaseY + curbH + copingH;
            const channelH = 0.032;
            const railTopY = glassBaseY + channelH + tGlassH;
            const botChannel = new THREE.Mesh(
              new THREE.BoxGeometry(len, channelH, Math.max(0.032, tGlassT + 0.016)),
              aluChannelMat
            );
            botChannel.position.set(0, glassBaseY + channelH / 2, 0);
            runGroup.add(botChannel);

            // Clean frameless frosted blue glass panes (with minimal pane butt seams, no bulky top rail/posts)
            const glassH = Math.max(0.2, tGlassH);
            const glassMesh = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, len - 0.02), glassH, tGlassT),
              frostedBlueGlassMat
            );
            glassMesh.position.set(0, glassBaseY + channelH + glassH / 2, 0);
            runGroup.add(glassMesh);

            const paneCount = Math.max(1, Math.round(len / 1.05));
            for (let pi = 1; pi < paneCount; pi++) {
              const seamX = -len / 2 + (len * pi) / paneCount;
              const seamGeo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(seamX, glassBaseY + channelH, tGlassT / 2 + 0.001),
                new THREE.Vector3(seamX, railTopY, tGlassT / 2 + 0.001),
              ]);
              runGroup.add(new THREE.Line(seamGeo, seamLineMat));
            }
          };

          // 1) South solid taupe-grey parapet wall + stone coping (terrazzaest1 & terrazzaest2)
          const southWallLen = Math.max(0.2, tEastX - tCucEastX);
          const southWallT = 0.16;
          const southWallH = 1.05;
          const southWallZ = tSouthZ - southWallT / 2;
          const southWall = new THREE.Mesh(
            new THREE.BoxGeometry(southWallLen, southWallH, southWallT),
            parapetGreyStuccoMat
          );
          southWall.position.set(tCucEastX + southWallLen / 2, 0.012 + southWallH / 2, southWallZ);
          southWall.castShadow = !isSoftwareGl;
          southWall.receiveShadow = true;
          modelRoot.add(southWall);

          const southCoping = new THREE.Mesh(
            new THREE.BoxGeometry(southWallLen + 0.015, 0.035, southWallT + 0.03),
            copingStoneMat
          );
          southCoping.position.set(tCucEastX + southWallLen / 2, 0.012 + southWallH + 0.0175, southWallZ);
          southCoping.receiveShadow = true;
          modelRoot.add(southCoping);
          addZoccolino(tCucEastX, tSouthZ - southWallT, tEastX - 0.12, tSouthZ - southWallT, 0, -1);

          // 2) Cocoa-Brown Structural Pillars along East loggia + NE & NW North-arm corners (terrazzaest3-10)
          const beamH = 0.22;
          const eastWallT = 0.2;
          const eastParapetX = tEastX - eastWallT / 2;
          const pillar1Z = tSaloneStartZ; // Transition Salone patio -> Bagni covered loggia
          const pillar1D = 0.36;
          const pillar1W = 0.26;
          const pillar4Z = tNorthZ + 0.14; // NE Corner Pier (terrazzaest9)
          const pillar4D = 0.28;
          const pillar4W = 0.24;
          const loggiaMidZ = (mSouthZ + tSaloneStartZ) / 2;
          const pillarSpecs: Array<{ x: number; z: number; w: number; d: number }> = [
            { x: tEastX - pillar1W / 2, z: pillar1Z, w: pillar1W, d: pillar1D },
            { x: eastParapetX, z: loggiaMidZ, w: 0.22, d: 0.32 }, // Mid-Bagni Pier (terrazzaest5-7)
            { x: eastParapetX, z: mSouthZ + 0.06, w: 0.22, d: 0.28 }, // Bagno/Maurizio transition Pier (terrazzaest8)
            { x: tEastX - pillar4W / 2, z: pillar4Z, w: pillar4W, d: pillar4D }, // NE Corner Pier (terrazzaest9)
            { x: tNorthWestX + 0.13, z: tNorthZ + 0.12, w: 0.26, d: 0.24 }, // NW Corner Pier (terrazzaest10)
          ];
          for (const ps of pillarSpecs) {
            const pMesh = new THREE.Mesh(
              new THREE.BoxGeometry(ps.w, H, ps.d),
              cocoaTerracottaMat
            );
            pMesh.position.set(ps.x, H / 2, ps.z);
            pMesh.castShadow = !isSoftwareGl;
            pMesh.receiveShadow = true;
            modelRoot.add(pMesh);
            const pEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(ps.w, H, ps.d)),
              exactEdgeLineMat
            );
            pEdges.position.copy(pMesh.position);
            modelRoot.add(pEdges);
          }

          // 3) Salone East frosted glass balustrade (from Pillar #1 South down to South solid parapet)
          buildGlassBalustradeRun(
            tEastX - 0.06,
            pillar1Z + pillar1D / 2,
            tEastX - 0.06,
            tSouthZ - southWallT,
            -1,
            0
          );

          // 4) Cocoa-Brown East half-wall + wide polished marble sill along Bagni & Camera Maurizio East (terrazzaest3-9)
          const brownHalfWallStartZ = pillar4Z + pillar4D / 2;
          const brownHalfWallEndZ = pillar1Z - pillar1D / 2;
          const brownHalfWallLen = Math.max(0.4, brownHalfWallEndZ - brownHalfWallStartZ);
          const halfWallH = 0.96;
          const halfWall = new THREE.Mesh(
            new THREE.BoxGeometry(eastWallT, halfWallH, brownHalfWallLen),
            cocoaTerracottaMat
          );
          halfWall.position.set(
            eastParapetX,
            0.012 + halfWallH / 2,
            brownHalfWallStartZ + brownHalfWallLen / 2
          );
          halfWall.castShadow = !isSoftwareGl;
          halfWall.receiveShadow = true;
          modelRoot.add(halfWall);

          const sillH = 0.036;
          const halfWallSill = new THREE.Mesh(
            new THREE.BoxGeometry(eastWallT + 0.06, sillH, brownHalfWallLen),
            marbleSillMat
          );
          halfWallSill.position.set(
            eastParapetX - 0.01,
            0.012 + halfWallH + sillH / 2,
            brownHalfWallStartZ + brownHalfWallLen / 2
          );
          halfWallSill.receiveShadow = true;
          modelRoot.add(halfWallSill);
          addZoccolino(
            tEastX - eastWallT,
            brownHalfWallStartZ,
            tEastX - eastWallT,
            brownHalfWallEndZ,
            -1,
            0
          );

          // Overhead perimeter lintel beams (keeping interior open-top for unobstructed top-down inspection)
          const eastBeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, beamH, brownHalfWallLen),
            cocoaTerracottaMat
          );
          eastBeam.position.set(
            tEastX - 0.12,
            H - beamH / 2,
            brownHalfWallStartZ + brownHalfWallLen / 2
          );
          modelRoot.add(eastBeam);

          const northBeamLen = Math.max(0.4, tEastX - 0.24 - (tNorthWestX + 0.26));
          const northBeam = new THREE.Mesh(
            new THREE.BoxGeometry(northBeamLen, beamH, 0.22),
            lightStuccoMat
          );
          northBeam.position.set(
            tNorthWestX + 0.26 + northBeamLen / 2,
            H - beamH / 2,
            tNorthZ + 0.11
          );
          modelRoot.add(northBeam);

          // Black vertical louvers (frangisole verticale nero) filling northern half of Bagno Ospiti loggia bay (terrazzaest3-6)
          const southBayTopZ = loggiaMidZ + 0.16;
          const southBayBotZ = pillar1Z - pillar1D / 2;
          const southBaySpan = southBayBotZ - southBayTopZ;
          if (southBaySpan > 0.6) {
            const louverSpan = southBaySpan * 0.54;
            const louverStartZ = southBayTopZ + 0.03;
            const lBottomY = 0.012 + halfWallH + sillH;
            const lTopY = H - beamH;
            const lH = Math.max(0.4, lTopY - lBottomY);
            const lRailBot = new THREE.Mesh(
              new THREE.BoxGeometry(0.055, 0.024, louverSpan),
              blackLouverMat
            );
            lRailBot.position.set(eastParapetX, lBottomY + 0.012, louverStartZ + louverSpan / 2);
            modelRoot.add(lRailBot);

            const bladeCount = Math.max(8, Math.round(louverSpan / 0.055));
            const bladeStep = louverSpan / bladeCount;
            for (let bi = 0; bi < bladeCount; bi++) {
              const bz = louverStartZ + (bi + 0.5) * bladeStep;
              const blade = new THREE.Mesh(
                new THREE.BoxGeometry(0.052, lH - 0.02, 0.013),
                blackLouverMat
              );
              blade.position.set(eastParapetX, lBottomY + lH / 2, bz);
              blade.rotation.y = 0.42;
              blade.castShadow = !isSoftwareGl;
              modelRoot.add(blade);
            }
          }

          // 5) North gallery frosted pale-blue glass balustrade (NE Pier -> NW Pier, terrazzaest9-10)
          buildGlassBalustradeRun(
            tNorthWestX + 0.26,
            tNorthZ + 0.06,
            tEastX - pillar4W,
            tNorthZ + 0.06,
            0,
            1
          );

          // 6) West privacy closing screen on North gallery (terrazzaest10): frosted glass below + black vertical louvers above
          const westScreenStartZ = tNorthZ + 0.24;
          const westScreenEndZ = tMaurNorthExtZ;
          const westScreenLen = Math.max(0.2, westScreenEndZ - westScreenStartZ);
          const westScreenX = tNorthWestX + 0.06;
          buildGlassBalustradeRun(
            westScreenX,
            westScreenStartZ,
            westScreenX,
            westScreenEndZ,
            1,
            0
          );
          const westLouverBotY = Math.max(
            0.5,
            0.29 + Math.max(0.3, cur.config.terrazzaGlassHeightM ?? 0.77) + 0.01
          );
          const westLouverH = Math.max(0.4, H - beamH - westLouverBotY);
          const westBladeCount = Math.max(6, Math.round(westScreenLen / 0.058));
          const westBladeStep = westScreenLen / westBladeCount;
          for (let wi = 0; wi < westBladeCount; wi++) {
            const wz = westScreenStartZ + (wi + 0.5) * westBladeStep;
            const wBlade = new THREE.Mesh(
              new THREE.BoxGeometry(0.05, westLouverH, 0.014),
              blackLouverMat
            );
            wBlade.position.set(westScreenX, westLouverBotY + westLouverH / 2, wz);
            wBlade.rotation.y = -0.32;
            wBlade.castShadow = !isSoftwareGl;
            modelRoot.add(wBlade);
          }
          const westBeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, beamH, westScreenLen),
            lightStuccoMat
          );
          westBeam.position.set(tNorthWestX + 0.11, H - beamH / 2, westScreenStartZ + westScreenLen / 2);
          modelRoot.add(westBeam);
        }
      }

      // 7d. Terrazza Ovest: narrow North corridor (Matrimoniale + Roberta) + wide South patio (Salone + Ripostiglio)
      {
        const tovRm = cur.rooms.find((r) => r.id === 'terrazza_ovest');
        if (tovRm && tovRm.floorRects.length >= 2) {
          const wideRect = tovRm.floorRects[0];
          const narrowRect = tovRm.floorRects[1];
          const tOuterX = wideRect.x1;
          const tSaloneWestX = wideRect.x2;
          const tMatWestX = narrowRect.x2;
          const tNorthZ = narrowRect.z1;
          const tStepZ = narrowRect.z2;
          const tSouthZ = wideRect.z2;
          const H = cur.config.ceilingHeightM;
          const tGlassT = Math.max(0.005, cur.config.terrazzaGlassThicknessM ?? 0.016);
          const tGlassH = Math.max(0.3, cur.config.terrazzaGlassHeightM ?? 0.77);

          const tovLightStuccoMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xc2bdb4 : 0xece9e2,
            roughness: 0.84,
            metalness: 0.02,
          });
          const tovParapetMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x55595e : 0x6f7378,
            roughness: 0.82,
            metalness: 0.02,
          });
          const tovCopingMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x9c968d : 0xd7d2c8,
            roughness: 0.56,
            metalness: 0.04,
          });
          const tovMarbleSillMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xa39c90 : 0xdad4c8,
            roughness: 0.36,
            metalness: 0.04,
          });
          const tovSkirtMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x7c8084 : 0xc6c9cc,
            roughness: 0.72,
          });
          const tovAluMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x94a3b8 : 0xcbd5e1,
            roughness: 0.34,
            metalness: 0.6,
          });
          const tovGlassMat = new THREE.MeshPhysicalMaterial({
            color: dark ? 0x89d6f8 : 0xafe0f7,
            emissive: dark ? 0x0c4a6e : 0xbae6fd,
            emissiveIntensity: dark ? 0.14 : 0.1,
            roughness: 0.32,
            metalness: 0.08,
            transparent: true,
            opacity: 0.78,
          });
          const tovSeamMat = new THREE.LineBasicMaterial({
            color: dark ? 0xe0f2fe : 0x7dd3fc,
            transparent: true,
            opacity: 0.55,
          });
          const tovDrainMetalMat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.28,
            metalness: 0.78,
          });
          const tovDrainSlotMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.7,
          });

          const addTovSkirt = (x1: number, z1: number, x2: number, z2: number, nx: number, nz: number) => {
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.04) return;
            const zoc = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.012), tovSkirtMat);
            zoc.position.set((x1 + x2) / 2 + nx * 0.006, 0.012 + 0.035, (z1 + z2) / 2 + nz * 0.006);
            zoc.rotation.y = Math.atan2(-dz, dx);
            modelRoot.add(zoc);
          };

          const addTovDrain = (dx: number, dz: number) => {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.004, 0.13), tovDrainMetalMat);
            frame.position.set(dx, 0.013, dz);
            modelRoot.add(frame);
            for (let si = -1; si <= 1; si++) {
              const slot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.005, 0.014), tovDrainSlotMat);
              slot.position.set(dx, 0.0135, dz + si * 0.032);
              modelRoot.add(slot);
            }
          };

          const addTovBalustrade = (x1: number, z1: number, x2: number, z2: number, inwardNx: number, inwardNz: number) => {
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.15) return;
            const runGroup = new THREE.Group();
            runGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
            runGroup.rotation.y = Math.atan2(-dz, dx);
            modelRoot.add(runGroup);

            const curbT = 0.12;
            const curbH = 0.22;
            const curbBaseY = 0.012;
            const curb = new THREE.Mesh(new THREE.BoxGeometry(len, curbH, curbT), tovParapetMat);
            curb.position.set(0, curbBaseY + curbH / 2, 0);
            curb.castShadow = !isSoftwareGl;
            curb.receiveShadow = true;
            runGroup.add(curb);

            const copingH = 0.026;
            const coping = new THREE.Mesh(
              new THREE.BoxGeometry(len + 0.01, copingH, curbT + 0.022),
              tovCopingMat
            );
            coping.position.set(0, curbBaseY + curbH + copingH / 2, 0);
            coping.receiveShadow = true;
            runGroup.add(coping);

            const curbZoc = new THREE.Mesh(new THREE.BoxGeometry(len, 0.065, 0.012), tovSkirtMat);
            const innerSign = Math.abs(dx) >= Math.abs(dz) ? (inwardNz >= 0 ? 1 : -1) : inwardNx >= 0 ? -1 : 1;
            curbZoc.position.set(0, curbBaseY + 0.032, innerSign * (curbT / 2 + 0.006));
            runGroup.add(curbZoc);

            const glassBaseY = curbBaseY + curbH + copingH;
            const channelH = 0.032;
            const botCh = new THREE.Mesh(
              new THREE.BoxGeometry(len, channelH, Math.max(0.032, tGlassT + 0.016)),
              tovAluMat
            );
            botCh.position.set(0, glassBaseY + channelH / 2, 0);
            runGroup.add(botCh);

            const glassMesh = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, len - 0.02), Math.max(0.2, tGlassH), tGlassT),
              tovGlassMat
            );
            glassMesh.position.set(0, glassBaseY + channelH + tGlassH / 2, 0);
            runGroup.add(glassMesh);

            const paneCount = Math.max(1, Math.round(len / 1.1));
            for (let pi = 1; pi < paneCount; pi++) {
              const seamX = -len / 2 + (len * pi) / paneCount;
              const seamGeo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(seamX, glassBaseY + channelH, 0),
                new THREE.Vector3(seamX, glassBaseY + channelH + tGlassH, 0),
              ]);
              runGroup.add(new THREE.Line(seamGeo, tovSeamMat));
            }
          };

          // Floor drains (4 caditoie matching photos)
          addTovDrain((tOuterX + tMatWestX) / 2, tNorthZ + 1.15);
          addTovDrain((tOuterX + tMatWestX) / 2, tStepZ - 1.35);
          addTovDrain((tOuterX + tSaloneWestX) / 2, tStepZ + 2.45);
          addTovDrain((tOuterX + tSaloneWestX) / 2, tSouthZ - 1.05);

          // Skirting tiles along interior house walls + step-back alcove
          addTovSkirt(tMatWestX, tNorthZ, tMatWestX, tStepZ, -1, 0);
          addTovSkirt(tMatWestX, tStepZ, tSaloneWestX, tStepZ, 0, 1);
          addTovSkirt(tSaloneWestX, tStepZ, tSaloneWestX, tSouthZ, -1, 0);

          // Marble threshold sills outside Matrimoniale, Roberta, and Salone West sliding doors
          for (const opId of ['op_vetrata_matrimoniale', 'op_vetrata_roberta', 'op_vetrata_salone_ovest']) {
            const vOp = cur.openings.find((o) => o.id === opId);
            if (!vOp) continue;
            const wx = opId === 'op_vetrata_salone_ovest' ? tSaloneWestX : tMatWestX;
            const sill = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 0.018, vOp.widthM + 0.04),
              tovMarbleSillMat
            );
            sill.position.set(wx - 0.06, 0.016, vOp.cz);
            sill.receiveShadow = true;
            modelRoot.add(sill);
          }

          // 5 structural pillars along outer West edge (NW corner, mid North corridor, step, SW narrow-bay pillar, SW corner)
          const smallSwBayW = 0.95; // small frosted glass bay between SW corner pillar and adjacent pillar (IMG_7569)
          const pillarW = 0.18;
          const pillarZList = [
            tNorthZ + 0.09,
            (tNorthZ + tStepZ) / 2,
            tStepZ,
            Math.max(tStepZ + 1.0, tSouthZ - 0.09 - pillarW - smallSwBayW),
            tSouthZ - 0.09,
          ];
          for (const pz of pillarZList) {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(pillarW, H, pillarW), tovLightStuccoMat);
            pil.position.set(tOuterX + pillarW / 2, H / 2, pz);
            pil.castShadow = !isSoftwareGl;
            pil.receiveShadow = true;
            modelRoot.add(pil);
          }

          // Glass balustrade runs split cleanly between the 5 pillars (4 outer bays + North & South returns)
          const rx = tOuterX + 0.09;
          for (let bi = 0; bi < pillarZList.length - 1; bi++) {
            addTovBalustrade(rx, pillarZList[bi] + pillarW / 2, rx, pillarZList[bi + 1] - pillarW / 2, 1, 0);
          }
          addTovBalustrade(rx + pillarW / 2, tNorthZ + 0.09, tMatWestX, tNorthZ + 0.09, 0, 1);
          addTovBalustrade(rx + pillarW / 2, tSouthZ - 0.09, tSaloneWestX, tSouthZ - 0.09, 0, -1);

          // 4 interactive vertical drop-down awnings (tende da sole a caduta) along outer West bays
          const awningMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48 });
          const awningBracketMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x64748b : 0x334155,
            roughness: 0.42,
            metalness: 0.45,
          });
          const awningHookMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.36,
            metalness: 0.35,
          });
          const awningFabricMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe5e0d6 : 0xf4f1ea,
            roughness: 0.88,
            metalness: 0.0,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
          });
          const awningIds = [
            'furn_tovest_tenda_1',
            'furn_tovest_tenda_2',
            'furn_tovest_tenda_3',
            'furn_tovest_tenda_4',
          ] as const;
          const rollerTopY = H - 0.14;
          const hemBottomY = 0.11; // down to curb tie-down hooks (IMG_7569)
          const hemTopY = rollerTopY - 0.068;
          const dropFullH = Math.max(0.8, rollerTopY - hemBottomY);
          const rollerX = tOuterX + pillarW + 0.025; // clears marble coping lip cleanly

          for (let ai = 0; ai < pillarZList.length - 1; ai++) {
            const zA = pillarZList[ai] + pillarW / 2 + 0.02;
            const zB = pillarZList[ai + 1] - pillarW / 2 - 0.02;
            const aLen = zB - zA;
            if (aLen < 0.4) continue;
            const midZ = (zA + zB) / 2;

            const tube = new THREE.Mesh(
              new THREE.CylinderGeometry(0.052, 0.052, aLen, 16),
              awningMat
            );
            tube.rotation.x = Math.PI / 2;
            tube.position.set(rollerX, rollerTopY, midZ);
            tube.castShadow = !isSoftwareGl;
            modelRoot.add(tube);

            // End mounting brackets on inner side of the two pillars + bottom tie-down hooks on curb
            for (const endZ of [zA, zB]) {
              const brk = new THREE.Mesh(
                new THREE.BoxGeometry(0.075, 0.095, 0.026),
                awningBracketMat
              );
              brk.position.set(tOuterX + pillarW + 0.014, rollerTopY + 0.005, endZ);
              modelRoot.add(brk);

              const hookBase = new THREE.Mesh(
                new THREE.BoxGeometry(0.045, 0.042, 0.02),
                awningHookMat
              );
              hookBase.position.set(tOuterX + 0.172, hemBottomY, endZ);
              modelRoot.add(hookBase);
            }

            // Vertical drop fabric anchored at the roller top (scales down along Y from top to bottom)
            const panelPivot = new THREE.Group();
            panelPivot.position.set(rollerX + 0.012, rollerTopY, midZ);
            modelRoot.add(panelPivot);

            const fabricGeo = new THREE.PlaneGeometry(aLen, dropFullH, 1, 1);
            const fabricMesh = new THREE.Mesh(fabricGeo, awningFabricMat);
            fabricMesh.rotation.y = Math.PI / 2;
            fabricMesh.position.set(0, -dropFullH / 2, 0);
            fabricMesh.castShadow = !isSoftwareGl;
            fabricMesh.receiveShadow = true;
            panelPivot.add(fabricMesh);

            // Subtle weighted white bottom hem bar (rides smoothly between roller and bottom hooks)
            const hemBar = new THREE.Mesh(
              new THREE.BoxGeometry(0.026, 0.032, aLen),
              awningMat
            );
            hemBar.position.set(rollerX + 0.012, hemTopY, midZ);
            hemBar.castShadow = !isSoftwareGl;
            modelRoot.add(hemBar);

            const awningFurn = cur.furniture.find((f) => f.id === awningIds[ai]);
            if (awningFurn) {
              const aHlMats: THREE.LineBasicMaterial[] = [];
              const aGlowMats: THREE.MeshStandardMaterial[] = [];
              const attachAwningPick = (mesh: THREE.Mesh, geo: THREE.BufferGeometry) => {
                mesh.layers.enable(1);
                mesh.userData.selection = {
                  kind: 'furniture',
                  furniture: awningFurn,
                } satisfies MappaSelection;
                clickableTargets.push(mesh);

                const hlMat = new THREE.LineBasicMaterial({
                  color: 0x6366f1,
                  transparent: true,
                  opacity: 0,
                });
                const hl = new THREE.LineSegments(new THREE.EdgesGeometry(geo), hlMat);
                hl.position.copy(mesh.position);
                hl.rotation.copy(mesh.rotation);
                mesh.parent?.add(hl);
                aHlMats.push(hlMat);
              };

              const tubeHitGeo = new THREE.BoxGeometry(0.13, 0.14, aLen);
              const tubeHit = new THREE.Mesh(
                tubeHitGeo,
                new THREE.MeshBasicMaterial({ visible: false })
              );
              tubeHit.position.set(rollerX, rollerTopY - 0.015, midZ);
              modelRoot.add(tubeHit);
              attachAwningPick(tubeHit, tubeHitGeo);

              const fabHitGeo = new THREE.BoxGeometry(0.08, dropFullH, aLen);
              const fabHit = new THREE.Mesh(
                fabHitGeo,
                new THREE.MeshBasicMaterial({ visible: false })
              );
              fabHit.position.set(0, -dropFullH / 2, 0);
              panelPivot.add(fabHit);
              attachAwningPick(fabHit, fabHitGeo);

              furnitureVisuals.set(awningFurn.id, {
                highlightMats: aHlMats,
                topGlowMats: aGlowMats,
                furniture: awningFurn,
                labelWorldPos: new THREE.Vector3(rollerX + 0.08, rollerTopY - 0.25, midZ),
              });
            }

            curtainVisuals.set(awningIds[ai], {
              panelPivot,
              axis: 'y',
              openScale: 0.025,
              hemBar,
              hemTopY,
              hemBottomY,
            });
          }
        }
      }

      // 8. Interactive Composite Furniture (Desk, Matrimoniale Bed, Nightstands, Sideboard)
      const deskTopMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.44,
        metalness: 0.08,
      });
      const deskFrameMat = new THREE.MeshStandardMaterial({
        color: 0x09090b,
        roughness: 0.34,
        metalness: 0.72,
      });
      const deskGrommetMat = new THREE.MeshStandardMaterial({
        color: 0x3f3f46,
        roughness: 0.35,
        metalness: 0.55,
      });

      const bedFabricMat = new THREE.MeshStandardMaterial({
        map: cachedFabricTex,
        color: 0xd8d1c7,
        roughness: 0.92,
        metalness: 0.0,
      });
      const bedSteelMat = new THREE.MeshStandardMaterial({
        color: 0x3f434a,
        roughness: 0.36,
        metalness: 0.72,
      });
      const bedWoodSlatMat = new THREE.MeshStandardMaterial({
        color: 0xc99c62,
        roughness: 0.56,
        metalness: 0.02,
      });
      const bedWellDarkMat = new THREE.MeshStandardMaterial({
        color: 0x1e1d1b,
        roughness: 0.92,
        metalness: 0.0,
      });
      const nsBodyMat = new THREE.MeshStandardMaterial({
        color: 0xc2bfb8,
        roughness: 0.52,
        metalness: 0.04,
      });
      const nsGapMat = new THREE.MeshStandardMaterial({
        color: 0x3b3834,
        roughness: 0.78,
        metalness: 0.08,
      });
      const nsTopInsetMat = new THREE.MeshStandardMaterial({
        color: 0x76736b,
        roughness: 0.24,
        metalness: 0.1,
      });
      const sideboardWhiteMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xf1f5f9 : 0xfafaf9,
        roughness: 0.34,
        metalness: 0.03,
      });
      const sideboardPlinthMat = new THREE.MeshStandardMaterial({
        color: dark ? 0x27272a : 0x52525b,
        roughness: 0.52,
        metalness: 0.18,
      });
      const sideboardGrooveMat = new THREE.MeshStandardMaterial({
        color: dark ? 0x3f3f46 : 0xcbd5e1,
        roughness: 0.65,
        metalness: 0.05,
      });
      const contactShadowMat = new THREE.MeshBasicMaterial({
        map: cachedContactShadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });

      baseClickableTargets = clickableTargets.slice();
      furnitureRoot = new THREE.Group();
      modelRoot.add(furnitureRoot);
      const alwaysVisibleFurnIds = ALWAYS_VISIBLE_FURNITURE_IDS;
      const alwaysVisibleFurnClickables: THREE.Object3D[] = [];
      {
        const venetaPrimaryFurn = cur.furniture.find((f) => f.id === 'furn_cuc_veneta');
        for (const furn of cur.furniture) {
          if (furn.kind === 'kitchen_module' || furn.kind === 'kitchen_mini_oven') continue;
          if (furn.id.startsWith('furn_tovest_tenda_')) continue;
          const furnGroup = new THREE.Group();
          furnGroup.position.set(furn.cx, furn.baseY ?? 0, furn.cz);
          (alwaysVisibleFurnIds.has(furn.id) ? modelRoot : furnitureRoot).add(furnGroup);
          const customHighlightMats: THREE.LineBasicMaterial[] = [];
          const customTopGlowMats: THREE.MeshStandardMaterial[] = [];
          let useCustomSelectionParts = false;

        if (furn.kind === 'desk') {
          if (furn.roomId === 'camera_roberta') {
            // Shabby-chic cream/tortora desk along North wall + 2 staggered shelves above with globe & reed vase
            const floorTopY = 0.016;
            const W = furn.spanX;
            const D = furn.spanZ;
            const H = furn.heightM;
            const topThick = 0.032;
            const tortoraMat = new THREE.MeshStandardMaterial({
              color: 0xe3dcd0,
              roughness: 0.58,
              metalness: 0.03,
            });
            const tortoraTrimMat = new THREE.MeshStandardMaterial({
              color: 0xd0c7b8,
              roughness: 0.62,
            });
            const ironMat = new THREE.MeshStandardMaterial({
              color: 0x18181b,
              roughness: 0.42,
              metalness: 0.55,
            });

            const desktop = new THREE.Mesh(new THREE.BoxGeometry(W, topThick, D), tortoraMat);
            desktop.position.set(0, H - topThick / 2, 0);
            desktop.castShadow = !isSoftwareGl;
            desktop.receiveShadow = true;
            furnGroup.add(desktop);

            const apronH = 0.14;
            const apron = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.08, apronH, D - 0.08),
              tortoraMat
            );
            apron.position.set(0, H - topThick - apronH / 2, 0);
            apron.castShadow = !isSoftwareGl;
            furnGroup.add(apron);

            // Left drawer bank
            const bankW = 0.36;
            const bankH = 0.42;
            const bank = new THREE.Mesh(
              new THREE.BoxGeometry(bankW, bankH, D - 0.08),
              tortoraMat
            );
            bank.position.set(-W / 2 + 0.04 + bankW / 2, H - topThick - bankH / 2, 0);
            bank.castShadow = !isSoftwareGl;
            furnGroup.add(bank);

            for (let di = 0; di < 3; di++) {
              const df = new THREE.Mesh(
                new THREE.BoxGeometry(bankW - 0.04, 0.105, 0.012),
                tortoraTrimMat
              );
              df.position.set(
                -W / 2 + 0.04 + bankW / 2,
                H - topThick - 0.075 - di * 0.125,
                (D - 0.08) / 2 + 0.006
              );
              furnGroup.add(df);
              const knob = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), ironMat);
              knob.position.set(df.position.x, df.position.y, df.position.z + 0.012);
              furnGroup.add(knob);
            }

            // 4 tapered cabriole legs
            const legH = H - topThick - floorTopY;
            for (const sx of [-1, 1]) {
              for (const sz of [-1, 1]) {
                const leg = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.026, 0.016, legH, 10),
                  tortoraMat
                );
                leg.position.set(sx * (W / 2 - 0.055), floorTopY + legH / 2, sz * (D / 2 - 0.055));
                leg.castShadow = !isSoftwareGl;
                furnGroup.add(leg);
              }
            }

            // Papers, black tablet sleeve & pink pen cup on desktop
            const paperMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.88 });
            const pSheet1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.006, 0.24), paperMat);
            pSheet1.position.set(-0.24, H + 0.003, 0.08);
            pSheet1.rotation.y = 0.08;
            furnGroup.add(pSheet1);

            const laptopCase = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.016, 0.22),
              new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })
            );
            laptopCase.position.set(-0.18, H + 0.012, -0.06);
            furnGroup.add(laptopCase);

            const penCup = new THREE.Mesh(
              new THREE.CylinderGeometry(0.036, 0.032, 0.09, 12),
              new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 })
            );
            penCup.position.set(0.26, H + 0.045, -0.14);
            furnGroup.add(penCup);

            const standHolder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.09), ironMat);
            standHolder.position.set(0.34, H + 0.06, 0.04);
            standHolder.rotation.y = -0.35;
            furnGroup.add(standHolder);

            // Two staggered tortora wall shelves above desk on North wall (z_world = 4.32 -> local -0.30)
            const wallLocalZ = 4.32 - furn.cz;
            const shelfSpecs = [
              { x: 0.24, y: 1.54, w: 0.56 },
              { x: -0.24, y: 1.72, w: 0.56 },
            ];
            for (const sh of shelfSpecs) {
              const board = new THREE.Mesh(new THREE.BoxGeometry(sh.w, 0.022, 0.16), tortoraMat);
              board.position.set(sh.x, sh.y, wallLocalZ + 0.08);
              board.castShadow = !isSoftwareGl;
              furnGroup.add(board);
              for (const bx of [-sh.w * 0.36, sh.w * 0.36]) {
                const brV = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.014), ironMat);
                brV.position.set(sh.x + bx, sh.y - 0.07, wallLocalZ + 0.01);
                furnGroup.add(brV);
                const brH = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.13), ironMat);
                brH.position.set(sh.x + bx, sh.y - 0.018, wallLocalZ + 0.065);
                furnGroup.add(brH);
                const scroll = new THREE.Mesh(
                  new THREE.TorusGeometry(0.036, 0.005, 6, 12),
                  ironMat
                );
                scroll.rotation.y = Math.PI / 2;
                scroll.position.set(sh.x + bx, sh.y - 0.055, wallLocalZ + 0.052);
                furnGroup.add(scroll);
              }
            }

            // Cream vintage globe + glass reed vase on lower-right shelf
            const globeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.016, 14), ironMat);
            globeBase.position.set(0.08, 1.559, wallLocalZ + 0.085);
            furnGroup.add(globeBase);
            const globeOrb = new THREE.Mesh(
              new THREE.SphereGeometry(0.095, 16, 14),
              new THREE.MeshStandardMaterial({ color: 0xf3e8d2, roughness: 0.55 })
            );
            globeOrb.position.set(0.08, 1.675, wallLocalZ + 0.085);
            globeOrb.castShadow = !isSoftwareGl;
            furnGroup.add(globeOrb);

            const rVase = new THREE.Mesh(
              new THREE.CylinderGeometry(0.048, 0.044, 0.15, 14),
              new THREE.MeshStandardMaterial({
                color: 0xe2e8f0,
                roughness: 0.18,
                transparent: true,
                opacity: 0.55,
              })
            );
            rVase.position.set(0.39, 1.626, wallLocalZ + 0.085);
            furnGroup.add(rVase);
            const rReedMat = new THREE.MeshStandardMaterial({ color: 0xa89274, roughness: 0.85 });
            for (let ri = 0; ri < 7; ri++) {
              const reed = new THREE.Mesh(
                new THREE.CylinderGeometry(0.003, 0.004, 0.34, 6),
                rReedMat
              );
              reed.position.set(
                0.39 + (ri - 3) * 0.009,
                1.78,
                wallLocalZ + 0.085 + ((ri % 2) - 0.5) * 0.012
              );
              reed.rotation.z = (ri - 3) * 0.07;
              furnGroup.add(reed);
            }

            // Two small framed cards on upper-left shelf + two small prints below
            const smFrameMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5 });
            const smPic1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.018), smFrameMat);
            smPic1.position.set(-0.34, 1.806, wallLocalZ + 0.08);
            smPic1.rotation.x = -0.15;
            furnGroup.add(smPic1);
            const smPic2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.018), tortoraTrimMat);
            smPic2.position.set(-0.16, 1.796, wallLocalZ + 0.08);
            smPic2.rotation.x = -0.15;
            furnGroup.add(smPic2);
            for (const wx of [-0.04, 0.12]) {
              const wPrint = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.01), smFrameMat);
              wPrint.position.set(wx, 1.38, wallLocalZ + 0.006);
              furnGroup.add(wPrint);
            }
          } else {
          const floorTopY = 0.016; // top of Maurizio parquet
          const topThick = 0.028;
          const apronH = 0.036;
          const legSection = 0.036;
          const legH = furn.heightM - topThick - floorTopY;

          const desktop = new THREE.Mesh(
            new THREE.BoxGeometry(furn.spanX, topThick, furn.spanZ),
            deskTopMat
          );
          desktop.position.set(0, furn.heightM - topThick / 2, 0);
          desktop.castShadow = !isSoftwareGl;
          desktop.receiveShadow = true;
          furnGroup.add(desktop);

          const apron = new THREE.Mesh(
            new THREE.BoxGeometry(furn.spanX - 0.06, apronH, furn.spanZ - 0.06),
            deskFrameMat
          );
          apron.position.set(0, furn.heightM - topThick - apronH / 2, 0);
          furnGroup.add(apron);

          const lxOff = furn.spanX / 2 - legSection / 2 - 0.022;
          const lzOff = furn.spanZ / 2 - legSection / 2 - 0.022;
          const legGeo = new THREE.BoxGeometry(legSection, legH, legSection);
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const leg = new THREE.Mesh(legGeo, deskFrameMat);
              leg.position.set(sx * lxOff, floorTopY + legH / 2, sz * lzOff);
              leg.castShadow = !isSoftwareGl;
              furnGroup.add(leg);
            }
          }

          if (furn.orientation === 'nord') {
            const bar = new THREE.Mesh(
              new THREE.BoxGeometry(furn.spanX - 0.08, 0.024, 0.024),
              deskFrameMat
            );
            bar.position.set(0, floorTopY + 0.16, -lzOff);
            furnGroup.add(bar);
          } else {
            const bar = new THREE.Mesh(
              new THREE.BoxGeometry(0.024, 0.024, furn.spanZ - 0.08),
              deskFrameMat
            );
            bar.position.set(-lxOff, floorTopY + 0.16, 0);
            furnGroup.add(bar);
          }

          const grommet = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.028, 0.004, 18),
            deskGrommetMat
          );
          grommet.position.set(furn.spanX * 0.34, furn.heightM + 0.002, -furn.spanZ * 0.32);
          furnGroup.add(grommet);

          const deskOutline = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(furn.spanX, topThick, furn.spanZ)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x52525b : 0x27272a,
              transparent: true,
              opacity: 0.75,
            })
          );
          deskOutline.position.copy(desktop.position);
          furnGroup.add(deskOutline);

          // Desk mat & mouse on Desk (laptop & iPhone are standalone selectable items)
          const deskSetup = new THREE.Group();
          deskSetup.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(deskSetup);

          const deskMatMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.68, 0.004, 0.28),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
          );
          deskMatMesh.position.set(0.02, furn.heightM + 0.002, 0.11);
          deskSetup.add(deskMatMesh);

          const mouseMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.058, 0.024, 0.095),
            new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 })
          );
          mouseMesh.position.set(0.24, furn.heightM + 0.014, 0.11);
          deskSetup.add(mouseMesh);

          const sunsetFrameMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.44, metalness: 0.08 });
          const wallLocalZ = -(furn.orientation === 'ovest' ? furn.cx : furn.cz);
          const artW = 1.04;
          const artH = 0.54;
          const artFrameT = 0.022;
          const artFrameD = 0.02;
          const artCenterY = 1.62;
          const artZ = wallLocalZ + artFrameD / 2;

          // Flat framed Tanzanian canvas (no protruding elements)
          const tanzCanvas = document.createElement('canvas');
          tanzCanvas.width = 1024;
          tanzCanvas.height = 512;
          const tCtx = tanzCanvas.getContext('2d');
          if (tCtx) {
            // Rich African sunset sky gradient
            const skyGrad = tCtx.createLinearGradient(0, 0, 0, 420);
            skyGrad.addColorStop(0, '#5b1315');
            skyGrad.addColorStop(0.28, '#9b231b');
            skyGrad.addColorStop(0.56, '#d9531e');
            skyGrad.addColorStop(0.8, '#f59e0b');
            skyGrad.addColorStop(1, '#fde047');
            tCtx.fillStyle = skyGrad;
            tCtx.fillRect(0, 0, 1024, 512);

            // Glowing low setting sun
            const sunGlow = tCtx.createRadialGradient(470, 315, 22, 470, 315, 220);
            sunGlow.addColorStop(0, 'rgba(255, 248, 196, 0.96)');
            sunGlow.addColorStop(0.25, 'rgba(254, 215, 102, 0.72)');
            sunGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.25)');
            sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
            tCtx.fillStyle = sunGlow;
            tCtx.fillRect(0, 0, 1024, 512);

            tCtx.fillStyle = '#fef3c7';
            tCtx.beginPath();
            tCtx.arc(470, 326, 62, 0, Math.PI * 2);
            tCtx.fill();

            // Distant Kilimanjaro-inspired ridge silhouette
            tCtx.fillStyle = 'rgba(87, 25, 16, 0.55)';
            tCtx.beginPath();
            tCtx.moveTo(0, 412);
            tCtx.quadraticCurveTo(140, 360, 260, 376);
            tCtx.quadraticCurveTo(370, 342, 455, 368);
            tCtx.quadraticCurveTo(560, 355, 650, 328);
            tCtx.quadraticCurveTo(730, 318, 815, 364);
            tCtx.quadraticCurveTo(920, 352, 1024, 378);
            tCtx.lineTo(1024, 512);
            tCtx.lineTo(0, 512);
            tCtx.closePath();
            tCtx.fill();

            // Subtle sunlit snow cap hint on the far peak
            tCtx.fillStyle = 'rgba(254, 215, 170, 0.24)';
            tCtx.beginPath();
            tCtx.moveTo(680, 331);
            tCtx.quadraticCurveTo(726, 318, 764, 336);
            tCtx.lineTo(738, 346);
            tCtx.lineTo(712, 340);
            tCtx.closePath();
            tCtx.fill();

            // Savanna painterly ground band
            const gGrad = tCtx.createLinearGradient(0, 395, 0, 512);
            gGrad.addColorStop(0, '#3a1a0d');
            gGrad.addColorStop(0.45, '#1f120b');
            gGrad.addColorStop(1, '#120a07');
            tCtx.fillStyle = gGrad;
            tCtx.fillRect(0, 404, 1024, 108);

            // Warm sunlit rim streaks along the horizon
            tCtx.strokeStyle = 'rgba(245, 158, 11, 0.26)';
            tCtx.lineWidth = 3;
            for (const [sx, sy, sw] of [
              [80, 412, 180],
              [340, 416, 260],
              [690, 410, 210],
            ]) {
              tCtx.beginPath();
              tCtx.moveTo(sx, sy);
              tCtx.lineTo(sx + sw, sy);
              tCtx.stroke();
            }

            // Iconic flat-topped African Acacia tree (center-right)
            tCtx.fillStyle = '#140c08';
            tCtx.strokeStyle = '#140c08';
            tCtx.lineCap = 'round';
            // Trunk
            tCtx.beginPath();
            tCtx.moveTo(568, 424);
            tCtx.quadraticCurveTo(558, 330, 578, 250);
            tCtx.quadraticCurveTo(584, 218, 594, 198);
            tCtx.lineTo(604, 200);
            tCtx.quadraticCurveTo(596, 232, 594, 265);
            tCtx.quadraticCurveTo(588, 338, 608, 424);
            tCtx.closePath();
            tCtx.fill();

            // Main spreading branches
            const drawBranch = (
              x0: number,
              y0: number,
              cx: number,
              cy: number,
              x1: number,
              y1: number,
              w: number
            ) => {
              tCtx.lineWidth = w;
              tCtx.beginPath();
              tCtx.moveTo(x0, y0);
              tCtx.quadraticCurveTo(cx, cy, x1, y1);
              tCtx.stroke();
            };
            drawBranch(584, 254, 520, 218, 430, 178, 10);
            drawBranch(588, 240, 560, 205, 520, 168, 7);
            drawBranch(596, 246, 650, 204, 738, 172, 10);
            drawBranch(592, 224, 628, 190, 668, 152, 7);
            drawBranch(496, 204, 466, 176, 405, 162, 5);
            drawBranch(682, 190, 725, 168, 780, 158, 5);

            // Layered flat acacia canopy puffs
            const canopy = [
              [592, 146, 165, 22],
              [485, 166, 118, 19],
              [708, 162, 126, 20],
              [412, 176, 78, 14],
              [782, 172, 74, 14],
              [568, 126, 112, 16],
              [642, 134, 96, 15],
            ];
            for (const [ex, ey, rx, ry] of canopy) {
              tCtx.beginPath();
              tCtx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
              tCtx.fill();
            }

            // Two traditional Tanzanian thatched round huts (painted flat)
            const drawHut = (hx: number, hy: number, hw: number, hh: number) => {
              // Warm earth/plaster wall
              const wallGrad = tCtx.createLinearGradient(hx - hw / 2, hy, hx + hw / 2, hy);
              wallGrad.addColorStop(0, '#c29b70');
              wallGrad.addColorStop(0.55, '#dfd0b8');
              wallGrad.addColorStop(1, '#7c5334');
              tCtx.fillStyle = wallGrad;
              tCtx.fillRect(hx - hw / 2, hy - hh, hw, hh);
              // Doorway
              tCtx.fillStyle = '#1c100a';
              tCtx.beginPath();
              tCtx.roundRect(hx - 12, hy - hh * 0.62, 24, hh * 0.62, [8, 8, 0, 0]);
              tCtx.fill();
              // Conical makuti thatched roof
              tCtx.fillStyle = '#1a0f09';
              tCtx.beginPath();
              tCtx.moveTo(hx - hw * 0.72, hy - hh + 6);
              tCtx.lineTo(hx, hy - hh - hh * 0.88);
              tCtx.lineTo(hx + hw * 0.72, hy - hh + 6);
              tCtx.closePath();
              tCtx.fill();
              // Warm rim highlight along sunward roof edge
              tCtx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
              tCtx.lineWidth = 2.5;
              tCtx.beginPath();
              tCtx.moveTo(hx, hy - hh - hh * 0.88);
              tCtx.lineTo(hx + hw * 0.68, hy - hh + 4);
              tCtx.stroke();
            };
            drawHut(186, 424, 98, 64);
            drawHut(848, 428, 108, 70);

            // Tiny silhouette birds in flight
            tCtx.strokeStyle = '#1c0f0a';
            tCtx.lineWidth = 2.4;
            for (const [bx, by, bs] of [
              [224, 154, 14],
              [256, 138, 10],
              [282, 162, 9],
              [826, 112, 11],
              [854, 96, 8],
            ]) {
              tCtx.beginPath();
              tCtx.moveTo(bx - bs, by + 2);
              tCtx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.45, bx, by);
              tCtx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.45, bx + bs, by + 2);
              tCtx.stroke();
            }

            // Tall savanna grass blades along bottom foreground
            tCtx.strokeStyle = '#0e0704';
            tCtx.lineWidth = 2;
            for (let gx = 10; gx < 1018; gx += 18) {
              const gh = 16 + ((gx * 37) % 34);
              const lean = ((gx * 13) % 14) - 7;
              tCtx.beginPath();
              tCtx.moveTo(gx, 512);
              tCtx.quadraticCurveTo(gx + lean * 0.4, 512 - gh * 0.6, gx + lean, 512 - gh);
              tCtx.stroke();
            }

            // Subtle woven linen canvas grain overlay
            tCtx.strokeStyle = 'rgba(255, 240, 210, 0.035)';
            tCtx.lineWidth = 1;
            for (let ly = 0; ly < 512; ly += 4) {
              tCtx.beginPath();
              tCtx.moveTo(0, ly);
              tCtx.lineTo(1024, ly);
              tCtx.stroke();
            }
            for (let lx = 0; lx < 1024; lx += 5) {
              tCtx.beginPath();
              tCtx.moveTo(lx, 0);
              tCtx.lineTo(lx, 512);
              tCtx.stroke();
            }
          }
          const tanzTex = new THREE.CanvasTexture(tanzCanvas);
          tanzTex.colorSpace = THREE.SRGBColorSpace;

          // Backboard + crisp thin frame molding added around the flat canvas
          const pBacking = new THREE.Mesh(
            new THREE.BoxGeometry(artW, artH, artFrameD - 0.004),
            sunsetFrameMat
          );
          pBacking.position.set(0, artCenterY, artZ - 0.002);
          pBacking.castShadow = !isSoftwareGl;
          deskSetup.add(pBacking);

          const pCanvasPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(artW - artFrameT * 2, artH - artFrameT * 2),
            new THREE.MeshStandardMaterial({
              map: tanzTex,
              roughness: 0.88,
              metalness: 0.02,
            })
          );
          pCanvasPlane.position.set(0, artCenterY, artZ + artFrameD / 2 - 0.003);
          deskSetup.add(pCanvasPlane);

          // Four slim flush frame rails around the canvas edge
          const railTop = new THREE.Mesh(new THREE.BoxGeometry(artW, artFrameT, artFrameD), sunsetFrameMat);
          railTop.position.set(0, artCenterY + artH / 2 - artFrameT / 2, artZ);
          deskSetup.add(railTop);
          const railBot = new THREE.Mesh(new THREE.BoxGeometry(artW, artFrameT, artFrameD), sunsetFrameMat);
          railBot.position.set(0, artCenterY - artH / 2 + artFrameT / 2, artZ);
          deskSetup.add(railBot);
          const railLeft = new THREE.Mesh(new THREE.BoxGeometry(artFrameT, artH - artFrameT * 2, artFrameD), sunsetFrameMat);
          railLeft.position.set(-artW / 2 + artFrameT / 2, artCenterY, artZ);
          deskSetup.add(railLeft);
          const railRight = new THREE.Mesh(new THREE.BoxGeometry(artFrameT, artH - artFrameT * 2, artFrameD), sunsetFrameMat);
          railRight.position.set(artW / 2 - artFrameT / 2, artCenterY, artZ);
          deskSetup.add(railRight);
          }
        } else if (furn.kind === 'monitor') {
          const monBodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 });
          const monScreenMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0x1d4ed8,
            emissiveIntensity: 0.45,
            roughness: 0.16,
          });
          const monSub = new THREE.Group();
          const yaw = furn.id === 'furn_mau_monitor_sx' ? 0.12 : -0.14;
          monSub.rotation.y = (furn.orientation === 'ovest' ? Math.PI / 2 : 0) + yaw;
          furnGroup.add(monSub);

          const mBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.12), monBodyMat);
          mBase.position.set(0, 0.005, 0);
          monSub.add(mBase);

          const mStand = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.03), monBodyMat);
          mStand.position.set(0, 0.08, -0.02);
          monSub.add(mStand);

          const mBezel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.29, 0.022), monBodyMat);
          mBezel.position.set(0, 0.24, 0);
          mBezel.castShadow = !isSoftwareGl;
          monSub.add(mBezel);

          const mScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.26), monScreenMat);
          mScreen.position.set(0, 0.24, 0.012);
          monSub.add(mScreen);

          useCustomSelectionParts = true;
          const mProxyGeo = new THREE.BoxGeometry(0.52, furn.heightM, 0.16);
          const mProxy = new THREE.Mesh(mProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          mProxy.position.set(0, furn.heightM / 2, 0);
          mProxy.layers.enable(1);
          mProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          monSub.add(mProxy);
          clickableTargets.push(mProxy);

          const mHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const mHl = new THREE.LineSegments(new THREE.EdgesGeometry(mProxyGeo), mHlMat);
          mHl.position.copy(mProxy.position);
          monSub.add(mHl);
          customHighlightMats.push(mHlMat);

          const mGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const mGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.12), mGlowMat);
          mGlow.rotation.x = -Math.PI / 2;
          mGlow.position.set(0, furn.heightM + 0.005, 0);
          mGlow.renderOrder = 4;
          monSub.add(mGlow);
          customTopGlowMats.push(mGlowMat);
        } else if (furn.kind === 'laptop') {
          const isMacBook = furn.id === 'furn_mau_macbook';
          const lapW = isMacBook ? 0.356 : 0.32;
          const lapD = isMacBook ? 0.248 : 0.22;
          const lapSub = new THREE.Group();
          lapSub.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(lapSub);

          const lapBaseMat = new THREE.MeshStandardMaterial({
            color: isMacBook ? 0x5c6066 : 0xcbd0d6,
            roughness: isMacBook ? 0.28 : 0.34,
            metalness: isMacBook ? 0.78 : 0.68,
          });
          const lapLidMat = new THREE.MeshStandardMaterial({
            color: isMacBook ? 0x62676e : 0xdce0e5,
            roughness: isMacBook ? 0.25 : 0.26,
            metalness: isMacBook ? 0.8 : 0.72,
          });
          const lapSeamMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.52,
          });
          const lapHingeMat = new THREE.MeshStandardMaterial({
            color: 0x1f2024,
            roughness: 0.42,
            metalness: 0.48,
          });

          // Lower chassis + dark lid seam + top aluminum lid
          const lapBase = new THREE.Mesh(
            new THREE.BoxGeometry(lapW, isMacBook ? 0.0096 : 0.009, lapD),
            lapBaseMat
          );
          lapBase.position.set(0, isMacBook ? 0.0048 : 0.0045, 0);
          lapBase.castShadow = !isSoftwareGl;
          lapBase.receiveShadow = true;
          lapSub.add(lapBase);

          const lapSeam = new THREE.Mesh(
            new THREE.BoxGeometry(lapW - 0.003, 0.0016, lapD - 0.003),
            lapSeamMat
          );
          lapSeam.position.set(0, isMacBook ? 0.01 : 0.0095, 0);
          lapSub.add(lapSeam);

          const lapLid = new THREE.Mesh(
            new THREE.BoxGeometry(lapW, isMacBook ? 0.0066 : 0.0076, lapD),
            lapLidMat
          );
          lapLid.position.set(0, isMacBook ? 0.0138 : 0.0142, 0);
          lapLid.castShadow = !isSoftwareGl;
          lapLid.receiveShadow = true;
          lapSub.add(lapLid);

          const lapHinge = new THREE.Mesh(
            new THREE.BoxGeometry(isMacBook ? 0.275 : 0.24, 0.0085, 0.015),
            lapHingeMat
          );
          lapHinge.position.set(0, isMacBook ? 0.0102 : 0.01, -lapD / 2 + 0.005);
          lapSub.add(lapHinge);

          const lapNotch = new THREE.Mesh(
            new THREE.BoxGeometry(isMacBook ? 0.068 : 0.056, 0.0028, 0.005),
            lapHingeMat
          );
          lapNotch.position.set(0, isMacBook ? 0.01 : 0.0095, lapD / 2 - 0.001);
          lapSub.add(lapNotch);

          if (isMacBook) {
            // 2021 MacBook Pro 16" signature side ports (MagSafe 3, Thunderbolt 4, jack / HDMI, SDXC)
            const portMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.4 });
            for (const pz of [-0.088, -0.062, -0.042, -0.02]) {
              const pLen = pz === -0.088 ? 0.016 : pz === -0.02 ? 0.006 : 0.01;
              const p = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0032, pLen), portMat);
              p.position.set(-lapW / 2 - 0.0005, 0.0052, pz);
              lapSub.add(p);
            }
            for (const [pz, pLen] of [
              [-0.082, 0.016],
              [-0.056, 0.01],
              [-0.028, 0.024],
            ] as const) {
              const p = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0032, pLen), portMat);
              p.position.set(lapW / 2 + 0.0005, 0.0052, pz);
              lapSub.add(p);
            }

            // Glossy dark Apple logo on top center of the Space Gray lid
            const aCanvas = document.createElement('canvas');
            aCanvas.width = 128;
            aCanvas.height = 128;
            const aCtx = aCanvas.getContext('2d');
            if (aCtx) {
              aCtx.clearRect(0, 0, 128, 128);
              aCtx.fillStyle = '#18181b';
              // Leaf
              aCtx.beginPath();
              aCtx.ellipse(72, 22, 11, 6, -0.65, 0, Math.PI * 2);
              aCtx.fill();
              // Main silhouette (two rounded lobes + bottom taper)
              aCtx.beginPath();
              aCtx.moveTo(64, 41);
              aCtx.bezierCurveTo(50, 32, 26, 40, 26, 67);
              aCtx.bezierCurveTo(26, 94, 42, 112, 53, 112);
              aCtx.bezierCurveTo(59, 112, 61, 108, 65, 108);
              aCtx.bezierCurveTo(69, 108, 72, 112, 78, 112);
              aCtx.bezierCurveTo(89, 112, 102, 95, 102, 74);
              aCtx.bezierCurveTo(86, 70, 86, 49, 100, 44);
              aCtx.bezierCurveTo(92, 34, 76, 33, 64, 41);
              aCtx.closePath();
              aCtx.fill();
            }
            const aTex = new THREE.CanvasTexture(aCanvas);
            aTex.colorSpace = THREE.SRGBColorSpace;
            const appleLogo = new THREE.Mesh(
              new THREE.PlaneGeometry(0.056, 0.056),
              new THREE.MeshStandardMaterial({
                map: aTex,
                transparent: true,
                roughness: 0.14,
                metalness: 0.88,
              })
            );
            appleLogo.rotation.x = -Math.PI / 2;
            appleLogo.rotation.z = Math.PI;
            appleLogo.position.set(0, 0.0174, 0);
            lapSub.add(appleLogo);
          } else {
            // Metallic HP logo badge on top center of the closed lid
            const hpCanvas = document.createElement('canvas');
            hpCanvas.width = 128;
            hpCanvas.height = 128;
            const hpCtx = hpCanvas.getContext('2d');
            if (hpCtx) {
              hpCtx.clearRect(0, 0, 128, 128);
              hpCtx.fillStyle = '#334155';
              hpCtx.beginPath();
              hpCtx.arc(64, 64, 52, 0, Math.PI * 2);
              hpCtx.fill();
              hpCtx.strokeStyle = '#94a3b8';
              hpCtx.lineWidth = 4;
              hpCtx.stroke();
              hpCtx.fillStyle = '#f8fafc';
              hpCtx.font = 'italic bold 66px system-ui, -apple-system, sans-serif';
              hpCtx.textAlign = 'center';
              hpCtx.textBaseline = 'middle';
              hpCtx.fillText('hp', 63, 66);
            }
            const hpTex = new THREE.CanvasTexture(hpCanvas);
            hpTex.colorSpace = THREE.SRGBColorSpace;
            const hpLogo = new THREE.Mesh(
              new THREE.PlaneGeometry(0.044, 0.044),
              new THREE.MeshStandardMaterial({
                map: hpTex,
                transparent: true,
                roughness: 0.25,
                metalness: 0.55,
              })
            );
            hpLogo.rotation.x = -Math.PI / 2;
            hpLogo.position.set(0, 0.0184, 0.005);
            lapSub.add(hpLogo);
          }

          useCustomSelectionParts = true;
          const lProxyGeo = new THREE.BoxGeometry(lapW + 0.03, 0.038, lapD + 0.03);
          const lProxy = new THREE.Mesh(lProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          lProxy.position.set(0, 0.018, 0);
          lProxy.layers.enable(1);
          lProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          lapSub.add(lProxy);
          clickableTargets.push(lProxy);

          const lHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const lHl = new THREE.LineSegments(new THREE.EdgesGeometry(lProxyGeo), lHlMat);
          lHl.position.set(0, 0.012, 0);
          lapSub.add(lHl);
          customHighlightMats.push(lHlMat);

          const lGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const lGlow = new THREE.Mesh(new THREE.PlaneGeometry(lapW + 0.01, lapD + 0.01), lGlowMat);
          lGlow.rotation.x = -Math.PI / 2;
          lGlow.position.set(0, 0.0195, 0);
          lGlow.renderOrder = 4;
          lapSub.add(lGlow);
          customTopGlowMats.push(lGlowMat);
        } else if (furn.kind === 'smartphone') {
          const phoneSub = new THREE.Group();
          phoneSub.rotation.y = (furn.orientation === 'ovest' ? Math.PI / 2 : 0) + 0.16;
          furnGroup.add(phoneSub);

          const orangeFrameMat = new THREE.MeshStandardMaterial({
            color: 0xea580c,
            roughness: 0.3,
            metalness: 0.58,
          });
          const orangeBackMat = new THREE.MeshStandardMaterial({
            color: 0xf97316,
            roughness: 0.5,
            metalness: 0.24,
          });
          const orangePlateauMat = new THREE.MeshStandardMaterial({
            color: 0xc2410c,
            roughness: 0.28,
            metalness: 0.62,
          });
          const lensRingMat = new THREE.MeshStandardMaterial({
            color: 0xfb923c,
            roughness: 0.22,
            metalness: 0.78,
          });
          const lensGlassMat = new THREE.MeshStandardMaterial({
            color: 0x090d16,
            roughness: 0.08,
            metalness: 0.9,
          });
          const screenUnderMat = new THREE.MeshStandardMaterial({
            color: 0x09090b,
            roughness: 0.18,
          });

          // Anodized Cosmic Orange unibody (face-down so the orange back & camera plateau are unmistakable)
          const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.009, 0.163), orangeFrameMat);
          pBody.position.set(0, 0.0045, 0);
          pBody.castShadow = !isSoftwareGl;
          pBody.receiveShadow = true;
          phoneSub.add(pBody);

          const pScreenUnder = new THREE.Mesh(
            new THREE.BoxGeometry(0.074, 0.001, 0.159),
            screenUnderMat
          );
          pScreenUnder.position.set(0, 0.0006, 0);
          phoneSub.add(pScreenUnder);

          // Matte orange glass inset on lower back
          const pBackInset = new THREE.Mesh(
            new THREE.PlaneGeometry(0.07, 0.104),
            orangeBackMat
          );
          pBackInset.rotation.x = -Math.PI / 2;
          pBackInset.position.set(0, 0.0092, 0.022);
          phoneSub.add(pBackInset);

          // Full-width iPhone 17 Pro Max camera plateau
          const pPlateau = new THREE.Mesh(
            new THREE.BoxGeometry(0.072, 0.0045, 0.044),
            orangePlateauMat
          );
          pPlateau.position.set(0, 0.0112, -0.052);
          pPlateau.castShadow = !isSoftwareGl;
          phoneSub.add(pPlateau);

          // Triple Pro camera lenses (left triangle on plateau)
          const lensCoords: Array<[number, number]> = [
            [-0.02, -0.062],
            [-0.02, -0.041],
            [-0.001, -0.0515],
          ];
          for (const [lx, lz] of lensCoords) {
            const ring = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0085, 0.009, 0.0028, 18),
              lensRingMat
            );
            ring.position.set(lx, 0.014, lz);
            phoneSub.add(ring);

            const glass = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0064, 0.0064, 0.0032, 18),
              lensGlassMat
            );
            glass.position.set(lx, 0.0142, lz);
            phoneSub.add(glass);

            const glint = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0019, 0.0019, 0.0035, 12),
              new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
            );
            glint.position.set(lx + 0.0014, 0.0143, lz - 0.0012);
            phoneSub.add(glint);
          }

          // Flash & LiDAR on right side of plateau
          const pFlash = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0038, 0.0038, 0.0012, 14),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.25 })
          );
          pFlash.position.set(0.024, 0.0138, -0.062);
          phoneSub.add(pFlash);

          const pLidar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0035, 0.0035, 0.0012, 14),
            lensGlassMat
          );
          pLidar.position.set(0.024, 0.0138, -0.041);
          phoneSub.add(pLidar);

          useCustomSelectionParts = true;
          const pProxyGeo = new THREE.BoxGeometry(0.115, 0.032, 0.2);
          const pProxy = new THREE.Mesh(pProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          pProxy.position.set(0, 0.016, 0);
          pProxy.layers.enable(1);
          pProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          phoneSub.add(pProxy);
          clickableTargets.push(pProxy);

          const pHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const pHl = new THREE.LineSegments(new THREE.EdgesGeometry(pProxyGeo), pHlMat);
          pHl.position.set(0, 0.011, 0);
          phoneSub.add(pHl);
          customHighlightMats.push(pHlMat);

          const pGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const pGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.175), pGlowMat);
          pGlow.rotation.x = -Math.PI / 2;
          pGlow.position.set(0, 0.017, 0);
          pGlow.renderOrder = 4;
          phoneSub.add(pGlow);
          customTopGlowMats.push(pGlowMat);
        } else if (furn.kind === 'desk_chair') {
          const floorTopY = 0.016;
          if (furn.roomId === 'camera_roberta') {
            // Beige/cream mesh office swivel chair with white 5-star wheel base & folded peach throw
            const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.42 });
            const beigeSeatMat = new THREE.MeshStandardMaterial({ color: 0xe7e0d4, roughness: 0.85 });
            const beigeMeshMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c1, roughness: 0.82 });
            const peachThrowMat = new THREE.MeshStandardMaterial({ color: 0xe9b092, roughness: 0.9 });
            const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.82 });

            const chairSub = new THREE.Group();
            chairSub.rotation.y = 0.58; // turned NW/W matching photo
            furnGroup.add(chairSub);

            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 12), chromeMat);
            hub.position.set(0, floorTopY + 0.21, 0);
            chairSub.add(hub);

            for (let ri = 0; ri < 5; ri++) {
              const ang = (ri / 5) * Math.PI * 2;
              const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.024, 0.26), whitePlasticMat);
              leg.position.set(Math.sin(ang) * 0.13, floorTopY + 0.052, Math.cos(ang) * 0.13);
              leg.rotation.y = ang;
              chairSub.add(leg);
              const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 12), whitePlasticMat);
              caster.rotation.z = Math.PI / 2;
              caster.position.set(Math.sin(ang) * 0.25, floorTopY + 0.024, Math.cos(ang) * 0.25);
              chairSub.add(caster);
            }

            const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.075, 0.45), beigeSeatMat);
            cSeat.position.set(0, 0.46, 0);
            cSeat.castShadow = !isSoftwareGl;
            chairSub.add(cSeat);

            const throwPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.34), peachThrowMat);
            throwPad.position.set(0.11, 0.505, -0.05);
            chairSub.add(throwPad);

            const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.028), whitePlasticMat);
            backFrame.position.set(0, 0.78, 0.21);
            backFrame.rotation.x = 0.1;
            backFrame.castShadow = !isSoftwareGl;
            chairSub.add(backFrame);

            const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.032), beigeMeshMat);
            backMesh.position.copy(backFrame.position);
            backMesh.rotation.copy(backFrame.rotation);
            chairSub.add(backMesh);

            for (const sx of [-1, 1]) {
              const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.036), whitePlasticMat);
              armPost.position.set(sx * 0.25, 0.54, 0.02);
              chairSub.add(armPost);
              const armPad = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.024, 0.24), whitePlasticMat);
              armPad.position.set(sx * 0.25, 0.64, 0.02);
              chairSub.add(armPad);
            }

            useCustomSelectionParts = true;
            const cProxyGeo = new THREE.BoxGeometry(0.56, furn.heightM, 0.56);
            const cProxy = new THREE.Mesh(cProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
            cProxy.position.set(0, furn.heightM / 2, 0.04);
            cProxy.layers.enable(1);
            cProxy.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            chairSub.add(cProxy);
            clickableTargets.push(cProxy);

            const cHlMat = new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0 });
            const cHl = new THREE.LineSegments(new THREE.EdgesGeometry(cProxyGeo), cHlMat);
            cHl.position.copy(cProxy.position);
            chairSub.add(cHl);
            customHighlightMats.push(cHlMat);

            const cGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const cGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.42), cGlowMat);
            cGlow.rotation.x = -Math.PI / 2;
            cGlow.position.set(0, 0.515, 0);
            cGlow.renderOrder = 4;
            chairSub.add(cGlow);
            customTopGlowMats.push(cGlowMat);
          } else {
          const chairBodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 });
          const chairRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.58 });
          const chairSub = new THREE.Group();
          chairSub.rotation.y = (furn.orientation === 'ovest' ? Math.PI / 2 : 0) + 0.2;
          furnGroup.add(chairSub);

          const cBaseHub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.025, 0.38, 10),
            chairBodyMat
          );
          cBaseHub.position.set(0, floorTopY + 0.22, 0);
          chairSub.add(cBaseHub);

          const cStar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 0.025, 10),
            chairBodyMat
          );
          cStar.position.set(0, floorTopY + 0.04, 0);
          chairSub.add(cStar);

          const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.44), chairBodyMat);
          cSeat.position.set(0, 0.46, 0);
          cSeat.castShadow = !isSoftwareGl;
          chairSub.add(cSeat);

          const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.72, 0.08), chairBodyMat);
          cBack.position.set(0, 0.86, 0.2);
          cBack.rotation.x = 0.08;
          cBack.castShadow = !isSoftwareGl;
          chairSub.add(cBack);

          for (const sx of [-1, 1]) {
            const bolster = new THREE.Mesh(
              new THREE.BoxGeometry(0.06, 0.64, 0.09),
              chairRedMat
            );
            bolster.position.set(sx * 0.21, 0.84, 0.18);
            bolster.rotation.x = 0.08;
            chairSub.add(bolster);

            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.24), chairBodyMat);
            arm.position.set(sx * 0.25, 0.64, 0.02);
            chairSub.add(arm);
          }

          useCustomSelectionParts = true;
          const cProxyGeo = new THREE.BoxGeometry(0.56, furn.heightM, 0.56);
          const cProxy = new THREE.Mesh(cProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          cProxy.position.set(0, furn.heightM / 2, 0.04);
          cProxy.layers.enable(1);
          cProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          chairSub.add(cProxy);
          clickableTargets.push(cProxy);

          const cHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const cHl = new THREE.LineSegments(new THREE.EdgesGeometry(cProxyGeo), cHlMat);
          cHl.position.copy(cProxy.position);
          chairSub.add(cHl);
          customHighlightMats.push(cHlMat);

          const cGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const cGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.42), cGlowMat);
          cGlow.rotation.x = -Math.PI / 2;
          cGlow.position.set(0, 0.502, 0);
          cGlow.renderOrder = 4;
          chairSub.add(cGlow);
          customTopGlowMats.push(cGlowMat);
          }
        } else if (furn.kind === 'bed') {
          // Rotate local bed frame so local -Z always faces the headboard wall
          const bedSub = new THREE.Group();
          bedSub.rotation.y = furn.orientation === 'ovest' ? -Math.PI / 2 : 0;
          furnGroup.add(bedSub);

          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const hbThick = 0.13;
          const railThick = 0.11;
          const railH = 0.33;
          const footThick = 0.12;

          // Ground contact shadow plane
          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.28, D + 0.28),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          bedSub.add(shadowPlane);

          // 1. Upholstered Headboard (rounded tapered top profile via ExtrudeGeometry)
          const hbShape = new THREE.Shape();
          const hw = W / 2 - 0.02;
          const hh = H - floorY - 0.02;
          const cr = 0.12;
          hbShape.moveTo(-hw, 0);
          hbShape.lineTo(hw, 0);
          hbShape.lineTo(hw - 0.02, hh - cr);
          hbShape.quadraticCurveTo(hw - 0.02, hh, hw - cr - 0.02, hh);
          hbShape.lineTo(-hw + cr + 0.02, hh);
          hbShape.quadraticCurveTo(-hw + 0.02, hh, -hw + 0.02, hh - cr);
          hbShape.closePath();

          const hbGeo = new THREE.ExtrudeGeometry(hbShape, {
            depth: hbThick - 0.04,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.02,
            bevelSegments: 3,
          });
          const headboard = new THREE.Mesh(hbGeo, bedFabricMat);
          headboard.position.set(0, floorY, -D / 2 + 0.02);
          headboard.castShadow = !isSoftwareGl;
          headboard.receiveShadow = true;
          bedSub.add(headboard);

          // 2. Upholstered Side Rails & Rounded Footboard
          const railLen = D - hbThick;
          const sideRailGeo = new THREE.BoxGeometry(railThick, railH, railLen);
          for (const sx of [-1, 1]) {
            const sideRail = new THREE.Mesh(sideRailGeo, bedFabricMat);
            sideRail.position.set(
              sx * (W / 2 - railThick / 2),
              floorY + railH / 2,
              hbThick / 2
            );
            sideRail.castShadow = !isSoftwareGl;
            sideRail.receiveShadow = true;
            bedSub.add(sideRail);
          }

          const footShape = new THREE.Shape();
          const fw = W / 2 - 0.018;
          const fh = railH - 0.036;
          const fr = 0.045;
          footShape.moveTo(-fw, 0);
          footShape.lineTo(fw, 0);
          footShape.lineTo(fw, fh - fr);
          footShape.quadraticCurveTo(fw, fh, fw - fr, fh);
          footShape.lineTo(-fw + fr, fh);
          footShape.quadraticCurveTo(-fw, fh, -fw, fh - fr);
          footShape.closePath();
          const footGeo = new THREE.ExtrudeGeometry(footShape, {
            depth: footThick - 0.036,
            bevelEnabled: true,
            bevelThickness: 0.018,
            bevelSize: 0.018,
            bevelSegments: 3,
          });
          const footboard = new THREE.Mesh(footGeo, bedFabricMat);
          footboard.position.set(0, floorY + 0.018, D / 2 - footThick + 0.018);
          footboard.castShadow = !isSoftwareGl;
          footboard.receiveShadow = true;
          bedSub.add(footboard);

          // 3. Storage bed interior well (matching bed fabric tone) + hinged steel slats frame lifting from foot end
          const innerW = W - railThick * 2;
          const innerD = D - hbThick - footThick;
          const innerCenterZ = (hbThick - footThick) / 2;

          const bedInnerFloorMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xc2b9ae,
            roughness: 0.9,
            metalness: 0.0,
          });
          const bedInnerWallMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xcfc7bc,
            roughness: 0.92,
            metalness: 0.0,
          });

          const storageFloor = new THREE.Mesh(
            new THREE.BoxGeometry(innerW - 0.008, 0.02, innerD - 0.008),
            bedInnerFloorMat
          );
          storageFloor.position.set(0, floorY + 0.05, innerCenterZ);
          bedSub.add(storageFloor);

          const wellWallH = 0.21;
          for (const sx of [-1, 1] as const) {
            const innerSideWall = new THREE.Mesh(
              new THREE.BoxGeometry(0.012, wellWallH, innerD - 0.008),
              bedInnerWallMat
            );
            innerSideWall.position.set(
              sx * (innerW / 2 - 0.006),
              floorY + 0.06 + wellWallH / 2,
              innerCenterZ
            );
            bedSub.add(innerSideWall);
          }
          for (const sz of [-1, 1] as const) {
            const innerEndWall = new THREE.Mesh(
              new THREE.BoxGeometry(innerW - 0.008, wellWallH, 0.012),
              bedInnerWallMat
            );
            innerEndWall.position.set(
              0,
              floorY + 0.06 + wellWallH / 2,
              innerCenterZ + sz * (innerD / 2 - 0.006)
            );
            bedSub.add(innerEndWall);
          }

          const slatFrameY = floorY + 0.255;
          const hingeZ = innerCenterZ - innerD / 2;
          const liftPivot = new THREE.Group();
          liftPivot.position.set(0, slatFrameY, hingeZ);
          bedSub.add(liftPivot);
          if (furn.id === 'furn_mat_letto') {
            bedLiftPivot = liftPivot;
          }

          // Center spine + outer perimeter steel bars inside liftPivot
          for (const bx of [-innerW / 2 + 0.025, 0, innerW / 2 - 0.025]) {
            const bar = new THREE.Mesh(
              new THREE.BoxGeometry(0.032, 0.03, innerD - 0.02),
              bedSteelMat
            );
            bar.position.set(bx, 0, innerD / 2);
            liftPivot.add(bar);
          }
          for (const bz of [-innerD / 2 + 0.025, innerD / 2 - 0.025]) {
            const crossBar = new THREE.Mesh(
              new THREE.BoxGeometry(innerW - 0.02, 0.03, 0.032),
              bedSteelMat
            );
            crossBar.position.set(0, 0, innerD / 2 + bz);
            liftPivot.add(crossBar);
          }

          // 4. 28 Wooden Beech Slats via InstancedMesh (14 left bay + 14 right bay)
          const slatRows = 14;
          const bayW = innerW / 2 - 0.055;
          const slatGeo = new THREE.BoxGeometry(bayW, 0.012, 0.058);
          const slatsInst = new THREE.InstancedMesh(slatGeo, bedWoodSlatMat, slatRows * 2);
          const dummy = new THREE.Object3D();
          let idx = 0;
          const zStart = 0.095;
          const zStep = (innerD - 0.19) / (slatRows - 1);
          for (let r = 0; r < slatRows; r++) {
            const sz = zStart + r * zStep;
            for (const side of [-1, 1]) {
              dummy.position.set(side * (innerW / 4), 0.018, sz);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              slatsInst.setMatrixAt(idx++, dummy.matrix);
            }
          }
          slatsInst.instanceMatrix.needsUpdate = true;
          slatsInst.computeBoundingSphere();
          liftPivot.add(slatsInst);
        } else if (furn.kind === 'sideboard') {
          // Madia Bianca (White lacquered tall sideboard 94 x 42 x H 141 cm)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.18, D + 0.18),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          furnGroup.add(shadowPlane);

          // Recessed charcoal plinth base (5 cm)
          const plinthH = 0.05;
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.05, plinthH, D - 0.05),
            sideboardPlinthMat
          );
          plinth.position.set(0, floorY + plinthH / 2, -0.006);
          furnGroup.add(plinth);

          // Hollow carcase stocked with plates, glasses, wine glasses & folded tablecloths
          const bodyH = H - plinthH;
          const doorThick = 0.022;
          const doorW = (W - 0.01) / 2;
          const fullDoorH = bodyH - 0.006;
          const doorCenterY = floorY + plinthH + 0.003 + fullDoorH / 2;

          const madiaInterior = buildMadiaInterior3D({
            width: W,
            bodyH,
            bodyDepth: D - doorThick,
            isDark: dark,
            isSoftwareGl,
            outerMat: sideboardWhiteMat,
          });
          madiaInterior.position.set(0, floorY + plinthH + bodyH / 2, -doorThick / 2);
          furnGroup.add(madiaInterior);

          const sbCarcaseEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, bodyH, D - doorThick)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.64,
            })
          );
          sbCarcaseEdges.position.set(0, floorY + plinthH + bodyH / 2, -doorThick / 2);
          furnGroup.add(sbCarcaseEdges);

          // Twin full-height handleless push-pull vertical doors hinged on outer front corners
          for (const sx of [-1, 1] as const) {
            const pivot = new THREE.Group();
            pivot.position.set(sx * (W / 2 - 0.0025), doorCenterY, D / 2);
            furnGroup.add(pivot);

            const doorMesh = new THREE.Mesh(
              new THREE.BoxGeometry(doorW, fullDoorH, doorThick),
              sideboardWhiteMat
            );
            doorMesh.position.set(-sx * (doorW / 2), 0, -doorThick / 2);
            doorMesh.castShadow = !isSoftwareGl;
            doorMesh.receiveShadow = true;
            pivot.add(doorMesh);

            const doorEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(doorW, fullDoorH, doorThick)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x94a3b8,
                transparent: true,
                opacity: 0.68,
              })
            );
            doorEdges.position.copy(doorMesh.position);
            pivot.add(doorEdges);

            if (sx === -1) sideboardLeftDoorPivot = pivot;
            else sideboardRightDoorPivot = pivot;
          }

          // Top-of-Madia Decor: Burgundy glass grass planter (left) + 2 votive holders + Classic Sculpted Bust Statue (right)
          const madiaTopY = furn.heightM;
          const mPotMat = new THREE.MeshStandardMaterial({ color: 0x6b1022, roughness: 0.42 });
          const mGrassMat = new THREE.MeshStandardMaterial({ color: 0x3b592b, roughness: 0.85 });

          const mPot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.055, 0.11, 14),
            mPotMat
          );
          mPot.position.set(-0.22, madiaTopY + 0.055, 0.04);
          furnGroup.add(mPot);

          for (let gi = -2; gi <= 2; gi++) {
            const blade = new THREE.Mesh(
              new THREE.ConeGeometry(0.032, 0.24 - Math.abs(gi) * 0.02, 6),
              mGrassMat
            );
            blade.position.set(-0.22 + gi * 0.024, madiaTopY + 0.18, 0.04 + (gi % 2) * 0.02);
            blade.rotation.z = -gi * 0.14;
            furnGroup.add(blade);
          }

          for (const vx of [-0.08, -0.02]) {
            const votive = new THREE.Mesh(
              new THREE.CylinderGeometry(0.025, 0.02, 0.06, 12),
              mPotMat
            );
            votive.position.set(vx, madiaTopY + 0.03, 0.07);
            furnGroup.add(votive);
          }
        } else if (furn.kind === 'lowboard') {
          // Due Cassettoni Bianchi (2 white modular lowboard units side-by-side: 240.5 x 47 x H 39 cm)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.16, D + 0.16),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          furnGroup.add(shadowPlane);

          const modGap = 0.005;
          const modW = (W - modGap) / 2;
          const plinthH = 0.024;
          const bodyH = H - plinthH;
          const frontThick = 0.022;

          const lbInnerMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xd4d4d8 : 0xf1f5f9,
            roughness: 0.5,
            metalness: 0.02,
          });
          const lbCarcaseWallT = 0.018;
          const lbBackT = 0.016;
          const lbBoxDepth = D - frontThick - lbBackT - 0.02;
          const lbInnerW = modW - lbCarcaseWallT * 2 - 0.018;
          const lbBoxH = bodyH - lbCarcaseWallT * 2 - 0.03;
          const lbBoxBotY = floorY + plinthH + lbCarcaseWallT + 0.01;
          const furnSelLb = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
          const lbProxyMat = new THREE.MeshBasicMaterial({ visible: false });
          useCustomSelectionParts = true;

          for (const mxSign of [-1, 1] as const) {
            const mx = mxSign * (modW / 2 + modGap / 2);
            const carcaseD = D - frontThick;
            const carcaseCenterY = floorY + plinthH + bodyH / 2;

            // Recessed shadow plinth
            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(modW - 0.04, plinthH, D - 0.04),
              sideboardPlinthMat
            );
            plinth.position.set(mx, floorY + plinthH / 2, -0.006);
            furnGroup.add(plinth);

            // Hollow carcase shell (top, bottom, back, left & right walls)
            const shellBack = new THREE.Mesh(
              new THREE.BoxGeometry(modW, bodyH, lbBackT),
              lbInnerMat
            );
            shellBack.position.set(mx, carcaseCenterY, -D / 2 + lbBackT / 2);
            furnGroup.add(shellBack);
            for (const sx of [-1, 1] as const) {
              const sWall = new THREE.Mesh(
                new THREE.BoxGeometry(lbCarcaseWallT, bodyH, carcaseD),
                sideboardWhiteMat
              );
              sWall.position.set(mx + sx * (modW / 2 - lbCarcaseWallT / 2), carcaseCenterY, -frontThick / 2);
              sWall.castShadow = !isSoftwareGl;
              sWall.receiveShadow = true;
              furnGroup.add(sWall);
            }
            const sTop = new THREE.Mesh(
              new THREE.BoxGeometry(modW - lbCarcaseWallT * 2, lbCarcaseWallT, carcaseD),
              sideboardWhiteMat
            );
            sTop.position.set(mx, floorY + plinthH + bodyH - lbCarcaseWallT / 2, -frontThick / 2);
            sTop.castShadow = !isSoftwareGl;
            sTop.receiveShadow = true;
            furnGroup.add(sTop);
            const sBot = new THREE.Mesh(
              new THREE.BoxGeometry(modW - lbCarcaseWallT * 2, lbCarcaseWallT, carcaseD),
              sideboardWhiteMat
            );
            sBot.position.set(mx, floorY + plinthH + lbCarcaseWallT / 2, -frontThick / 2);
            sBot.receiveShadow = true;
            furnGroup.add(sBot);

            // Sliding drawer group (front + inner box + contents)
            const dSlide = new THREE.Group();
            furnGroup.add(dSlide);
            const drawerKey = mxSign === -1 ? 'salone_tv_cassetto_sx' : 'salone_tv_cassetto_dx';
            if (mxSign === -1) tvLowboardLeftDrawerSlide = dSlide;
            else tvLowboardRightDrawerSlide = dSlide;

            const drawerFront = new THREE.Mesh(
              new THREE.BoxGeometry(modW - 0.004, bodyH - 0.004, frontThick),
              sideboardWhiteMat
            );
            drawerFront.position.set(mx, carcaseCenterY, D / 2 - frontThick / 2);
            drawerFront.castShadow = !isSoftwareGl;
            drawerFront.receiveShadow = true;
            dSlide.add(drawerFront);

            const boxCenterZ = D / 2 - frontThick - lbBoxDepth / 2;
            const dBottom = new THREE.Mesh(
              new THREE.BoxGeometry(lbInnerW, 0.014, lbBoxDepth),
              lbInnerMat
            );
            dBottom.position.set(mx, lbBoxBotY + 0.007, boxCenterZ);
            dBottom.receiveShadow = true;
            dSlide.add(dBottom);
            const dBack = new THREE.Mesh(
              new THREE.BoxGeometry(lbInnerW, lbBoxH, 0.014),
              lbInnerMat
            );
            dBack.position.set(mx, lbBoxBotY + lbBoxH / 2, D / 2 - frontThick - lbBoxDepth + 0.007);
            dSlide.add(dBack);
            for (const sx of [-1, 1] as const) {
              const dSide = new THREE.Mesh(
                new THREE.BoxGeometry(0.014, lbBoxH, lbBoxDepth),
                lbInnerMat
              );
              dSide.position.set(mx + sx * (lbInnerW / 2 - 0.007), lbBoxBotY + lbBoxH / 2, boxCenterZ);
              dSlide.add(dSide);
            }

            // Stock left drawer with medicine/altro, right drawer with buste/bustine
            const dContents = buildTvLowboardDrawerContents3D({
              side: mxSign === -1 ? 'sx' : 'dx',
              innerW: lbInnerW - 0.036,
              innerD: lbBoxDepth - 0.036,
              bottomY: lbBoxBotY + 0.014,
              maxAnisotropy: maxAniso,
            });
            dContents.position.set(mx, 0, boxCenterZ);
            dSlide.add(dContents);

            // Dedicated click proxy moving with each drawer
            const dProxy = new THREE.Mesh(
              new THREE.BoxGeometry(modW, bodyH, D),
              lbProxyMat
            );
            dProxy.position.set(mx, carcaseCenterY, 0);
            dProxy.layers.enable(1);
            dProxy.userData.selection = furnSelLb;
            dProxy.userData.toggleDoorKey = drawerKey;
            dSlide.add(dProxy);
            clickableTargets.push(dProxy);

            // Crisp module outline
            const modEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(modW, bodyH, D)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x94a3b8,
                transparent: true,
                opacity: 0.7,
              })
            );
            modEdges.position.set(mx, carcaseCenterY, 0);
            furnGroup.add(modEdges);

            const initDrOpen = doorOpenByKeyRef.current[drawerKey] ?? false;
            const initDrRatio = currentOpenRatios.get(drawerKey) ?? (initDrOpen ? 1 : 0);
            dSlide.position.z = initDrRatio * 0.34;
          }

          const lbHlMat = new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0 });
          const lbHl = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.02, H + 0.02, D + 0.02)),
            lbHlMat
          );
          lbHl.position.set(0, floorY + H / 2, 0);
          furnGroup.add(lbHl);
          customHighlightMats.push(lbHlMat);

          const lbGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const lbGlow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02), lbGlowMat);
          lbGlow.rotation.x = -Math.PI / 2;
          lbGlow.position.set(0, furn.heightM + 0.006, 0);
          lbGlow.renderOrder = 4;
          furnGroup.add(lbGlow);
          customTopGlowMats.push(lbGlowMat);

          // Lowboard left-side tabletop & floor decor matching photo (lamp & Alexa rendered as standalone clickable items)
          furnGroup.add(
            buildTvLeftDecor3D({
              lowboardW: W,
              lowboardD: D,
              lowboardTopY: furn.heightM,
              isSoftwareGl,
              maxAnisotropy: maxAniso,
              includeLamp: false,
              includeAlexa: false,
            })
          );
        } else if (furn.kind === 'tv_wall_unit') {
          // Suspended Living Room Wall Unit above 75" TV (Dark walnut frame + 2 upper white flap doors + 4 open cubbies with books & plants)
          const unitW = furn.widthM;
          const unitD = furn.depthM;
          const unitH = furn.heightM;
          const walnutUnitMat = new THREE.MeshStandardMaterial({
            color: 0x3e2d24,
            roughness: 0.56,
            metalness: 0.04,
          });
          const panelT = 0.022;
          const midShelfY = 0.29;

          const uBack = new THREE.Mesh(
            new THREE.BoxGeometry(unitW, unitH, 0.016),
            walnutUnitMat
          );
          uBack.position.set(0, unitH / 2, -unitD / 2 + 0.008);
          furnGroup.add(uBack);

          for (const sy of [panelT / 2, midShelfY, unitH - panelT / 2]) {
            const shelf = new THREE.Mesh(
              new THREE.BoxGeometry(unitW, panelT, unitD),
              walnutUnitMat
            );
            shelf.position.set(0, sy, 0);
            shelf.castShadow = !isSoftwareGl;
            shelf.receiveShadow = true;
            furnGroup.add(shelf);
          }

          for (const sx of [-1, 1]) {
            const sideP = new THREE.Mesh(
              new THREE.BoxGeometry(panelT, unitH, unitD),
              walnutUnitMat
            );
            sideP.position.set(sx * (unitW / 2 - panelT / 2), unitH / 2, 0);
            sideP.castShadow = !isSoftwareGl;
            furnGroup.add(sideP);
          }

          const innerW = unitW - panelT * 2;
          const cubbyW = innerW / 4;
          const openH = midShelfY - panelT;
          for (let di = 1; di <= 3; di++) {
            const dx = -innerW / 2 + di * cubbyW;
            const div = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, openH, unitD - 0.016),
              walnutUnitMat
            );
            div.position.set(dx, panelT + openH / 2, 0.004);
            furnGroup.add(div);
          }

          const upperInnerFloorY = midShelfY + panelT / 2;
          const upperDoorH = unitH - panelT - upperInnerFloorY;
          const upperDoorW = (innerW - 0.006) / 2;
          const upperCenterDiv = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, upperDoorH, unitD - 0.038),
            walnutUnitMat
          );
          upperCenterDiv.position.set(0, upperInnerFloorY + upperDoorH / 2, -0.011);
          furnGroup.add(upperCenterDiv);

          useCustomSelectionParts = true;
          const tvUnitSel = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
          const tvUnitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

          // Carcase click proxy on lower open cubbies so clicking them selects without opening upper flaps
          const openProxy = new THREE.Mesh(
            new THREE.BoxGeometry(unitW, midShelfY + panelT / 2, unitD),
            tvUnitProxyMat
          );
          openProxy.position.set(0, (midShelfY + panelT / 2) / 2, 0);
          openProxy.layers.enable(1);
          openProxy.userData.selection = tvUnitSel;
          furnGroup.add(openProxy);
          clickableTargets.push(openProxy);

          for (const sx of [-1, 1] as const) {
            const sideKey = sx === -1 ? 'salone_tv_pensile_sx' : 'salone_tv_pensile_dx';
            const uContents = buildTvWallUnitUpperContents3D({
              side: sx === -1 ? 'sx' : 'dx',
              innerW: upperDoorW - 0.036,
              innerH: upperDoorH - 0.02,
              innerD: unitD - 0.05,
              maxAnisotropy: maxAniso,
            });
            uContents.position.set(sx * (upperDoorW / 2 + 0.002), upperInnerFloorY, -0.01);
            furnGroup.add(uContents);

            // Top-hinged upward push-pull white flap door
            const flapPivot = new THREE.Group();
            flapPivot.position.set(
              sx * (upperDoorW / 2 + 0.002),
              unitH - panelT,
              unitD / 2
            );
            furnGroup.add(flapPivot);
            if (sx === -1) tvWallLeftFlapPivot = flapPivot;
            else tvWallRightFlapPivot = flapPivot;

            const uDoor = new THREE.Mesh(
              new THREE.BoxGeometry(upperDoorW, upperDoorH - 0.004, 0.022),
              sideboardWhiteMat
            );
            uDoor.position.set(0, -upperDoorH / 2, -0.011);
            uDoor.castShadow = !isSoftwareGl;
            uDoor.receiveShadow = true;
            uDoor.layers.enable(1);
            uDoor.userData.selection = tvUnitSel;
            uDoor.userData.toggleDoorKey = sideKey;
            flapPivot.add(uDoor);
            clickableTargets.push(uDoor);

            const flapEdge = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(upperDoorW, upperDoorH - 0.004, 0.022)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x94a3b8,
                transparent: true,
                opacity: 0.6,
              })
            );
            flapEdge.position.copy(uDoor.position);
            flapPivot.add(flapEdge);

            const initFlapOpen = doorOpenByKeyRef.current[sideKey] ?? false;
            const initFlapRatio = currentOpenRatios.get(sideKey) ?? (initFlapOpen ? 1 : 0);
            flapPivot.rotation.x = -initFlapRatio * (Math.PI * 0.48);
          }

          const tvUnitHlMat = new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0 });
          const tvUnitHl = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(unitW + 0.02, unitH + 0.02, unitD + 0.02)),
            tvUnitHlMat
          );
          tvUnitHl.position.set(0, unitH / 2, 0);
          furnGroup.add(tvUnitHl);
          customHighlightMats.push(tvUnitHlMat);

          const tvUnitGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const tvUnitGlow = new THREE.Mesh(
            new THREE.PlaneGeometry(unitW - 0.02, unitD - 0.02),
            tvUnitGlowMat
          );
          tvUnitGlow.rotation.x = -Math.PI / 2;
          tvUnitGlow.position.set(0, unitH + 0.006, 0);
          tvUnitGlow.renderOrder = 4;
          furnGroup.add(tvUnitGlow);
          customTopGlowMats.push(tvUnitGlowMat);

          const cBookMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.6 });
          const cGoldMat = new THREE.MeshStandardMaterial({
            color: 0xb8964c,
            roughness: 0.3,
            metalness: 0.72,
          });
          const cLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d4f24, roughness: 0.8 });
          const cAmberMat = new THREE.MeshStandardMaterial({
            color: 0x926b48,
            roughness: 0.18,
            metalness: 0.12,
          });
          const shelfFloorY = panelT;

          const c1x = -innerW / 2 + cubbyW * 0.5;
          const v1 = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.038, 0.13, 12),
            sideboardPlinthMat
          );
          v1.position.set(c1x - 0.14, shelfFloorY + 0.065, 0.04);
          furnGroup.add(v1);
          const p1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), cLeafMat);
          p1.position.set(c1x + 0.08, shelfFloorY + 0.06, 0.05);
          furnGroup.add(p1);

          const c2x = -innerW / 2 + cubbyW * 1.5;
          for (let bi = 0; bi < 6; bi++) {
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.21, 0.16), cBookMat);
            bk.position.set(c2x - 0.22 + bi * 0.031, shelfFloorY + 0.105, 0.02);
            furnGroup.add(bk);
          }
          const bPlate = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.012, 20),
            cGoldMat
          );
          bPlate.rotation.x = Math.PI / 2 - 0.15;
          bPlate.position.set(c2x + 0.12, shelfFloorY + 0.09, 0);
          furnGroup.add(bPlate);

          const c3x = -innerW / 2 + cubbyW * 2.5;
          for (let bi = 0; bi < 5; bi++) {
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.21, 0.16), cBookMat);
            bk.position.set(c3x - 0.22 + bi * 0.031, shelfFloorY + 0.105, 0.02);
            furnGroup.add(bk);
          }
          const c3Pot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.035, 0.07, 12),
            cBookMat
          );
          c3Pot.position.set(c3x + 0.12, shelfFloorY + 0.035, 0.04);
          furnGroup.add(c3Pot);
          const c3Leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 1), cLeafMat);
          c3Leaf.position.set(c3x + 0.12, shelfFloorY + 0.12, 0.04);
          furnGroup.add(c3Leaf);

          const c4x = -innerW / 2 + cubbyW * 3.5;
          const hFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.14, 0.018),
            sideboardWhiteMat
          );
          hFrame.position.set(c4x - 0.12, shelfFloorY + 0.07, 0.02);
          furnGroup.add(hFrame);
          const hHeart = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.004), cBookMat);
          hHeart.rotation.z = Math.PI / 4;
          hHeart.position.set(c4x - 0.12, shelfFloorY + 0.075, 0.031);
          furnGroup.add(hHeart);
          const aVase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.038, 0.058, 0.18, 16),
            cAmberMat
          );
          aVase.position.set(c4x + 0.14, shelfFloorY + 0.09, 0.03);
          furnGroup.add(aVase);
        } else if (furn.kind === 'security_camera') {
          // Compact Indoor Smart Wi-Fi Security Camera (+Z local points forward; ovest faces -X West, sud faces North-East toward Vetrata Camera Maurizio)
          const camSub = new THREE.Group();
          camSub.rotation.y =
            furn.orientation === 'ovest'
              ? -Math.PI / 2
              : furn.orientation === 'sud'
                ? Math.PI - 0.37
                : 0;
          furnGroup.add(camSub);

          const camLensMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.2,
            metalness: 0.35,
          });
          const camLedMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.9,
          });

          const camFoot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.025, 0.016, 16),
            sideboardWhiteMat
          );
          camFoot.position.set(0, 0.008, 0);
          camSub.add(camFoot);

          const camStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.01, 0.014, 0.026, 12),
            sideboardWhiteMat
          );
          camStem.position.set(0, 0.027, 0);
          camSub.add(camStem);

          const camHead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 14), sideboardWhiteMat);
          camHead.position.set(0, 0.052, 0);
          camHead.castShadow = !isSoftwareGl;
          camSub.add(camHead);

          const camLens = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14),
            camLensMat
          );
          camLens.rotation.x = Math.PI / 2;
          camLens.position.set(0, 0.052, 0.023);
          camSub.add(camLens);

          const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 8, 6), camLedMat);
          camLed.position.set(0, 0.067, 0.024);
          camSub.add(camLed);

          useCustomSelectionParts = true;
          const camProxyGeo = new THREE.BoxGeometry(0.12, 0.13, 0.12);
          const camProxy = new THREE.Mesh(
            camProxyGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          camProxy.position.set(0, 0.055, 0);
          camProxy.layers.enable(1);
          camProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(camProxy);
          clickableTargets.push(camProxy);

          const camHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const camHl = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(0.09, 0.1, 0.09)),
            camHlMat
          );
          camHl.position.set(0, 0.045, 0);
          furnGroup.add(camHl);
          customHighlightMats.push(camHlMat);

          const camGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const camGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), camGlowMat);
          camGlow.rotation.x = -Math.PI / 2;
          camGlow.position.set(0, 0.092, 0);
          camGlow.renderOrder = 4;
          furnGroup.add(camGlow);
          customTopGlowMats.push(camGlowMat);
        } else if (furn.kind === 'table_lamp') {
          const lampGroup = buildTvLeftPignaLamp3D({
            isSoftwareGl,
            maxAnisotropy: maxAniso,
          });
          furnGroup.add(lampGroup);

          useCustomSelectionParts = true;
          const lampBaseProxy = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.3, 0.24),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          lampBaseProxy.position.set(0, 0.15, 0);
          lampBaseProxy.layers.enable(1);
          lampBaseProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(lampBaseProxy);
          clickableTargets.push(lampBaseProxy);

          const lampShadeProxy = new THREE.Mesh(
            new THREE.CylinderGeometry(0.175, 0.175, 0.36, 16),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          lampShadeProxy.position.set(0, 0.48, 0);
          lampShadeProxy.layers.enable(1);
          lampShadeProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(lampShadeProxy);
          clickableTargets.push(lampShadeProxy);

          const lampHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const lampHl = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(0.36, 0.67, 0.36)),
            lampHlMat
          );
          lampHl.position.set(0, 0.335, 0);
          furnGroup.add(lampHl);
          customHighlightMats.push(lampHlMat);

          const lampGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.45,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const lampGlow = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), lampGlowMat);
          lampGlow.rotation.x = -Math.PI / 2;
          lampGlow.position.set(0, 0.665, 0);
          lampGlow.renderOrder = 4;
          furnGroup.add(lampGlow);
          customTopGlowMats.push(lampGlowMat);
        } else if (furn.kind === 'smart_speaker') {
          const alexaGroup = buildTvLeftAlexa3D({
            lowboardD: 0.46,
            isSoftwareGl,
            maxAnisotropy: maxAniso,
          });
          furnGroup.add(alexaGroup);

          useCustomSelectionParts = true;
          const alexaProxy = new THREE.Mesh(
            new THREE.BoxGeometry(0.125, 0.125, 0.125),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          alexaProxy.position.set(0, 0.06, 0);
          alexaProxy.layers.enable(1);
          alexaProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(alexaProxy);
          clickableTargets.push(alexaProxy);

          const alexaHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const alexaHl = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(0.13, 0.11, 0.13)),
            alexaHlMat
          );
          alexaHl.position.set(0, 0.055, 0);
          furnGroup.add(alexaHl);
          customHighlightMats.push(alexaHlMat);

          const alexaGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const alexaGlow = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), alexaGlowMat);
          alexaGlow.rotation.x = -Math.PI / 2;
          alexaGlow.position.set(0, 0.105, 0);
          alexaGlow.renderOrder = 4;
          furnGroup.add(alexaGlow);
          customTopGlowMats.push(alexaGlowMat);
        } else if (furn.kind === 'tv') {
          if (furn.roomId === 'camera_roberta') {
            // Compact ~26" black flatscreen TV resting on top of Mobiletto Alto (angled ESE toward center/sofa)
            const W = furn.widthM;
            const H = furn.heightM;
            const panelH = H - 0.06;
            const tvSub = new THREE.Group();
            tvSub.rotation.y = 0.26;
            furnGroup.add(tvSub);

            const tvMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.38, metalness: 0.45 });
            const tvScrMat = new THREE.MeshStandardMaterial({
              color: 0x090d16,
              emissive: 0x0f172a,
              emissiveIntensity: 0.22,
              roughness: 0.14,
            });
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.14), tvMat);
            base.position.set(0, 0.006, 0);
            tvSub.add(base);
            const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), tvMat);
            neck.position.set(0, 0.04, -0.02);
            tvSub.add(neck);
            const bezel = new THREE.Mesh(new THREE.BoxGeometry(W, panelH, 0.032), tvMat);
            bezel.position.set(0, 0.06 + panelH / 2, 0);
            bezel.castShadow = !isSoftwareGl;
            tvSub.add(bezel);
            const scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.024, panelH - 0.03), tvScrMat);
            scr.position.set(0, 0.06 + panelH / 2 + 0.002, 0.017);
            tvSub.add(scr);
          } else {
          // TCL 75" QLED/Mini-LED TV resting on top of the right cassettone (local y = 0 is top of cassettone)
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const standW = 0.4; // Base starts at x = -0.20 (right on center seam) -> x = +0.20 (right cassettone)
          const plateH = 0.014;
          const panelH = 0.96;
          const panelThick = 0.048;
          const panelZ = -0.045;
          const panelBottomY = Math.max(0.055, H - panelH);

          const tvChassisMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.42,
            metalness: 0.52,
          });
          const tvStandMat = new THREE.MeshStandardMaterial({
            color: 0x27272a,
            roughness: 0.3,
            metalness: 0.72,
          });
          const tvScreenMat = new THREE.MeshStandardMaterial({
            color: 0x090d16,
            emissive: 0x0f172a,
            emissiveIntensity: 0.25,
            roughness: 0.14,
            metalness: 0.18,
          });
          const tvAccentMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.25,
            metalness: 0.85,
          });

          // Subtle contact shadow on top of the cassettone under the pedestal base
          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(standW + 0.08, D + 0.08),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, 0.002, 0);
          furnGroup.add(shadowPlane);

          // Flat central pedestal plate
          const basePlate = new THREE.Mesh(
            new THREE.BoxGeometry(standW, plateH, D),
            tvStandMat
          );
          basePlate.position.set(0, plateH / 2, 0);
          basePlate.castShadow = !isSoftwareGl;
          basePlate.receiveShadow = true;
          furnGroup.add(basePlate);

          // Vertical support neck connecting pedestal to rear chassis
          const neckH = panelBottomY + 0.28;
          const neck = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, neckH, 0.055),
            tvStandMat
          );
          neck.position.set(0, plateH + neckH / 2 - 0.004, panelZ - panelThick / 2 - 0.024);
          neck.castShadow = !isSoftwareGl;
          furnGroup.add(neck);

          // Main outer bezel & chassis body
          const bezel = new THREE.Mesh(
            new THREE.BoxGeometry(W, panelH, panelThick),
            tvChassisMat
          );
          bezel.position.set(0, panelBottomY + panelH / 2, panelZ);
          bezel.castShadow = !isSoftwareGl;
          bezel.receiveShadow = true;
          furnGroup.add(bezel);

          // Rear electronics / VESA enclosure
          const rearBox = new THREE.Mesh(
            new THREE.BoxGeometry(W * 0.52, panelH * 0.5, 0.028),
            tvChassisMat
          );
          rearBox.position.set(0, panelBottomY + panelH * 0.42, panelZ - panelThick / 2 - 0.014);
          furnGroup.add(rearBox);

          // Active 16:9 glossy display panel facing South (+Z into Salone)
          const screenPane = new THREE.Mesh(
            new THREE.PlaneGeometry(W - 0.018, panelH - 0.026),
            tvScreenMat
          );
          screenPane.position.set(0, panelBottomY + panelH / 2 + 0.004, panelZ + panelThick / 2 + 0.0015);
          furnGroup.add(screenPane);

          // Subtle brushed-silver TCL chin badge at bottom center of bezel
          const tclBadge = new THREE.Mesh(
            new THREE.BoxGeometry(0.052, 0.007, 0.004),
            tvAccentMat
          );
          tclBadge.position.set(0, panelBottomY + 0.008, panelZ + panelThick / 2 + 0.001);
          furnGroup.add(tclBadge);

          const tvEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, panelH, panelThick)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x3f3f46,
              transparent: true,
              opacity: 0.72,
            })
          );
          tvEdges.position.copy(bezel.position);
          furnGroup.add(tvEdges);

          // Tight selection proxies matching the panel & central pedestal (keeps the left corner clear for Alexa)
          useCustomSelectionParts = true;
          const tvPanelProxyGeo = new THREE.BoxGeometry(W, panelH, panelThick + 0.03);
          const tvPanelProxy = new THREE.Mesh(
            tvPanelProxyGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          tvPanelProxy.position.copy(bezel.position);
          tvPanelProxy.layers.enable(1);
          tvPanelProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(tvPanelProxy);
          clickableTargets.push(tvPanelProxy);

          const tvStandProxy = new THREE.Mesh(
            new THREE.BoxGeometry(standW + 0.03, panelBottomY + 0.02, D),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          tvStandProxy.position.set(0, (panelBottomY + 0.02) / 2, 0);
          tvStandProxy.layers.enable(1);
          tvStandProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(tvStandProxy);
          clickableTargets.push(tvStandProxy);

          const tvHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const tvHl = new THREE.LineSegments(new THREE.EdgesGeometry(tvPanelProxyGeo), tvHlMat);
          tvHl.position.copy(bezel.position);
          furnGroup.add(tvHl);
          customHighlightMats.push(tvHlMat);
          }
        } else if (furn.kind === 'robot_dock') {
          // Stazione Narwal Flow 2 nera — design monolitico ad angoli arrotondati, pannello frontale satinato, barra Cyber Glow e robot ultrasottile
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;

          const dockShellMat = new THREE.MeshStandardMaterial({
            color: 0x15171c,
            roughness: 0.48,
            metalness: 0.12,
          });
          const dockFrostedGlassMat = new THREE.MeshPhysicalMaterial({
            map: cachedNarwalFrontTex,
            color: 0xdbe2ef,
            roughness: 0.22,
            metalness: 0.14,
            clearcoat: 0.85,
            clearcoatRoughness: 0.2,
          });
          const dockLidMat = new THREE.MeshStandardMaterial({
            color: 0x101216,
            roughness: 0.32,
            metalness: 0.24,
          });
          const dockBayDarkMat = new THREE.MeshStandardMaterial({
            color: 0x090a0d,
            roughness: 0.72,
            metalness: 0.04,
          });
          const dockRampMat = new THREE.MeshStandardMaterial({
            color: 0x1a1d23,
            roughness: 0.62,
            metalness: 0.08,
          });
          const dockMetalTrimMat = new THREE.MeshStandardMaterial({
            color: 0x9ca3af,
            roughness: 0.24,
            metalness: 0.86,
          });
          const dockCyberGlowMat = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            emissive: 0x0ea5e9,
            emissiveIntensity: 1.35,
            roughness: 0.18,
            metalness: 0.05,
          });
          const botTopGlassMat = new THREE.MeshPhysicalMaterial({
            color: 0x1b1e26,
            roughness: 0.16,
            metalness: 0.22,
            clearcoat: 0.92,
            clearcoatRoughness: 0.12,
          });
          const botVisorMat = new THREE.MeshPhysicalMaterial({
            color: 0x050608,
            roughness: 0.08,
            metalness: 0.15,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
          });

          const towerD = Math.max(0.185, D * 0.78);
          const zBack = -D / 2;
          const zFront = zBack + towerD;
          const cornerR = 0.036;
          const bevelT = 0.004;
          const bayH = 0.128;
          const pillarW = 0.022;
          const hx = W / 2 - bevelT;
          const bayInnerHalfX = W / 2 - pillarW;
          const zBayBack = zBack + 0.03;

          // Ground contact shadow covering both tower and front docking ramp
          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.15, D + 0.24),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0.055);
          furnGroup.add(shadowPlane);

          // 1. Lower U-shaped docking arch walls (real hollow recess for robot docking)
          const uShape = new THREE.Shape();
          const rOuter = Math.min(cornerR, pillarW + 0.014);
          uShape.moveTo(-hx + rOuter, -zBack);
          uShape.lineTo(hx - rOuter, -zBack);
          uShape.quadraticCurveTo(hx, -zBack, hx, -zBack - rOuter);
          uShape.lineTo(hx, -zFront + 0.008);
          uShape.quadraticCurveTo(hx, -zFront, hx - 0.008, -zFront);
          uShape.lineTo(bayInnerHalfX + 0.004, -zFront);
          uShape.quadraticCurveTo(bayInnerHalfX, -zFront, bayInnerHalfX, -zFront + 0.004);
          uShape.lineTo(bayInnerHalfX, -zBayBack - 0.012);
          uShape.quadraticCurveTo(bayInnerHalfX, -zBayBack, bayInnerHalfX - 0.012, -zBayBack);
          uShape.lineTo(-bayInnerHalfX + 0.012, -zBayBack);
          uShape.quadraticCurveTo(-bayInnerHalfX, -zBayBack, -bayInnerHalfX, -zBayBack - 0.012);
          uShape.lineTo(-bayInnerHalfX, -zFront + 0.004);
          uShape.quadraticCurveTo(-bayInnerHalfX, -zFront, -bayInnerHalfX - 0.004, -zFront);
          uShape.lineTo(-hx + 0.008, -zFront);
          uShape.quadraticCurveTo(-hx, -zFront, -hx, -zFront + 0.008);
          uShape.lineTo(-hx, -zBack - rOuter);
          uShape.quadraticCurveTo(-hx, -zBack, -hx + rOuter, -zBack);
          uShape.closePath();

          const lowerArchGeo = new THREE.ExtrudeGeometry(uShape, {
            depth: bayH,
            bevelEnabled: true,
            bevelThickness: 0.003,
            bevelSize: 0.003,
            bevelSegments: 3,
          });
          lowerArchGeo.rotateX(-Math.PI / 2);
          const lowerArch = new THREE.Mesh(lowerArchGeo, dockShellMat);
          lowerArch.position.set(0, floorY + 0.003, 0);
          lowerArch.castShadow = !isSoftwareGl;
          lowerArch.receiveShadow = true;
          furnGroup.add(lowerArch);

          // Bay arch ceiling liner & rear charging contacts inside alcove
          const bayCeiling = new THREE.Mesh(
            new THREE.BoxGeometry(bayInnerHalfX * 2, 0.008, zFront - zBayBack),
            dockBayDarkMat
          );
          bayCeiling.position.set(0, floorY + bayH - 0.003, (zBayBack + zFront) / 2);
          furnGroup.add(bayCeiling);

          for (const sx of [-0.032, 0.032]) {
            const chargePad = new THREE.Mesh(
              new THREE.BoxGeometry(0.014, 0.018, 0.004),
              dockMetalTrimMat
            );
            chargePad.position.set(sx, floorY + 0.044, zBayBack + 0.004);
            furnGroup.add(chargePad);
          }

          // 2. Upper monolithic rounded-corner tower body
          const upperH = H - bayH - 0.02;
          const upperShape = createRoundedRectShape(
            -hx,
            hx,
            -(zFront - bevelT),
            -(zBack + bevelT),
            cornerR
          );
          const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
            depth: upperH,
            bevelEnabled: true,
            bevelThickness: bevelT,
            bevelSize: bevelT,
            bevelSegments: 4,
          });
          upperGeo.rotateX(-Math.PI / 2);
          const upperTower = new THREE.Mesh(upperGeo, dockShellMat);
          upperTower.position.set(0, floorY + bayH + bevelT, 0);
          upperTower.castShadow = !isSoftwareGl;
          upperTower.receiveShadow = true;
          furnGroup.add(upperTower);

          // Subtle silhouette edges along rounded tower
          const towerEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(upperGeo, 28),
            new THREE.LineBasicMaterial({
              color: dark ? 0x52525b : 0x3f3f46,
              transparent: true,
              opacity: 0.28,
            })
          );
          towerEdges.position.copy(upperTower.position);
          furnGroup.add(towerEdges);

          // 3. Top flip-open water-tank lid & recessed hairline groove
          const lidGapY = floorY + H - 0.018;
          const lidGrooveShape = createRoundedRectShape(
            -(W / 2 - 0.009),
            W / 2 - 0.009,
            -(zFront - 0.009),
            -(zBack + 0.009),
            cornerR - 0.005
          );
          const lidGrooveGeo = new THREE.ExtrudeGeometry(lidGrooveShape, {
            depth: 0.005,
            bevelEnabled: false,
          });
          lidGrooveGeo.rotateX(-Math.PI / 2);
          const lidGroove = new THREE.Mesh(lidGrooveGeo, dockBayDarkMat);
          lidGroove.position.set(0, lidGapY, 0);
          furnGroup.add(lidGroove);

          const lidShape = createRoundedRectShape(
            -(W / 2 - 0.007),
            W / 2 - 0.007,
            -(zFront - 0.007),
            -(zBack + 0.007),
            cornerR - 0.004
          );
          const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
            depth: 0.01,
            bevelEnabled: true,
            bevelThickness: 0.003,
            bevelSize: 0.003,
            bevelSegments: 3,
          });
          lidGeo.rotateX(-Math.PI / 2);
          const topLid = new THREE.Mesh(lidGeo, dockLidMat);
          topLid.position.set(0, floorY + H - 0.013, 0);
          topLid.castShadow = !isSoftwareGl;
          topLid.receiveShadow = true;
          furnGroup.add(topLid);

          // Subtle top capacitive touch indicator bar & finger-lift recess
          for (const px of [-0.022, 0, 0.022]) {
            const touchPip = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0035, 0.0035, 0.0015, 14),
              px === 0 ? dockCyberGlowMat : dockMetalTrimMat
            );
            touchPip.position.set(px, floorY + H + 0.0005, zFront - 0.028);
            furnGroup.add(touchPip);
          }

          // 4. Frosted smoked-glass front panel with planar UVs for Narwal texture
          const panelW = W - 0.036;
          const panelH = H - bayH - 0.03;
          const panelThick = 0.007;
          const panelShape = createRoundedRectShape(
            -panelW / 2,
            panelW / 2,
            0,
            panelH,
            0.018
          );
          const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
            depth: panelThick,
            bevelEnabled: true,
            bevelThickness: 0.002,
            bevelSize: 0.002,
            bevelSegments: 3,
          });
          // Normalize UVs across [0..1] for crisp front texture mapping
          const pPos = panelGeo.attributes.position as THREE.BufferAttribute;
          const pUv = panelGeo.attributes.uv as THREE.BufferAttribute;
          for (let i = 0; i < pPos.count; i++) {
            const u = THREE.MathUtils.clamp((pPos.getX(i) + panelW / 2) / panelW, 0, 1);
            const v = THREE.MathUtils.clamp(pPos.getY(i) / panelH, 0, 1);
            pUv.setXY(i, u, v);
          }
          pUv.needsUpdate = true;

          const frontPanel = new THREE.Mesh(panelGeo, dockFrostedGlassMat);
          frontPanel.position.set(0, floorY + bayH + 0.014, zFront - 0.001);
          furnGroup.add(frontPanel);

          // Fine brushed titanium hairline trim separating upper arch & frosted facade
          const archTrim = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.044, 0.0025, 0.006),
            dockMetalTrimMat
          );
          archTrim.position.set(0, floorY + bayH + 0.011, zFront + 0.002);
          furnGroup.add(archTrim);

          // 5. Iconic Narwal Flow 2 "Cyber Glow" ambient LED strip across the docking arch eyebrow
          const glowBacking = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.056, 0.0085, 0.006),
            dockBayDarkMat
          );
          glowBacking.position.set(0, floorY + bayH + 0.003, zFront + 0.002);
          furnGroup.add(glowBacking);

          const cyberGlowBar = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.072, 0.0042, 0.0055),
            dockCyberGlowMat
          );
          cyberGlowBar.position.set(0, floorY + bayH + 0.003, zFront + 0.0045);
          furnGroup.add(cyberGlowBar);

          // 6. Wash tray inside bay + sculpted clip-on sloped docking ramp
          const rampW = W - 0.022;
          const rampEndZ = D / 2 + 0.11;
          const rampHeight = 0.015;
          const rampShape = new THREE.Shape();
          rampShape.moveTo(-zBayBack, 0);
          rampShape.lineTo(-zBayBack, rampHeight);
          rampShape.lineTo(-zFront, rampHeight);
          rampShape.lineTo(-(rampEndZ - 0.008), 0.0035);
          rampShape.quadraticCurveTo(-rampEndZ, 0.002, -rampEndZ, 0);
          rampShape.closePath();

          const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
            depth: rampW,
            bevelEnabled: false,
          });
          rampGeo.rotateY(Math.PI / 2);
          rampGeo.translate(-rampW / 2, floorY, 0);
          const rampMesh = new THREE.Mesh(rampGeo, dockRampMat);
          rampMesh.receiveShadow = true;
          furnGroup.add(rampMesh);

          // Molded anti-slip guide ribs along the sloped ramp nose
          const ribLen = rampEndZ - zFront - 0.025;
          for (let ri = -3; ri <= 3; ri++) {
            const rib = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, 0.0022, Math.max(0.04, ribLen)),
              dockShellMat
            );
            rib.position.set(ri * 0.036, floorY + 0.0095, (zFront + rampEndZ) / 2);
            rib.rotation.x = 0.075;
            furnGroup.add(rib);
          }

          // 7. Ultra-slim docked Narwal Flow 2 robot vacuum (LatheGeometry sculpted chassis + AI visor + flush dToF)
          const botRadius = Math.min(bayInnerHalfX - 0.008, 0.15); // ~30cm diameter inside 31.6cm bay
          const botH = 0.092; // 9.2cm slim profile
          const botCenterZ = 0.068; // Rear tucked deep inside bay, front resting smoothly on ramp
          const botBaseY = floorY + rampHeight - 0.001;

          const botProfile: THREE.Vector2[] = [
            new THREE.Vector2(0, 0.003),
            new THREE.Vector2(botRadius * 0.88, 0.003),
            new THREE.Vector2(botRadius * 0.96, 0.011),
            new THREE.Vector2(botRadius, 0.022),
            new THREE.Vector2(botRadius, botH - 0.022),
            new THREE.Vector2(botRadius * 0.965, botH - 0.007),
            new THREE.Vector2(botRadius * 0.91, botH),
            new THREE.Vector2(0, botH),
          ];
          const botChassisGeo = new THREE.LatheGeometry(botProfile, 36);
          const robotChassis = new THREE.Mesh(botChassisGeo, dockShellMat);
          robotChassis.position.set(0, botBaseY, botCenterZ);
          robotChassis.castShadow = !isSoftwareGl;
          robotChassis.receiveShadow = true;
          furnGroup.add(robotChassis);

          // Glossy/frosted top lid disc + brushed titanium chamfer ring
          const botTopLid = new THREE.Mesh(
            new THREE.CylinderGeometry(botRadius * 0.89, botRadius * 0.9, 0.004, 32),
            botTopGlassMat
          );
          botTopLid.position.set(0, botBaseY + botH + 0.001, botCenterZ);
          furnGroup.add(botTopLid);

          const botTrimRing = new THREE.Mesh(
            new THREE.TorusGeometry(botRadius * 0.9, 0.0024, 8, 36),
            dockMetalTrimMat
          );
          botTrimRing.rotation.x = Math.PI / 2;
          botTrimRing.position.set(0, botBaseY + botH + 0.0015, botCenterZ);
          furnGroup.add(botTrimRing);

          // Curved front NarMind Pro dual-camera AI bumper visor (+Z)
          const visorSpan = Math.PI * 0.42;
          const visorGeo = new THREE.CylinderGeometry(
            botRadius + 0.0018,
            botRadius + 0.0018,
            0.032,
            24,
            1,
            true,
            -visorSpan / 2,
            visorSpan
          );
          const frontVisor = new THREE.Mesh(visorGeo, botVisorMat);
          frontVisor.position.set(0, botBaseY + 0.044, botCenterZ);
          furnGroup.add(frontVisor);

          // Dual front optical AI camera lens rings inside the visor
          for (const ang of [-0.22, 0.22]) {
            const lens = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 14),
              dockMetalTrimMat
            );
            lens.rotation.x = Math.PI / 2;
            lens.rotation.z = -ang;
            lens.position.set(
              Math.sin(ang) * (botRadius + 0.002),
              botBaseY + 0.044,
              botCenterZ + Math.cos(ang) * (botRadius + 0.002)
            );
            furnGroup.add(lens);
          }

          // Flush rear dToF LiDAR window (no bulky top turret on Narwal Flow 2)
          const dtofWindow = new THREE.Mesh(
            new THREE.BoxGeometry(0.058, 0.003, 0.022),
            botVisorMat
          );
          dtofWindow.position.set(0, botBaseY + botH + 0.003, botCenterZ - 0.072);
          furnGroup.add(dtofWindow);

          // Subtle top glowing power ring button near front of robot lid
          const botBtnRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.011, 0.0018, 6, 20),
            dockCyberGlowMat
          );
          botBtnRing.rotation.x = Math.PI / 2;
          botBtnRing.position.set(0, botBaseY + botH + 0.0035, botCenterZ + 0.076);
          furnGroup.add(botBtnRing);
        } else if (furn.kind === 'wall_shelf_unit') {
          // Paretina attrezzata cucina (70 x 15 cm, dark walnut + anthracite sides + LED strips + stainless guard rails)
          const shelfSub = new THREE.Group();
          shelfSub.rotation.y = furn.orientation === 'est' ? -Math.PI / 2 : 0;
          furnGroup.add(shelfSub);

          const W = furn.widthM; // 0.70 m
          const D = furn.depthM; // 0.15 m
          const H = furn.heightM; // 1.32 m
          const sideT = 0.016;
          const backT = 0.018;
          const shelfT = 0.022;
          const innerW = W - sideT * 2;
          const innerD = D - backT;

          const walnutMat = new THREE.MeshStandardMaterial({
            color: 0x6b4b34,
            roughness: 0.56,
            metalness: 0.05,
          });
          const cheekMat = new THREE.MeshStandardMaterial({
            color: 0x3f434a,
            roughness: 0.42,
            metalness: 0.45,
          });
          const railSteelMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.24,
            metalness: 0.88,
          });
          const ledStripMat = new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfef3c7,
            emissiveIntensity: 1.05,
            roughness: 0.2,
          });

          // Walnut back board
          const backBoard = new THREE.Mesh(new THREE.BoxGeometry(W, H, backT), walnutMat);
          backBoard.position.set(0, H / 2, -D / 2 + backT / 2);
          backBoard.castShadow = !isSoftwareGl;
          backBoard.receiveShadow = true;
          shelfSub.add(backBoard);

          // Anthracite side cheeks (left/right vertical edges)
          for (const sideSign of [-1, 1]) {
            const cheek = new THREE.Mesh(new THREE.BoxGeometry(sideT, H, D), cheekMat);
            cheek.position.set(sideSign * (W / 2 - sideT / 2), H / 2, 0);
            cheek.castShadow = !isSoftwareGl;
            shelfSub.add(cheek);
          }

          // Top cornice cap + 3 open shelves
          const shelfHeights = [H * 0.23, H * 0.51, H * 0.78, H - shelfT / 2];
          for (let si = 0; si < shelfHeights.length; si++) {
            const sy = shelfHeights[si];
            const shelfMesh = new THREE.Mesh(
              new THREE.BoxGeometry(innerW, shelfT, innerD),
              walnutMat
            );
            shelfMesh.position.set(0, sy, backT / 2);
            shelfMesh.castShadow = !isSoftwareGl;
            shelfMesh.receiveShadow = true;
            shelfSub.add(shelfMesh);

            // Guard rail across each of the 3 display shelves
            if (si < 3) {
              const rail = new THREE.Mesh(
                new THREE.CylinderGeometry(0.004, 0.004, innerW, 10),
                railSteelMat
              );
              rail.rotation.z = Math.PI / 2;
              rail.position.set(0, sy + shelfT / 2 + 0.044, D / 2 - 0.01);
              shelfSub.add(rail);
            }

            // Warm LED light strips under upper shelf and top cap
            if (si >= 2) {
              const led = new THREE.Mesh(
                new THREE.BoxGeometry(innerW - 0.04, 0.004, 0.012),
                ledStripMat
              );
              led.position.set(0, sy - shelfT / 2 - 0.002, D / 2 - 0.028);
              shelfSub.add(led);
            }
          }

          const shelfEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0xa8a29e : 0x57534e,
              transparent: true,
              opacity: 0.45,
            })
          );
          shelfEdges.position.set(0, H / 2, 0);
          shelfSub.add(shelfEdges);

          populateParetinaDecor3D({
            shelfSub,
            W,
            D,
            H,
            shelfT,
            maxAnisotropy: maxAniso,
          });
        } else if (furn.kind === 'kitchen_run') {
          useCustomSelectionParts = true;
          // Veneta Cucine East run (H = 89.5 cm): white matte bases/cestoni, anthracite Gola & plinth, white marble top & backsplashes, dark walnut peninsula, induction + Pensile Cappa, twin-shade window + 2-bowl taupe sink, and matte white Pensile Sud
          const kitchenSub = new THREE.Group();
          const kitchenYaw = furn.orientation === 'est' ? -Math.PI / 2 : 0;
          kitchenSub.rotation.y = kitchenYaw;
          furnGroup.add(kitchenSub);

          const W = furn.widthM; // e.g. 4.325 m (North -W/2 -> South +W/2)
          const D = furn.depthM; // 0.64 m (East back -D/2 -> West front +D/2)
          const H = furn.heightM; // 0.895 m exact
          const floorY = 0.016;
          const topThick = 0.022;
          const golaH = 0.03;
          const plinthH = 0.123;
          const doorH = Math.max(0.4, H - floorY - topThick - golaH - plinthH);

          const toKitchenWorld = (lx: number, ly: number, lz: number) =>
            new THREE.Vector3(lx, ly, lz)
              .applyAxisAngle(new THREE.Vector3(0, 1, 0), kitchenYaw)
              .add(new THREE.Vector3(furn.cx, furn.baseY ?? 0, furn.cz));

          const registerKitchenHit = (
            mesh: THREE.Object3D,
            targetFurn: MappaFurnitureItem = furn
          ) => {
            mesh.layers.enable(1);
            mesh.userData.selection = {
              kind: 'furniture',
              furniture: targetFurn,
            } satisfies MappaSelection;
            clickableTargets.push(mesh);
          };

          const registerKitchenModuleBox = (
            targetFurn: MappaFurnitureItem | undefined,
            centerX: number,
            centerY: number,
            centerZ: number,
            sizeX: number,
            sizeY: number,
            sizeZ: number,
            topY: number,
            labelYOffset = 0.22
          ) => {
            if (!targetFurn) return;
            const hlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const boxGeo = new THREE.BoxGeometry(
              Math.max(0.04, sizeX + 0.02),
              Math.max(0.04, sizeY + 0.02),
              Math.max(0.04, sizeZ + 0.02)
            );
            const hlBox = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), hlMat);
            hlBox.position.set(centerX, centerY, centerZ);
            kitchenSub.add(hlBox);

            const glowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const glow = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.04, sizeX), Math.max(0.04, sizeZ)),
              glowMat
            );
            glow.rotation.x = -Math.PI / 2;
            glow.position.set(centerX, topY + 0.006, centerZ);
            glow.renderOrder = 4;
            kitchenSub.add(glow);

            furnitureVisuals.set(targetFurn.id, {
              highlightMats: [hlMat],
              topGlowMats: [glowMat],
              furniture: targetFurn,
              labelWorldPos: toKitchenWorld(centerX, topY + labelYOffset, centerZ),
            });
          };

          const kBaseAngoloFurn = cur.furniture.find((f) => f.id === 'furn_cuc_base_angolo');
          const kCassIndFurn = cur.furniture.find((f) => f.id === 'furn_cuc_cassettoni_induzione');
          const kCass40Furn = cur.furniture.find((f) => f.id === 'furn_cuc_cassettone_40');
          const kLavastovFurn = cur.furniture.find((f) => f.id === 'furn_cuc_lavastoviglie');
          const kCassLavFurn = cur.furniture.find((f) => f.id === 'furn_cuc_cassettoni_lavello');
          const kCassSudFurn = cur.furniture.find((f) => f.id === 'furn_cuc_cassettoni_sud');
          const kHoodFurn = cur.furniture.find((f) => f.id === 'furn_cuc_pensile_cappa');
          const kRpFurn = cur.furniture.find((f) => f.id === 'furn_cuc_pensile_sud');
          const kSinkFurn = cur.furniture.find((f) => f.id === 'furn_cuc_lavello');
          const kSnackFurn = cur.furniture.find((f) => f.id === 'furn_cuc_piano_snack');
          const kFornettoFurn = cur.furniture.find((f) => f.id === 'furn_cuc_fornetto');

          // Register furn_cuc_veneta countertop outline
          {
            const topHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const topHlGeo = new THREE.BoxGeometry(W + 0.02, topThick + 0.02, D + 0.02);
            const topHlBox = new THREE.LineSegments(new THREE.EdgesGeometry(topHlGeo), topHlMat);
            topHlBox.position.set(0, H - topThick / 2, 0);
            kitchenSub.add(topHlBox);
            customHighlightMats.push(topHlMat);

            const topGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.45,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const topGlow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02), topGlowMat);
            topGlow.rotation.x = -Math.PI / 2;
            topGlow.position.set(0, H + 0.005, 0);
            topGlow.renderOrder = 4;
            kitchenSub.add(topGlow);
            customTopGlowMats.push(topGlowMat);
          }

          const kWhiteMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xf1f5f9 : 0xfafaf9,
            roughness: 0.36,
            metalness: 0.03,
          });
          const kGolaMat = new THREE.MeshStandardMaterial({
            color: 0x27272a,
            roughness: 0.46,
            metalness: 0.32,
          });
          const kMarbleMat = new THREE.MeshStandardMaterial({
            color: 0xf5f5f4,
            roughness: 0.24,
            metalness: 0.04,
          });
          const kWalnutMat = new THREE.MeshStandardMaterial({
            color: 0x5c402c,
            roughness: 0.56,
            metalness: 0.05,
          });
          const kGlassBlackMat = new THREE.MeshStandardMaterial({
            color: 0x09090b,
            roughness: 0.14,
            metalness: 0.25,
          });
          const kSinkTaupeMat = new THREE.MeshStandardMaterial({
            color: 0x9b948b,
            roughness: 0.48,
            metalness: 0.04,
          });
          const kSteelMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.25,
            metalness: 0.86,
          });
          const kBeigeFrameMat = new THREE.MeshStandardMaterial({
            color: 0xc2a586,
            roughness: 0.42,
            metalness: 0.08,
          });
          const kSocketMat = new THREE.MeshStandardMaterial({
            color: 0xe7e5e4,
            roughness: 0.45,
          });

          // Contact shadow under kitchen plinth
          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.14, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          kitchenSub.add(shadowPlane);

          // Recessed brushed metal toe-kick plinth (matching West-wall tall columns: 12.3 cm)
          const kMetalPlinthMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x71717a : 0x8e959e,
            roughness: 0.28,
            metalness: 0.78,
          });
          const plinthMesh = new THREE.Mesh(
            new THREE.BoxGeometry(W, plinthH, D - 0.05),
            kMetalPlinthMat
          );
          plinthMesh.position.set(0, floorY + plinthH / 2, -0.02);
          kitchenSub.add(plinthMesh);

          // 11 cm vertical matte-white end column/filler at the south end up to the kitchen free wall (parete sud)
          const southFillerW = Math.min(0.11, Math.max(0, W - 1.5));
          const runModulesSpanW = Math.max(0.8, W - southFillerW);

          // Matte white carcase (built per-bay below so induction drawers open into a real hollow cavity)
          const golaMesh = new THREE.Mesh(
            new THREE.BoxGeometry(runModulesSpanW, golaH, D - 0.018),
            kGolaMat
          );
          golaMesh.position.set(-southFillerW / 2, H - topThick - golaH / 2, -0.009);
          kitchenSub.add(golaMesh);

          if (southFillerW >= 0.005) {
            const southFillerH = doorH + golaH;
            const southFillerGeo = new THREE.BoxGeometry(southFillerW, southFillerH, D - 0.02);
            const southFillerMesh = new THREE.Mesh(southFillerGeo, kWhiteMat);
            southFillerMesh.position.set(
              W / 2 - southFillerW / 2,
              floorY + plinthH + southFillerH / 2,
              -0.01
            );
            southFillerMesh.castShadow = !isSoftwareGl;
            southFillerMesh.receiveShadow = true;
            kitchenSub.add(southFillerMesh);
            registerKitchenHit(southFillerMesh, furn);

            const southFillerEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(southFillerGeo),
              new THREE.LineBasicMaterial({
                color: dark ? 0x52525b : 0x94a3b8,
                transparent: true,
                opacity: 0.45,
              })
            );
            southFillerEdges.position.copy(southFillerMesh.position);
            kitchenSub.add(southFillerEdges);
          }

          // Authentic modular base fronts (peninsula corner, 2-drawer cooktop, 40cm single drawer, 90cm 2-drawer sink, 60cm dishwasher, 70cm end 2-drawer + 11cm south column)
          const modSpecs: Array<{
            frac: number;
            drawers: boolean;
            fixedW?: number;
            target?: MappaFurnitureItem;
          }> = [
            { frac: 0.18, drawers: false, target: kBaseAngoloFurn },
            { frac: 0.24, drawers: true, target: kCassIndFurn },
            { frac: 0, drawers: false, fixedW: Math.max(0.2, kCass40Furn?.widthM ?? 0.40), target: kCass40Furn },
            { frac: 0, drawers: true, fixedW: Math.max(0.45, kCassLavFurn?.widthM ?? 0.90), target: kCassLavFurn },
            { frac: 0, drawers: false, fixedW: Math.max(0.4, kLavastovFurn?.widthM ?? 0.60), target: kLavastovFurn },
            { frac: 0, drawers: true, fixedW: Math.max(0.35, kCassSudFurn?.widthM ?? 0.70), target: kCassSudFurn },
          ];
          const modGap = 0.005;
          const usableW = runModulesSpanW - modGap * (modSpecs.length - 1);
          const fixedModsSum = modSpecs.reduce((sum, s) => sum + (s.fixedW ?? 0), 0);
          const flexScaleLimit =
            fixedModsSum > usableW - 0.5 && fixedModsSum > 0
              ? Math.max(0.4, (usableW - 0.5) / fixedModsSum)
              : 1;
          const appliedFixedSum = fixedModsSum * flexScaleLimit;
          const flexModSpecs = modSpecs.filter((s) => !s.fixedW);
          const flexUsableW = Math.max(0.5, usableW - appliedFixedSum);
          const flexRawTotalW =
            flexModSpecs.reduce((sum, s) => sum + (s.target?.widthM ?? flexUsableW * s.frac), 0) ||
            flexUsableW;
          const flexScale = flexUsableW / flexRawTotalW;
          let sinkTopDrawerSlideForTowel: THREE.Group | undefined;
          let cursorX = -W / 2;
          for (const spec of modSpecs) {
            const mw = spec.fixedW
              ? spec.fixedW * flexScaleLimit
              : (spec.target?.widthM ?? flexUsableW * spec.frac) * flexScale;
            const mx = cursorX + mw / 2;
            const bayBodyW = mw + modGap;
            cursorX += mw + modGap;
            const modTopY = floorY + plinthH + doorH;
            const isInductionBay = spec.target?.id === 'furn_cuc_cassettoni_induzione';
            const isSouthDrawersBay = spec.target?.id === 'furn_cuc_cassettoni_sud';
            const isDrawer40Bay = spec.target?.id === 'furn_cuc_cassettone_40';
            const isSinkDrawersBay = spec.target?.id === 'furn_cuc_cassettoni_lavello';

            if (!isInductionBay && !isSouthDrawersBay && !isDrawer40Bay && !isSinkDrawersBay) {
              const bayBody = new THREE.Mesh(
                new THREE.BoxGeometry(bayBodyW, doorH, D - 0.022),
                kWhiteMat
              );
              bayBody.position.set(mx, floorY + plinthH + doorH / 2, -0.011);
              bayBody.castShadow = !isSoftwareGl;
              bayBody.receiveShadow = true;
              kitchenSub.add(bayBody);
            }

            if (isInductionBay) {
              const midGolaH = 0.018;
              const topDrawerH = (doorH - midGolaH - 0.004) * 0.45;
              const botDrawerH = doorH - midGolaH - 0.004 - topDrawerH;
              const topY = floorY + plinthH + botDrawerH + midGolaH + topDrawerH / 2;
              const botY = floorY + plinthH + botDrawerH / 2;

              const builtInd = buildInductionDrawers3D({
                mx,
                mw,
                floorY,
                plinthH,
                doorH,
                D,
                topDrawerH,
                botDrawerH,
                midGolaH,
                topY,
                botY,
                kWhiteMat,
                kGolaMat,
                isDark: dark,
                isSoftwareGl,
              });
              kitchenSub.add(builtInd.carcassGroup);
              kitchenSub.add(builtInd.topDrawerSlide);
              const indTowel = buildDishTowelMesh(undefined, maxAniso);
              indTowel.position.set(mx + mw * 0.14, topY + topDrawerH / 2 + 0.004, D / 2 + 0.006);
              builtInd.topDrawerSlide.add(indTowel);
              kitchenSub.add(builtInd.botDrawerSlide);
              inductionTopDrawerSlide = builtInd.topDrawerSlide;
              inductionBotDrawerSlide = builtInd.botDrawerSlide;
              inductionCutleryTraySlide = builtInd.cutleryTraySlide;

              const initTopR =
                currentOpenRatios.get('cucina_induzione_sup') ??
                (doorOpenByKeyRef.current['cucina_induzione_sup'] ? 1 : 0);
              const initBotR =
                currentOpenRatios.get('cucina_induzione_inf') ??
                (doorOpenByKeyRef.current['cucina_induzione_inf'] ? 1 : 0);
              const initCutR =
                currentOpenRatios.get('cucina_induzione_posate') ??
                (doorOpenByKeyRef.current['cucina_induzione_posate'] ? 1 : 0);
              applyInductionDrawerAnimations(
                inductionTopDrawerSlide,
                inductionBotDrawerSlide,
                inductionCutleryTraySlide,
                initTopR,
                initBotR,
                initCutR
              );

              builtInd.topDrawerFront.userData.toggleDoorKey = 'cucina_induzione_sup';
              registerKitchenHit(builtInd.topDrawerFront, spec.target ?? furn);
              builtInd.botDrawerFront.userData.toggleDoorKey = 'cucina_induzione_inf';
              registerKitchenHit(builtInd.botDrawerFront, spec.target ?? furn);
              builtInd.cutleryClickMesh.userData.toggleDoorKey = 'cucina_induzione_posate';
              registerKitchenHit(builtInd.cutleryClickMesh, spec.target ?? furn);
            } else if (spec.target?.id === 'furn_cuc_cassettoni_sud') {
              const builtSud = buildKitchenSouthDrawers3D({
                mx,
                mw,
                D,
                floorY,
                plinthH,
                doorH,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
                kWhiteMat,
                kGolaMat,
              });
              kitchenSub.add(builtSud.carcassGroup);
              kitchenSub.add(builtSud.topDrawerSlide);
              kitchenSub.add(builtSud.botDrawerSlide);
              kitchenSouthTopDrawerSlide = builtSud.topDrawerSlide;
              kitchenSouthBotDrawerSlide = builtSud.botDrawerSlide;

              const initSudTopR =
                currentOpenRatios.get('cucina_sud_cassetto_sup') ??
                (doorOpenByKeyRef.current['cucina_sud_cassetto_sup'] ? 1 : 0);
              const initSudBotR =
                currentOpenRatios.get('cucina_sud_cassetto_inf') ??
                (doorOpenByKeyRef.current['cucina_sud_cassetto_inf'] ? 1 : 0);
              kitchenSouthTopDrawerSlide.position.z = initSudTopR * 0.36;
              kitchenSouthBotDrawerSlide.position.z = initSudBotR * 0.36;

              builtSud.topDrawerFront.userData.toggleDoorKey = 'cucina_sud_cassetto_sup';
              registerKitchenHit(builtSud.topDrawerFront, spec.target ?? furn);
              builtSud.botDrawerFront.userData.toggleDoorKey = 'cucina_sud_cassetto_inf';
              registerKitchenHit(builtSud.botDrawerFront, spec.target ?? furn);
            } else if (isDrawer40Bay) {
              const built40 = buildDrawer40OilPotatoes3D({
                mx,
                mw,
                floorY,
                plinthH,
                doorH,
                D,
                kWhiteMat,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
              });
              kitchenSub.add(built40.carcassGroup);
              kitchenSub.add(built40.drawerSlide);
              kitchenDrawer40Slide = built40.drawerSlide;

              const init40R =
                currentOpenRatios.get('cucina_cassettone_40') ??
                (doorOpenByKeyRef.current['cucina_cassettone_40'] ? 1 : 0);
              kitchenDrawer40Slide.position.z = init40R * 0.38;

              built40.drawerFront.userData.toggleDoorKey = 'cucina_cassettone_40';
              registerKitchenHit(built40.drawerFront, spec.target ?? furn);
            } else if (isSinkDrawersBay) {
              const builtSink = buildUnderSinkDrawers3D({
                mx,
                mw,
                floorY,
                plinthH,
                doorH,
                D,
                kWhiteMat,
                kGolaMat,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
              });
              kitchenSub.add(builtSink.carcassGroup);
              kitchenSub.add(builtSink.topDrawerSlide);
              kitchenSub.add(builtSink.botDrawerSlide);
              kitchenSinkTopDrawerSlide = builtSink.topDrawerSlide;
              kitchenSinkBotDrawerSlide = builtSink.botDrawerSlide;
              sinkTopDrawerSlideForTowel = builtSink.topDrawerSlide;

              const initSinkTopR =
                currentOpenRatios.get('cucina_lavello_sup') ??
                (doorOpenByKeyRef.current['cucina_lavello_sup'] ? 1 : 0);
              const initSinkBotR =
                currentOpenRatios.get('cucina_lavello_inf') ??
                (doorOpenByKeyRef.current['cucina_lavello_inf'] ? 1 : 0);
              kitchenSinkTopDrawerSlide.position.z = initSinkTopR * 0.36;
              kitchenSinkBotDrawerSlide.position.z = initSinkBotR * 0.41;

              builtSink.topDrawerFront.userData.toggleDoorKey = 'cucina_lavello_sup';
              registerKitchenHit(builtSink.topDrawerFront, spec.target ?? furn);
              builtSink.botDrawerFront.userData.toggleDoorKey = 'cucina_lavello_inf';
              registerKitchenHit(builtSink.botDrawerFront, spec.target ?? furn);
            } else if (spec.drawers) {
              const midGolaH = 0.018;
              const topDrawerH = (doorH - midGolaH - 0.004) * 0.45;
              const botDrawerH = doorH - midGolaH - 0.004 - topDrawerH;
              const topY = floorY + plinthH + botDrawerH + midGolaH + topDrawerH / 2;
              const botY = floorY + plinthH + botDrawerH / 2;

              const topDrawer = new THREE.Mesh(
                new THREE.BoxGeometry(mw, topDrawerH, 0.02),
                kWhiteMat
              );
              topDrawer.position.set(mx, topY, D / 2 - 0.01);
              topDrawer.castShadow = !isSoftwareGl;
              topDrawer.receiveShadow = true;
              kitchenSub.add(topDrawer);
              registerKitchenHit(topDrawer, spec.target ?? furn);

              const midGola = new THREE.Mesh(
                new THREE.BoxGeometry(mw, midGolaH, 0.012),
                kGolaMat
              );
              midGola.position.set(mx, floorY + plinthH + botDrawerH + midGolaH / 2, D / 2 - 0.014);
              kitchenSub.add(midGola);

              const botDrawer = new THREE.Mesh(
                new THREE.BoxGeometry(mw, botDrawerH, 0.02),
                kWhiteMat
              );
              botDrawer.position.set(mx, botY, D / 2 - 0.01);
              botDrawer.castShadow = !isSoftwareGl;
              botDrawer.receiveShadow = true;
              kitchenSub.add(botDrawer);
              registerKitchenHit(botDrawer, spec.target ?? furn);
            } else if (spec.target?.id === 'furn_cuc_lavastoviglie') {
              // Drop-down dishwasher door with brushed stainless tub interior & rack rails
              const dwDoorH = doorH - 0.004;
              const dwRecessMat = new THREE.MeshStandardMaterial({
                color: dark ? 0x52525b : 0x94a3b8,
                roughness: 0.34,
                metalness: 0.62,
              });
              const dwRecess = new THREE.Mesh(
                new THREE.PlaneGeometry(mw - 0.028, dwDoorH - 0.028),
                dwRecessMat
              );
              dwRecess.position.set(mx, floorY + plinthH + dwDoorH / 2, D / 2 - 0.0208);
              kitchenSub.add(dwRecess);

              for (const rackFrac of [0.3, 0.68]) {
                const rackBar = new THREE.Mesh(
                  new THREE.BoxGeometry(mw - 0.05, 0.01, 0.012),
                  kSteelMat
                );
                rackBar.position.set(mx, floorY + plinthH + dwDoorH * rackFrac, D / 2 - 0.0195);
                kitchenSub.add(rackBar);
              }

              const dwPivot = new THREE.Group();
              dwPivot.position.set(mx, floorY + plinthH, D / 2 - 0.01);
              kitchenSub.add(dwPivot);
              dishwasherDoorPivot = dwPivot;

              const doorFront = new THREE.Mesh(
                new THREE.BoxGeometry(mw, dwDoorH, 0.02),
                kWhiteMat
              );
              doorFront.position.set(0, dwDoorH / 2, 0);
              doorFront.castShadow = !isSoftwareGl;
              doorFront.receiveShadow = true;
              dwPivot.add(doorFront);
              doorFront.userData.toggleDoorKey = 'cucina_lavastoviglie_anta';
              registerKitchenHit(doorFront, spec.target ?? furn);

              const initDwOpen = doorOpenByKeyRef.current['cucina_lavastoviglie_anta'] ?? false;
              dwPivot.rotation.x =
                (currentOpenRatios.get('cucina_lavastoviglie_anta') ?? (initDwOpen ? 1 : 0)) *
                (Math.PI * 0.45);
            } else {
              const doorFront = new THREE.Mesh(
                new THREE.BoxGeometry(mw, doorH - 0.004, 0.02),
                kWhiteMat
              );
              doorFront.position.set(mx, floorY + plinthH + doorH / 2, D / 2 - 0.01);
              doorFront.castShadow = !isSoftwareGl;
              doorFront.receiveShadow = true;
              kitchenSub.add(doorFront);
              registerKitchenHit(doorFront, spec.target ?? furn);
            }
            registerKitchenModuleBox(
              spec.target,
              mx,
              floorY + plinthH + doorH / 2,
              0,
              mw,
              doorH,
              D,
              modTopY,
              0.24
            );
          }

          // White marble / gres countertop finishing at exact 89.5 cm (H)
          const counterTop = new THREE.Mesh(new THREE.BoxGeometry(W, topThick, D), kMarbleMat);
          counterTop.position.set(0, H - topThick / 2, 0);
          counterTop.castShadow = !isSoftwareGl;
          counterTop.receiveShadow = true;
          kitchenSub.add(counterTop);
          registerKitchenHit(counterTop);

          // North & South white gres countertop upstands ("bordini"):
          // North (parete nord cucina tratto ovest, west of 15 cm paretina): 2 cm thick x 3 cm high
          // South (parete sud cucina): 2 cm thick x 6 cm high
          const bordinoThick = 0.02;
          const paretinaD = 0.15;
          const bordinoNordSpanZ = Math.max(0.1, D - paretinaD);
          const bordinoNordH = 0.03;
          const bordinoNord = new THREE.Mesh(
            new THREE.BoxGeometry(bordinoThick, bordinoNordH, bordinoNordSpanZ),
            kMarbleMat
          );
          bordinoNord.position.set(-W / 2 + bordinoThick / 2, H + bordinoNordH / 2, paretinaD / 2);
          bordinoNord.castShadow = !isSoftwareGl;
          bordinoNord.receiveShadow = true;
          kitchenSub.add(bordinoNord);
          registerKitchenHit(bordinoNord);

          const cucSudComp = cur.compositeWalls.find((c) => c.id === 'composite_cuc_sud');
          const splashThick =
            cucSudComp?.segments.find((s) => s.id === 'seg_cuc_sud_bordino')?.lengthM ?? 0.02;
          const bordinoSudSpanZ = Math.max(0.1, D - splashThick);
          const bordinoSudH = 0.06;
          const bordinoSud = new THREE.Mesh(
            new THREE.BoxGeometry(bordinoThick, bordinoSudH, bordinoSudSpanZ),
            kMarbleMat
          );
          bordinoSud.position.set(W / 2 - bordinoThick / 2, H + bordinoSudH / 2, splashThick / 2);
          bordinoSud.castShadow = !isSoftwareGl;
          bordinoSud.receiveShadow = true;
          kitchenSub.add(bordinoSud);
          registerKitchenHit(bordinoSud);

          // Open-frame Dark Walnut Peninsula on North-West Kitchen entrance, wrapping 26 cm north around the Salone east-south corner wall
          const penWidthX = kSnackFurn ? Math.max(0.3, kSnackFurn.widthM) : 0.91;
          const penDepth = kSnackFurn ? Math.max(0.25, kSnackFurn.depthM) : 1.405;
          const penProtrude = penDepth;
          const penHeight = kSnackFurn ? Math.max(0.55, floorY + kSnackFurn.heightM) : H - 0.02;
          const penTopT = 0.036;
          const penNorthOffset = Math.min(0.26, Math.max(0, penWidthX - 0.2));
          const penSouthWidth = Math.max(0.2, penWidthX - penNorthOffset);
          const saloneEstFace = cur.faces.find((f) => f.id === 'face_salone_est_sud');
          const saloneEastXWorld = saloneEstFace ? saloneEstFace.x1 : furn.cx - D / 2 - 0.24;
          const cucFrontEdgeXWorld = furn.cx - D / 2;
          const penEastCornerLen = Math.max(
            0,
            Math.min(penDepth - 0.05, cucFrontEdgeXWorld - saloneEastXWorld)
          );
          const penLxEastNorth = -W / 2;
          const penLxWestNorth = -W / 2 - penNorthOffset;
          const penLxSouth = -W / 2 + penSouthWidth;
          const penLzStart = D / 2;
          const penLzCorner = D / 2 + penEastCornerLen;
          const penLzEnd = D / 2 + penDepth;
          // Center of the full-width West (Salone) section — aligns sled leg, pendants, and stools
          const penCenterX = penLxWestNorth + penWidthX / 2;
          const penCenterZ = D / 2 + penDepth / 2;
          const penOuterEdgeZ = penLzEnd;

          // Extended matte white pantry cabinet under the walnut snack peninsula (stays within kitchen south width to avoid clipping the north corner wall)
          // with hinged white door facing South into the kitchen & bright white interior + inner shelf
          const penCabH = penHeight - floorY - penTopT;
          const penCabW = Math.max(0.24, penSouthWidth - 0.04);
          const penCabCenterX = penLxEastNorth + penSouthWidth / 2;
          const penCabDepth = Math.min(0.46, Math.max(0.24, penProtrude - 0.22));
          const penCabCenterZ = D / 2 + penCabDepth / 2;
          const penCabBodyD = penCabDepth;
          const penCabCenterY = floorY + penCabH / 2;

          const penCabBody = new THREE.Mesh(
            new THREE.BoxGeometry(penCabW - 0.022, penCabH, penCabBodyD),
            kWhiteMat
          );
          penCabBody.position.set(penCabCenterX - 0.011, penCabCenterY, penCabCenterZ);
          penCabBody.castShadow = !isSoftwareGl;
          penCabBody.receiveShadow = true;
          kitchenSub.add(penCabBody);
          registerKitchenHit(penCabBody, kSnackFurn ?? furn);

          const penInnerBackMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xd4d4d8 : 0xe5e7eb,
            roughness: 0.6,
            metalness: 0.02,
          });
          const penInnerShelfMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.42,
            metalness: 0.04,
          });
          const penDoorFaceX = penCabCenterX + penCabW / 2;
          const penRecess = new THREE.Mesh(
            new THREE.PlaneGeometry(penCabBodyD - 0.032, penCabH - 0.036),
            penInnerBackMat
          );
          penRecess.rotation.y = Math.PI / 2;
          penRecess.position.set(penDoorFaceX - 0.0212, penCabCenterY, penCabCenterZ);
          kitchenSub.add(penRecess);

          const penRecessTrim = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.PlaneGeometry(penCabBodyD - 0.034, penCabH - 0.038)),
            new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42 })
          );
          penRecessTrim.rotation.y = Math.PI / 2;
          penRecessTrim.position.set(penDoorFaceX - 0.0208, penCabCenterY, penCabCenterZ);
          kitchenSub.add(penRecessTrim);

          const penInnerShelf = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.012, penCabBodyD - 0.048),
            penInnerShelfMat
          );
          penInnerShelf.position.set(penDoorFaceX - 0.02, penCabCenterY, penCabCenterZ);
          kitchenSub.add(penInnerShelf);

          // Hinged white pantry door on South face (+X), hinge on East side (smaller Z) so it swings clear of stools
          const penDoorPivot = new THREE.Group();
          penDoorPivot.position.set(
            penDoorFaceX - 0.011,
            penCabCenterY,
            penCabCenterZ - penCabBodyD / 2
          );
          kitchenSub.add(penDoorPivot);
          peninsulaPantryDoorPivot = penDoorPivot;

          const penDoor = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, penCabH - 0.008, penCabBodyD - 0.006),
            kWhiteMat
          );
          penDoor.position.set(0, 0, penCabBodyD / 2);
          penDoor.castShadow = !isSoftwareGl;
          penDoor.receiveShadow = true;
          penDoorPivot.add(penDoor);
          penDoor.userData.toggleDoorKey = 'cucina_penisola_dispensa';
          registerKitchenHit(penDoor, kSnackFurn ?? furn);

          const initPenOpen = doorOpenByKeyRef.current['cucina_penisola_dispensa'] ?? false;
          penDoorPivot.rotation.y =
            (currentOpenRatios.get('cucina_penisola_dispensa') ?? (initPenOpen ? 1 : 0)) *
            (Math.PI * 0.45);

          // Seamless L-shaped dark walnut dining/snack peninsula slab hugging the Salone east-south corner
          const penShape = new THREE.Shape();
          if (penNorthOffset > 0.002 && penEastCornerLen > 0.002) {
            penShape.moveTo(penLxEastNorth, -penLzStart);
            penShape.lineTo(penLxEastNorth, -penLzCorner);
            penShape.lineTo(penLxWestNorth, -penLzCorner);
            penShape.lineTo(penLxWestNorth, -penLzEnd);
            penShape.lineTo(penLxSouth, -penLzEnd);
            penShape.lineTo(penLxSouth, -penLzStart);
            penShape.closePath();
          } else {
            penShape.moveTo(penLxWestNorth, -penLzStart);
            penShape.lineTo(penLxWestNorth, -penLzEnd);
            penShape.lineTo(penLxSouth, -penLzEnd);
            penShape.lineTo(penLxSouth, -penLzStart);
            penShape.closePath();
          }
          const penSlabGeo = new THREE.ExtrudeGeometry(penShape, {
            depth: penTopT,
            bevelEnabled: false,
          });
          const penSlab = new THREE.Mesh(penSlabGeo, kWalnutMat);
          penSlab.rotation.x = -Math.PI / 2;
          penSlab.position.set(0, penHeight - penTopT, 0);
          penSlab.castShadow = !isSoftwareGl;
          penSlab.receiveShadow = true;
          kitchenSub.add(penSlab);
          registerKitchenHit(penSlab, kSnackFurn ?? furn);

          // Open brushed-steel rectangular sled leg at West outer end of peninsula
          const legH = penHeight - floorY - penTopT;
          const sledZ = penOuterEdgeZ - 0.045;
          const sledSpread = penWidthX - 0.07;
          for (const sx of [-1, 1]) {
            const vLeg = new THREE.Mesh(
              new THREE.BoxGeometry(0.034, legH, 0.044),
              kSteelMat
            );
            vLeg.position.set(penCenterX + sx * (sledSpread / 2), floorY + legH / 2, sledZ);
            vLeg.castShadow = !isSoftwareGl;
            kitchenSub.add(vLeg);
            registerKitchenHit(vLeg, kSnackFurn ?? furn);
          }
          const sledTopBar = new THREE.Mesh(
            new THREE.BoxGeometry(sledSpread + 0.034, 0.032, 0.044),
            kSteelMat
          );
          sledTopBar.position.set(penCenterX, penHeight - penTopT - 0.016, sledZ);
          kitchenSub.add(sledTopBar);
          registerKitchenHit(sledTopBar, kSnackFurn ?? furn);
          const sledBotBar = new THREE.Mesh(
            new THREE.BoxGeometry(sledSpread + 0.034, 0.022, 0.044),
            kSteelMat
          );
          sledBotBar.position.set(penCenterX, floorY + 0.011, sledZ);
          kitchenSub.add(sledBotBar);
          registerKitchenHit(sledBotBar, kSnackFurn ?? furn);

          if (kSnackFurn) {
            const penHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const penHlEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(penSlabGeo),
              penHlMat
            );
            penHlEdges.rotation.x = -Math.PI / 2;
            penHlEdges.position.set(0, penHeight - penTopT, 0);
            kitchenSub.add(penHlEdges);

            const penGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const penGlow = new THREE.Mesh(new THREE.ShapeGeometry(penShape), penGlowMat);
            penGlow.rotation.x = -Math.PI / 2;
            penGlow.position.set(0, penHeight + 0.006, 0);
            penGlow.renderOrder = 4;
            kitchenSub.add(penGlow);

            furnitureVisuals.set(kSnackFurn.id, {
              highlightMats: [penHlMat],
              topGlowMats: [penGlowMat],
              furniture: kSnackFurn,
              labelWorldPos: toKitchenWorld(penCenterX, penHeight + 0.22, penCenterZ),
            });
          }

          // 2 Hanging Glass-Jar Brass Pendant Bulbs above the peninsula from the ceiling
          const ceilH = cur.config.ceilingHeightM;
          const pCordMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
          const pBrassMat = new THREE.MeshStandardMaterial({
            color: 0xc29b50,
            roughness: 0.28,
            metalness: 0.86,
          });
          const pGlassMat = new THREE.MeshStandardMaterial({
            color: 0xfef9c3,
            roughness: 0.1,
            metalness: 0.14,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          });
          const pBulbMat = new THREE.MeshStandardMaterial({
            color: 0xd6d3d1,
            emissive: 0x000000,
            emissiveIntensity: 0,
          });
          cucinaSnackBulbMat = pBulbMat;
          const pOff1 = D / 2 + penProtrude * 0.28;
          const pOff2 = D / 2 + penProtrude * 0.74;
          const pendY = 1.56;
          for (const pz of [pOff1, pOff2]) {
            const pCanopy = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14),
              pBrassMat
            );
            pCanopy.position.set(penCenterX, ceilH - 0.012, pz);
            kitchenSub.add(pCanopy);

            const cordLen = Math.max(0.2, ceilH - pendY - 0.14);
            const pCord = new THREE.Mesh(
              new THREE.CylinderGeometry(0.004, 0.004, cordLen, 8),
              pCordMat
            );
            pCord.position.set(penCenterX, ceilH - 0.02 - cordLen / 2, pz);
            kitchenSub.add(pCord);

            const pSocket = new THREE.Mesh(
              new THREE.CylinderGeometry(0.024, 0.028, 0.05, 14),
              pBrassMat
            );
            pSocket.position.set(penCenterX, pendY + 0.08, pz);
            kitchenSub.add(pSocket);

            const pJar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.056, 0.052, 0.14, 16),
              pGlassMat
            );
            pJar.position.set(penCenterX, pendY, pz);
            kitchenSub.add(pJar);

            const pGlow = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), pBulbMat);
            pGlow.position.set(penCenterX, pendY + 0.01, pz);
            kitchenSub.add(pGlow);
          }
          {
            const snackPt = new THREE.PointLight(0xffd27d, 0, 5.6, 1.4);
            snackPt.position.set(penCenterX, pendY - 0.05, (pOff1 + pOff2) / 2);
            kitchenSub.add(snackPt);
            cucinaSnackLight = snackPt;
          }

          // Hob + White Marble Alzatina + White Matte Pensile Cappa synced with composite_cuc_est
          const cucEstComp = cur.compositeWalls.find((c) => c.id === 'composite_cuc_est');
          const segLenEst = (id: string, fallback: number) =>
            cucEstComp?.segments.find((s) => s.id === id)?.lengthM ?? fallback;
          const hoodStartRel = cucEstComp
            ? segLenEst('seg_cuc_est_muro_n', 0) +
              segLenEst('seg_cuc_est_paretina', 0.7) +
              segLenEst('seg_cuc_est_spazio_cappa', 0)
            : 0.725;
          const hoodW = cucEstComp
            ? segLenEst('seg_cuc_est_cappa', kHoodFurn?.widthM ?? 0.88)
            : kHoodFurn
              ? Math.min(Math.max(0.4, kHoodFurn.widthM), Math.max(0.4, W - hoodStartRel - 0.8))
              : Math.min(0.88, Math.max(0.75, W * 0.25));
          const hoodCenterX = -W / 2 + hoodStartRel + hoodW / 2;
          const alzatinaH = 0.36; // 36 cm paretina antischizzi in gres porcellanato
          const hoodWallGapH = 0.31; // 31 cm parete color mattoncino tra antischizzi e pensile cappa
          const alzatina = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW, alzatinaH, splashThick),
            kMarbleMat
          );
          alzatina.position.set(hoodCenterX, H + alzatinaH / 2, -D / 2 + splashThick / 2);
          kitchenSub.add(alzatina);
          registerKitchenHit(alzatina);

          // South Pensile metrics needed so the 15 cm backsplash stops cleanly where the 36 cm south backsplash begins (zero z-fighting)
          const rightPensileW = cucEstComp
            ? segLenEst('seg_cuc_est_pensile_sud', kRpFurn?.widthM ?? 0.72)
            : kRpFurn
              ? Math.min(Math.max(0.35, kRpFurn.widthM), Math.max(0.35, W - hoodStartRel - hoodW - 0.5))
              : Math.min(0.72, Math.max(0.55, W * 0.2));
          const southGap = cucEstComp ? segLenEst('seg_cuc_est_muro_s', 0) : 0.03;
          const rpCenterX = W / 2 - southGap - rightPensileW / 2;
          const alzatinaSudStart = rpCenterX - rightPensileW / 2;

          // Low white marble backsplash continuing south under the window (15 cm high, leaving 1 cm brick wall below the window sill)
          const lowSplashStart = -W / 2 + hoodStartRel + hoodW;
          const lowSplashW = Math.max(0, alzatinaSudStart - lowSplashStart);
          const lowSplashH = 0.15;
          if (lowSplashW >= 0.005) {
            const lowSplash = new THREE.Mesh(
              new THREE.BoxGeometry(lowSplashW, lowSplashH, splashThick),
              kMarbleMat
            );
            lowSplash.position.set(
              lowSplashStart + lowSplashW / 2,
              H + lowSplashH / 2,
              -D / 2 + splashThick / 2
            );
            kitchenSub.add(lowSplash);
            registerKitchenHit(lowSplash);
          }

          // Matching 36 cm white porcelain backsplash under Pensile Sud extending all the way to the south wall (leaving 31 cm of brick-colored wall above)
          const alzatinaSudW = Math.max(0.05, W / 2 - alzatinaSudStart);
          const alzatinaSud = new THREE.Mesh(
            new THREE.BoxGeometry(alzatinaSudW, alzatinaH, splashThick),
            kMarbleMat
          );
          alzatinaSud.position.set(
            alzatinaSudStart + alzatinaSudW / 2,
            H + alzatinaH / 2,
            -D / 2 + splashThick / 2
          );
          kitchenSub.add(alzatinaSud);
          registerKitchenHit(alzatinaSud);

          // Wall outlet plate on marble alzatina (centered in upper part of 36 cm backsplash)
          const outlet = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.072, 0.008),
            kSocketMat
          );
          outlet.position.set(hoodCenterX + hoodW * 0.28, H + 0.24, -D / 2 + splashThick + 0.002);
          kitchenSub.add(outlet);

          // Matte white Veneta Cucine Pensile Cappa above 36cm backsplash + 31cm brick-colored wall (top flush at 2.155 m, push-pull upward flap)
          const hoodH = kHoodFurn ? Math.max(0.3, kHoodFurn.heightM) : 0.59;
          const hoodD = kHoodFurn ? Math.max(0.18, kHoodFurn.depthM) : 0.34;
          const hoodTopY = H + alzatinaH + hoodWallGapH + hoodH;
          const hoodY = H + alzatinaH + hoodWallGapH + hoodH / 2;
          const hoodDoorT = 0.02;
          const hoodBodyD = Math.max(0.12, hoodD - hoodDoorT);
          const hoodBody = buildPensileCappaInterior3D({
            width: hoodW,
            height: hoodH,
            bodyDepth: hoodBodyD,
            isDark: dark,
            isSoftwareGl,
            maxAnisotropy: maxAniso,
            outerMat: kWhiteMat,
          });
          hoodBody.position.set(hoodCenterX, hoodY, -D / 2 + hoodBodyD / 2);
          kitchenSub.add(hoodBody);

          const hoodBodyHit = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW, hoodH, hoodBodyD),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hoodBodyHit.position.copy(hoodBody.position);
          kitchenSub.add(hoodBodyHit);
          registerKitchenHit(hoodBodyHit, kHoodFurn ?? furn);

          const hoodDoorPivot = new THREE.Group();
          hoodDoorPivot.position.set(hoodCenterX, hoodTopY, -D / 2 + hoodD);
          kitchenSub.add(hoodDoorPivot);
          kitchenHoodDoorPivot = hoodDoorPivot;

          const hoodDoor = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.1, hoodW - 0.004), Math.max(0.1, hoodH - 0.004), hoodDoorT),
            kWhiteMat
          );
          hoodDoor.position.set(0, -hoodH / 2, -hoodDoorT / 2);
          hoodDoor.castShadow = !isSoftwareGl;
          hoodDoor.receiveShadow = true;
          hoodDoorPivot.add(hoodDoor);
          registerKitchenHit(hoodDoor, kHoodFurn ?? furn);

          const hoodDoorEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(
              new THREE.BoxGeometry(Math.max(0.1, hoodW - 0.004), Math.max(0.1, hoodH - 0.004), hoodDoorT)
            ),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.6,
            })
          );
          hoodDoorEdges.position.copy(hoodDoor.position);
          hoodDoorPivot.add(hoodDoorEdges);

          const hoodEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(hoodW, hoodH, hoodBodyD)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.55,
            })
          );
          hoodEdges.position.copy(hoodBody.position);
          kitchenSub.add(hoodEdges);
          registerKitchenModuleBox(
            kHoodFurn,
            hoodCenterX,
            hoodY,
            -D / 2 + hoodD / 2,
            hoodW,
            hoodH,
            hoodD,
            hoodTopY,
            0.22
          );

          // South Pensile + Window + Two-Bowl Sink & Mixer Tap (synced with composite_cuc_est)
          const winPreGap = cucEstComp ? segLenEst('seg_cuc_est_spazio_fin_n', 0) : 0.04;
          const winPostGap = cucEstComp ? segLenEst('seg_cuc_est_spazio_fin_s', 0) : 0.04;
          const winStartRel = hoodStartRel + hoodW + winPreGap;
          const winEndRel = W - southGap - rightPensileW - winPostGap;
          const maxWinW = Math.max(0.35, winEndRel - winStartRel);
          const winCenterX = -W / 2 + winStartRel + maxWinW / 2;

          // Second matte white Veneta Cucine Pensile Sud (aligned with Pensile Cappa: 36cm backsplash + 31cm brick-colored wall below, top flush at 2.155 m)
          const rpH = kRpFurn ? Math.max(0.3, kRpFurn.heightM) : 0.59;
          const rpD = kRpFurn ? Math.max(0.18, kRpFurn.depthM) : 0.34;
          const rpTopY = hoodTopY; // 2.155 m aligned with Pensile Cappa & columns
          const rpDoorT = 0.02;
          const rpBodyD = Math.max(0.12, rpD - rpDoorT);
          const rpBody = buildPensileSudInterior3D({
            width: rightPensileW,
            height: rpH,
            bodyDepth: rpBodyD,
            isDark: dark,
            isSoftwareGl,
            outerMat: kWhiteMat,
          });
          rpBody.position.set(rpCenterX, rpTopY - rpH / 2, -D / 2 + rpBodyD / 2);
          kitchenSub.add(rpBody);

          const rpBodyHit = new THREE.Mesh(
            new THREE.BoxGeometry(rightPensileW, rpH, rpBodyD),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          rpBodyHit.position.copy(rpBody.position);
          kitchenSub.add(rpBodyHit);
          registerKitchenHit(rpBodyHit, kRpFurn ?? furn);

          // Matte-white vertical filler column closing the southGap space between Pensile Sud and the south wall
          if (southGap >= 0.005) {
            const rpSouthColGeo = new THREE.BoxGeometry(southGap, rpH, rpD);
            const rpSouthCol = new THREE.Mesh(rpSouthColGeo, kWhiteMat);
            rpSouthCol.position.set(W / 2 - southGap / 2, rpTopY - rpH / 2, -D / 2 + rpD / 2);
            rpSouthCol.castShadow = !isSoftwareGl;
            rpSouthCol.receiveShadow = true;
            kitchenSub.add(rpSouthCol);
            rpSouthCol.layers.enable(1);
            rpSouthCol.userData.selection = {
              kind: 'furniture',
              furniture: furn,
              ...(cucEstComp
                ? {
                    compositeGroupId: cucEstComp.id,
                    compositeSegmentId: 'seg_cuc_est_muro_s',
                  }
                : {}),
            } satisfies MappaSelection;
            clickableTargets.push(rpSouthCol);

            const rpSouthColEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(rpSouthColGeo),
              new THREE.LineBasicMaterial({
                color: dark ? 0x52525b : 0x94a3b8,
                transparent: true,
                opacity: 0.45,
              })
            );
            rpSouthColEdges.position.copy(rpSouthCol.position);
            kitchenSub.add(rpSouthColEdges);
          }

          const rpDoorPivot = new THREE.Group();
          rpDoorPivot.position.set(rpCenterX, rpTopY, -D / 2 + rpD);
          kitchenSub.add(rpDoorPivot);
          kitchenPensileSudDoorPivot = rpDoorPivot;

          const rpDoor = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.1, rightPensileW - 0.004), Math.max(0.1, rpH - 0.004), rpDoorT),
            kWhiteMat
          );
          rpDoor.position.set(0, -rpH / 2, -rpDoorT / 2);
          rpDoor.castShadow = !isSoftwareGl;
          rpDoor.receiveShadow = true;
          rpDoorPivot.add(rpDoor);
          registerKitchenHit(rpDoor, kRpFurn ?? furn);

          const rpDoorEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(
              new THREE.BoxGeometry(Math.max(0.1, rightPensileW - 0.004), Math.max(0.1, rpH - 0.004), rpDoorT)
            ),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.6,
            })
          );
          rpDoorEdges.position.copy(rpDoor.position);
          rpDoorPivot.add(rpDoorEdges);

          const rpEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(rightPensileW, rpH, rpBodyD)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.55,
            })
          );
          rpEdges.position.copy(rpBody.position);
          kitchenSub.add(rpEdges);
          registerKitchenModuleBox(
            kRpFurn,
            rpCenterX,
            rpTopY - rpH / 2,
            -D / 2 + rpD / 2,
            rightPensileW,
            rpH,
            rpD,
            rpTopY,
            0.22
          );

          // Countertop mini-oven (fornetto) under Pensile Sud near South corner (matching photos)
          const miniOvenW = kFornettoFurn?.widthM ?? 0.42;
          const miniOvenD = kFornettoFurn?.depthM ?? 0.30;
          const miniOvenH = kFornettoFurn?.heightM ?? 0.24;
          const miniOvenX = W / 2 - 0.05 - miniOvenW / 2;
          const miniOvenZ = -D / 2 + 0.03 + miniOvenD / 2;
          const miniOven = new THREE.Mesh(
            new THREE.BoxGeometry(miniOvenW, miniOvenH, miniOvenD),
            kGlassBlackMat
          );
          miniOven.position.set(miniOvenX, H + miniOvenH / 2, miniOvenZ);
          miniOven.castShadow = !isSoftwareGl;
          kitchenSub.add(miniOven);
          registerKitchenHit(miniOven, kFornettoFurn ?? furn);
          const miniOvenHandle = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.12, miniOvenW * 0.76), 0.012, 0.016),
            kSteelMat
          );
          miniOvenHandle.position.set(miniOvenX, H + miniOvenH * 0.79, miniOvenZ + miniOvenD / 2 + 0.005);
          kitchenSub.add(miniOvenHandle);
          registerKitchenHit(miniOvenHandle, kFornettoFurn ?? furn);
          registerKitchenModuleBox(
            kFornettoFurn,
            miniOvenX,
            H + miniOvenH / 2,
            miniOvenZ,
            miniOvenW,
            miniOvenH,
            miniOvenD,
            H + miniOvenH,
            0.2
          );

          // Kitchen window frame, sill, sashes, and handle are rendered structurally on modelRoot above.

          // Taupe TWO-BOWL sink (2 vasche incassate) + tall brushed steel L-tap centered under the window
          const sinkX = winCenterX - 0.02;
          const sinkW = kSinkFurn ? Math.max(0.5, kSinkFurn.widthM) : 0.82;
          const sinkD = kSinkFurn ? Math.max(0.32, Math.min(D - 0.08, kSinkFurn.depthM)) : 0.46;
          const sinkH = kSinkFurn ? Math.max(0.08, kSinkFurn.heightM) : 0.18;
          const sinkZ = 0.01;
          const kBasinInnerMat = new THREE.MeshStandardMaterial({
            color: 0x6f6961,
            roughness: 0.56,
            metalness: 0.06,
          });
          const sinkOuter = new THREE.Mesh(
            new THREE.BoxGeometry(sinkW, 0.014, sinkD),
            kSinkTaupeMat
          );
          sinkOuter.position.set(sinkX, H + 0.003, sinkZ);
          kitchenSub.add(sinkOuter);
          registerKitchenHit(sinkOuter, kSinkFurn ?? furn);

          const dividerW = 0.032;
          const sideRim = 0.028;
          const bowlW = Math.max(0.16, (sinkW - sideRim * 2 - dividerW) / 2);
          const bowlD = Math.max(0.18, sinkD - 0.09);
          for (const side of [-1, 1] as const) {
            const bx = sinkX + side * (dividerW / 2 + bowlW / 2);
            const basin = new THREE.Mesh(
              new THREE.BoxGeometry(bowlW, 0.018, bowlD),
              kBasinInnerMat
            );
            basin.position.set(bx, H + 0.006, sinkZ + 0.015);
            kitchenSub.add(basin);
            registerKitchenHit(basin, kSinkFurn ?? furn);

            const drain = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, 0.006, 16),
              kSteelMat
            );
            drain.position.set(bx, H + 0.016, sinkZ + 0.015);
            kitchenSub.add(drain);
            registerKitchenHit(drain, kSinkFurn ?? furn);
          }

          const sinkDivider = new THREE.Mesh(
            new THREE.BoxGeometry(dividerW, 0.022, bowlD + 0.006),
            kSinkTaupeMat
          );
          sinkDivider.position.set(sinkX, H + 0.007, sinkZ + 0.015);
          kitchenSub.add(sinkDivider);
          registerKitchenHit(sinkDivider, kSinkFurn ?? furn);

          const tapPost = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.022, 0.28, 12),
            kSteelMat
          );
          tapPost.position.set(sinkX, H + 0.14, -D / 2 + 0.12);
          kitchenSub.add(tapPost);
          registerKitchenHit(tapPost, kSinkFurn ?? furn);
          const tapSpout = new THREE.Mesh(
            new THREE.CylinderGeometry(0.011, 0.011, 0.18, 10),
            kSteelMat
          );
          tapSpout.rotation.x = Math.PI / 2;
          tapSpout.position.set(sinkX, H + 0.26, -D / 2 + 0.19);
          kitchenSub.add(tapSpout);
          registerKitchenHit(tapSpout, kSinkFurn ?? furn);

          registerKitchenModuleBox(
            kSinkFurn,
            sinkX,
            H - sinkH / 2 + 0.015,
            sinkZ,
            sinkW,
            sinkH,
            sinkD,
            H + 0.018,
            0.34
          );

          buildKitchenEastDecor3D({
            kitchenSub,
            W,
            D,
            H,
            hoodCenterX,
            hoodW,
            hoodD,
            hoodTopY,
            rpCenterX,
            rightPensileW,
            rpD,
            rpTopY,
            sinkX,
            sinkW,
            splashThick,
            maxAnisotropy: maxAniso,
            isSoftwareGl,
            ovenW: miniOvenW,
            ovenD: miniOvenD,
            ovenH: miniOvenH,
            ovenX: miniOvenX,
            ovenZ: miniOvenZ,
            sinkTowelTarget: sinkTopDrawerSlideForTowel,
          });
        } else if (furn.kind === 'induction_hob') {
          // Black Ceramic Glass Induction Cooktop mounted flush on marble top (cx, cz, baseY = 0.895)
          const hobMat = new THREE.MeshStandardMaterial({
            color: 0x09090b,
            roughness: 0.12,
            metalness: 0.28,
          });
          const hobZoneMat = new THREE.MeshStandardMaterial({
            color: 0x52525b,
            roughness: 0.45,
          });
          const hobPlate = new THREE.Mesh(
            new THREE.BoxGeometry(furn.spanX, 0.008, furn.spanZ),
            hobMat
          );
          hobPlate.position.set(0, 0.004, 0);
          furnGroup.add(hobPlate);

          for (const [zx, zz, r] of [
            [-0.11, -0.15, 0.085],
            [0.11, -0.15, 0.07],
            [-0.11, 0.14, 0.075],
            [0.11, 0.14, 0.09],
          ]) {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(r - 0.006, r, 24),
              hobZoneMat
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(zx, 0.009, zz);
            furnGroup.add(ring);
          }

          useCustomSelectionParts = true;
          const hobProxyGeo = new THREE.BoxGeometry(furn.spanX + 0.02, 0.028, furn.spanZ + 0.02);
          const hobProxy = new THREE.Mesh(
            hobProxyGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hobProxy.position.set(0, 0.012, 0);
          hobProxy.layers.enable(1);
          hobProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(hobProxy);
          clickableTargets.push(hobProxy);

          const hobHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const hobHl = new THREE.LineSegments(new THREE.EdgesGeometry(hobProxyGeo), hobHlMat);
          hobHl.position.copy(hobProxy.position);
          furnGroup.add(hobHl);
          customHighlightMats.push(hobHlMat);

          const hobGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const hobGlow = new THREE.Mesh(
            new THREE.PlaneGeometry(furn.spanX, furn.spanZ),
            hobGlowMat
          );
          hobGlow.rotation.x = -Math.PI / 2;
          hobGlow.position.set(0, 0.015, 0);
          hobGlow.renderOrder = 4;
          furnGroup.add(hobGlow);
          customTopGlowMats.push(hobGlowMat);
        } else if (furn.kind === 'barstools') {
          // 2 Burgundy/Red Velvet Barstools placed on opposite sides of the walnut peninsula (North/Salone & South/Cucina)
          const floorY = 0.016;
          const stoolSeatY = 0.64;
          const stoolVelvetMat = new THREE.MeshStandardMaterial({
            color: 0x881337,
            roughness: 0.82,
            metalness: 0.04,
          });
          const stoolLegMat = new THREE.MeshStandardMaterial({
            color: 0x881337,
            roughness: 0.38,
            metalness: 0.45,
          });
          const stoolFootFrameMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.26,
            metalness: 0.85,
          });
          useCustomSelectionParts = true;

          const snackRef = cur.furniture.find((f) => f.id === 'furn_cuc_piano_snack');
          const stoolOffsetZ = snackRef ? Math.max(0.34, snackRef.widthM / 2 + 0.04) : 0.495;
          for (const sz of [-stoolOffsetZ, stoolOffsetZ] as const) {
            const backSign = sz < 0 ? -1 : 1;
            const seat = new THREE.Mesh(
              new THREE.BoxGeometry(0.36, 0.065, 0.36),
              stoolVelvetMat
            );
            seat.position.set(0, stoolSeatY, sz);
            seat.castShadow = !isSoftwareGl;
            furnGroup.add(seat);

            const backRest = new THREE.Mesh(
              new THREE.BoxGeometry(0.34, 0.22, 0.055),
              stoolVelvetMat
            );
            backRest.position.set(0, stoolSeatY + 0.125, sz + backSign * 0.155);
            backRest.castShadow = !isSoftwareGl;
            furnGroup.add(backRest);

            for (const lx of [-0.14, 0.14]) {
              for (const lz of [-0.14, 0.14]) {
                const sLeg = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.011, 0.009, stoolSeatY - floorY - 0.03, 8),
                  stoolLegMat
                );
                sLeg.position.set(
                  lx,
                  floorY + (stoolSeatY - floorY - 0.03) / 2,
                  sz + lz
                );
                sLeg.castShadow = !isSoftwareGl;
                furnGroup.add(sLeg);
              }
            }
            const footY = floorY + 0.22;
            const barSpan = 0.28;
            const barT = 0.014;
            for (const side of [-0.14, 0.14]) {
              const barX = new THREE.Mesh(
                new THREE.BoxGeometry(barSpan + barT, barT, barT),
                stoolFootFrameMat
              );
              barX.position.set(0, footY, sz + side);
              furnGroup.add(barX);

              const barZ = new THREE.Mesh(
                new THREE.BoxGeometry(barT, barT, barSpan + barT),
                stoolFootFrameMat
              );
              barZ.position.set(side, footY, sz);
              furnGroup.add(barZ);
            }

            // Hit proxies kept below peninsula top slab overhang so peninsula remains directly clickable
            const seatProxy = new THREE.Mesh(
              new THREE.BoxGeometry(0.38, 0.81, 0.38),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            seatProxy.position.set(0, 0.42, sz);
            seatProxy.layers.enable(1);
            seatProxy.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            furnGroup.add(seatProxy);
            clickableTargets.push(seatProxy);

            const backProxy = new THREE.Mesh(
              new THREE.BoxGeometry(0.36, 0.24, 0.09),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            backProxy.position.set(0, stoolSeatY + 0.125, sz + backSign * 0.155);
            backProxy.layers.enable(1);
            backProxy.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            furnGroup.add(backProxy);
            clickableTargets.push(backProxy);

            const stoolHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const stoolHl = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(0.38, 0.86, 0.38)),
              stoolHlMat
            );
            stoolHl.position.set(0, 0.44, sz);
            furnGroup.add(stoolHl);
            customHighlightMats.push(stoolHlMat);

            const stoolGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const stoolGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), stoolGlowMat);
            stoolGlow.rotation.x = -Math.PI / 2;
            stoolGlow.position.set(0, stoolSeatY + 0.036, sz);
            stoolGlow.renderOrder = 4;
            furnGroup.add(stoolGlow);
            customTopGlowMats.push(stoolGlowMat);
          }
        } else if (furn.kind === 'kitchen_microwave') {
          // Built-in Microwave above Oven in central West kitchen column (baseY = 1.121, H = 0.38)
          const colSub = new THREE.Group();
          colSub.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(colSub);

          const W = furn.widthM;
          const D = furn.depthM;
          const microH = furn.heightM;
          const colGlassMat = new THREE.MeshStandardMaterial({
            color: 0x0b0c0f,
            roughness: 0.14,
            metalness: 0.28,
          });
          const colSteelMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.26,
            metalness: 0.84,
          });

          const microCavityMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x52525b : 0xa1a1aa,
            roughness: 0.34,
            metalness: 0.55,
          });
          const microTurntableMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.18,
            metalness: 0.15,
            transparent: true,
            opacity: 0.85,
          });

          const microFrame = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.02, microH, 0.024),
            colSteelMat
          );
          microFrame.position.set(0, microH / 2, D / 2 - 0.008);
          colSub.add(microFrame);

          // Interior recess revealed when microwave glass door swings open
          const microRecessW = W - 0.12;
          const microRecessH = microH - 0.065;
          const microRecess = new THREE.Mesh(
            new THREE.PlaneGeometry(microRecessW, microRecessH),
            microCavityMat
          );
          microRecess.position.set(-0.025, microH / 2, D / 2 + 0.005);
          colSub.add(microRecess);

          const microPlateHint = new THREE.Mesh(
            new THREE.BoxGeometry(microRecessW * 0.58, 0.012, 0.014),
            microTurntableMat
          );
          microPlateHint.position.set(-0.025, microH / 2 - microRecessH / 2 + 0.022, D / 2 + 0.006);
          colSub.add(microPlateHint);

          // Side-hinged microwave glass door (hinge on left / South edge)
          const microDoorW = W - 0.11;
          const microDoorH = microH - 0.05;
          const microPivot = new THREE.Group();
          microPivot.position.set(-0.025 - microDoorW / 2, microH / 2, D / 2 - 0.004);
          colSub.add(microPivot);
          microwaveDoorPivot = microPivot;

          const microGlass = new THREE.Mesh(
            new THREE.BoxGeometry(microDoorW, microDoorH, 0.026),
            colGlassMat
          );
          microGlass.position.set(microDoorW / 2, 0, 0);
          microPivot.add(microGlass);

          const initMicroOpen = doorOpenByKeyRef.current['cucina_microonde_anta'] ?? false;
          const initMicroRatio =
            currentOpenRatios.get('cucina_microonde_anta') ?? (initMicroOpen ? 1 : 0);
          microPivot.rotation.y = -initMicroRatio * (Math.PI * 0.55);

          useCustomSelectionParts = true;
          const microProxyGeo = new THREE.BoxGeometry(W + 0.015, microH + 0.01, D + 0.03);
          const microProxy = new THREE.Mesh(
            microProxyGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          microProxy.position.set(0, microH / 2, 0.01);
          microProxy.layers.enable(1);
          microProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          colSub.add(microProxy);
          clickableTargets.push(microProxy);

          const microHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const microHl = new THREE.LineSegments(new THREE.EdgesGeometry(microProxyGeo), microHlMat);
          microHl.position.copy(microProxy.position);
          colSub.add(microHl);
          customHighlightMats.push(microHlMat);

          const microGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const microGlow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02), microGlowMat);
          microGlow.rotation.x = -Math.PI / 2;
          microGlow.position.set(0, microH + 0.006, 0);
          microGlow.renderOrder = 4;
          colSub.add(microGlow);
          customTopGlowMats.push(microGlowMat);
        } else if (
          furn.kind === 'kitchen_fridge' ||
          furn.kind === 'kitchen_oven' ||
          furn.kind === 'kitchen_pantry'
        ) {
          // West-wall Veneta Cucine Tall Columns (+Z local faces East into kitchen when rotation.y = +PI/2; +X local points North)
          const colSub = new THREE.Group();
          colSub.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(colSub);

          const W = furn.widthM;
          const D = furn.depthM; // 0.635 m
          const baseOffY = furn.kind === 'kitchen_oven' ? furn.baseY ?? 0.519 : 0;
          const H = furn.kind === 'kitchen_oven' ? 2.155 : furn.heightM;
          const floorY = 0.016;
          const plinthH = 0.123;
          const colDoorH = H - floorY - plinthH;

          const colWhiteMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xf1f5f9 : 0xfafaf9,
            roughness: 0.36,
            metalness: 0.03,
          });
          const colGolaMat = new THREE.MeshStandardMaterial({
            color: 0x27272a,
            roughness: 0.46,
            metalness: 0.32,
          });
          const colMetalGolaMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x71717a : 0x8e959e,
            roughness: 0.28,
            metalness: 0.78,
          });
          const metalGolaEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x3f3f46 : 0x64748b,
            transparent: true,
            opacity: 0.55,
          });
          const colGlassMat = new THREE.MeshStandardMaterial({
            color: 0x0b0c0f,
            roughness: 0.14,
            metalness: 0.28,
          });
          const colSteelMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.26,
            metalness: 0.84,
          });

          const cucOvestComp = cur.compositeWalls.find((c) => c.id === 'composite_cuc_ovest');
          const frigoCorniceS =
            furn.kind === 'kitchen_fridge'
              ? (cucOvestComp?.segments.find((s) => s.id === 'seg_cuc_ovest_cornice_s')?.lengthM ?? 0.2)
              : 0;
          const ovenGola1W =
            furn.kind === 'kitchen_oven'
              ? (cucOvestComp?.segments.find((s) => s.id === 'seg_cuc_ovest_gola_1')?.lengthM ?? 0.035)
              : 0;
          const ovenGola2W =
            furn.kind === 'kitchen_oven'
              ? (cucOvestComp?.segments.find((s) => s.id === 'seg_cuc_ovest_gola_2')?.lengthM ?? 0.035)
              : 0;
          const totalSpanW =
            furn.kind === 'kitchen_fridge'
              ? W + frigoCorniceS
              : furn.kind === 'kitchen_oven'
                ? W + ovenGola1W + ovenGola2W
                : W;
          const totalSpanCenterX =
            furn.kind === 'kitchen_fridge'
              ? -frigoCorniceS / 2
              : furn.kind === 'kitchen_oven'
                ? (ovenGola2W - ovenGola1W) / 2
                : 0;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(totalSpanW + 0.12, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(totalSpanCenterX, floorY + 0.002 - baseOffY, 0.02);
          colSub.add(shadowPlane);

          // Single continuous brushed metal toe-kick plinth ("tacco metallo", 12.3 cm) spanning cornice + frigo + gola1 + forno + gola2 + dispensa
          if (furn.kind === 'kitchen_fridge') {
            const readColSeg = (segId: string, fallback: number) =>
              cucOvestComp?.segments.find((s) => s.id === segId)?.lengthM ?? fallback;
            const pantryFurnW = cur.furniture.find((f) => f.id === 'furn_cuc_dispensa')?.widthM ?? 0.75;
            const ovenFurnW = cur.furniture.find((f) => f.id === 'furn_cuc_forno')?.widthM ?? 0.59;
            const fullColPlinthW =
              frigoCorniceS +
              W +
              readColSeg('seg_cuc_ovest_gola_1', 0.035) +
              readColSeg('seg_cuc_ovest_forno', ovenFurnW) +
              readColSeg('seg_cuc_ovest_gola_2', 0.035) +
              readColSeg('seg_cuc_ovest_dispensa', pantryFurnW);
            const plinthStartX = -W / 2 - frigoCorniceS;
            const colPlinth = new THREE.Mesh(
              new THREE.BoxGeometry(fullColPlinthW, plinthH, D - 0.05),
              colMetalGolaMat
            );
            colPlinth.position.set(
              plinthStartX + fullColPlinthW / 2,
              floorY + plinthH / 2 - baseOffY,
              -0.02
            );
            colSub.add(colPlinth);
          }

          // 20 cm South matte-white filler/cornice panel flush against the fridge column (local -X = South)
          if (furn.kind === 'kitchen_fridge' && frigoCorniceS >= 0.0005) {
            const cornicePanel = new THREE.Mesh(
              new THREE.BoxGeometry(frigoCorniceS, colDoorH, D - 0.008),
              colWhiteMat
            );
            cornicePanel.position.set(
              -W / 2 - frigoCorniceS / 2,
              floorY + plinthH + colDoorH / 2 - baseOffY,
              0
            );
            cornicePanel.castShadow = !isSoftwareGl;
            cornicePanel.receiveShadow = true;
            if (cucOvestComp) {
              cornicePanel.layers.enable(1);
              cornicePanel.userData.selection = {
                kind: 'furniture',
                furniture: furn,
                compositeGroupId: cucOvestComp.id,
                compositeSegmentId: 'seg_cuc_ovest_cornice_s',
              } satisfies MappaSelection;
              clickableTargets.push(cornicePanel);
            }
            colSub.add(cornicePanel);
          }

          // Main carcase body (skip solid box for fridge, pantry & oven column so interiors show cleanly inside)
          if (
            furn.kind !== 'kitchen_fridge' &&
            furn.kind !== 'kitchen_pantry' &&
            furn.kind !== 'kitchen_oven'
          ) {
            const colBody = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.004, colDoorH, D - 0.022),
              colWhiteMat
            );
            colBody.position.set(0, floorY + plinthH + colDoorH / 2 - baseOffY, -0.011);
            colBody.castShadow = !isSoftwareGl;
            colBody.receiveShadow = true;
            colSub.add(colBody);
          }

          if (furn.kind === 'kitchen_oven') {
            // Appliance bay width W (59 cm default) flanked by dynamic-width metallic grey gole:
            // gola1W on South (-X, between fridge and oven) & gola2W on North (+X, between oven and pantry)
            const bayW = W;

            const golaStrips: Array<{ mesh: THREE.Mesh; segId: string }> = [];
            const golaDefs: Array<{ gw: number; gx: number; segId: string }> = [
              { gw: ovenGola1W, gx: -W / 2 - ovenGola1W / 2, segId: 'seg_cuc_ovest_gola_1' },
              { gw: ovenGola2W, gx: W / 2 + ovenGola2W / 2, segId: 'seg_cuc_ovest_gola_2' },
            ];
            for (const { gw, gx, segId } of golaDefs) {
              if (gw < 0.0005) continue;
              const golaStrip = new THREE.Mesh(
                new THREE.BoxGeometry(gw, colDoorH, D - 0.012),
                colMetalGolaMat
              );
              golaStrip.position.set(gx, floorY + plinthH + colDoorH / 2 - baseOffY, -0.002);
              golaStrip.castShadow = !isSoftwareGl;
              golaStrip.receiveShadow = true;
              colSub.add(golaStrip);
              golaStrips.push({ mesh: golaStrip, segId });

              const golaEdges = new THREE.LineSegments(
                new THREE.EdgesGeometry(new THREE.BoxGeometry(gw, colDoorH, D - 0.012)),
                metalGolaEdgeMat
              );
              golaEdges.position.copy(golaStrip.position);
              colSub.add(golaEdges);
            }

            // Built-in Oven in 59cm bay:
            // - Lower drawer (furn_cuc_forno_cassettone): 36 cm sliding drawer, clickable & measurable
            // - Horizontal metal gola (2 cm) separating lower drawer from oven
            // - Oven (furn_cuc_forno): strictly covers 0.519 .. 1.109
            // - Upper cupboard above microwave (furn_cuc_forno_dispensa): hinged door, clickable & measurable
            const ovenDrawerFurn = cur.furniture.find((f) => f.id === 'furn_cuc_forno_cassettone');
            const ovenUpperFurn = cur.furniture.find((f) => f.id === 'furn_cuc_forno_dispensa');

            const lowerDoorH = 0.36;
            const ovenBottomGolaH = 0.02;
            const lowerCenterY = floorY + plinthH + lowerDoorH / 2 - baseOffY;
            const whiteCavityMat = new THREE.MeshStandardMaterial({
              color: dark ? 0xd4d4d8 : 0xe5e7eb,
              roughness: 0.62,
              metalness: 0.02,
            });
            const whiteShelfMat = new THREE.MeshStandardMaterial({
              color: 0xf8fafc,
              roughness: 0.45,
              metalness: 0.04,
            });
            const whiteTrimMat = new THREE.LineBasicMaterial({
              color: 0x94a3b8,
              transparent: true,
              opacity: 0.42,
            });
            const ovenCavityMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x18181b : 0x27272a,
              roughness: 0.72,
              metalness: 0.18,
            });
            const drawerSideMat = new THREE.MeshStandardMaterial({
              color: 0xf1f5f9,
              roughness: 0.4,
              metalness: 0.08,
            });

            // Hollow outer carcass shell for oven column (keeps oven/microwave recessed & lets upper cupboard + lower baking drawer open deeply)
            const ovFrontZ = D / 2 - 0.022;
            const ovBackZ = -D / 2;
            const ovCarcDepth = ovFrontZ - ovBackZ;
            const ovWallT = 0.024;
            const ovBaseY = floorY + plinthH - baseOffY;
            const ovMidZ = (ovBackZ + ovFrontZ) / 2;
            for (const [cw, ch, cd, cx, cy, cz] of [
              [ovWallT, colDoorH, ovCarcDepth, -W / 2 + ovWallT / 2, ovBaseY + colDoorH / 2, ovMidZ],
              [ovWallT, colDoorH, ovCarcDepth, W / 2 - ovWallT / 2, ovBaseY + colDoorH / 2, ovMidZ],
              [W - 0.004, colDoorH, 0.02, 0, ovBaseY + colDoorH / 2, ovBackZ + 0.01],
              [W - 0.004, ovWallT, ovCarcDepth, 0, ovBaseY + colDoorH - ovWallT / 2, ovMidZ],
              [W - 0.004, ovWallT, ovCarcDepth, 0, ovBaseY + ovWallT / 2, ovMidZ],
              // Shelf divider right above lower drawer (behind the 2 cm metal gola under oven)
              [bayW, 0.018, ovCarcDepth, 0, ovBaseY + lowerDoorH + ovenBottomGolaH / 2, ovMidZ],
              // Shelf divider above microwave (floor of upper cupboard)
              [bayW, 0.018, ovCarcDepth, 0, floorY + plinthH + lowerDoorH + ovenBottomGolaH + furn.heightM + 0.012 + 0.38 - baseOffY, ovMidZ],
            ] as const) {
              const shellPart = new THREE.Mesh(
                new THREE.BoxGeometry(cw, ch, cd),
                colWhiteMat
              );
              shellPart.position.set(cx, cy, cz);
              shellPart.castShadow = !isSoftwareGl;
              shellPart.receiveShadow = true;
              colSub.add(shellPart);
            }

            // White backliner inside lower drawer bay (visible when drawer slides out)
            const lowerRecess = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.02, lowerDoorH - 0.02, 0.016),
              whiteCavityMat
            );
            lowerRecess.position.set(0, lowerCenterY, ovBackZ + 0.028);
            colSub.add(lowerRecess);

            const drawerSlide = new THREE.Group();
            colSub.add(drawerSlide);
            ovenDrawerSlideGroup = drawerSlide;

            const lowerDoor = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.004, lowerDoorH, 0.022),
              colWhiteMat
            );
            lowerDoor.position.set(0, lowerCenterY, D / 2 - 0.011);
            lowerDoor.castShadow = !isSoftwareGl;
            drawerSlide.add(lowerDoor);

            // White drawer side, back & bottom panels + baking dishes & containers inside
            const drawerDepth = 0.42;
            const drawerBoxH = Math.min(0.24, lowerDoorH - 0.14);
            const drawerBottomY = floorY + plinthH + 0.04 - baseOffY;
            const drawerBottom = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.056, 0.016, drawerDepth),
              whiteShelfMat
            );
            drawerBottom.position.set(0, drawerBottomY, D / 2 - 0.022 - drawerDepth / 2);
            drawerSlide.add(drawerBottom);
            const drawerBack = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.056, drawerBoxH, 0.014),
              drawerSideMat
            );
            drawerBack.position.set(0, drawerBottomY + drawerBoxH / 2, D / 2 - 0.022 - drawerDepth + 0.007);
            drawerSlide.add(drawerBack);
            for (const sx of [-1, 1] as const) {
              const drawerSide = new THREE.Mesh(
                new THREE.BoxGeometry(0.014, drawerBoxH, drawerDepth),
                drawerSideMat
              );
              drawerSide.position.set(
                sx * (bayW / 2 - 0.035),
                drawerBottomY + drawerBoxH / 2,
                D / 2 - 0.022 - drawerDepth / 2
              );
              drawerSlide.add(drawerSide);
            }
            drawerSlide.add(
              buildOvenDrawerBakingContents({ bayW, drawerBottomY, D })
            );

            // Initial drawer slide offset from current open state
            const initDrawerOpen = doorOpenByKeyRef.current['cucina_forno_cassettone'] ?? false;
            const initDrawerRatio =
              currentOpenRatios.get('cucina_forno_cassettone') ?? (initDrawerOpen ? 1 : 0);
            drawerSlide.position.z = initDrawerRatio * 0.36;

            const revealY = floorY + plinthH + lowerDoorH;
            const ovenBottomY = revealY + ovenBottomGolaH;

            // Horizontal 2 cm brushed metal gola strip separating lower drawer from oven
            const ovenBottomGolaGeo = new THREE.BoxGeometry(bayW, ovenBottomGolaH, 0.022);
            const ovenBottomGola = new THREE.Mesh(ovenBottomGolaGeo, colMetalGolaMat);
            ovenBottomGola.position.set(0, revealY + ovenBottomGolaH / 2 - baseOffY, D / 2 - 0.011);
            ovenBottomGola.castShadow = !isSoftwareGl;
            ovenBottomGola.receiveShadow = true;
            colSub.add(ovenBottomGola);
            const ovenBottomGolaEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(ovenBottomGolaGeo),
              metalGolaEdgeMat
            );
            ovenBottomGolaEdges.position.copy(ovenBottomGola.position);
            colSub.add(ovenBottomGolaEdges);

            const ovenH = furn.heightM;
            const ovenDoorH = ovenH - 0.11;

            // Dark enameled oven cavity + rack shelf revealed when door drops down
            const ovenRecess = new THREE.Mesh(
              new THREE.PlaneGeometry(bayW - 0.03, ovenDoorH - 0.02),
              ovenCavityMat
            );
            ovenRecess.position.set(0, ovenBottomY + ovenDoorH / 2 - baseOffY, D / 2 - 0.021);
            colSub.add(ovenRecess);

            for (const rackFrac of [0.35, 0.68]) {
              const ovenRack = new THREE.Mesh(
                new THREE.BoxGeometry(bayW - 0.06, 0.008, 0.012),
                colSteelMat
              );
              ovenRack.position.set(
                0,
                ovenBottomY + ovenDoorH * rackFrac - baseOffY,
                D / 2 - 0.0195
              );
              colSub.add(ovenRack);
            }

            // Fixed top stainless control panel
            const ovenSteelBar = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.01, 0.105, 0.026),
              colSteelMat
            );
            ovenSteelBar.position.set(0, ovenBottomY + ovenH - 0.0525 - baseOffY, D / 2 - 0.006);
            colSub.add(ovenSteelBar);

            // Bottom-hinged drop-down glass oven door + handle
            const ovPivot = new THREE.Group();
            ovPivot.position.set(0, ovenBottomY - baseOffY, D / 2 - 0.006);
            colSub.add(ovPivot);
            ovenDoorPivot = ovPivot;

            const ovenGlass = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.01, ovenDoorH, 0.026),
              colGlassMat
            );
            ovenGlass.position.set(0, ovenDoorH / 2, 0);
            ovPivot.add(ovenGlass);

            const ovenHandle = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.08, 0.014, 0.026),
              colSteelMat
            );
            ovenHandle.position.set(0, ovenH - 0.13, 0.022);
            ovPivot.add(ovenHandle);

            const initOvenOpen = doorOpenByKeyRef.current['cucina_forno_anta'] ?? false;
            const initOvenRatio =
              currentOpenRatios.get('cucina_forno_anta') ?? (initOvenOpen ? 1 : 0);
            ovPivot.rotation.x = initOvenRatio * (Math.PI * 0.46);

            const microBottomY = ovenBottomY + ovenH + 0.012;
            const microH = 0.38;
            const upperDoorBottomY = microBottomY + microH + 0.008;
            const upperDoorH = Math.max(0.25, H - upperDoorBottomY);
            const upperCenterY = upperDoorBottomY + upperDoorH / 2 - baseOffY;

            // Real deep stocked cupboard behind upper door above microwave
            colSub.add(
              buildOvenUpperPantryContents({
                bayW,
                upperDoorBottomY,
                upperDoorH,
                D,
                baseOffY,
                maxAnisotropy: maxAniso,
              })
            );

            // Hinged on North (+bayW/2) side so it opens toward Salone
            const upperDoorPivot = new THREE.Group();
            upperDoorPivot.position.set(bayW / 2, upperCenterY, D / 2 - 0.011);
            colSub.add(upperDoorPivot);
            ovenUpperDoorPivot = upperDoorPivot;

            const upperDoor = new THREE.Mesh(
              new THREE.BoxGeometry(bayW - 0.004, upperDoorH, 0.022),
              colWhiteMat
            );
            upperDoor.position.set(-bayW / 2, 0, 0);
            upperDoor.castShadow = !isSoftwareGl;
            upperDoorPivot.add(upperDoor);

            // Initial upper door angle from current open state
            const initUpperOpen = doorOpenByKeyRef.current['cucina_forno_dispensa'] ?? false;
            const initUpperRatio =
              currentOpenRatios.get('cucina_forno_dispensa') ?? (initUpperOpen ? 1 : 0);
            upperDoorPivot.rotation.y = initUpperRatio * (Math.PI * 0.55);

            // Dedicated selectable proxy + outline + glow for lower drawer & upper cupboard
            const registerColBayModule = (
              modFurn: MappaFurnitureItem | undefined,
              doorMesh: THREE.Mesh,
              modBottomY: number,
              modH: number
            ) => {
              if (!modFurn) return;
              const modCenterY = modBottomY + modH / 2 - baseOffY;
              const modProxyGeo = new THREE.BoxGeometry(bayW + 0.008, modH + 0.004, D + 0.02);
              const modProxy = new THREE.Mesh(
                modProxyGeo,
                new THREE.MeshBasicMaterial({ visible: false })
              );
              modProxy.position.set(0, modCenterY, 0.005);
              modProxy.layers.enable(1);
              modProxy.userData.selection = {
                kind: 'furniture',
                furniture: modFurn,
              } satisfies MappaSelection;
              colSub.add(modProxy);
              clickableTargets.push(modProxy);

              doorMesh.layers.enable(1);
              doorMesh.userData.selection = {
                kind: 'furniture',
                furniture: modFurn,
              } satisfies MappaSelection;
              clickableTargets.push(doorMesh);

              const modHlMat = new THREE.LineBasicMaterial({
                color: 0x6366f1,
                transparent: true,
                opacity: 0,
              });
              const modHl = new THREE.LineSegments(new THREE.EdgesGeometry(modProxyGeo), modHlMat);
              modHl.position.copy(modProxy.position);
              colSub.add(modHl);

              const modGlowMat = new THREE.MeshStandardMaterial({
                color: 0x6366f1,
                emissive: 0x4f46e5,
                emissiveIntensity: 0.55,
                transparent: true,
                opacity: 0,
                depthWrite: false,
              });
              const modGlow = new THREE.Mesh(
                new THREE.PlaneGeometry(bayW - 0.01, D - 0.02),
                modGlowMat
              );
              modGlow.rotation.x = -Math.PI / 2;
              modGlow.position.set(0, modBottomY + modH - baseOffY + 0.005, 0);
              modGlow.renderOrder = 4;
              colSub.add(modGlow);

              furnitureVisuals.set(modFurn.id, {
                highlightMats: [modHlMat],
                topGlowMats: [modGlowMat],
                furniture: modFurn,
                labelWorldPos: new THREE.Vector3(
                  modFurn.cx,
                  modBottomY + modH + 0.14,
                  modFurn.cz
                ),
              });
            };

            registerColBayModule(ovenDrawerFurn, lowerDoor, floorY + plinthH, lowerDoorH);
            registerColBayModule(ovenUpperFurn, upperDoor, upperDoorBottomY, upperDoorH);

            for (const { mesh: colPart, segId } of golaStrips) {
              colPart.layers.enable(1);
              colPart.userData.selection = {
                kind: 'furniture',
                furniture: furn,
                ...(cucOvestComp
                  ? {
                      compositeGroupId: cucOvestComp.id,
                      compositeSegmentId: segId,
                    }
                  : {}),
              } satisfies MappaSelection;
              clickableTargets.push(colPart);
            }

            useCustomSelectionParts = true;
            const ovenProxyGeo = new THREE.BoxGeometry(bayW + 0.01, ovenH + 0.01, D + 0.03);
            const ovenProxy = new THREE.Mesh(
              ovenProxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            ovenProxy.position.set(0, ovenBottomY + ovenH / 2 - baseOffY, 0.01);
            ovenProxy.layers.enable(1);
            ovenProxy.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            colSub.add(ovenProxy);
            clickableTargets.push(ovenProxy);

            const ovenHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const ovenHl = new THREE.LineSegments(new THREE.EdgesGeometry(ovenProxyGeo), ovenHlMat);
            ovenHl.position.copy(ovenProxy.position);
            colSub.add(ovenHl);
            customHighlightMats.push(ovenHlMat);

            const ovenGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const ovenGlow = new THREE.Mesh(
              new THREE.PlaneGeometry(bayW - 0.01, D - 0.02),
              ovenGlowMat
            );
            ovenGlow.rotation.x = -Math.PI / 2;
            ovenGlow.position.set(0, ovenBottomY + ovenH - baseOffY + 0.006, 0);
            ovenGlow.renderOrder = 4;
            colSub.add(ovenGlow);
            customTopGlowMats.push(ovenGlowMat);
          } else {
            // Fridge (hinges South -> opens toward parete sud) or Pantry (hinges North -> opens toward Salone)
            const lowerFrac = 0.42;
            const gapH = 0.008;
            const lowerDoorH = (colDoorH - gapH) * lowerFrac;
            const upperDoorH = colDoorH - gapH - lowerDoorH;
            const lowerCenterY = floorY + plinthH + lowerDoorH / 2;
            const upperCenterY = floorY + plinthH + lowerDoorH + gapH + upperDoorH / 2;

            const isFridge = furn.kind === 'kitchen_fridge';
            // Local -X = South (parete sud); Local +X = North (Salone)
            const hingeX = isFridge ? -W / 2 : W / 2;
            const doorOffsetX = isFridge ? W / 2 : -W / 2;
            const swingSign = isFridge ? -1 : 1;

            const innerBackMat = new THREE.MeshStandardMaterial({
              color: isFridge ? (dark ? 0xdbeafe : 0xeff6ff) : dark ? 0xd4d4d8 : 0xe5e7eb,
              roughness: isFridge ? 0.35 : 0.62,
              metalness: 0.02,
            });
            const innerShelfMat = new THREE.MeshStandardMaterial({
              color: isFridge ? 0xbae6fd : 0xf8fafc,
              roughness: 0.25,
              metalness: isFridge ? 0.1 : 0.04,
            });
            const innerTrimMat = new THREE.LineBasicMaterial({
              color: isFridge ? 0x93c5fd : 0x94a3b8,
              transparent: true,
              opacity: 0.42,
            });

            let builtFridge: ReturnType<typeof buildFridgeAndFreezer3D> | null = null;
            let builtPantry: ReturnType<typeof buildPantryCabinet3D> | null = null;
            if (isFridge) {
              builtFridge = buildFridgeAndFreezer3D({
                W,
                D,
                floorY,
                plinthH,
                lowerDoorH,
                upperDoorH,
                gapH,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
                colWhiteMat,
              });
              colSub.add(builtFridge.carcassGroup);
              colSub.add(builtFridge.upperInteriorGroup);
              colSub.add(builtFridge.lowerInteriorGroup);
              colSub.add(builtFridge.highlightBox);
              fridgeFreezerDrawers = builtFridge.freezerDrawers;
            } else {
              builtPantry = buildPantryCabinet3D({
                W,
                D,
                floorY,
                plinthH,
                lowerDoorH,
                upperDoorH,
                gapH,
                isDark: dark,
                isSoftwareGl,
                maxAnisotropy: maxAniso,
                colWhiteMat,
              });
              colSub.add(builtPantry.carcassGroup);
              colSub.add(builtPantry.contentsGroup);
              colSub.add(builtPantry.highlightBox);
            }

            const lowerPivot = new THREE.Group();
            lowerPivot.position.set(hingeX, lowerCenterY, D / 2 - 0.011);
            colSub.add(lowerPivot);

            const lowerDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, lowerDoorH, 0.022),
              colWhiteMat
            );
            lowerDoor.position.set(doorOffsetX, 0, 0);
            lowerDoor.castShadow = !isSoftwareGl;
            lowerPivot.add(lowerDoor);

            const midReveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, gapH, 0.014),
              colGolaMat
            );
            midReveal.position.set(0, floorY + plinthH + lowerDoorH + gapH / 2, D / 2 - 0.014);
            colSub.add(midReveal);

            const upperPivot = new THREE.Group();
            upperPivot.position.set(hingeX, upperCenterY, D / 2 - 0.011);
            colSub.add(upperPivot);

            const upperDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, upperDoorH, 0.022),
              colWhiteMat
            );
            upperDoor.position.set(doorOffsetX, 0, 0);
            upperDoor.castShadow = !isSoftwareGl;
            upperPivot.add(upperDoor);

            if (isFridge && builtFridge) {
              upperPivot.add(builtFridge.upperDoorRackGroup);
              fridgeLowerDoorPivot = lowerPivot;
              fridgeUpperDoorPivot = upperPivot;
              const initInfOpen = doorOpenByKeyRef.current['cucina_frigo_inf'] ?? false;
              const initSupOpen = doorOpenByKeyRef.current['cucina_frigo_sup'] ?? false;
              const infRatio =
                currentOpenRatios.get('cucina_frigo_inf') ?? (initInfOpen ? 1 : 0);
              const supRatio =
                currentOpenRatios.get('cucina_frigo_sup') ?? (initSupOpen ? 1 : 0);
              lowerPivot.rotation.y = swingSign * infRatio * (Math.PI * 0.48);
              upperPivot.rotation.y = swingSign * supRatio * (Math.PI * 0.48);

              useCustomSelectionParts = true;
              const fridgeSel = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
              customHighlightMats.push(builtFridge.highlightMat);

              for (const cm of builtFridge.carcassClickMeshes) {
                cm.layers.enable(1);
                cm.userData.selection = fridgeSel;
                clickableTargets.push(cm);
              }
              upperDoor.layers.enable(1);
              upperDoor.userData.selection = fridgeSel;
              upperDoor.userData.toggleDoorKey = 'cucina_frigo_sup';
              clickableTargets.push(upperDoor);

              lowerDoor.layers.enable(1);
              lowerDoor.userData.selection = fridgeSel;
              lowerDoor.userData.toggleDoorKey = 'cucina_frigo_inf';
              clickableTargets.push(lowerDoor);

              // Top drawer (idx 2) = cassetto 1, middle (idx 1) = cassetto 2, bottom (idx 0) = cassetto 3
              const drawerKeys = [
                'cucina_freezer_cassetto_3',
                'cucina_freezer_cassetto_2',
                'cucina_freezer_cassetto_1',
              ];
              builtFridge.freezerDrawerClickMeshes.forEach((dm, idx) => {
                dm.layers.enable(1);
                dm.userData.selection = fridgeSel;
                dm.userData.toggleDoorKey = drawerKeys[idx];
                clickableTargets.push(dm);
              });
            } else if (builtPantry) {
              pantryLowerDoorPivot = lowerPivot;
              pantryUpperDoorPivot = upperPivot;
              const initInfOpen = doorOpenByKeyRef.current['cucina_dispensa_inf'] ?? false;
              const initSupOpen = doorOpenByKeyRef.current['cucina_dispensa_sup'] ?? false;
              lowerPivot.rotation.y =
                swingSign *
                (currentOpenRatios.get('cucina_dispensa_inf') ?? (initInfOpen ? 1 : 0)) *
                (Math.PI * 0.55);
              upperPivot.rotation.y =
                swingSign *
                (currentOpenRatios.get('cucina_dispensa_sup') ?? (initSupOpen ? 1 : 0)) *
                (Math.PI * 0.55);

              useCustomSelectionParts = true;
              const pantrySel = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
              customHighlightMats.push(builtPantry.highlightMat);
              for (const cm of builtPantry.carcassClickMeshes) {
                cm.layers.enable(1);
                cm.userData.selection = pantrySel;
                clickableTargets.push(cm);
              }
              upperDoor.layers.enable(1);
              upperDoor.userData.selection = pantrySel;
              upperDoor.userData.toggleDoorKey = 'cucina_dispensa_sup';
              clickableTargets.push(upperDoor);

              lowerDoor.layers.enable(1);
              lowerDoor.userData.selection = pantrySel;
              lowerDoor.userData.toggleDoorKey = 'cucina_dispensa_inf';
              clickableTargets.push(lowerDoor);
            }
          }

          const colEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W - 0.004, H - floorY, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.48,
            })
          );
          colEdges.position.set(0, floorY + (H - floorY) / 2 - baseOffY, 0);
          colSub.add(colEdges);
        } else if (furn.kind === 'wardrobe') {
          // 7-door Matte Taupe Wardrobe along South wall of Camera Matrimoniale (front +Z local faces North -Z at rotation.y = PI)
          const wSub = new THREE.Group();
          wSub.rotation.y = furn.orientation === 'sud' ? Math.PI : 0;
          furnGroup.add(wSub);

          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const floorY = 0.016;
          const plinthH = 0.028;
          const doorH = H - floorY - plinthH;

          const wBodyMat = new THREE.MeshStandardMaterial({
            color: 0xbcb0a3,
            roughness: 0.44,
            metalness: 0.04,
          });
          const wProfileMat = new THREE.MeshStandardMaterial({
            color: 0x8e8073,
            roughness: 0.38,
            metalness: 0.16,
          });
          const wSeamMat = new THREE.MeshStandardMaterial({
            color: 0x3b3530,
            roughness: 0.72,
          });

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.14, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0.02);
          wSub.add(shadowPlane);

          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.012, plinthH, D - 0.04),
            wSeamMat
          );
          plinth.position.set(0, floorY + plinthH / 2, -0.014);
          wSub.add(plinth);

          // Recessed carcase + outer side/top/bottom shell cheeks leaving room for interior shelves & hanging rods behind closed doors
          const wDoorThick = 0.022;
          const wRecessDepth = 0.018;
          const wCarcaseDepth = Math.max(0.2, D - wDoorThick - wRecessDepth);
          const wCarcaseFrontZ = D / 2 - wDoorThick - wRecessDepth;
          const wBodyCenterY = floorY + plinthH + doorH / 2;

          const carcase = new THREE.Mesh(
            new THREE.BoxGeometry(W, doorH, wCarcaseDepth),
            wBodyMat
          );
          carcase.position.set(0, wBodyCenterY, -D / 2 + wCarcaseDepth / 2);
          carcase.castShadow = !isSoftwareGl;
          carcase.receiveShadow = true;
          wSub.add(carcase);

          const wCheekThick = 0.018;
          const wCheekZ = wCarcaseFrontZ + wRecessDepth / 2;
          for (const sx of [-1, 1] as const) {
            const sideCheek = new THREE.Mesh(
              new THREE.BoxGeometry(wCheekThick, doorH, wRecessDepth),
              wBodyMat
            );
            sideCheek.position.set(sx * (W / 2 - wCheekThick / 2), wBodyCenterY, wCheekZ);
            wSub.add(sideCheek);
          }
          const topCheek = new THREE.Mesh(
            new THREE.BoxGeometry(W, wCheekThick, wRecessDepth),
            wBodyMat
          );
          topCheek.position.set(0, floorY + plinthH + doorH - wCheekThick / 2, wCheekZ);
          wSub.add(topCheek);
          const botCheek = new THREE.Mesh(
            new THREE.BoxGeometry(W, wCheekThick, wRecessDepth),
            wBodyMat
          );
          botCheek.position.set(0, floorY + plinthH + wCheekThick / 2, wCheekZ);
          wSub.add(botCheek);

          const wInnerBackMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x8f8478 : 0xb0a395,
            roughness: 0.58,
            metalness: 0.03,
          });
          const wInnerShelfMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x9e9286 : 0xbcb0a3,
            roughness: 0.46,
            metalness: 0.04,
          });
          const wRailMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.28,
            metalness: 0.78,
          });

          const wInnerBack = new THREE.Mesh(
            new THREE.PlaneGeometry(
              Math.max(0.2, W - wCheekThick * 2),
              Math.max(0.2, doorH - wCheekThick * 2)
            ),
            wInnerBackMat
          );
          wInnerBack.position.set(0, wBodyCenterY, wCarcaseFrontZ + 0.0012);
          wSub.add(wInnerBack);

          // 7 doors (East -> West = -W/2 -> +W/2) with vertical full-height handle channels after doors 1, 2, 4, 6
          const handleThick = 0.022;
          const seamGap = 0.004;
          const doorWeights = [0.132, 0.145, 0.148, 0.148, 0.148, 0.148, 0.131];
          const handleAfterIndices = new Set([0, 1, 3, 5]);
          const seamAfterIndices = new Set([2, 4]);
          const hingeSides: ReadonlyArray<'left' | 'right'> = [
            'left',
            'right',
            'left',
            'right',
            'left',
            'right',
            'right',
          ];
          const totalHandlesW = handleAfterIndices.size * handleThick;
          const totalSeamsW = seamAfterIndices.size * seamGap;
          const availDoorsW = W - totalHandlesW - totalSeamsW;

          const armCg =
            furn.id === 'furn_mat_armadio'
              ? model.compositeWalls.find((c) => c.id === 'composite_mat_sud')
              : undefined;
          const armSegLen = (id: string) =>
            armCg?.segments.find((s) => s.id === id)?.lengthM;
          const armDoorRaw = [
            armSegLen('seg_mat_sud_armadio_anta_7'),
            armSegLen('seg_mat_sud_armadio_anta_6'),
            armSegLen('seg_mat_sud_armadio_anta_5'),
            armSegLen('seg_mat_sud_armadio_anta_4'),
            armSegLen('seg_mat_sud_armadio_anta_3'),
            armSegLen('seg_mat_sud_armadio_anta_2'),
            armSegLen('seg_mat_sud_armadio_anta_1'),
          ];
          const armGolaRaw: Partial<Record<number, number | undefined>> = {
            0: armSegLen('seg_mat_sud_armadio_gola_4'),
            1: armSegLen('seg_mat_sud_armadio_gola_3'),
            3: armSegLen('seg_mat_sud_armadio_gola_2'),
            5: armSegLen('seg_mat_sud_armadio_gola_1'),
          };
          const useSolvedArmSegs =
            armDoorRaw.every((v) => typeof v === 'number' && v > 0.02) &&
            [0, 1, 3, 5].every(
              (k) => typeof armGolaRaw[k] === 'number' && (armGolaRaw[k] as number) >= 0.005
            );
          const resolvedHandleW: Record<number, number> = {
            0: useSolvedArmSegs ? (armGolaRaw[0] as number) : handleThick,
            1: useSolvedArmSegs ? (armGolaRaw[1] as number) : handleThick,
            3: useSolvedArmSegs ? (armGolaRaw[3] as number) : handleThick,
            5: useSolvedArmSegs ? (armGolaRaw[5] as number) : handleThick,
          };
          const resolvedDoorRaw = useSolvedArmSegs
            ? armDoorRaw.map((v, di) =>
                Math.max(0.02, (v as number) - (seamAfterIndices.has(di) ? seamGap : 0))
              )
            : doorWeights.map((w) => availDoorsW * w);
          const solvedSumW =
            resolvedDoorRaw.reduce((s, v) => s + v, 0) +
            Object.values(resolvedHandleW).reduce((s, v) => s + v, 0) +
            totalSeamsW;
          const armScale = solvedSumW > 0.01 ? W / solvedSumW : 1;

          const localPivots: Array<{ pivot: THREE.Group; side: 'left' | 'right' }> = [];
          let cxCursor = -W / 2;
          for (let di = 0; di < resolvedDoorRaw.length; di++) {
            const dw = resolvedDoorRaw[di] * armScale;
            const bayCenterX = cxCursor + dw / 2;

            // Interior shelves & brushed-steel hanging rod inside each bay
            const innerShelfD = 0.013;
            const innerShelfZ = wCarcaseFrontZ + innerShelfD / 2 + 0.0015;
            for (const shelfFrac of [0.22, 0.78]) {
              const shelfMesh = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.08, dw - 0.024), 0.016, innerShelfD),
                wInnerShelfMat
              );
              shelfMesh.position.set(
                bayCenterX,
                floorY + plinthH + doorH * shelfFrac,
                innerShelfZ
              );
              wSub.add(shelfMesh);
            }
            const railMesh = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0055, 0.0055, Math.max(0.08, dw - 0.032), 8),
              wRailMat
            );
            railMesh.rotation.z = Math.PI / 2;
            railMesh.position.set(bayCenterX, floorY + plinthH + doorH * 0.71, wCarcaseFrontZ + 0.009);
            wSub.add(railMesh);

            const side = hingeSides[di];
            const pivot = new THREE.Group();
            pivot.position.set(side === 'left' ? cxCursor : cxCursor + dw, wBodyCenterY, D / 2);
            wSub.add(pivot);

            const dMesh = new THREE.Mesh(
              new THREE.BoxGeometry(dw, doorH - 0.004, wDoorThick),
              wBodyMat
            );
            dMesh.position.set(side === 'left' ? dw / 2 : -dw / 2, 0, -wDoorThick / 2);
            dMesh.castShadow = !isSoftwareGl;
            dMesh.receiveShadow = true;
            pivot.add(dMesh);

            const dEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(dw, doorH - 0.004, wDoorThick)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x78716c,
                transparent: true,
                opacity: 0.42,
              })
            );
            dEdges.position.copy(dMesh.position);
            pivot.add(dEdges);

            localPivots.push({ pivot, side });
            cxCursor += dw;

            if (handleAfterIndices.has(di)) {
              const curHandleW = (resolvedHandleW[di] ?? handleThick) * armScale;
              const handleStrip = new THREE.Mesh(
                new THREE.BoxGeometry(curHandleW, doorH - 0.004, wDoorThick + wRecessDepth),
                wProfileMat
              );
              handleStrip.position.set(
                cxCursor + curHandleW / 2,
                wBodyCenterY,
                D / 2 - (wDoorThick + wRecessDepth) / 2
              );
              wSub.add(handleStrip);
              cxCursor += curHandleW;
            } else if (seamAfterIndices.has(di)) {
              const seamLine = new THREE.Mesh(
                new THREE.BoxGeometry(seamGap, doorH - 0.004, 0.004),
                wSeamMat
              );
              seamLine.position.set(
                cxCursor + seamGap / 2,
                wBodyCenterY,
                wCarcaseFrontZ + 0.0025
              );
              wSub.add(seamLine);
              cxCursor += seamGap;
            }
          }
          if (furn.id === 'furn_mat_armadio') {
            wardrobeDoorPivots = localPivots;
          }

          const wEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, doorH, wCarcaseDepth + wRecessDepth)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          wEdges.position.set(0, wBodyCenterY, -D / 2 + (wCarcaseDepth + wRecessDepth) / 2);
          wSub.add(wEdges);
        } else if (furn.kind === 'dresser') {
          // Comò 3 cassetti tortora opaco (109 x 48 x 78 cm) + organizzatori bianchi, lampada, vassoio e grande specchio rotondo in rattan
          const dSub = new THREE.Group();
          dSub.rotation.y = furn.orientation === 'ovest' ? -Math.PI / 2 : 0;
          furnGroup.add(dSub);

          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const floorY = 0.016;
          const plinthH = 0.026;
          const bodyH = H - floorY - plinthH - 0.014;

          const dBodyMat = new THREE.MeshStandardMaterial({
            color: 0xbcb0a3,
            roughness: 0.45,
            metalness: 0.04,
          });
          const dTopInsetMat = new THREE.MeshStandardMaterial({
            color: 0x9b8f82,
            roughness: 0.32,
            metalness: 0.08,
          });
          const dGapMat = new THREE.MeshStandardMaterial({
            color: 0x463f39,
            roughness: 0.78,
          });
          const dWhiteOrgMat = new THREE.MeshStandardMaterial({
            color: 0xf4f4f2,
            roughness: 0.4,
            metalness: 0.03,
          });
          const dKnobMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.25,
            metalness: 0.78,
          });
          const dLampBaseMat = new THREE.MeshStandardMaterial({
            color: 0xe8e0d4,
            roughness: 0.62,
          });
          const dLampShadeMat = new THREE.MeshStandardMaterial({
            color: 0xeae3d5,
            emissive: 0xfde68a,
            emissiveIntensity: 0.14,
            roughness: 0.88,
          });
          const dRattanMat = new THREE.MeshStandardMaterial({
            color: 0xb69062,
            roughness: 0.66,
            metalness: 0.04,
          });
          const dMirrorGlassMat = new THREE.MeshStandardMaterial({
            color: 0xdbe6f0,
            roughness: 0.08,
            metalness: 0.86,
          });
          const dCamMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.35,
            metalness: 0.2,
          });
          const dCandleMat = new THREE.MeshStandardMaterial({
            color: 0xd6d3d1,
            roughness: 0.28,
            transparent: true,
            opacity: 0.88,
          });
          const dAmberMat = new THREE.MeshStandardMaterial({
            color: 0xb45309,
            roughness: 0.22,
          });

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.14, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          dSub.add(shadowPlane);

          // Recessed dark plinth base
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.03, plinthH, D - 0.04),
            dGapMat
          );
          plinth.position.set(0, floorY + plinthH / 2, -0.01);
          dSub.add(plinth);

          // Main carcase
          const carcase = new THREE.Mesh(
            new THREE.BoxGeometry(W, bodyH, D - 0.024),
            dBodyMat
          );
          carcase.position.set(0, floorY + plinthH + bodyH / 2, -0.012);
          carcase.castShadow = !isSoftwareGl;
          carcase.receiveShadow = true;
          dSub.add(carcase);

          // Top perimeter rim + slightly recessed top surface
          const topRim = new THREE.Mesh(
            new THREE.BoxGeometry(W, 0.014, D - 0.024),
            dBodyMat
          );
          topRim.position.set(0, H - 0.007, -0.012);
          dSub.add(topRim);

          const topInset = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.032, 0.005, D - 0.052),
            dTopInsetMat
          );
          topInset.position.set(0, H + 0.001, -0.012);
          dSub.add(topInset);

          // 3 full-width sliding horizontal drawers with matching taupe interior boxes
          const dInnerShadeMat = new THREE.MeshStandardMaterial({
            color: 0xa89b8d,
            roughness: 0.55,
            metalness: 0.03,
          });
          const dRecessBack = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.max(0.1, W - 0.04), Math.max(0.1, bodyH - 0.03)),
            dInnerShadeMat
          );
          dRecessBack.position.set(0, floorY + plinthH + bodyH / 2, D / 2 - 0.023);
          dSub.add(dRecessBack);

          const drawerGap = 0.008;
          const drawerH = (bodyH - drawerGap * 3) / 3;
          const dBoxDepth = Math.min(0.32, Math.max(0.12, D - 0.024 - 0.035));
          const localDresserDrawers: THREE.Group[] = [];
          for (let di = 0; di < 3; di++) {
            const dy = floorY + plinthH + drawerH / 2 + di * (drawerH + drawerGap);
            const dGrp = new THREE.Group();
            dGrp.position.set(0, dy, 0);

            const frontW = W - 0.004;
            const frontT = 0.022;
            const frontZ = D / 2 - frontT / 2;
            const drawerFront = new THREE.Mesh(
              new THREE.BoxGeometry(frontW, drawerH, frontT),
              dBodyMat
            );
            drawerFront.position.set(0, 0, frontZ);
            drawerFront.castShadow = !isSoftwareGl;
            drawerFront.receiveShadow = true;
            dGrp.add(drawerFront);

            const fEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(frontW, drawerH, frontT)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x78716c,
                transparent: true,
                opacity: 0.45,
              })
            );
            fEdges.position.copy(drawerFront.position);
            dGrp.add(fEdges);

            const wallT = 0.014;
            const innerW = Math.max(0.1, frontW - 0.044);
            const innerH = Math.max(0.05, drawerH - 0.032);
            const backFaceZ = frontZ - frontT / 2;
            const boxCz = backFaceZ - dBoxDepth / 2;
            for (const sx of [-1, 1] as const) {
              const sWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallT, innerH, dBoxDepth),
                dBodyMat
              );
              sWall.position.set(sx * (innerW / 2 - wallT / 2), -drawerH / 2 + 0.014 + innerH / 2, boxCz);
              dGrp.add(sWall);
            }
            const bWall = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), innerH, wallT),
              dBodyMat
            );
            bWall.position.set(0, -drawerH / 2 + 0.014 + innerH / 2, backFaceZ - dBoxDepth + wallT / 2);
            dGrp.add(bWall);
            const bFloor = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), 0.012, Math.max(0.08, dBoxDepth - wallT)),
              dInnerShadeMat
            );
            bFloor.position.set(0, -drawerH / 2 + 0.02, boxCz + wallT / 2);
            dGrp.add(bFloor);

            dSub.add(dGrp);
            localDresserDrawers.push(dGrp);

            // Finger-pull shadow reveal seated flush on carcase front (behind the closed drawer front)
            const reveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.01, drawerGap, 0.004),
              dGapMat
            );
            reveal.position.set(0, dy + drawerH / 2 + drawerGap / 2, D / 2 - 0.022);
            dSub.add(reveal);
          }
          if (furn.id === 'furn_mat_como') {
            dresserDrawerGroups = localDresserDrawers;
          }

          // Top-left (North) stackable white mini-drawer organizers + tiny indoor camera
          const org1W = 0.22;
          const org1H = 0.30;
          const org1D = 0.19;
          const org1 = new THREE.Mesh(
            new THREE.BoxGeometry(org1W, org1H, org1D),
            dWhiteOrgMat
          );
          org1.position.set(-0.34, H + org1H / 2, -0.06);
          org1.castShadow = !isSoftwareGl;
          dSub.add(org1);
          for (let oi = 0; oi < 7; oi++) {
            const oy = H + 0.024 + oi * 0.04;
            const seam = new THREE.Mesh(
              new THREE.BoxGeometry(org1W - 0.01, 0.003, 0.003),
              dGapMat
            );
            seam.position.set(-0.34, oy + 0.016, -0.06 + org1D / 2 + 0.001);
            dSub.add(seam);
            const knob = new THREE.Mesh(
              new THREE.SphereGeometry(0.0045, 8, 8),
              dKnobMat
            );
            knob.position.set(-0.34, oy, -0.06 + org1D / 2 + 0.004);
            dSub.add(knob);
          }

          const org2W = 0.2;
          const org2H = 0.19;
          const org2D = 0.18;
          const org2 = new THREE.Mesh(
            new THREE.BoxGeometry(org2W, org2H, org2D),
            dWhiteOrgMat
          );
          org2.position.set(-0.125, H + org2H / 2, -0.065);
          org2.castShadow = !isSoftwareGl;
          dSub.add(org2);
          for (let oi = 0; oi < 4; oi++) {
            const oy = H + 0.026 + oi * 0.044;
            const seam = new THREE.Mesh(
              new THREE.BoxGeometry(org2W - 0.01, 0.003, 0.003),
              dGapMat
            );
            seam.position.set(-0.125, oy + 0.018, -0.065 + org2D / 2 + 0.001);
            dSub.add(seam);
            const knob = new THREE.Mesh(
              new THREE.SphereGeometry(0.0045, 8, 8),
              dKnobMat
            );
            knob.position.set(-0.125, oy, -0.065 + org2D / 2 + 0.004);
            dSub.add(knob);
          }

          // Top-right (South) cream ceramic lamp + linen shade + decorative tray
          const lampX = 0.34;
          const lampZ = -0.04;
          const lampBaseLower = new THREE.Mesh(
            new THREE.CylinderGeometry(0.072, 0.056, 0.15, 20),
            dLampBaseMat
          );
          lampBaseLower.position.set(lampX, H + 0.075, lampZ);
          lampBaseLower.castShadow = !isSoftwareGl;
          dSub.add(lampBaseLower);
          const lampNeck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.07, 0.075, 20),
            dLampBaseMat
          );
          lampNeck.position.set(lampX, H + 0.185, lampZ);
          dSub.add(lampNeck);
          const lampShade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.095, 0.135, 0.22, 24),
            dLampShadeMat
          );
          lampShade.position.set(lampX, H + 0.33, lampZ);
          lampShade.castShadow = !isSoftwareGl;
          dSub.add(lampShade);

          const tray = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 0.012, 0.13),
            dBodyMat
          );
          tray.position.set(0.27, H + 0.007, 0.11);
          dSub.add(tray);
          for (const cxOff of [-0.07, 0.07]) {
            const votive = new THREE.Mesh(
              new THREE.CylinderGeometry(0.018, 0.016, 0.042, 12),
              dCandleMat
            );
            votive.position.set(0.27 + cxOff, H + 0.034, 0.11);
            dSub.add(votive);
          }
          const diffuser = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.022, 0.068, 14),
            dAmberMat
          );
          diffuser.position.set(0.27, H + 0.046, 0.11);
          dSub.add(diffuser);

          // Large round rattan mirror mounted on Parete Est centered above Comò
          const mirrorR = 0.51;
          const mirrorY = 1.46;
          const mirrorZ = -D / 2 - 0.007;
          const mirrorFrame = new THREE.Mesh(
            new THREE.TorusGeometry(mirrorR, 0.022, 14, 48),
            dRattanMat
          );
          mirrorFrame.position.set(0, mirrorY, mirrorZ);
          mirrorFrame.castShadow = !isSoftwareGl;
          dSub.add(mirrorFrame);
          const mirrorInnerRing = new THREE.Mesh(
            new THREE.TorusGeometry(mirrorR - 0.022, 0.007, 10, 48),
            dTopInsetMat
          );
          mirrorInnerRing.position.set(0, mirrorY, mirrorZ + 0.004);
          dSub.add(mirrorInnerRing);
          const mirrorPane = new THREE.Mesh(
            new THREE.CircleGeometry(mirrorR - 0.02, 48),
            dMirrorGlassMat
          );
          mirrorPane.position.set(0, mirrorY, mirrorZ + 0.006);
          dSub.add(mirrorPane);

          // Wall thermostat & light switch plate on East wall between Comò and Door cornice
          const wallPlateZ = -D / 2 - 0.011;
          const thermostat = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.085, 0.014),
            dWhiteOrgMat
          );
          thermostat.position.set(W / 2 + 0.36, 1.46, wallPlateZ);
          dSub.add(thermostat);
          const lightSwitch = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.072, 0.01),
            dWhiteOrgMat
          );
          lightSwitch.position.set(W / 2 + 0.36, 1.04, wallPlateZ);
          dSub.add(lightSwitch);

          const dEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, bodyH, D - 0.024)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          dEdges.position.set(0, floorY + plinthH + bodyH / 2, -0.012);
          dSub.add(dEdges);
        } else if (furn.kind === 'dining_table') {
          // Tavolo da Pranzo (Smoky walnut slab + brushed steel perimeter frame & legs + 4 beige velvet chairs + floral centerpiece + glass-tube chandelier)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const topThick = 0.032;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.9, D + 0.35),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          furnGroup.add(shadowPlane);

          const tWoodMat = new THREE.MeshStandardMaterial({
            color: 0x624d3f,
            roughness: 0.46,
            metalness: 0.04,
          });
          const tSteelMat = new THREE.MeshStandardMaterial({
            color: 0xbac0c8,
            roughness: 0.24,
            metalness: 0.84,
          });
          const chairFabricMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xd8ccb7,
            roughness: 0.88,
          });
          const chairLegMat = new THREE.MeshStandardMaterial({
            color: 0x4b4642,
            roughness: 0.4,
            metalness: 0.6,
          });

          // Walnut slab top
          const topSlab = new THREE.Mesh(new THREE.BoxGeometry(W, topThick, D), tWoodMat);
          topSlab.position.set(0, H - topThick / 2, 0);
          topSlab.castShadow = !isSoftwareGl;
          topSlab.receiveShadow = true;
          furnGroup.add(topSlab);

          // Brushed steel frame apron + 4 rectangular corner legs
          const apronH = 0.032;
          const apronY = H - topThick - apronH / 2;
          for (const sz of [-1, 1]) {
            const endApron = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.02, apronH, 0.034),
              tSteelMat
            );
            endApron.position.set(0, apronY, sz * (D / 2 - 0.024));
            furnGroup.add(endApron);
          }
          for (const sx of [-1, 1]) {
            const sideApron = new THREE.Mesh(
              new THREE.BoxGeometry(0.034, apronH, D - 0.06),
              tSteelMat
            );
            sideApron.position.set(sx * (W / 2 - 0.024), apronY, 0);
            furnGroup.add(sideApron);
          }
          const legH = H - topThick - floorY;
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, legH, 0.05), tSteelMat);
              leg.position.set(sx * (W / 2 - 0.026), floorY + legH / 2, sz * (D / 2 - 0.032));
              leg.castShadow = !isSoftwareGl;
              furnGroup.add(leg);
            }
          }

          // Centerpiece Cream Ceramic Vase + Red/Burgundy Floral Bouquet
          const vaseCreamMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd3, roughness: 0.72 });
          const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d4a22, roughness: 0.78 });
          const roseRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
          const roseBurgMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.65 });
          const vase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.06, 0.15, 16),
            vaseCreamMat
          );
          vase.position.set(0, H + 0.075, 0);
          vase.castShadow = !isSoftwareGl;
          furnGroup.add(vase);

          const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 1), foliageMat);
          foliage.scale.set(1.25, 0.85, 1.25);
          foliage.position.set(0, H + 0.22, 0);
          furnGroup.add(foliage);

          const blossomCoords = [
            { x: -0.08, y: 0.25, z: 0.06, r: 0.044, mat: roseRedMat },
            { x: 0.07, y: 0.28, z: -0.05, r: 0.046, mat: roseBurgMat },
            { x: 0.01, y: 0.31, z: 0.04, r: 0.042, mat: roseRedMat },
            { x: -0.05, y: 0.23, z: -0.08, r: 0.04, mat: roseBurgMat },
            { x: 0.09, y: 0.22, z: 0.05, r: 0.038, mat: roseRedMat },
          ];
          for (const bl of blossomCoords) {
            const flower = new THREE.Mesh(new THREE.SphereGeometry(bl.r, 10, 8), bl.mat);
            flower.position.set(bl.x, H + bl.y, bl.z);
            furnGroup.add(flower);
          }
        } else if (furn.kind === 'dining_chairs') {
          // 4 Sculpted Beige Velvet Dining Chairs (2 West facing East, 2 East facing West) as a single product
          const floorY = 0.016;
          const seatY = 0.46;
          const tableW = 0.9;
          const chairFabricMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xd8ccb7,
            roughness: 0.88,
          });
          const chairLegMat = new THREE.MeshStandardMaterial({
            color: 0x4b4642,
            roughness: 0.4,
            metalness: 0.6,
          });
          const chairPositions: Array<{ x: number; z: number; rotY: number }> = [
            { x: -tableW / 2 - 0.2, z: -0.38, rotY: Math.PI / 2 },
            { x: -tableW / 2 - 0.2, z: 0.38, rotY: Math.PI / 2 },
            { x: tableW / 2 + 0.2, z: -0.38, rotY: -Math.PI / 2 },
            { x: tableW / 2 + 0.2, z: 0.38, rotY: -Math.PI / 2 },
          ];
          useCustomSelectionParts = true;

          for (const cp of chairPositions) {
            const ch = new THREE.Group();
            ch.position.set(cp.x, 0, cp.z);
            ch.rotation.y = cp.rotY;
            furnGroup.add(ch);

            const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.058, 0.43), chairFabricMat);
            seat.position.set(0, seatY, 0);
            seat.castShadow = !isSoftwareGl;
            ch.add(seat);

            const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.058), chairFabricMat);
            back.position.set(0, seatY + 0.22, -0.19);
            back.rotation.x = -0.09;
            back.castShadow = !isSoftwareGl;
            ch.add(back);

            for (const lx of [-0.17, 0.17]) {
              for (const lz of [-0.17, 0.17]) {
                const cLeg = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.011, 0.008, seatY - floorY - 0.02, 8),
                  chairLegMat
                );
                cLeg.position.set(lx, floorY + (seatY - floorY - 0.02) / 2, lz);
                ch.add(cLeg);
              }
            }

            const cProxyGeo = new THREE.BoxGeometry(0.47, 0.9, 0.47);
            const cProxy = new THREE.Mesh(
              cProxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            cProxy.position.set(0, 0.45, 0);
            cProxy.layers.enable(1);
            cProxy.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            ch.add(cProxy);
            clickableTargets.push(cProxy);

            const cHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const cHl = new THREE.LineSegments(new THREE.EdgesGeometry(cProxyGeo), cHlMat);
            cHl.position.copy(cProxy.position);
            ch.add(cHl);
            customHighlightMats.push(cHlMat);

            const cGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const cGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), cGlowMat);
            cGlow.rotation.x = -Math.PI / 2;
            cGlow.position.set(0, seatY + 0.034, 0);
            cGlow.renderOrder = 4;
            ch.add(cGlow);
            customTopGlowMats.push(cGlowMat);
          }
        } else if (furn.kind === 'chandelier') {
          const totalDrop = furn.heightM;
          if (furn.roomId === 'camera_roberta') {
            // Ivory cylindrical drum pendant lamp centered on Camera Roberta ceiling
            const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
            const cordMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
            const shadeMat = new THREE.MeshStandardMaterial({
              color: 0xfbf5e6,
              emissive: 0xfef08a,
              emissiveIntensity: 0.55,
              roughness: 0.72,
              side: THREE.DoubleSide,
            });
            const warmBulbMat = new THREE.MeshStandardMaterial({
              color: 0xfffbeb,
              emissive: 0xfef08a,
              emissiveIntensity: 1.0,
            });
            const canopy = new THREE.Mesh(
              new THREE.CylinderGeometry(0.05, 0.032, 0.06, 16),
              canopyMat
            );
            canopy.position.set(0, totalDrop - 0.03, 0);
            furnGroup.add(canopy);

            const shadeH = 0.25;
            const cordLen = Math.max(0.1, totalDrop - shadeH - 0.04);
            const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, cordLen, 8), cordMat);
            cord.position.set(0, shadeH + cordLen / 2, 0);
            furnGroup.add(cord);

            const drumShade = new THREE.Mesh(
              new THREE.CylinderGeometry(0.16, 0.2, shadeH, 24, 1, true),
              shadeMat
            );
            drumShade.position.set(0, shadeH / 2, 0);
            drumShade.castShadow = !isSoftwareGl;
            furnGroup.add(drumShade);

            const innerDisc = new THREE.Mesh(
              new THREE.CircleGeometry(0.158, 20),
              warmBulbMat
            );
            innerDisc.rotation.x = Math.PI / 2;
            innerDisc.position.set(0, 0.08, 0);
            furnGroup.add(innerDisc);
          } else {
          // Brass & Clear Glass-Tube Chandelier suspended from ceiling centered over the dining table (local y=0 starts at furn.baseY=1.88)
          const brassMat = new THREE.MeshStandardMaterial({
            color: 0xc59f4e,
            roughness: 0.26,
            metalness: 0.86,
          });
          const cordMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.55,
          });
          const tubeGlassMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.1,
            metalness: 0.16,
            transparent: true,
            opacity: 0.44,
            depthWrite: false,
          });
          const warmBulbMat = new THREE.MeshStandardMaterial({
            color: 0xd6d3d1,
            emissive: 0x000000,
            emissiveIntensity: 0,
          });
          saloneChandelierBulbMat = warmBulbMat;
          const chanLocalY = 0.14;
          const canopy = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18),
            brassMat
          );
          canopy.position.set(0, totalDrop - 0.025, 0);
          furnGroup.add(canopy);

          const cordLen = Math.max(0.12, totalDrop - chanLocalY - 0.14);
          const cord = new THREE.Mesh(
            new THREE.CylinderGeometry(0.004, 0.004, cordLen, 8),
            cordMat
          );
          cord.position.set(0, totalDrop - 0.04 - cordLen / 2, 0);
          furnGroup.add(cord);

          const chanRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.24, 0.012, 8, 28),
            brassMat
          );
          chanRing.rotation.x = Math.PI / 2;
          chanRing.position.set(0, chanLocalY + 0.06, 0);
          furnGroup.add(chanRing);

          const innerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), warmBulbMat);
          innerBulb.position.set(0, chanLocalY - 0.02, 0);
          furnGroup.add(innerBulb);

          {
            const chanPt = new THREE.PointLight(0xffe7a8, 0, 9.2, 1.35);
            chanPt.position.set(0, chanLocalY - 0.12, 0);
            furnGroup.add(chanPt);
            saloneChandelierLight = chanPt;
          }

          const tubeCount = 24;
          const tubeGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.25, 8);
          for (let ti = 0; ti < tubeCount; ti++) {
            const ang = (ti / tubeCount) * Math.PI * 2;
            const rTier = ti % 2 === 0 ? 0.25 : 0.21;
            const yTier = ti % 2 === 0 ? chanLocalY : chanLocalY - 0.04;
            const tube = new THREE.Mesh(tubeGeo, tubeGlassMat);
            tube.position.set(Math.cos(ang) * rTier, yTier, Math.sin(ang) * rTier);
            furnGroup.add(tube);
          }
          }
        } else if (furn.kind === 'statue') {
          // Classical White Sculpted Bust Statue resting on Madia Bianca (local y=0 is top of Madia)
          const mWhiteStoneMat = new THREE.MeshStandardMaterial({
            color: 0xf3f1ec,
            roughness: 0.72,
            metalness: 0.02,
          });
          const bustG = new THREE.Group();
          bustG.rotation.y = -0.22;
          furnGroup.add(bustG);

          const bPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.12), mWhiteStoneMat);
          bPlinth.position.set(0, 0.022, 0);
          bPlinth.castShadow = !isSoftwareGl;
          bustG.add(bPlinth);

          const bTorso = new THREE.Mesh(
            new THREE.CylinderGeometry(0.072, 0.112, 0.155, 16),
            mWhiteStoneMat
          );
          bTorso.scale.set(1.25, 1, 0.8);
          bTorso.position.set(0, 0.118, 0);
          bTorso.castShadow = !isSoftwareGl;
          bustG.add(bTorso);

          const bNeck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.04, 0.06, 12),
            mWhiteStoneMat
          );
          bNeck.position.set(0, 0.215, 0);
          bustG.add(bNeck);

          const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), mWhiteStoneMat);
          bHead.scale.set(0.92, 1.18, 1.0);
          bHead.position.set(0, 0.295, 0.005);
          bHead.castShadow = !isSoftwareGl;
          bustG.add(bHead);

          const bBun = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), mWhiteStoneMat);
          bBun.position.set(0, 0.372, -0.025);
          bustG.add(bBun);
        } else if (furn.kind === 'rug') {
          // Deep Crimson Red Plush Area Rug under L-shaped Sofa (baseY = 0.016)
          const rugMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0x7f1122,
            roughness: 0.96,
            metalness: 0.0,
          });
          const rugBorderMat = new THREE.MeshStandardMaterial({
            color: 0x5c0c18,
            roughness: 0.96,
            metalness: 0.0,
          });
          const rugMesh = new THREE.Mesh(
            new THREE.BoxGeometry(furn.widthM, 0.01, furn.depthM),
            rugMat
          );
          rugMesh.position.set(0, 0.005, 0);
          rugMesh.receiveShadow = true;
          furnGroup.add(rugMesh);

          const rugRim = new THREE.Mesh(
            new THREE.BoxGeometry(furn.widthM + 0.008, 0.006, furn.depthM + 0.008),
            rugBorderMat
          );
          rugRim.position.set(0, 0.003, 0);
          furnGroup.add(rugRim);

          useCustomSelectionParts = true;
          const rugProxyGeo = new THREE.BoxGeometry(furn.widthM + 0.03, 0.025, furn.depthM + 0.03);
          const rugProxy = new THREE.Mesh(
            rugProxyGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          rugProxy.position.set(0, 0.012, 0);
          rugProxy.layers.enable(1);
          rugProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          furnGroup.add(rugProxy);
          clickableTargets.push(rugProxy);

          const rugHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const rugHl = new THREE.LineSegments(new THREE.EdgesGeometry(rugProxyGeo), rugHlMat);
          rugHl.position.set(0, 0.008, 0);
          furnGroup.add(rugHl);
          customHighlightMats.push(rugHlMat);

          const rugGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const rugGlow = new THREE.Mesh(
            new THREE.PlaneGeometry(furn.widthM - 0.02, furn.depthM - 0.02),
            rugGlowMat
          );
          rugGlow.rotation.x = -Math.PI / 2;
          rugGlow.position.set(0, 0.014, 0);
          rugGlow.renderOrder = 4;
          furnGroup.add(rugGlow);
          customTopGlowMats.push(rugGlowMat);
        } else if (furn.kind === 'sofa') {
          if (furn.roomId === 'camera_roberta') {
            // Crimson red 2-seater fabric sofa against South wall facing North (-Z)
            const floorY = 0.016;
            const W = furn.widthM;
            const D = furn.depthM;
            const redFabMat = new THREE.MeshStandardMaterial({
              map: cachedFabricTex,
              color: 0xa61c24,
              roughness: 0.88,
            });
            const redDeepMat = new THREE.MeshStandardMaterial({
              color: 0x7f131b,
              roughness: 0.9,
            });
            const footMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.6 });

            const armW = 0.19;
            const armH = 0.59;
            const backT = 0.2;
            const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(W - armW * 2, 0.25, D - 0.02), redFabMat);
            baseFrame.position.set(0, floorY + 0.16, 0);
            baseFrame.castShadow = !isSoftwareGl;
            baseFrame.receiveShadow = true;
            furnGroup.add(baseFrame);

            for (const sx of [-1, 1]) {
              const arm = new THREE.Mesh(new THREE.BoxGeometry(armW, armH, D), redFabMat);
              arm.position.set(sx * (W / 2 - armW / 2), floorY + armH / 2 + 0.03, 0);
              arm.castShadow = !isSoftwareGl;
              furnGroup.add(arm);
              const armRoll = new THREE.Mesh(
                new THREE.CylinderGeometry(armW * 0.48, armW * 0.48, D, 14),
                redFabMat
              );
              armRoll.rotation.x = Math.PI / 2;
              armRoll.position.set(sx * (W / 2 - armW / 2), floorY + armH + 0.02, 0);
              furnGroup.add(armRoll);
            }

            const backFrame = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.78, backT), redDeepMat);
            backFrame.position.set(0, floorY + 0.42, D / 2 - backT / 2);
            backFrame.castShadow = !isSoftwareGl;
            furnGroup.add(backFrame);

            const seatW = (W - armW * 2 - 0.02) / 2;
            for (let si = 0; si < 2; si++) {
              const cx = -seatW / 2 - 0.004 + si * (seatW + 0.008);
              const sCush = new THREE.Mesh(new THREE.BoxGeometry(seatW, 0.14, D - backT - 0.04), redFabMat);
              sCush.position.set(cx, floorY + 0.35, -backT / 2 + 0.01);
              sCush.castShadow = !isSoftwareGl;
              furnGroup.add(sCush);

              const bCush = new THREE.Mesh(new THREE.BoxGeometry(seatW, 0.42, 0.18), redFabMat);
              bCush.position.set(cx, floorY + 0.62, D / 2 - backT - 0.05);
              bCush.rotation.x = 0.12;
              furnGroup.add(bCush);
            }

            for (const fx of [-W / 2 + 0.08, W / 2 - 0.08]) {
              for (const fz of [-D / 2 + 0.08, D / 2 - 0.08]) {
                const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.045, 10), footMat);
                ft.position.set(fx, floorY + 0.022, fz);
                furnGroup.add(ft);
              }
            }

            // Red heart cushion on East (+X) armrest
            const heartShape = new THREE.Shape();
            heartShape.moveTo(0, -0.09);
            heartShape.bezierCurveTo(0.11, -0.02, 0.14, 0.11, 0.06, 0.13);
            heartShape.bezierCurveTo(0.02, 0.14, 0, 0.1, 0, 0.075);
            heartShape.bezierCurveTo(0, 0.1, -0.02, 0.14, -0.06, 0.13);
            heartShape.bezierCurveTo(-0.14, 0.11, -0.11, -0.02, 0, -0.09);
            const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
              depth: 0.06,
              bevelEnabled: true,
              bevelSegments: 2,
              steps: 1,
              bevelSize: 0.015,
              bevelThickness: 0.015,
            });
            const heartPillow = new THREE.Mesh(
              heartGeo,
              new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 })
            );
            heartPillow.position.set(W / 2 - armW - 0.12, floorY + 0.54, 0.04);
            heartPillow.rotation.set(0.18, -0.45, 0.18);
            furnGroup.add(heartPillow);

            // Taupe + cream square pillows on West (-X) seat + white papers on center-East seat
            const taupePillow = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.32, 0.09),
              new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88 })
            );
            taupePillow.position.set(-W / 2 + armW + 0.2, floorY + 0.57, 0.08);
            taupePillow.rotation.set(0.22, 0.15, 0);
            furnGroup.add(taupePillow);

            const creamPillow = new THREE.Mesh(
              new THREE.BoxGeometry(0.34, 0.32, 0.095),
              new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.86 })
            );
            creamPillow.position.set(-W / 2 + armW + 0.36, floorY + 0.56, 0.03);
            creamPillow.rotation.set(0.18, -0.16, 0);
            furnGroup.add(creamPillow);

            const sofaPapers = new THREE.Mesh(
              new THREE.BoxGeometry(0.34, 0.008, 0.24),
              new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.88 })
            );
            sofaPapers.position.set(0.12, floorY + 0.425, -0.08);
            sofaPapers.rotation.y = 0.24;
            furnGroup.add(sofaPapers);
          } else {
          // L-Shaped Beige Velvet Sofa (world-aligned in Salone West; rug is a separate selectable product)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;

          const sofaMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xd2c5b2,
            roughness: 0.88,
            metalness: 0.0,
          });
          const sofaSeamMat = new THREE.MeshStandardMaterial({
            color: 0xb5a692,
            roughness: 0.92,
          });
          const crimsonMat = new THREE.MeshStandardMaterial({
            color: 0x881337,
            roughness: 0.86,
          });
          const taupePillowMat = new THREE.MeshStandardMaterial({
            color: 0x9b8e7e,
            roughness: 0.88,
          });
          const footMat = new THREE.MeshStandardMaterial({ color: 0x261e1a, roughness: 0.65 });

          const seatTopY = floorY + 0.44;
          const baseH = 0.22;
          const seatCushH = 0.16;
          const baseY = floorY + 0.05 + baseH / 2;
          const armW = 0.07; // 7 cm slim Madeira East armrest
          const armH = 0.62;
          const wingD = 1.0; // 100 cm South-to-North East armrest / South run depth
          const seatDepth = 0.6; // 60 cm cushion depth
          const backZoneD = Math.max(0.28, wingD - seatDepth); // 40 cm backrest zone
          const backThick = 0.22;
          const backH = 0.92;
          const cushCount = 3;
          const cushW = Math.min(0.7, (W - armW - 0.28) / cushCount); // 70 cm wide cushions
          const westBackZoneW = Math.max(0.28, W - armW - cushW * cushCount); // 43 cm West backrest zone
          const westWingW = westBackZoneW + cushW; // 113 cm corner + chaise width

          // South horizontal run (facing North -Z): spans full width W (2.60 m) along South (+Z) edge
          const southZ = D / 2 - wingD / 2;
          const southBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - armW, baseH, wingD),
            sofaMat
          );
          southBase.position.set(-armW / 2, baseY, southZ);
          southBase.castShadow = !isSoftwareGl;
          southBase.receiveShadow = true;
          furnGroup.add(southBase);

          // Slim 7 cm × 100 cm East armrest at +X end of South run
          const eastArm = new THREE.Mesh(new THREE.BoxGeometry(armW, armH, wingD), sofaMat);
          eastArm.position.set(W / 2 - armW / 2, floorY + 0.04 + armH / 2, southZ);
          eastArm.castShadow = !isSoftwareGl;
          eastArm.receiveShadow = true;
          furnGroup.add(eastArm);

          // 3 seat cushions (70 × 60 cm) + 3 sculpted backrest cushions along South run
          for (let ci = 0; ci < cushCount; ci++) {
            const cx = -W / 2 + westBackZoneW + cushW / 2 + ci * cushW;
            const seatCush = new THREE.Mesh(
              new THREE.BoxGeometry(cushW - 0.008, seatCushH, seatDepth - 0.01),
              sofaMat
            );
            seatCush.position.set(cx, seatTopY - seatCushH / 2, D / 2 - backZoneD - seatDepth / 2);
            seatCush.castShadow = !isSoftwareGl;
            seatCush.receiveShadow = true;
            furnGroup.add(seatCush);

            const backCush = new THREE.Mesh(
              new THREE.BoxGeometry(cushW - 0.012, 0.5, Math.max(0.14, backZoneD - backThick)),
              sofaMat
            );
            backCush.position.set(cx, seatTopY + 0.23, D / 2 - backThick - 0.09);
            backCush.rotation.x = 0.12;
            furnGroup.add(backCush);
          }

          // Continuous South backrest frame (2.60 m) + 3 segmented quilted headrest pillows
          const southBackFrame = new THREE.Mesh(
            new THREE.BoxGeometry(W, backH - 0.14, backThick),
            sofaMat
          );
          southBackFrame.position.set(0, floorY + 0.04 + (backH - 0.14) / 2, D / 2 - backThick / 2);
          southBackFrame.castShadow = !isSoftwareGl;
          furnGroup.add(southBackFrame);

          const headCount = 3;
          const headGap = 0.022;
          const headW = (W - headGap * (headCount - 1)) / headCount;
          const headH = 0.17;
          for (let hi = 0; hi < headCount; hi++) {
            const hx = -W / 2 + headW / 2 + hi * (headW + headGap);
            const headPill = new THREE.Mesh(
              new THREE.BoxGeometry(headW, headH, backThick + 0.03),
              sofaMat
            );
            headPill.position.set(hx, floorY + backH - headH / 2 - 0.01, D / 2 - backThick / 2);
            headPill.castShadow = !isSoftwareGl;
            furnGroup.add(headPill);
          }
          // Vertical module seam between West corner block and South 2-seat section
          const rearSeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.01, backH - 0.18, 0.008),
            sofaSeamMat
          );
          rearSeam.position.set(-W / 2 + westWingW, floorY + (backH - 0.14) / 2 + 0.02, D / 2 - 0.002);
          furnGroup.add(rearSeam);

          // West wing (facing East +X along Vetrata Ovest) running North (-Z) from corner to ottoman
          const westRunD = D - wingD;
          const westZ = -D / 2 + westRunD / 2;
          const westX = -W / 2 + westWingW / 2;
          const westBackThick = 0.25;

          const westBase = new THREE.Mesh(new THREE.BoxGeometry(westWingW, baseH, westRunD), sofaMat);
          westBase.position.set(westX, baseY, westZ);
          westBase.castShadow = !isSoftwareGl;
          westBase.receiveShadow = true;
          furnGroup.add(westBase);

          // Backless square ottoman end at the North tip (-Z) + folded cream throw
          const ottoLen = 0.62;
          const seatWestD = westRunD - ottoLen;
          const westSeatCush = new THREE.Mesh(
            new THREE.BoxGeometry(cushW - 0.01, seatCushH, seatWestD - 0.015),
            sofaMat
          );
          westSeatCush.position.set(
            -W / 2 + westBackZoneW + cushW / 2,
            seatTopY - seatCushH / 2,
            -D / 2 + ottoLen + seatWestD / 2
          );
          westSeatCush.castShadow = !isSoftwareGl;
          furnGroup.add(westSeatCush);

          const westBackFrame = new THREE.Mesh(
            new THREE.BoxGeometry(westBackThick, backH - 0.04, D - ottoLen),
            sofaMat
          );
          westBackFrame.position.set(
            -W / 2 + westBackThick / 2,
            floorY + 0.04 + (backH - 0.04) / 2,
            ottoLen / 2
          );
          westBackFrame.castShadow = !isSoftwareGl;
          furnGroup.add(westBackFrame);

          const westBackCushLen = Math.max(0.24, seatWestD + 0.08);
          const westBackCush = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.16, westBackZoneW - westBackThick), 0.5, westBackCushLen),
            sofaMat
          );
          westBackCush.position.set(
            -W / 2 + westBackThick + (westBackZoneW - westBackThick) / 2,
            seatTopY + 0.23,
            -D / 2 + ottoLen + westBackCushLen / 2
          );
          westBackCush.rotation.z = -0.12;
          furnGroup.add(westBackCush);

          // North Ottoman block + seam + folded beige knit throw
          const ottoCush = new THREE.Mesh(
            new THREE.BoxGeometry(westWingW - 0.02, seatCushH, ottoLen - 0.02),
            sofaMat
          );
          ottoCush.position.set(westX, seatTopY - seatCushH / 2, -D / 2 + ottoLen / 2);
          ottoCush.castShadow = !isSoftwareGl;
          furnGroup.add(ottoCush);

          const ottoThrow = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.065, 0.34),
            sofaSeamMat
          );
          ottoThrow.position.set(westX - 0.06, seatTopY + 0.032, -D / 2 + ottoLen / 2);
          furnGroup.add(ottoThrow);

          // Subtle dark corner feet
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const ft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.06), footMat);
              ft.position.set(sx * (W / 2 - 0.08), floorY + 0.028, sz * (D / 2 - 0.08));
              furnGroup.add(ft);
            }
          }

          // Crimson & Taupe Accent Throw Pillows + Draped Red Blanket
          const pEast1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.34), taupePillowMat);
          pEast1.position.set(W / 2 - armW - 0.09, seatTopY + 0.15, southZ + 0.06);
          pEast1.rotation.z = 0.28;
          furnGroup.add(pEast1);

          const pEast2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.24), crimsonMat);
          pEast2.position.set(W / 2 - armW - 0.15, seatTopY + 0.1, southZ - 0.04);
          pEast2.rotation.z = 0.38;
          furnGroup.add(pEast2);

          const pCorner1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.09), crimsonMat);
          pCorner1.position.set(-W / 2 + westBackZoneW + 0.24, seatTopY + 0.16, southZ + 0.08);
          pCorner1.rotation.set(0.24, 0.2, 0);
          furnGroup.add(pCorner1);

          const pCorner2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.34), crimsonMat);
          pCorner2.position.set(-W / 2 + westBackZoneW + 0.1, seatTopY + 0.16, westZ + 0.18);
          pCorner2.rotation.z = -0.22;
          furnGroup.add(pCorner2);

          const redBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.56), crimsonMat);
          redBlanket.position.set(westX + 0.14, seatTopY + 0.025, westZ + 0.15);
          redBlanket.rotation.y = 0.28;
          furnGroup.add(redBlanket);

          // L-shaped raycast proxies & highlights so empty open floor inside the L still selects the rug underneath
          useCustomSelectionParts = true;
          const wingProxies: Array<{ w: number; h: number; d: number; x: number; z: number }> = [
            { w: W + 0.03, h: furn.heightM, d: wingD + 0.03, x: 0, z: southZ },
            { w: westWingW + 0.03, h: furn.heightM, d: westRunD + 0.03, x: westX, z: westZ },
          ];
          for (const wp of wingProxies) {
            const pGeo = new THREE.BoxGeometry(wp.w, wp.h, wp.d);
            const wProxy = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ visible: false }));
            wProxy.position.set(wp.x, wp.h / 2, wp.z);
            wProxy.layers.enable(1);
            wProxy.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            furnGroup.add(wProxy);
            clickableTargets.push(wProxy);

            const wHlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const wHl = new THREE.LineSegments(new THREE.EdgesGeometry(pGeo), wHlMat);
            wHl.position.copy(wProxy.position);
            furnGroup.add(wHl);
            customHighlightMats.push(wHlMat);

            const wGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const wGlow = new THREE.Mesh(new THREE.PlaneGeometry(wp.w - 0.04, wp.d - 0.04), wGlowMat);
            wGlow.rotation.x = -Math.PI / 2;
            wGlow.position.set(wp.x, 0.45, wp.z);
            wGlow.renderOrder = 4;
            furnGroup.add(wGlow);
            customTopGlowMats.push(wGlowMat);
          }
          }
        } else if (furn.kind === 'piano') {
          // Upright Mahogany/Walnut Acoustic Piano + Large Pierced Bronze Mandala Medallion + Round Grey Pouf (rotated so +Z local faces North -Z into Salone)
          const pianoSub = new THREE.Group();
          pianoSub.rotation.y = furn.orientation === 'sud' ? Math.PI : 0;
          furnGroup.add(pianoSub);

          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.45, D + 0.24),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0.14, floorY + 0.002, 0);
          pianoSub.add(shadowPlane);

          const mahogDarkMat = new THREE.MeshStandardMaterial({
            color: 0x4b2615,
            roughness: 0.34,
            metalness: 0.08,
          });
          const mahogWarmMat = new THREE.MeshStandardMaterial({
            color: 0x703b1e,
            roughness: 0.38,
            metalness: 0.05,
          });
          const pianoBrassMat = new THREE.MeshStandardMaterial({
            color: 0xc59f4e,
            roughness: 0.26,
            metalness: 0.85,
          });
          const keyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.22 });
          const keyBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28 });

          // Main upright piano body
          const cabDepth = D * 0.64;
          const cabCenterZ = -D / 2 + cabDepth / 2;
          const cabinet = new THREE.Mesh(
            new THREE.BoxGeometry(W, H - floorY, cabDepth),
            mahogDarkMat
          );
          cabinet.position.set(0, floorY + (H - floorY) / 2, cabCenterZ);
          cabinet.castShadow = !isSoftwareGl;
          cabinet.receiveShadow = true;
          pianoSub.add(cabinet);

          // Upper front sunburst veneer panel
          const upperPanel = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.14, 0.3, 0.016),
            mahogWarmMat
          );
          upperPanel.position.set(0, H - 0.2, cabCenterZ + cabDepth / 2 + 0.006);
          pianoSub.add(upperPanel);

          // Top lid cap
          const topLid = new THREE.Mesh(
            new THREE.BoxGeometry(W + 0.03, 0.028, cabDepth + 0.04),
            mahogDarkMat
          );
          topLid.position.set(0, H - 0.014, cabCenterZ + 0.01);
          pianoSub.add(topLid);

          // Projecting keybed + end cheeks + support legs
          const keybedY = 0.72;
          const keybedD = D - cabDepth;
          const keybedCenterZ = cabCenterZ + cabDepth / 2 + keybedD / 2;
          const keybed = new THREE.Mesh(
            new THREE.BoxGeometry(W, 0.048, keybedD),
            mahogDarkMat
          );
          keybed.position.set(0, keybedY, keybedCenterZ);
          keybed.castShadow = !isSoftwareGl;
          pianoSub.add(keybed);

          for (const sx of [-1, 1]) {
            const leg = new THREE.Mesh(
              new THREE.BoxGeometry(0.055, keybedY - floorY - 0.02, 0.055),
              mahogDarkMat
            );
            leg.position.set(
              sx * (W / 2 - 0.06),
              floorY + (keybedY - floorY - 0.02) / 2,
              keybedCenterZ + keybedD / 2 - 0.05
            );
            pianoSub.add(leg);
          }

          // White & black piano keyboard strip
          const keysW = W - 0.16;
          const whiteKeys = new THREE.Mesh(
            new THREE.BoxGeometry(keysW, 0.022, keybedD - 0.06),
            keyWhiteMat
          );
          whiteKeys.position.set(0, keybedY + 0.032, keybedCenterZ - 0.01);
          pianoSub.add(whiteKeys);

          const blackKeyGeo = new THREE.BoxGeometry(0.014, 0.016, (keybedD - 0.08) * 0.62);
          for (let ki = -14; ki <= 14; ki++) {
            const mod = ((ki % 7) + 7) % 7;
            if (mod === 2 || mod === 6) continue;
            const bk = new THREE.Mesh(blackKeyGeo, keyBlackMat);
            bk.position.set(ki * 0.038, keybedY + 0.045, keybedCenterZ - 0.045);
            pianoSub.add(bk);
          }

          // 3 brass foot pedals at center bottom
          for (const px of [-0.055, 0, 0.055]) {
            const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.06), pianoBrassMat);
            pedal.position.set(px, floorY + 0.035, cabCenterZ + cabDepth / 2 + 0.025);
            pianoSub.add(pedal);
          }

          // Top-of-piano planters & floral accents
          const potMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 });
          const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4f28, roughness: 0.82 });
          const redDecorMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.62 });
          const potL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.1, 12), potMat);
          potL.position.set(-W / 2 + 0.14, H + 0.05, cabCenterZ);
          pianoSub.add(potL);
          const bushL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), leafMat);
          bushL.position.set(-W / 2 + 0.14, H + 0.14, cabCenterZ);
          pianoSub.add(bushL);

          const vaseR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 12), potMat);
          vaseR.position.set(W / 2 - 0.18, H + 0.07, cabCenterZ);
          pianoSub.add(vaseR);
          const bouquetR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), redDecorMat);
          bouquetR.position.set(W / 2 - 0.18, H + 0.18, cabCenterZ);
          pianoSub.add(bouquetR);

          // Round Grey Fabric Storage Pouf beside West end of Piano (local +X with 180° Y rotation)
          const poufMat = new THREE.MeshStandardMaterial({
            map: cachedFabricTex,
            color: 0xb5b0a8,
            roughness: 0.9,
          });
          const poufX = W / 2 + 0.17;
          const poufZ = 0.12;
          const poufR = 0.165;
          const poufH = 0.4;
          const poufBody = new THREE.Mesh(
            new THREE.CylinderGeometry(poufR, poufR * 0.96, poufH - 0.05, 24),
            poufMat
          );
          poufBody.position.set(poufX, floorY + (poufH - 0.05) / 2, poufZ);
          poufBody.castShadow = !isSoftwareGl;
          pianoSub.add(poufBody);

          const poufLid = new THREE.Mesh(
            new THREE.CylinderGeometry(poufR + 0.008, poufR + 0.008, 0.06, 24),
            poufMat
          );
          poufLid.position.set(poufX, floorY + poufH - 0.025, poufZ);
          poufLid.castShadow = !isSoftwareGl;
          pianoSub.add(poufLid);

          const poufCushion = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.06, 0.24),
            redDecorMat
          );
          poufCushion.position.set(poufX, floorY + poufH + 0.03, poufZ);
          poufCushion.rotation.y = 0.4;
          pianoSub.add(poufCushion);
        } else if (furn.kind === 'wall_medallion') {
          // Large Antique-Bronze Pierced Round Mandala Wall Medallion above Piano
          const medMat = new THREE.MeshStandardMaterial({
            color: 0x8b7251,
            roughness: 0.44,
            metalness: 0.54,
            side: THREE.DoubleSide,
          });
          const medGroup = new THREE.Group();
          medGroup.position.set(0, furn.heightM / 2, 0);
          medGroup.rotation.y = furn.orientation === 'sud' ? Math.PI : 0;
          furnGroup.add(medGroup);

          for (const [rIn, rOut] of [
            [0.52, 0.555],
            [0.37, 0.41],
            [0.22, 0.255],
            [0.08, 0.115],
          ]) {
            const ring = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 40), medMat);
            medGroup.add(ring);
          }
          const medCore = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), medMat);
          medGroup.add(medCore);

          const spokeGeo = new THREE.BoxGeometry(0.016, 1.08, 0.008);
          for (let si = 0; si < 12; si++) {
            const spoke = new THREE.Mesh(spokeGeo, medMat);
            spoke.rotation.z = (si / 12) * Math.PI;
            medGroup.add(spoke);
          }

          useCustomSelectionParts = true;
          const mProxyGeo = new THREE.BoxGeometry(furn.widthM + 0.04, furn.heightM + 0.04, 0.08);
          const mProxy = new THREE.Mesh(mProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          mProxy.layers.enable(1);
          mProxy.userData.selection = {
            kind: 'furniture',
            furniture: furn,
          } satisfies MappaSelection;
          medGroup.add(mProxy);
          clickableTargets.push(mProxy);

          const mHlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const mHl = new THREE.LineSegments(new THREE.EdgesGeometry(mProxyGeo), mHlMat);
          medGroup.add(mHl);
          customHighlightMats.push(mHlMat);

          const mGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const mGlow = new THREE.Mesh(new THREE.CircleGeometry(0.56, 36), mGlowMat);
          mGlow.position.set(0, 0, 0.012);
          mGlow.renderOrder = 4;
          medGroup.add(mGlow);
          customTopGlowMats.push(mGlowMat);
        } else if (furn.kind === 'nightstand') {
          // Comodino (Light Dove-Gray 2-Drawer Nightstand with Dark Inset Top)
          const nsSub = new THREE.Group();
          nsSub.rotation.y = furn.orientation === 'ovest' ? -Math.PI / 2 : 0;
          furnGroup.add(nsSub);

          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.14, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          nsSub.add(shadowPlane);

          // Recessed dark plinth base
          const plinthH = 0.032;
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.04, plinthH, D - 0.04),
            nsGapMat
          );
          plinth.position.set(0, floorY + plinthH / 2, 0);
          nsSub.add(plinth);

          // Main body carcase
          const bodyH = H - plinthH - 0.014;
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(W, bodyH, D - 0.022),
            nsBodyMat
          );
          body.position.set(0, floorY + plinthH + bodyH / 2, -0.011);
          body.castShadow = !isSoftwareGl;
          body.receiveShadow = true;
          nsSub.add(body);

          // Top perimeter rim & darker taupe/glass inset surface
          const topRim = new THREE.Mesh(
            new THREE.BoxGeometry(W, 0.014, D - 0.022),
            nsBodyMat
          );
          topRim.position.set(0, floorY + H - 0.007, -0.011);
          nsSub.add(topRim);

          const topInset = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.036, 0.006, D - 0.056),
            nsTopInsetMat
          );
          topInset.position.set(0, floorY + H + 0.002, -0.011);
          nsSub.add(topInset);

          // Two sliding front drawers with matching dove-gray interior boxes
          const nsInnerShadeMat = new THREE.MeshStandardMaterial({
            color: 0xb0ada6,
            roughness: 0.58,
            metalness: 0.03,
          });
          const nsRecessBack = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.max(0.08, W - 0.04), Math.max(0.08, bodyH - 0.03)),
            nsInnerShadeMat
          );
          nsRecessBack.position.set(0, floorY + plinthH + bodyH / 2, D / 2 - 0.021);
          nsSub.add(nsRecessBack);

          const drawerH = (bodyH - 0.026) / 2;
          const nsBoxDepth = Math.min(0.28, Math.max(0.1, D - 0.022 - 0.032));
          const localNsDrawers: THREE.Group[] = [];
          for (let dIdx = 0; dIdx < 2; dIdx++) {
            const dy = floorY + plinthH + 0.008 + drawerH / 2 + dIdx * (drawerH + 0.012);
            const nsGrp = new THREE.Group();
            nsGrp.position.set(0, dy, 0);

            const frontW = W - 0.008;
            const frontT = 0.022;
            const frontZ = D / 2 - frontT / 2;
            const drawerMesh = new THREE.Mesh(
              new THREE.BoxGeometry(frontW, drawerH, frontT),
              nsBodyMat
            );
            drawerMesh.position.set(0, 0, frontZ);
            drawerMesh.castShadow = !isSoftwareGl;
            nsGrp.add(drawerMesh);

            const fEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(frontW, drawerH, frontT)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x78716c,
                transparent: true,
                opacity: 0.44,
              })
            );
            fEdges.position.copy(drawerMesh.position);
            nsGrp.add(fEdges);

            const wallT = 0.012;
            const innerW = Math.max(0.08, frontW - 0.04);
            const innerH = Math.max(0.04, drawerH - 0.028);
            const backFaceZ = frontZ - frontT / 2;
            const boxCz = backFaceZ - nsBoxDepth / 2;
            for (const sx of [-1, 1] as const) {
              const sWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallT, innerH, nsBoxDepth),
                nsBodyMat
              );
              sWall.position.set(sx * (innerW / 2 - wallT / 2), -drawerH / 2 + 0.012 + innerH / 2, boxCz);
              nsGrp.add(sWall);
            }
            const bWall = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.06, innerW - wallT * 2), innerH, wallT),
              nsBodyMat
            );
            bWall.position.set(0, -drawerH / 2 + 0.012 + innerH / 2, backFaceZ - nsBoxDepth + wallT / 2);
            nsGrp.add(bWall);
            const bFloor = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.06, innerW - wallT * 2), 0.01, Math.max(0.06, nsBoxDepth - wallT)),
              nsInnerShadeMat
            );
            bFloor.position.set(0, -drawerH / 2 + 0.017, boxCz + wallT / 2);
            nsGrp.add(bFloor);

            nsSub.add(nsGrp);
            localNsDrawers.push(nsGrp);

            // Subtle finger-pull shadow line on carcase front behind closed drawer
            const reveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.014, 0.006, 0.004),
              nsGapMat
            );
            reveal.position.set(0, dy + drawerH / 2 + 0.003, D / 2 - 0.02);
            nsSub.add(reveal);
          }
          nightstandDrawersById.set(furn.id, localNsDrawers);

          const nsEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, bodyH, D - 0.022)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          nsEdges.position.set(0, floorY + plinthH + bodyH / 2, -0.011);
          nsSub.add(nsEdges);
        } else if (furn.kind === 'bath_vanity') {
          const vanityGroup = new THREE.Group();
          if (furn.orientation === 'sud') vanityGroup.rotation.y = Math.PI;
          else if (furn.orientation === 'est') vanityGroup.rotation.y = -Math.PI / 2;
          else if (furn.orientation === 'ovest') vanityGroup.rotation.y = Math.PI / 2;
          furnGroup.add(vanityGroup);

          if (furn.roomId === 'bagno_principale') {
            // Bagno Principale: Mobile a terra in rovere naturale (2 cassetti), consolle bianca integrata, 2 miscelatori, portasalviette nero a destra (ovest)
            const oakMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x9c7b53 : 0xc09b6d,
              roughness: 0.56,
              metalness: 0.02,
            });
            const oakDarkMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x745a3b : 0x96754d,
              roughness: 0.65,
            });
            const plinthMat = new THREE.MeshStandardMaterial({
              color: 0x27272a,
              roughness: 0.72,
            });
            const consoleWhiteMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              roughness: 0.16,
              metalness: 0.03,
            });
            const basinFloorMat = new THREE.MeshStandardMaterial({
              color: 0xe2e8f0,
              roughness: 0.2,
            });
            const chromeMat = new THREE.MeshStandardMaterial({
              color: 0xe4e4e7,
              roughness: 0.16,
              metalness: 0.94,
            });
            const blackMat = new THREE.MeshStandardMaterial({
              color: 0x18181b,
              roughness: 0.82,
            });

            const W = furn.widthM;
            const D = furn.depthM;
            const plinthH = 0.035;
            const cabH = 0.695;
            const cabTopY = plinthH + cabH; // 0.73 m
            const consoleH = furn.heightM - cabTopY; // 0.12 m
            const sideThick = 0.022;
            const drawerW = W - sideThick * 2 - 0.008;

            // Recessed dark bottom plinth
            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.03, plinthH, D - 0.03),
              plinthMat
            );
            plinth.position.set(0, plinthH / 2, -0.008);
            vanityGroup.add(plinth);

            // Oak carcass + left/right side panels
            const cabBody = new THREE.Mesh(
              new THREE.BoxGeometry(W, cabH, D - 0.02),
              oakMat
            );
            cabBody.position.set(0, plinthH + cabH / 2, -0.01);
            cabBody.castShadow = !isSoftwareGl;
            cabBody.receiveShadow = true;
            vanityGroup.add(cabBody);

            for (const sx of [-1, 1]) {
              const sidePanel = new THREE.Mesh(
                new THREE.BoxGeometry(sideThick, cabH, D),
                oakMat
              );
              sidePanel.position.set(sx * (W / 2 - sideThick / 2), plinthH + cabH / 2, 0);
              sidePanel.castShadow = !isSoftwareGl;
              vanityGroup.add(sidePanel);
            }

            // 2 wide sliding horizontal drawers with matching oak interior boxes
            const oakInnerShadeMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x876a46 : 0xad8a5e,
              roughness: 0.62,
              metalness: 0.02,
            });
            const bpRecessBack = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.1, drawerW), Math.max(0.1, cabH - 0.03)),
              oakInnerShadeMat
            );
            bpRecessBack.position.set(0, plinthH + cabH / 2, D / 2 - 0.019);
            vanityGroup.add(bpRecessBack);

            const dH = (cabH - 0.018) / 2;
            const bpBoxDepth = Math.min(0.32, Math.max(0.12, D - 0.02 - 0.04));
            const localBpDrawers: THREE.Group[] = [];
            for (const dIdx of [0, 1]) {
              const dy = plinthH + 0.006 + dH / 2 + dIdx * (dH + 0.01);
              const dGrp = new THREE.Group();
              dGrp.position.set(0, dy, 0);

              const frontT = 0.02;
              const frontZ = D / 2 - frontT / 2;
              const drawer = new THREE.Mesh(
                new THREE.BoxGeometry(drawerW, dH, frontT),
                oakMat
              );
              drawer.position.set(0, 0, frontZ);
              drawer.castShadow = !isSoftwareGl;
              dGrp.add(drawer);

              const fEdges = new THREE.LineSegments(
                new THREE.EdgesGeometry(new THREE.BoxGeometry(drawerW, dH, frontT)),
                new THREE.LineBasicMaterial({
                  color: dark ? 0x52525b : 0x78716c,
                  transparent: true,
                  opacity: 0.4,
                })
              );
              fEdges.position.copy(drawer.position);
              dGrp.add(fEdges);

              const wallT = 0.016;
              const innerW = Math.max(0.1, drawerW - 0.04);
              const innerH = Math.max(0.05, dH - 0.034);
              const backFaceZ = frontZ - frontT / 2;
              const boxCz = backFaceZ - bpBoxDepth / 2;
              for (const sx of [-1, 1] as const) {
                const sWall = new THREE.Mesh(
                  new THREE.BoxGeometry(wallT, innerH, bpBoxDepth),
                  oakMat
                );
                sWall.position.set(sx * (innerW / 2 - wallT / 2), -dH / 2 + 0.016 + innerH / 2, boxCz);
                dGrp.add(sWall);
              }
              const bWall = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), innerH, wallT),
                oakMat
              );
              bWall.position.set(0, -dH / 2 + 0.016 + innerH / 2, backFaceZ - bpBoxDepth + wallT / 2);
              dGrp.add(bWall);
              const bFloor = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), 0.012, Math.max(0.08, bpBoxDepth - wallT)),
                oakInnerShadeMat
              );
              bFloor.position.set(0, -dH / 2 + 0.022, boxCz + wallT / 2);
              dGrp.add(bFloor);

              vanityGroup.add(dGrp);
              localBpDrawers.push(dGrp);
            }
            bathPrincipaleDrawerGroups = localBpDrawers;

            const groove = new THREE.Mesh(
              new THREE.BoxGeometry(drawerW, 0.009, 0.004),
              oakDarkMat
            );
            groove.position.set(0, plinthH + dH + 0.011, D / 2 - 0.018);
            vanityGroup.add(groove);

            const vanEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(W, cabH, D - 0.02)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x52525b : 0x78716c,
                transparent: true,
                opacity: 0.42,
              })
            );
            vanEdges.position.set(0, plinthH + cabH / 2, -0.01);
            vanityGroup.add(vanEdges);

            // White rectangular integrated console sink (with basin recess & twin taps)
            const conW = W + 0.012;
            const conD = D + 0.014;
            const basinW = conW - 0.14;
            const basinD = conD - 0.18;
            const basinCenterZ = 0.045;
            const rimThick = 0.07;

            // Lower deck slab + side/front/back rim walls forming recessed rectangular washbasin
            const baseSlab = new THREE.Mesh(
              new THREE.BoxGeometry(conW, 0.036, conD),
              consoleWhiteMat
            );
            baseSlab.position.set(0, cabTopY + 0.018, 0.004);
            baseSlab.castShadow = !isSoftwareGl;
            baseSlab.receiveShadow = true;
            vanityGroup.add(baseSlab);

            const backDeckD = 0.115;
            const backDeck = new THREE.Mesh(
              new THREE.BoxGeometry(conW, consoleH, backDeckD),
              consoleWhiteMat
            );
            backDeck.position.set(0, cabTopY + consoleH / 2, -conD / 2 + backDeckD / 2 + 0.004);
            backDeck.castShadow = !isSoftwareGl;
            vanityGroup.add(backDeck);

            const frontApronD = 0.055;
            const frontApron = new THREE.Mesh(
              new THREE.BoxGeometry(conW, consoleH, frontApronD),
              consoleWhiteMat
            );
            frontApron.position.set(0, cabTopY + consoleH / 2, conD / 2 - frontApronD / 2 + 0.004);
            frontApron.castShadow = !isSoftwareGl;
            vanityGroup.add(frontApron);

            for (const sx of [-1, 1]) {
              const sideApron = new THREE.Mesh(
                new THREE.BoxGeometry(rimThick, consoleH, conD),
                consoleWhiteMat
              );
              sideApron.position.set(sx * (conW / 2 - rimThick / 2), cabTopY + consoleH / 2, 0.004);
              vanityGroup.add(sideApron);
            }

            const basinFloor = new THREE.Mesh(
              new THREE.BoxGeometry(basinW, 0.012, basinD),
              basinFloorMat
            );
            basinFloor.position.set(0, cabTopY + 0.04, basinCenterZ);
            vanityGroup.add(basinFloor);

            const drain = new THREE.Mesh(
              new THREE.CylinderGeometry(0.022, 0.022, 0.006, 18),
              chromeMat
            );
            drain.position.set(0, cabTopY + 0.047, basinCenterZ);
            vanityGroup.add(drain);

            // Twin chrome basin mixers on rear deck (left & right)
            const deckY = cabTopY + consoleH;
            const tapZ = -conD / 2 + 0.068;
            for (const tx of [-0.34, 0.34]) {
              const stem = new THREE.Mesh(
                new THREE.CylinderGeometry(0.018, 0.022, 0.145, 16),
                chromeMat
              );
              stem.position.set(tx, deckY + 0.072, tapZ);
              vanityGroup.add(stem);

              const spout = new THREE.Mesh(
                new THREE.BoxGeometry(0.02, 0.014, 0.105),
                chromeMat
              );
              spout.position.set(tx, deckY + 0.115, tapZ + 0.05);
              vanityGroup.add(spout);

              const lever = new THREE.Mesh(
                new THREE.BoxGeometry(0.014, 0.012, 0.065),
                chromeMat
              );
              lever.position.set(tx, deckY + 0.152, tapZ + 0.015);
              lever.rotation.x = 0.15;
              vanityGroup.add(lever);
            }

            // West side (local +X with 180° Y rotation) chrome towel rail + black folded towel
            const barX = W / 2 + 0.02;
            for (const bz of [-0.15, 0.15]) {
              const bracket = new THREE.Mesh(
                new THREE.BoxGeometry(0.024, 0.016, 0.016),
                chromeMat
              );
              bracket.position.set(W / 2 + 0.01, cabTopY - 0.05, bz);
              vanityGroup.add(bracket);
            }
            const towelBar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.006, 0.006, 0.34, 10),
              chromeMat
            );
            towelBar.rotation.x = Math.PI / 2;
            towelBar.position.set(barX, cabTopY - 0.05, 0);
            vanityGroup.add(towelBar);

            const blackTowel = new THREE.Mesh(
              new THREE.BoxGeometry(0.026, 0.21, 0.25),
              blackMat
            );
            blackTowel.position.set(barX + 0.004, cabTopY - 0.145, 0.01);
            vanityGroup.add(blackTowel);

            // Countertop accessories (center black soap dispensers on tray + West soap dish + East small vase)
            const centerTray = new THREE.Mesh(
              new THREE.BoxGeometry(0.20, 0.012, 0.09),
              blackMat
            );
            centerTray.position.set(0, deckY + 0.006, tapZ + 0.01);
            vanityGroup.add(centerTray);

            for (const dx of [-0.045, 0.045]) {
              const pump = new THREE.Mesh(
                new THREE.CylinderGeometry(0.026, 0.028, 0.095, 14),
                blackMat
              );
              pump.position.set(dx, deckY + 0.056, tapZ + 0.01);
              vanityGroup.add(pump);
            }

            const soapDish = new THREE.Mesh(
              new THREE.CylinderGeometry(0.036, 0.036, 0.014, 14),
              blackMat
            );
            soapDish.position.set(0.18, deckY + 0.007, tapZ + 0.015);
            vanityGroup.add(soapDish);

            const miniVase = new THREE.Mesh(
              new THREE.CylinderGeometry(0.028, 0.024, 0.085, 12),
              new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, transparent: true, opacity: 0.72 })
            );
            miniVase.position.set(-W / 2 + 0.12, deckY + 0.042, tapZ + 0.01);
            vanityGroup.add(miniVase);
          } else {
            const cabMat = new THREE.MeshStandardMaterial({
              color: dark ? 0xbab6ae : 0xdcd9d2,
              roughness: 0.62,
              metalness: 0.02,
            });
            const grooveMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x52525b : 0x9ca3af,
              roughness: 0.7,
            });
            const topWhiteMat = new THREE.MeshStandardMaterial({
              color: 0xf8fafc,
              roughness: 0.28,
              metalness: 0.02,
            });
            const ceramicMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              roughness: 0.14,
              metalness: 0.03,
            });
            const chromeMat = new THREE.MeshStandardMaterial({
              color: 0xe4e4e7,
              roughness: 0.18,
              metalness: 0.92,
            });
            const towelMat = new THREE.MeshStandardMaterial({
              color: 0x6c9a76,
              roughness: 0.9,
            });

            const W = furn.widthM;
            const D = furn.depthM;
            const cabH = 0.50;
            const topH = 0.024;
            const topY = cabH + topH;

            // Carcass + 2 front drawers
            const cabBody = new THREE.Mesh(
              new THREE.BoxGeometry(W, cabH, D - 0.018),
              cabMat
            );
            cabBody.position.set(0, cabH / 2, -0.009);
            cabBody.castShadow = !isSoftwareGl;
            cabBody.receiveShadow = true;
            vanityGroup.add(cabBody);

            // 2 sliding horizontal drawers with matching light greige interior boxes
            const boInnerShadeMat = new THREE.MeshStandardMaterial({
              color: dark ? 0xa5a199 : 0xc9c5bd,
              roughness: 0.65,
              metalness: 0.02,
            });
            const boRecessBack = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.1, W - 0.03), Math.max(0.1, cabH - 0.03)),
              boInnerShadeMat
            );
            boRecessBack.position.set(0, cabH / 2, D / 2 - 0.017);
            vanityGroup.add(boRecessBack);

            const boBoxDepth = Math.min(0.3, Math.max(0.1, D - 0.018 - 0.035));
            const localBoDrawers: THREE.Group[] = [];
            for (const dy of [0.123, 0.375]) {
              const dGrp = new THREE.Group();
              dGrp.position.set(0, dy, 0);

              const frontW = W - 0.006;
              const frontH = 0.242;
              const frontT = 0.018;
              const frontZ = D / 2 - frontT / 2;
              const drawer = new THREE.Mesh(
                new THREE.BoxGeometry(frontW, frontH, frontT),
                cabMat
              );
              drawer.position.set(0, 0, frontZ);
              drawer.castShadow = !isSoftwareGl;
              dGrp.add(drawer);

              const fEdges = new THREE.LineSegments(
                new THREE.EdgesGeometry(new THREE.BoxGeometry(frontW, frontH, frontT)),
                new THREE.LineBasicMaterial({
                  color: dark ? 0x71717a : 0xa1a1aa,
                  transparent: true,
                  opacity: 0.4,
                })
              );
              fEdges.position.copy(drawer.position);
              dGrp.add(fEdges);

              const wallT = 0.014;
              const innerW = Math.max(0.1, frontW - 0.04);
              const innerH = Math.max(0.05, frontH - 0.034);
              const backFaceZ = frontZ - frontT / 2;
              const boxCz = backFaceZ - boBoxDepth / 2;
              for (const sx of [-1, 1] as const) {
                const sWall = new THREE.Mesh(
                  new THREE.BoxGeometry(wallT, innerH, boBoxDepth),
                  cabMat
                );
                sWall.position.set(sx * (innerW / 2 - wallT / 2), -frontH / 2 + 0.014 + innerH / 2, boxCz);
                dGrp.add(sWall);
              }
              const bWall = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), innerH, wallT),
                cabMat
              );
              bWall.position.set(0, -frontH / 2 + 0.014 + innerH / 2, backFaceZ - boBoxDepth + wallT / 2);
              dGrp.add(bWall);
              const bFloor = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.08, innerW - wallT * 2), 0.012, Math.max(0.08, boBoxDepth - wallT)),
                boInnerShadeMat
              );
              bFloor.position.set(0, -frontH / 2 + 0.02, boxCz + wallT / 2);
              dGrp.add(bFloor);

              vanityGroup.add(dGrp);
              localBoDrawers.push(dGrp);
            }
            bathOspitiDrawerGroups = localBoDrawers;

            const reveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.01, 0.006, 0.004),
              grooveMat
            );
            reveal.position.set(0, 0.249, D / 2 - 0.016);
            vanityGroup.add(reveal);

            const vanEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(W, cabH, D - 0.018)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0xa1a1aa,
                transparent: true,
                opacity: 0.42,
              })
            );
            vanEdges.position.set(0, cabH / 2, -0.009);
            vanityGroup.add(vanEdges);

            // Crisp white countertop slab
            const counter = new THREE.Mesh(
              new THREE.BoxGeometry(W + 0.008, topH, D + 0.008),
              topWhiteMat
            );
            counter.position.set(0, cabH + topH / 2, 0.002);
            counter.castShadow = !isSoftwareGl;
            counter.receiveShadow = true;
            vanityGroup.add(counter);

            // Oval white ceramic vessel sink + interior basin + drain
            const isShallowVanity = D < 0.41;
            const sinkX = 0.04;
            const sinkZ = isShallowVanity ? 0.02 : 0.025;
            const sinkH = 0.125;
            const sinkScaleZ = isShallowVanity ? 0.8 : 0.92;
            const sinkOuter = new THREE.Mesh(
              new THREE.CylinderGeometry(0.185, 0.14, sinkH, 32, 1, false),
              ceramicMat
            );
            sinkOuter.scale.set(1.25, 1, sinkScaleZ);
            sinkOuter.position.set(sinkX, topY + sinkH / 2, sinkZ);
            sinkOuter.castShadow = !isSoftwareGl;
            vanityGroup.add(sinkOuter);

            const sinkInner = new THREE.Mesh(
              new THREE.CylinderGeometry(0.165, 0.12, 0.025, 28),
              new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22 })
            );
            sinkInner.scale.set(1.22, 1, sinkScaleZ - 0.04);
            sinkInner.position.set(sinkX, topY + sinkH - 0.011, sinkZ);
            vanityGroup.add(sinkInner);

            const sinkDrain = new THREE.Mesh(
              new THREE.CylinderGeometry(0.018, 0.018, 0.008, 16),
              chromeMat
            );
            sinkDrain.position.set(sinkX, topY + sinkH + 0.002, sinkZ);
            vanityGroup.add(sinkDrain);

            // Tall chrome basin mixer behind sink
            const tapStemZ = -D / 2 + 0.045;
            const tapStem = new THREE.Mesh(
              new THREE.CylinderGeometry(0.015, 0.019, 0.21, 16),
              chromeMat
            );
            tapStem.position.set(sinkX, topY + 0.105, tapStemZ);
            vanityGroup.add(tapStem);

            const tapSpout = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, 0.014, 0.105),
              chromeMat
            );
            tapSpout.position.set(sinkX, topY + 0.19, tapStemZ + 0.046);
            vanityGroup.add(tapSpout);

            const tapLever = new THREE.Mesh(
              new THREE.BoxGeometry(0.012, 0.012, 0.055),
              chromeMat
            );
            tapLever.position.set(sinkX, topY + 0.215, tapStemZ + 0.01);
            tapLever.rotation.x = 0.22;
            vanityGroup.add(tapLever);

            // Chrome West towel rail + folded sage green towel
            const barX = -W / 2 - 0.022;
            const bracketSpan = Math.min(0.14, D * 0.31);
            const railLen = Math.min(0.32, D * 0.72);
            for (const bz of [-bracketSpan, bracketSpan]) {
              const bracket = new THREE.Mesh(
                new THREE.BoxGeometry(0.024, 0.018, 0.018),
                chromeMat
              );
              bracket.position.set(-W / 2 - 0.01, 0.36, bz);
              vanityGroup.add(bracket);
            }
            const towelBar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, railLen, 10),
              chromeMat
            );
            towelBar.rotation.x = Math.PI / 2;
            towelBar.position.set(barX, 0.36, 0);
            vanityGroup.add(towelBar);

            const foldedTowel = new THREE.Mesh(
              new THREE.BoxGeometry(0.026, 0.19, Math.min(0.26, D * 0.58)),
              towelMat
            );
            foldedTowel.position.set(barX - 0.004, 0.275, 0.01);
            vanityGroup.add(foldedTowel);

            // Blue ribbed hydrangea vase + glass reed diffuser on left countertop
            const vase = new THREE.Mesh(
              new THREE.CylinderGeometry(0.048, 0.056, 0.13, 18),
              new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.12 })
            );
            vase.position.set(-0.27, topY + 0.065, -0.05);
            vanityGroup.add(vase);

            const bloomCols = [0x93c5fd, 0x60a5fa, 0xf8fafc, 0xbfdbfe, 0x4d7c59];
            for (let i = 0; i < 8; i++) {
              const ang = (i / 8) * Math.PI * 2;
              const r = i === 0 ? 0 : 0.055;
              const b = new THREE.Mesh(
                new THREE.SphereGeometry(i === 7 ? 0.045 : 0.042, 10, 8),
                new THREE.MeshStandardMaterial({
                  color: bloomCols[i % bloomCols.length],
                  roughness: 0.85,
                })
              );
              b.position.set(
                -0.27 + Math.cos(ang) * r,
                topY + 0.16 + (i % 3) * 0.018,
                -0.05 + Math.sin(ang) * r
              );
              vanityGroup.add(b);
            }

            const diffuser = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.035, 0.055, 14),
              new THREE.MeshStandardMaterial({
                color: 0x93c5fd,
                roughness: 0.15,
                transparent: true,
                opacity: 0.72,
              })
            );
            diffuser.position.set(-0.24, topY + 0.028, 0.11);
            vanityGroup.add(diffuser);
            for (let r = -2; r <= 2; r++) {
              const reed = new THREE.Mesh(
                new THREE.CylinderGeometry(0.002, 0.002, 0.16, 6),
                new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.75 })
              );
              reed.position.set(-0.24 + r * 0.012, topY + 0.095, 0.11);
              reed.rotation.z = r * 0.22;
              reed.rotation.x = ((r % 2) - 0.5) * 0.15;
              vanityGroup.add(reed);
            }

            // Small skincare bottles right countertop
            for (let bi = 0; bi < 2; bi++) {
              const btl = new THREE.Mesh(
                new THREE.CylinderGeometry(0.016, 0.016, 0.068 - bi * 0.014, 12),
                ceramicMat
              );
              btl.position.set(0.28 + bi * 0.042, topY + (0.068 - bi * 0.014) / 2, -0.05 + bi * 0.04);
              vanityGroup.add(btl);
            }
          }
        } else if (furn.kind === 'bath_mirror') {
          useCustomSelectionParts = true;
          const mirrorSub = new THREE.Group();
          if (furn.orientation === 'sud') mirrorSub.rotation.y = Math.PI;
          else if (furn.orientation === 'est') mirrorSub.rotation.y = -Math.PI / 2;
          else if (furn.orientation === 'ovest') mirrorSub.rotation.y = Math.PI / 2;
          furnGroup.add(mirrorSub);

          if (furn.roomId === 'bagno_principale') {
            // Bagno Principale: Specchio rettangolare frameless 120×90 cm con doppia barra LED cromata superiore e specchietto tondo a destra (Ovest)
            const W = furn.widthM;
            const H = furn.heightM;
            const mirrorGlassMat = new THREE.MeshStandardMaterial({
              color: dark ? 0x94a3b8 : 0xe2e8f0,
              roughness: 0.06,
              metalness: 0.88,
            });
            const frameBackingMat = new THREE.MeshStandardMaterial({
              color: 0x3f3f46,
              roughness: 0.35,
              metalness: 0.65,
            });
            const chromeMat = new THREE.MeshStandardMaterial({
              color: 0xe4e4e7,
              roughness: 0.16,
              metalness: 0.94,
            });
            const ledStripMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xfef3c7,
              emissiveIntensity: dark ? 1.1 : 0.85,
            });

            const backing = new THREE.Mesh(
              new THREE.BoxGeometry(W, H, 0.014),
              frameBackingMat
            );
            backing.position.set(0, H / 2, 0.002);
            mirrorSub.add(backing);

            const glassPane = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, H - 0.006, 0.006),
              mirrorGlassMat
            );
            glassPane.position.set(0, H / 2, 0.011);
            mirrorSub.add(glassPane);

            // Top-center bracket + twin linear chrome LED bars above mirror
            const bracketStem = new THREE.Mesh(
              new THREE.BoxGeometry(0.045, 0.042, 0.085),
              chromeMat
            );
            bracketStem.position.set(0, H + 0.018, 0.04);
            mirrorSub.add(bracketStem);

            for (const bx of [-0.19, 0.19]) {
              const ledHousing = new THREE.Mesh(
                new THREE.BoxGeometry(0.32, 0.018, 0.028),
                chromeMat
              );
              ledHousing.position.set(bx, H + 0.032, 0.075);
              mirrorSub.add(ledHousing);

              const ledDiffuser = new THREE.Mesh(
                new THREE.BoxGeometry(0.30, 0.006, 0.02),
                ledStripMat
              );
              ledDiffuser.position.set(bx, H + 0.022, 0.075);
              mirrorSub.add(ledDiffuser);
            }

            // Round chrome magnifying mirror on right edge (local +X = World West)
            const magArm = new THREE.Mesh(
              new THREE.CylinderGeometry(0.005, 0.005, 0.045, 8),
              chromeMat
            );
            magArm.rotation.x = Math.PI / 2;
            magArm.position.set(W / 2 - 0.12, H * 0.34, 0.032);
            mirrorSub.add(magArm);

            const magFrame = new THREE.Mesh(
              new THREE.CylinderGeometry(0.092, 0.092, 0.014, 28),
              chromeMat
            );
            magFrame.rotation.x = Math.PI / 2;
            magFrame.position.set(W / 2 - 0.12, H * 0.34, 0.052);
            mirrorSub.add(magFrame);

            const magGlass = new THREE.Mesh(
              new THREE.CircleGeometry(0.084, 28),
              mirrorGlassMat
            );
            magGlass.position.set(W / 2 - 0.12, H * 0.34, 0.06);
            mirrorSub.add(magGlass);

            const proxyGeo = new THREE.BoxGeometry(W + 0.04, H + 0.06, 0.10);
            const proxyMesh = new THREE.Mesh(
              proxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            proxyMesh.position.set(0, H / 2, 0.03);
            proxyMesh.layers.enable(1);
            proxyMesh.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            mirrorSub.add(proxyMesh);
            clickableTargets.push(proxyMesh);

            const hlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const hlBox = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.02, H + 0.02, 0.04)),
              hlMat
            );
            hlBox.position.set(0, H / 2, 0.012);
            mirrorSub.add(hlBox);
            customHighlightMats.push(hlMat);

            const glowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const glowRect = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, H - 0.01), glowMat);
            glowRect.position.set(0, H / 2, 0.018);
            glowRect.renderOrder = 4;
            mirrorSub.add(glowRect);
            customTopGlowMats.push(glowMat);
          } else {
            const R = furn.widthM / 2;
            const mirrorY = R;

            // Backlit halo ring
            const haloMat = new THREE.MeshStandardMaterial({
              color: 0xfef9c3,
              emissive: 0xfef3c7,
              emissiveIntensity: 0.45,
              roughness: 0.5,
            });
            const halo = new THREE.Mesh(new THREE.RingGeometry(R - 0.025, R + 0.018, 48), haloMat);
            halo.position.set(0, mirrorY, -0.006);
            mirrorSub.add(halo);

            // Dark bronze/black outer metal frame
            const rim = new THREE.Mesh(
              new THREE.CylinderGeometry(R, R, 0.022, 48),
              new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.72 })
            );
            rim.rotation.x = Math.PI / 2;
            rim.position.set(0, mirrorY, 0.004);
            rim.castShadow = !isSoftwareGl;
            mirrorSub.add(rim);

            // Reflective mirror glass disc
            const glassDisc = new THREE.Mesh(
              new THREE.CircleGeometry(R - 0.012, 48),
              new THREE.MeshStandardMaterial({
                color: dark ? 0x94a3b8 : 0xdbe3eb,
                roughness: 0.08,
                metalness: 0.85,
              })
            );
            glassDisc.position.set(0, mirrorY, 0.016);
            mirrorSub.add(glassDisc);

            const proxyMesh = new THREE.Mesh(
              new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.06, 28),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            proxyMesh.rotation.x = Math.PI / 2;
            proxyMesh.position.set(0, mirrorY, 0.01);
            proxyMesh.layers.enable(1);
            proxyMesh.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            mirrorSub.add(proxyMesh);
            clickableTargets.push(proxyMesh);

            const hlMat = new THREE.LineBasicMaterial({
              color: 0x6366f1,
              transparent: true,
              opacity: 0,
            });
            const hlRing = new THREE.LineLoop(
              new THREE.EdgesGeometry(new THREE.CircleGeometry(R + 0.02, 48)),
              hlMat
            );
            hlRing.position.set(0, mirrorY, 0.024);
            mirrorSub.add(hlRing);
            customHighlightMats.push(hlMat);

            const glowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(R - 0.01, 40), glowMat);
            glowDisc.position.set(0, mirrorY, 0.022);
            glowDisc.renderOrder = 4;
            mirrorSub.add(glowDisc);
            customTopGlowMats.push(glowMat);
          }
        } else if (furn.kind === 'bath_cabinet') {
          // Pensile Bagno Rovere a Giorno (4 scomparti asimmetrici: anta chiusa top-left + 3 vani a giorno)
          const cabSub = new THREE.Group();
          if (furn.orientation === 'sud') cabSub.rotation.y = Math.PI;
          else if (furn.orientation === 'est') cabSub.rotation.y = -Math.PI / 2;
          else if (furn.orientation === 'ovest') cabSub.rotation.y = Math.PI / 2;
          furnGroup.add(cabSub);

          const W = furn.widthM;
          const H = furn.heightM;
          const D = furn.depthM;
          const t = 0.018;

          const oakMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x9c7b53 : 0xc09b6d,
            roughness: 0.58,
            metalness: 0.02,
          });
          const oakInnerMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x7c6040 : 0xa58357,
            roughness: 0.68,
          });

          // Back panel
          const backPanel = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), oakInnerMat);
          backPanel.position.set(0, H / 2, -D / 2 + t / 2);
          backPanel.castShadow = !isSoftwareGl;
          cabSub.add(backPanel);

          // Outer top/bottom & left/right box walls
          for (const py of [t / 2, H - t / 2]) {
            const horiz = new THREE.Mesh(new THREE.BoxGeometry(W, t, D), oakMat);
            horiz.position.set(0, py, 0);
            horiz.castShadow = !isSoftwareGl;
            cabSub.add(horiz);
          }
          for (const px of [-W / 2 + t / 2, W / 2 - t / 2]) {
            const side = new THREE.Mesh(new THREE.BoxGeometry(t, H - t * 2, D), oakMat);
            side.position.set(px, H / 2, 0);
            side.castShadow = !isSoftwareGl;
            cabSub.add(side);
          }

          // Center vertical divider + horizontal mid shelf
          const vDiv = new THREE.Mesh(new THREE.BoxGeometry(t, H - t * 2, D - t), oakMat);
          vDiv.position.set(0, H / 2, t / 2);
          cabSub.add(vDiv);

          const hShelf = new THREE.Mesh(new THREE.BoxGeometry(W - t * 2, t, D - t), oakMat);
          hShelf.position.set(0, H * 0.46, t / 2);
          cabSub.add(hShelf);

          // Top-left (North, local -X) closed oak door panel
          const doorW = W / 2 - t * 1.5;
          const doorH = H * 0.54 - t * 1.2;
          const cabDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.016), oakMat);
          cabDoor.position.set(-W / 4, H - t - doorH / 2, D / 2 - 0.008);
          cabDoor.castShadow = !isSoftwareGl;
          cabSub.add(cabDoor);

          // Small decor props inside the 3 open cubbies (matching Photo 2)
          const darkDecorMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.45 });
          const whiteOrbMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.5 });

          // Top-right open cubby: smoked glass cylinder & dark candlestick
          const glassCylinder = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.036, 0.13, 14),
            new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.25, transparent: true, opacity: 0.72 })
          );
          glassCylinder.position.set(W * 0.14, H * 0.46 + t / 2 + 0.065, 0.01);
          cabSub.add(glassCylinder);

          const candleStick = new THREE.Mesh(
            new THREE.CylinderGeometry(0.012, 0.018, 0.14, 10),
            darkDecorMat
          );
          candleStick.position.set(W * 0.34, H * 0.46 + t / 2 + 0.07, 0.02);
          cabSub.add(candleStick);

          // Bottom-right cubby: white geometric orb + amber bottle
          const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 0), whiteOrbMat);
          orb.position.set(W * 0.22, t + 0.036, 0.02);
          cabSub.add(orb);

          const botBottle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.018, 0.085, 10),
            darkDecorMat
          );
          botBottle.position.set(W * 0.36, t + 0.042, 0.01);
          cabSub.add(botBottle);

          // Bottom-left cubby: small dark jar
          const leftJar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.024, 0.075, 12),
            darkDecorMat
          );
          leftJar.position.set(-W * 0.28, t + 0.038, 0.02);
          cabSub.add(leftJar);

          const cabEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x52525b : 0x78716c,
              transparent: true,
              opacity: 0.45,
            })
          );
          cabEdges.position.set(0, H / 2, 0);
          cabSub.add(cabEdges);
        } else if (furn.kind === 'bidet') {
          const bidetSub = new THREE.Group();
          if (furn.orientation === 'sud') bidetSub.rotation.y = Math.PI;
          else if (furn.orientation === 'est') bidetSub.rotation.y = -Math.PI / 2;
          else if (furn.orientation === 'ovest') bidetSub.rotation.y = Math.PI / 2;
          furnGroup.add(bidetSub);

          const cerMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.14,
            metalness: 0.03,
          });
          const bowlDarkMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.2,
          });
          const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xe4e4e7,
            roughness: 0.18,
            metalness: 0.92,
          });

          const W = furn.widthM;
          const H = furn.heightM;
          const D = furn.depthM;
          const bowlR = W * 0.48;

          // Wall-mounted rear ceramic block
          const backBlock = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.88, D * 0.45), cerMat);
          backBlock.position.set(0, H * 0.5, -D / 2 + D * 0.225);
          backBlock.castShadow = !isSoftwareGl;
          bidetSub.add(backBlock);

          // Rounded protruding ceramic bowl
          const frontBowl = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR, bowlR * 0.65, H * 0.88, 28),
            cerMat
          );
          frontBowl.scale.set(1, 1, (D * 0.55) / bowlR);
          frontBowl.position.set(0, H * 0.5, 0.04);
          frontBowl.castShadow = !isSoftwareGl;
          bidetSub.add(frontBowl);

          const basin = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.72, bowlR * 0.45, 0.025, 24),
            bowlDarkMat
          );
          basin.scale.set(1, 1, 1.25);
          basin.position.set(0, H * 0.935, 0.05);
          bidetSub.add(basin);

          // Chrome mixer tap at rear deck
          const mixerBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.022, 0.09, 14),
            chromeMat
          );
          mixerBase.position.set(0, H * 0.94 + 0.045, -D / 2 + 0.075);
          bidetSub.add(mixerBase);

          const mixerSpout = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.014, 0.07),
            chromeMat
          );
          mixerSpout.position.set(0, H * 0.94 + 0.08, -D / 2 + 0.11);
          mixerSpout.rotation.x = 0.25;
          bidetSub.add(mixerSpout);
        } else if (furn.kind === 'toilet') {
          const wcSub = new THREE.Group();
          if (furn.orientation === 'sud') wcSub.rotation.y = Math.PI;
          else if (furn.orientation === 'est') wcSub.rotation.y = -Math.PI / 2;
          else if (furn.orientation === 'ovest') wcSub.rotation.y = Math.PI / 2;
          furnGroup.add(wcSub);

          const cerMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.14,
            metalness: 0.03,
          });
          const lidSeamMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.4,
          });

          const W = furn.widthM;
          const H = furn.heightM;
          const D = furn.depthM;
          const bowlR = W * 0.48;

          const rear = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.86, D * 0.44), cerMat);
          rear.position.set(0, H * 0.48, -D / 2 + D * 0.22);
          rear.castShadow = !isSoftwareGl;
          wcSub.add(rear);

          const front = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR, bowlR * 0.62, H * 0.86, 28),
            cerMat
          );
          front.scale.set(1, 1, (D * 0.56) / bowlR);
          front.position.set(0, H * 0.48, 0.04);
          front.castShadow = !isSoftwareGl;
          wcSub.add(front);

          // Slim closed toilet seat & lid
          const seam = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.96, bowlR * 0.96, 0.008, 28),
            lidSeamMat
          );
          seam.scale.set(1, 1, 1.32);
          seam.position.set(0, H * 0.915, 0.02);
          wcSub.add(seam);

          const lid = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.97, bowlR * 0.97, 0.026, 28),
            cerMat
          );
          lid.scale.set(1, 1, 1.34);
          lid.position.set(0, H * 0.95, 0.015);
          wcSub.add(lid);
        } else if (furn.kind === 'shower_enclosure') {
          const isMainBath = furn.roomId === 'bagno_principale';
          // Oriented 'sud' (rotation.y = Math.PI) in Bagno Ospiti, or 'nord' in Bagno Principale
          if (furn.orientation === 'sud') furnGroup.rotation.y = Math.PI;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;

          const trayMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.24,
            metalness: 0.02,
          });
          const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xe4e4e7,
            roughness: 0.16,
            metalness: 0.94,
          });
          const clearGlassMat = new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            roughness: 0.08,
            metalness: 0.06,
            transparent: true,
            opacity: isMainBath ? 0.20 : 0.22,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const frostedBandMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcbd5e1 : 0xe8edf2,
            roughness: 0.68,
            metalness: 0.04,
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
            side: THREE.DoubleSide,
          });

          // Low white shower tray + stainless drain
          const trayH = 0.036;
          const tray = new THREE.Mesh(new THREE.BoxGeometry(W, trayH, D), trayMat);
          tray.position.set(0, trayH / 2, 0);
          tray.receiveShadow = true;
          furnGroup.add(tray);

          const drain = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.004, 0.11),
            chromeMat
          );
          drain.position.set(isMainBath ? -W / 2 + 0.34 : -W / 2 + 0.22, trayH + 0.002, 0);
          furnGroup.add(drain);

          const glassBot = trayH;
          const glassH = H - trayH;
          const frontZ = D / 2 - 0.014;
          const westX = W / 2 - 0.014;

          // Chrome top & bottom perimeter tracks + corner/sliding stile posts
          for (const py of [glassBot + 0.012, H - 0.015]) {
            const frontRail = new THREE.Mesh(
              new THREE.BoxGeometry(W, 0.026, 0.028),
              chromeMat
            );
            frontRail.position.set(0, py, frontZ);
            furnGroup.add(frontRail);

            const westRail = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, 0.026, D),
              chromeMat
            );
            westRail.position.set(westX, py, 0);
            furnGroup.add(westRail);
          }

          for (const [px, pz] of [
            [-W / 2 + 0.014, frontZ],
            [westX, frontZ],
            [westX, -D / 2 + 0.014],
            [isMainBath ? -0.14 : 0, frontZ],
            ...(isMainBath ? [] : ([[westX, 0]] as const)),
          ]) {
            const post = new THREE.Mesh(
              new THREE.BoxGeometry(0.024, glassH, 0.024),
              chromeMat
            );
            post.position.set(px, glassBot + glassH / 2, pz);
            furnGroup.add(post);
          }

          if (isMainBath) {
            // Bagno Principale: full-height clear tempered glass (cristallo trasparente a tutta altezza)
            const frontGlass = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.04, glassH, 0.008),
              clearGlassMat
            );
            frontGlass.position.set(0, glassBot + glassH / 2, frontZ);
            furnGroup.add(frontGlass);

            const sideGlass = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, glassH, D - 0.04),
              clearGlassMat
            );
            sideGlass.position.set(westX, glassBot + glassH / 2, 0);
            furnGroup.add(sideGlass);

            // Chrome vertical door handle on South sliding door panel
            const slideHandle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.34, 12),
              chromeMat
            );
            slideHandle.position.set(-0.22, 1.08, frontZ + 0.02);
            furnGroup.add(slideHandle);

            // Black bath towel draped over top front chrome rail (visible in IMG_7461)
            const blackFabricMat = new THREE.MeshStandardMaterial({
              color: 0x18181b,
              roughness: 0.92,
            });
            const railTowel = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.36, 0.044),
              blackFabricMat
            );
            railTowel.position.set(0.18, H - 0.16, frontZ);
            furnGroup.add(railTowel);

            // Chrome wall-mounted rain showerhead & column on West/North wall inside shower
            const colX = -W / 2 + 0.34;
            const colZ = -D / 2 + 0.045;
            const colMix = new THREE.Mesh(
              new THREE.CylinderGeometry(0.02, 0.02, 0.22, 12),
              chromeMat
            );
            colMix.rotation.z = Math.PI / 2;
            colMix.position.set(colX, 0.98, colZ);
            furnGroup.add(colMix);

            const colPipe = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, 1.12, 12),
              chromeMat
            );
            colPipe.position.set(colX, 1.54, colZ);
            furnGroup.add(colPipe);

            const overheadArm = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, 0.016, 0.30),
              chromeMat
            );
            overheadArm.position.set(colX, 2.09, colZ + 0.15);
            furnGroup.add(overheadArm);

            const rainHead = new THREE.Mesh(
              new THREE.CylinderGeometry(0.125, 0.125, 0.012, 24),
              chromeMat
            );
            rainHead.position.set(colX, 2.075, colZ + 0.28);
            furnGroup.add(rainHead);

            const handWand = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.01, 0.18, 12),
              chromeMat
            );
            handWand.rotation.x = 0.35;
            handWand.position.set(colX + 0.09, 1.48, colZ + 0.04);
            furnGroup.add(handWand);
          } else {
            const frostedY1 = 0.25;
            const frostedY2 = 1.32;
            const frostedH = frostedY2 - frostedY1;
            const lowerClearH = frostedY1 - glassBot;
            const upperClearH = H - frostedY2;

            // Front (+Z, North) glass bands: clear below, wide frosted band middle, clear top
            const frontLower = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.04, lowerClearH, 0.008),
              clearGlassMat
            );
            frontLower.position.set(0, glassBot + lowerClearH / 2, frontZ);
            furnGroup.add(frontLower);

            const frontFrost = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.04, frostedH, 0.008),
              frostedBandMat
            );
            frontFrost.position.set(0, frostedY1 + frostedH / 2, frontZ);
            furnGroup.add(frontFrost);

            const frontUpper = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.04, upperClearH, 0.008),
              clearGlassMat
            );
            frontUpper.position.set(0, frostedY2 + upperClearH / 2, frontZ);
            furnGroup.add(frontUpper);

            // West (+X) glass bands
            const westLower = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, lowerClearH, D - 0.04),
              clearGlassMat
            );
            westLower.position.set(westX, glassBot + lowerClearH / 2, 0);
            furnGroup.add(westLower);

            const westFrost = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, frostedH, D - 0.04),
              frostedBandMat
            );
            westFrost.position.set(westX, frostedY1 + frostedH / 2, 0);
            furnGroup.add(westFrost);

            const westUpper = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, upperClearH, D - 0.04),
              clearGlassMat
            );
            westUpper.position.set(westX, frostedY2 + upperClearH / 2, 0);
            furnGroup.add(westUpper);

            // Twin vertical chrome door handles at North-West entry corner
            const frontHandle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.28, 12),
              chromeMat
            );
            frontHandle.position.set(W / 2 - 0.11, 1.06, frontZ + 0.022);
            furnGroup.add(frontHandle);

            const westHandle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.28, 12),
              chromeMat
            );
            westHandle.position.set(westX + 0.022, 1.06, D / 2 - 0.11);
            furnGroup.add(westHandle);

            // Chrome shower column on South wall (local -Z) + rain showerhead + handheld wand
            const colX = -0.10;
            const colZ = -D / 2 + 0.045;
            const colMix = new THREE.Mesh(
              new THREE.CylinderGeometry(0.02, 0.02, 0.22, 12),
              chromeMat
            );
            colMix.rotation.z = Math.PI / 2;
            colMix.position.set(colX, 0.98, colZ);
            furnGroup.add(colMix);

            const colPipe = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, 1.12, 12),
              chromeMat
            );
            colPipe.position.set(colX, 1.54, colZ);
            furnGroup.add(colPipe);

            const overheadArm = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, 0.016, 0.28),
              chromeMat
            );
            overheadArm.position.set(colX, 2.09, colZ + 0.14);
            furnGroup.add(overheadArm);

            const rainHead = new THREE.Mesh(
              new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24),
              chromeMat
            );
            rainHead.position.set(colX, 2.075, colZ + 0.26);
            furnGroup.add(rainHead);

            const handWand = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.01, 0.18, 12),
              chromeMat
            );
            handWand.rotation.x = 0.35;
            handWand.position.set(colX + 0.08, 1.48, colZ + 0.04);
            furnGroup.add(handWand);

            // 2-tier corner bottle caddy near South-East corner (local -X, -Z)
            const caddyX = -W / 2 + 0.12;
            const caddyZ = -D / 2 + 0.12;
            const caddyMat = new THREE.MeshStandardMaterial({
              color: 0x3f3f46,
              roughness: 0.38,
              metalness: 0.72,
            });
            for (const cy of [1.14, 1.40]) {
              const basket = new THREE.Mesh(
                new THREE.BoxGeometry(0.18, 0.045, 0.18),
                caddyMat
              );
              basket.position.set(caddyX, cy, caddyZ);
              furnGroup.add(basket);
              const bottle = new THREE.Mesh(
                new THREE.CylinderGeometry(0.02, 0.022, 0.14, 10),
                new THREE.MeshStandardMaterial({
                  color: cy > 1.2 ? 0x1e293b : 0xf1f5f9,
                  roughness: 0.35,
                })
              );
              bottle.position.set(caddyX - 0.03, cy + 0.09, caddyZ);
              furnGroup.add(bottle);
            }
          }
        } else if (furn.kind === 'washing_machine' || furn.kind === 'dryer') {
          // Oriented 'sud' (rotation.y = Math.PI):
          // local +Z = North (front panel), local -X = East (spalletta / left in IMG_7460), local +X = West (right in IMG_7460)
          if (furn.orientation === 'sud') furnGroup.rotation.y = Math.PI;
          const isDryer = furn.kind === 'dryer';
          const W = furn.widthM;
          const H = furn.heightM;
          const D = furn.depthM;

          const bodyMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe5e7eb : 0xf8fafc,
            roughness: 0.34,
            metalness: 0.08,
          });
          const panelDarkMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.24,
            metalness: 0.22,
          });
          const drumGlassMat = new THREE.MeshStandardMaterial({
            color: isDryer ? 0x27272a : 0x1f2937,
            roughness: 0.16,
            metalness: 0.55,
          });
          const bezelWhiteMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.24,
            metalness: 0.08,
          });
          const silverDialMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.25,
            metalness: 0.85,
          });

          const cabinet = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), bodyMat);
          cabinet.position.set(0, H / 2, 0);
          cabinet.castShadow = !isSoftwareGl;
          cabinet.receiveShadow = true;
          furnGroup.add(cabinet);

          const cabEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0xcbd5e1,
              transparent: true,
              opacity: 0.55,
            })
          );
          cabEdges.position.set(0, H / 2, 0);
          furnGroup.add(cabEdges);

          // Upper AEG fascia (y = H - 0.135 .. H - 0.015)
          const fasciaY = H - 0.075;
          const fasciaH = 0.115;
          // Left (local -X): detergent / condenser drawer outline
          const drawerOutline = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, fasciaH - 0.016, 0.008),
            bodyMat
          );
          drawerOutline.position.set(-0.18, fasciaY, D / 2 + 0.004);
          furnGroup.add(drawerOutline);

          // Center silver rotary selector dial
          const dial = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.022, 22),
            silverDialMat
          );
          dial.rotation.x = Math.PI / 2;
          dial.position.set(-0.01, fasciaY, D / 2 + 0.011);
          furnGroup.add(dial);

          // Right (local +X): dark glossy LED touch panel
          const ledPanel = new THREE.Mesh(
            new THREE.BoxGeometry(0.19, fasciaH - 0.018, 0.008),
            panelDarkMat
          );
          ledPanel.position.set(0.17, fasciaY, D / 2 + 0.004);
          furnGroup.add(ledPanel);

          // Big porthole drum
          const drumY = 0.42;
          const outerBezel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.248, 0.248, 0.026, 36),
            bezelWhiteMat
          );
          outerBezel.rotation.x = Math.PI / 2;
          outerBezel.position.set(0, drumY, D / 2 + 0.012);
          furnGroup.add(outerBezel);

          const innerGlass = new THREE.Mesh(
            new THREE.CylinderGeometry(0.178, 0.165, 0.032, 32),
            drumGlassMat
          );
          innerGlass.rotation.x = Math.PI / 2;
          innerGlass.position.set(0, drumY, D / 2 + 0.015);
          furnGroup.add(innerGlass);

          if (isDryer) {
            // Pull-out stacking tray & vented lower plinth
            const stackKit = new THREE.Mesh(
              new THREE.BoxGeometry(W + 0.004, 0.016, D + 0.01),
              bezelWhiteMat
            );
            stackKit.position.set(0, 0.008, 0.005);
            furnGroup.add(stackKit);

            const warrantySticker = new THREE.Mesh(
              new THREE.BoxGeometry(0.11, 0.026, 0.004),
              panelDarkMat
            );
            warrantySticker.position.set(-0.21, 0.135, D / 2 + 0.003);
            furnGroup.add(warrantySticker);
          }
        } else if (furn.kind === 'laundry_cabinet') {
          useCustomSelectionParts = true;
          // Oriented 'sud' (rotation.y = Math.PI):
          // local +Z = North (front face), local -Z = South wall
          // local +X = West (75 cm OPEN bay with stacked washer/dryer), local -X = East (36.5 cm CLOSED bay with hinged anta)
          if (furn.orientation === 'sud') furnGroup.rotation.y = Math.PI;
          const W = furn.widthM; // 1.115 m (0.75 open + 0.365 anta)
          const H = furn.heightM;
          const D = furn.depthM; // 0.65 m
          const openBayW = Math.min(0.75, Math.max(0.64, W - 0.365));
          const closedBayW = Math.max(0.28, W - openBayW);
          const divX = -W / 2 + closedBayW; // divider seam between East 36.5 cm bay and West 75 cm bay

          // Warm beige finish matching Bagno Ospiti walls
          const beigeMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x78736a : 0xd2ccc1,
            roughness: 0.52,
            metalness: 0.03,
          });
          const beigeInnerMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x67625a : 0xc6bfb3,
            roughness: 0.62,
          });
          const edgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x52525b : 0x9e978b,
            transparent: true,
            opacity: 0.5,
          });
          const handleMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.22,
            metalness: 0.88,
          });

          const outerPanelT = 0.024;
          const divPanelT = 0.024;
          const topHeaderH = 0.09;
          const backT = 0.014;

          // 1. East outer side panel (-W/2), West outer stile (+W/2), Center divider panel (at divX), Top header & Back liner
          const eastSide = new THREE.Mesh(new THREE.BoxGeometry(outerPanelT, H, D), beigeMat);
          eastSide.position.set(-W / 2 + outerPanelT / 2, H / 2, 0);
          eastSide.castShadow = !isSoftwareGl;
          eastSide.receiveShadow = true;
          furnGroup.add(eastSide);

          const westStile = new THREE.Mesh(new THREE.BoxGeometry(outerPanelT, H, D), beigeMat);
          westStile.position.set(W / 2 - outerPanelT / 2, H / 2, 0);
          westStile.receiveShadow = true;
          furnGroup.add(westStile);

          const centerDiv = new THREE.Mesh(new THREE.BoxGeometry(divPanelT, H - topHeaderH, D), beigeMat);
          centerDiv.position.set(divX, (H - topHeaderH) / 2, 0);
          centerDiv.castShadow = !isSoftwareGl;
          centerDiv.receiveShadow = true;
          furnGroup.add(centerDiv);

          const topHeader = new THREE.Mesh(new THREE.BoxGeometry(W, topHeaderH, D), beigeMat);
          topHeader.position.set(0, H - topHeaderH / 2, 0);
          topHeader.castShadow = !isSoftwareGl;
          topHeader.receiveShadow = true;
          furnGroup.add(topHeader);

          // Upper shelf inside 75 cm open bay (above dryer) + 3 interior shelves inside 35 cm closed column
          const openInnerW = openBayW - outerPanelT - divPanelT / 2;
          const openInnerCx = divX + divPanelT / 2 + openInnerW / 2;
          const upperShelf = new THREE.Mesh(
            new THREE.BoxGeometry(openInnerW, 0.024, D - 0.04),
            beigeInnerMat
          );
          upperShelf.position.set(openInnerCx, 1.77, -0.01);
          furnGroup.add(upperShelf);

          const closedInnerW = closedBayW - outerPanelT - divPanelT / 2;
          const closedInnerCx = -W / 2 + outerPanelT + closedInnerW / 2;
          for (const shelfY of [0.56, 1.12, 1.68]) {
            const cShelf = new THREE.Mesh(
              new THREE.BoxGeometry(closedInnerW, 0.022, D - 0.045),
              beigeInnerMat
            );
            cShelf.position.set(closedInnerCx, shelfY, -0.01);
            furnGroup.add(cShelf);
          }

          const backLiner = new THREE.Mesh(
            new THREE.BoxGeometry(W - outerPanelT * 2, H - topHeaderH, backT),
            beigeInnerMat
          );
          backLiner.position.set(0, (H - topHeaderH) / 2, -D / 2 + backT / 2);
          furnGroup.add(backLiner);

          for (const [bx, by, bz, bw, bh, bd] of [
            [-W / 2 + outerPanelT / 2, H / 2, 0, outerPanelT, H, D],
            [divX, (H - topHeaderH) / 2, 0, divPanelT, H - topHeaderH, D],
            [0, H - topHeaderH / 2, 0, W, topHeaderH, D],
          ] as const) {
            const ed = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(bw, bh, bd)),
              edgeMat
            );
            ed.position.set(bx, by, bz);
            furnGroup.add(ed);
          }

          // 2. Full-height hinged front door (anta) ONLY on the 36.5 cm East compartment (hinged at East outer panel)
          const doorW = closedInnerW + divPanelT * 0.35;
          const doorH = H - topHeaderH - 0.018;
          const doorThick = 0.022;
          const doorPivot = new THREE.Group();
          doorPivot.position.set(-W / 2 + outerPanelT, 0, D / 2 - doorThick / 2);
          furnGroup.add(doorPivot);
          laundryCabinetDoorPivot = doorPivot;

          const doorLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(doorW, doorH, doorThick),
            beigeMat
          );
          doorLeaf.position.set(doorW / 2 + 0.002, 0.014 + doorH / 2, 0);
          doorLeaf.castShadow = !isSoftwareGl;
          doorLeaf.receiveShadow = true;
          doorPivot.add(doorLeaf);

          const doorLeafEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(doorW, doorH, doorThick)),
            edgeMat
          );
          doorLeafEdges.position.copy(doorLeaf.position);
          doorPivot.add(doorLeafEdges);

          // Brushed steel vertical handle near center divider opening edge of the 36.5 cm anta
          const doorHandle = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.24, 0.018),
            handleMat
          );
          doorHandle.position.set(doorW - 0.028, 1.08, doorThick / 2 + 0.01);
          doorPivot.add(doorHandle);

          // Raycast proxies ONLY on structural panels + 36.5 cm door (75 cm open bay leaves washer/dryer directly clickable)
          const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
          for (const [px, py, pz, pw, ph, pd, parentGrp] of [
            [-W / 2 + outerPanelT / 2, H / 2, 0, outerPanelT + 0.01, H, D + 0.01, furnGroup],
            [divX, (H - topHeaderH) / 2, 0, divPanelT + 0.01, H - topHeaderH, D + 0.01, furnGroup],
            [0, H - topHeaderH / 2, 0, W, topHeaderH + 0.01, D + 0.01, furnGroup],
            [W / 2 - outerPanelT / 2, H / 2, 0, outerPanelT + 0.01, H, D + 0.01, furnGroup],
            [doorW / 2 + 0.002, 0.014 + doorH / 2, 0, doorW, doorH, doorThick + 0.02, doorPivot],
          ] as const) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), proxyMat);
            p.position.set(px, py, pz);
            p.layers.enable(1);
            p.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            if (parentGrp === doorPivot) {
              p.userData.toggleDoorKey = 'bagno_ospiti_lavanderia';
            }
            parentGrp.add(p);
            clickableTargets.push(p);
          }

          const hlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.02, H + 0.02, D + 0.02)),
            hlMat
          );
          hlBox.position.set(0, H / 2, 0);
          furnGroup.add(hlBox);
          customHighlightMats.push(hlMat);

          const glowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const glowTop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02), glowMat);
          glowTop.rotation.x = -Math.PI / 2;
          glowTop.position.set(0, H + 0.006, 0);
          glowTop.renderOrder = 4;
          furnGroup.add(glowTop);
          customTopGlowMats.push(glowMat);
        } else if (furn.kind === 'ceiling_light') {
          useCustomSelectionParts = true;
          const R = furn.widthM / 2;
          const H = furn.heightM;

          const rimMat = new THREE.MeshStandardMaterial({
            color: 0xd4d4d8,
            roughness: 0.22,
            metalness: 0.88,
          });
          const diffMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xfefce8,
            emissiveIntensity: dark ? 1.05 : 0.78,
            roughness: 0.35,
          });

          const housingRim = new THREE.Mesh(
            new THREE.CylinderGeometry(R, R * 0.94, H, 36),
            rimMat
          );
          housingRim.position.set(0, H / 2, 0);
          furnGroup.add(housingRim);

          const diffuser = new THREE.Mesh(
            new THREE.CylinderGeometry(R - 0.018, R - 0.02, 0.018, 36),
            diffMat
          );
          diffuser.position.set(0, 0.006, 0);
          furnGroup.add(diffuser);

          const proxyMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(R + 0.04, R + 0.04, H + 0.04, 24),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          proxyMesh.position.set(0, H / 2, 0);
          proxyMesh.layers.enable(1);
          proxyMesh.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
          furnGroup.add(proxyMesh);
          clickableTargets.push(proxyMesh);

          const hlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const hlRing = new THREE.LineLoop(
            new THREE.EdgesGeometry(new THREE.CircleGeometry(R + 0.025, 36)),
            hlMat
          );
          hlRing.rotation.x = Math.PI / 2;
          hlRing.position.set(0, -0.006, 0);
          furnGroup.add(hlRing);
          customHighlightMats.push(hlMat);

          const glowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(R, 32), glowMat);
          glowDisc.rotation.x = Math.PI / 2;
          glowDisc.position.set(0, -0.008, 0);
          glowDisc.renderOrder = 4;
          furnGroup.add(glowDisc);
          customTopGlowMats.push(glowMat);
        } else if (furn.kind === 'pc_tower') {
          const floorY = 0.016;
          const pcSub = new THREE.Group();
          pcSub.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(pcSub);

          const pcMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.2 });
          const pcMeshMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.72 });
          const pcFanRingMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.35,
          });

          const H = furn.heightM - floorY;
          const body = new THREE.Mesh(new THREE.BoxGeometry(furn.widthM, H, furn.depthM), pcMat);
          body.position.set(0, floorY + H / 2, 0);
          body.castShadow = !isSoftwareGl;
          body.receiveShadow = true;
          pcSub.add(body);

          const frontPanel = new THREE.Mesh(
            new THREE.BoxGeometry(furn.widthM - 0.02, H - 0.04, 0.014),
            pcMeshMat
          );
          frontPanel.position.set(0, floorY + H / 2, furn.depthM / 2 + 0.005);
          pcSub.add(frontPanel);

          const intakeRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.056, 0.006, 8, 22),
            pcFanRingMat
          );
          intakeRing.position.set(0, floorY + 0.12, furn.depthM / 2 + 0.013);
          pcSub.add(intakeRing);
        } else if (furn.kind === 'wire_rack') {
          const floorY = 0.016;
          const rackSub = new THREE.Group();
          rackSub.rotation.y = -Math.PI / 2;
          furnGroup.add(rackSub);

          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;
          const metalMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.65 });
          const binMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.62 });
          const topBasketMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.78 });

          const postGeo = new THREE.CylinderGeometry(0.008, 0.008, H, 10);
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const post = new THREE.Mesh(postGeo, metalMat);
              post.position.set(sx * (W / 2 - 0.014), floorY + H / 2, sz * (D / 2 - 0.014));
              rackSub.add(post);
            }
          }

          const shelfYs = [floorY + 0.05, floorY + 0.23, floorY + 0.45, floorY + H - 0.01];
          for (const sy of shelfYs) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(W, 0.012, D), metalMat);
            shelf.position.set(0, sy, 0);
            shelf.castShadow = !isSoftwareGl;
            rackSub.add(shelf);
          }

          // Two large matte black storage bins + two small lower bins
          for (const by of [floorY + 0.34, floorY + 0.56]) {
            const bin = new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 0.17, D - 0.04), binMat);
            bin.position.set(0, by, 0);
            bin.castShadow = !isSoftwareGl;
            rackSub.add(bin);
          }
          for (const bx of [-W * 0.22, W * 0.22]) {
            const smallBin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.4, 0.12, D - 0.05), binMat);
            smallBin.position.set(bx, floorY + 0.12, 0);
            rackSub.add(smallBin);
          }
          const topBasket = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.06, D - 0.08), topBasketMat);
          topBasket.position.set(0, floorY + H + 0.03, 0);
          rackSub.add(topBasket);
        } else if (furn.kind === 'guitar' || furn.kind === 'ukulele') {
          const floorY = 0.016;
          const isUke = furn.kind === 'ukulele';
          const isAcoustic = furn.id === 'furn_mau_chitarra_acustica';
          const gSub = new THREE.Group();
          gSub.rotation.y = -Math.PI / 2;
          furnGroup.add(gSub);

          const standMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.4 });
          const neckMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.48 });
          const bodyMat = new THREE.MeshStandardMaterial({
            color: isUke ? 0x78350f : isAcoustic ? 0xd97706 : 0x1e3a8a,
            roughness: isAcoustic || isUke ? 0.34 : 0.24,
            metalness: isAcoustic || isUke ? 0.05 : 0.25,
          });
          const rimMat = new THREE.MeshStandardMaterial({
            color: isUke ? 0x5c280b : isAcoustic ? 0x7c2d12 : 0x172554,
            roughness: 0.4,
          });

          // A-frame floor stand
          const standW = isUke ? 0.16 : 0.26;
          const standD = isUke ? 0.15 : 0.22;
          for (const sx of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, standD), standMat);
            leg.position.set(sx * (standW / 2), floorY + 0.008, 0);
            gSub.add(leg);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, isUke ? 0.22 : 0.34, 0.016), standMat);
            arm.position.set(sx * (standW / 2.2), floorY + (isUke ? 0.11 : 0.17), -0.02);
            arm.rotation.x = 0.22;
            gSub.add(arm);
          }

          // Tilted instrument body & neck resting on stand
          const instPivot = new THREE.Group();
          instPivot.position.set(0, floorY + (isUke ? 0.06 : 0.09), 0);
          instPivot.rotation.x = -0.14;
          gSub.add(instPivot);

          const scale = isUke ? 0.56 : 1.0;
          const bThick = isAcoustic ? 0.095 : isUke ? 0.055 : 0.044;
          const lowerBout = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18 * scale, 0.18 * scale, bThick, 22),
            rimMat
          );
          lowerBout.rotation.x = Math.PI / 2;
          lowerBout.scale.set(1, 1, 0.94);
          lowerBout.position.set(0, 0.16 * scale, 0);
          lowerBout.castShadow = !isSoftwareGl;
          instPivot.add(lowerBout);

          const lowerFace = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15 * scale, 0.15 * scale, bThick + 0.004, 20),
            bodyMat
          );
          lowerFace.rotation.x = Math.PI / 2;
          lowerFace.position.copy(lowerBout.position);
          instPivot.add(lowerFace);

          const upperBout = new THREE.Mesh(
            new THREE.CylinderGeometry(0.135 * scale, 0.135 * scale, bThick, 20),
            bodyMat
          );
          upperBout.rotation.x = Math.PI / 2;
          upperBout.position.set(0, 0.34 * scale, 0);
          upperBout.castShadow = !isSoftwareGl;
          instPivot.add(upperBout);

          if (isAcoustic || isUke) {
            const soundHole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.048 * scale, 0.048 * scale, 0.006, 16),
              neckMat
            );
            soundHole.rotation.x = Math.PI / 2;
            soundHole.position.set(0, 0.28 * scale, bThick / 2 + 0.003);
            instPivot.add(soundHole);
          } else {
            const pickupMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35 });
            for (const py of [0.18, 0.26]) {
              const pu = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.012), pickupMat);
              pu.position.set(0, py, bThick / 2 + 0.005);
              instPivot.add(pu);
            }
          }

          const neckLen = isUke ? 0.26 : 0.44;
          const neck = new THREE.Mesh(new THREE.BoxGeometry(0.046 * scale, neckLen, 0.022), neckMat);
          neck.position.set(0, 0.42 * scale + neckLen / 2, 0.008);
          neck.castShadow = !isSoftwareGl;
          instPivot.add(neck);

          const head = new THREE.Mesh(
            new THREE.BoxGeometry(0.068 * scale, 0.13 * scale, 0.018),
            isAcoustic || isUke ? rimMat : bodyMat
          );
          head.position.set(0, 0.42 * scale + neckLen + 0.06 * scale, 0.008);
          instPivot.add(head);
        } else if (furn.kind === 'guitar_amp') {
          const floorY = 0.016;
          const ampSub = new THREE.Group();
          ampSub.rotation.y = -Math.PI / 2;
          furnGroup.add(ampSub);

          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;
          const cabMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
          const grilleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
          const trimMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.3, metalness: 0.75 });

          const cab = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), cabMat);
          cab.position.set(0, floorY + H / 2, 0);
          cab.castShadow = !isSoftwareGl;
          cab.receiveShadow = true;
          ampSub.add(cab);

          const grille = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, H - 0.09, 0.01), grilleMat);
          grille.position.set(0, floorY + H / 2 - 0.025, D / 2 + 0.002);
          ampSub.add(grille);

          const ctrlPlate = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.045, 0.012), trimMat);
          ctrlPlate.position.set(0, floorY + H - 0.036, D / 2 + 0.003);
          ampSub.add(ctrlPlate);

          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.024), cabMat);
          handle.position.set(0, floorY + H + 0.007, 0);
          ampSub.add(handle);
        } else if (furn.kind === 'wall_shelves_group') {
          const shSub = new THREE.Group();
          shSub.rotation.y = -Math.PI / 2;
          furnGroup.add(shSub);

          const shelfMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.48 });
          const shelfT = 0.032;
          const D = furn.depthM;

          // 1. Long top black shelf (y = 0.88 -> 2.10m from floor) with manga rows, "Roberta/Maurizio" houses & Martin box set
          const topY = 0.88;
          const topShelf = new THREE.Mesh(new THREE.BoxGeometry(2.86, shelfT, D), shelfMat);
          topShelf.position.set(0, topY, 0);
          topShelf.castShadow = !isSoftwareGl;
          topShelf.receiveShadow = true;
          shSub.add(topShelf);

          const spinePalette = [
            0xdc2626, 0x2563eb, 0xeab308, 0x16a34a, 0xea580c, 0x9333ea, 0x0ea5e9, 0xf43f5e,
          ];
          for (let bi = 0; bi < 32; bi++) {
            const bMat = new THREE.MeshStandardMaterial({
              color: spinePalette[bi % spinePalette.length],
              roughness: 0.65,
            });
            const bh = 0.165 + (bi % 3) * 0.012;
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.024, bh, 0.14), bMat);
            bk.position.set(-1.32 + bi * 0.029, topY + shelfT / 2 + bh / 2, -0.02);
            shSub.add(bk);
          }

          // Stacked horizontal books + Roberta/Maurizio house blocks near center
          const horizBookMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
          for (let hi = 0; hi < 3; hi++) {
            const hb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.16), horizBookMat);
            hb.position.set(0.05, topY + shelfT / 2 + 0.014 + hi * 0.029, -0.01);
            shSub.add(hb);
          }
          for (const [hx, col] of [
            [0.01, 0xd9a066],
            [0.11, 0x84cc16],
          ] as const) {
            const house = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.085, 0.03),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
            );
            house.position.set(hx, topY + shelfT / 2 + 0.13, 0.01);
            shSub.add(house);
          }

          // Right-hand boxed book set + colorful smaller volumes
          const darkBoxSet = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.21, 0.16),
            new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55 })
          );
          darkBoxSet.position.set(0.55, topY + shelfT / 2 + 0.105, -0.01);
          shSub.add(darkBoxSet);
          for (let bi = 0; bi < 14; bi++) {
            const bMat = new THREE.MeshStandardMaterial({
              color: spinePalette[(bi + 2) % spinePalette.length],
              roughness: 0.65,
            });
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.155, 0.13), bMat);
            bk.position.set(0.71 + bi * 0.027, topY + shelfT / 2 + 0.078, -0.02);
            shSub.add(bk);
          }

          // 2. Middle-left black shelf (y = 0.44 -> 1.66m) with collectibles & red "chill box"
          const midLeftY = 0.44;
          const midLeftShelf = new THREE.Mesh(new THREE.BoxGeometry(0.78, shelfT, D), shelfMat);
          midLeftShelf.position.set(-1.02, midLeftY, 0);
          midLeftShelf.castShadow = !isSoftwareGl;
          shSub.add(midLeftShelf);
          const chillBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.095, 0.12),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
          );
          chillBox.position.set(-0.74, midLeftY + shelfT / 2 + 0.048, 0);
          shSub.add(chillBox);
          for (let fi = 0; fi < 4; fi++) {
            const fig = new THREE.Mesh(
              new THREE.BoxGeometry(0.065, 0.1, 0.065),
              new THREE.MeshStandardMaterial({
                color: [0xf59e0b, 0x38bdf8, 0xef4444, 0x22c55e][fi],
                roughness: 0.5,
              })
            );
            fig.position.set(-1.28 + fi * 0.11, midLeftY + shelfT / 2 + 0.05, 0.01);
            shSub.add(fig);
          }

          // 3. Lower-center black shelf (y = 0.02 -> 1.24m) with Apple/iPhone boxes, clock, gamepad
          const lowCenterY = 0.02;
          const lowCenterShelf = new THREE.Mesh(new THREE.BoxGeometry(0.92, shelfT, D), shelfMat);
          lowCenterShelf.position.set(-0.08, lowCenterY, 0);
          lowCenterShelf.castShadow = !isSoftwareGl;
          shSub.add(lowCenterShelf);
          const appleBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.22, 0.05),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
          );
          appleBox.position.set(-0.32, lowCenterY + shelfT / 2 + 0.11, -0.05);
          shSub.add(appleBox);
          const iphoneBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.095, 0.16, 0.032),
            new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 })
          );
          iphoneBox.position.set(-0.36, lowCenterY + shelfT / 2 + 0.08, 0.01);
          shSub.add(iphoneBox);
          const alarmClock = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.08, 0.04),
            new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35 })
          );
          alarmClock.position.set(-0.05, lowCenterY + shelfT / 2 + 0.04, 0.01);
          shSub.add(alarmClock);
          const gamepad = new THREE.Mesh(
            new THREE.BoxGeometry(0.13, 0.05, 0.08),
            new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42 })
          );
          gamepad.position.set(0.22, lowCenterY + shelfT / 2 + 0.025, 0.01);
          shSub.add(gamepad);

          // 4. Middle-right black shelf (y = 0.38 -> 1.60m) with Ferris wheel, white Taj Mahal, red drum
          const midRightY = 0.38;
          const midRightShelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, shelfT, D), shelfMat);
          midRightShelf.position.set(0.96, midRightY, 0);
          midRightShelf.castShadow = !isSoftwareGl;
          shSub.add(midRightShelf);
          const ferrisWheel = new THREE.Mesh(
            new THREE.TorusGeometry(0.11, 0.01, 8, 20),
            new THREE.MeshStandardMaterial({ color: 0xc89d66, roughness: 0.65 })
          );
          ferrisWheel.position.set(0.66, midRightY + shelfT / 2 + 0.13, 0.01);
          shSub.add(ferrisWheel);
          const tajBase = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.06, 0.16),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
          );
          tajBase.position.set(0.94, midRightY + shelfT / 2 + 0.03, 0);
          shSub.add(tajBase);
          const tajDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.042, 14, 10),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 })
          );
          tajDome.position.set(0.94, midRightY + shelfT / 2 + 0.09, 0);
          shSub.add(tajDome);
          const miniDrum = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.038, 0.14, 14),
            new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
          );
          miniDrum.position.set(1.26, midRightY + shelfT / 2 + 0.07, 0.01);
          shSub.add(miniDrum);
        } else if (furn.kind === 'armchair') {
          const floorY = 0.016;
          const armSub = new THREE.Group();
          armSub.rotation.y = -Math.PI * 0.72; // angled NW inside SE corner
          furnGroup.add(armSub);

          const leatherMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.48 });
          const legMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.55 });

          for (const sx of [-0.24, 0.24]) {
            for (const sz of [-0.22, 0.22]) {
              const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.38, 10), legMat);
              leg.position.set(sx, floorY + 0.19, sz);
              armSub.add(leg);
            }
          }
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.5), leatherMat);
          seat.position.set(0, floorY + 0.42, 0.02);
          seat.castShadow = !isSoftwareGl;
          armSub.add(seat);

          const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.1), leatherMat);
          back.position.set(0, floorY + 0.66, -0.2);
          back.rotation.x = -0.1;
          back.castShadow = !isSoftwareGl;
          armSub.add(back);

          for (const sx of [-0.28, 0.28]) {
            const armRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.42), leatherMat);
            armRail.position.set(sx, floorY + 0.58, 0.02);
            armSub.add(armRail);
            const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), leatherMat);
            armPost.position.set(sx, floorY + 0.49, 0.19);
            armSub.add(armPost);
          }
        } else if (furn.kind === 'folding_chairs') {
          const floorY = 0.016;
          const fcSub = new THREE.Group();
          fcSub.rotation.y = Math.PI; // leaning against South wall facing North
          furnGroup.add(fcSub);

          const fcMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.48 });
          const fcTubeMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.42, metalness: 0.35 });

          for (let ci = 0; ci < 2; ci++) {
            const cGrp = new THREE.Group();
            cGrp.position.set((ci - 0.5) * 0.03, floorY, -0.04 + ci * 0.055);
            cGrp.rotation.x = -0.12;
            fcSub.add(cGrp);

            const fSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.022, 18), fcMat);
            fSeat.rotation.x = Math.PI / 2;
            fSeat.position.set(0, 0.42, 0);
            cGrp.add(fSeat);

            const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.022), fcMat);
            fBack.position.set(0, 0.72, 0);
            cGrp.add(fBack);

            for (const sx of [-0.19, 0.19]) {
              const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.8, 8), fcTubeMat);
              rail.position.set(sx, 0.4, 0);
              cGrp.add(rail);
            }
          }
        } else if (furn.kind === 'exercise_bike') {
          const floorY = 0.016;
          const bikeSub = new THREE.Group();
          bikeSub.rotation.y = Math.PI / 2; // handlebar pointing West/North-West like photo 4
          furnGroup.add(bikeSub);

          const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.25 });
          const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
          const darkPadMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
          const consoleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.45 });

          // Base stabilizer bars
          for (const sz of [-0.34, 0.34]) {
            const footBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), frameMat);
            footBar.rotation.z = Math.PI / 2;
            footBar.position.set(0, floorY + 0.02, sz);
            bikeSub.add(footBar);
          }

          // X-frame scissor legs
          const legRear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.045), frameMat);
          legRear.position.set(0, floorY + 0.36, -0.14);
          legRear.rotation.x = 0.46;
          legRear.castShadow = !isSoftwareGl;
          bikeSub.add(legRear);

          const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.88, 0.045), frameMat);
          legFront.position.set(0, floorY + 0.42, 0.14);
          legFront.rotation.x = -0.36;
          legFront.castShadow = !isSoftwareGl;
          bikeSub.add(legFront);

          // Yellow flywheel housing
          const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 22), yellowMat);
          flywheel.rotation.z = Math.PI / 2;
          flywheel.position.set(0, floorY + 0.31, -0.02);
          flywheel.castShadow = !isSoftwareGl;
          bikeSub.add(flywheel);

          // Saddle post + black saddle
          const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10), frameMat);
          seatPost.position.set(0, floorY + 0.68, -0.22);
          seatPost.rotation.x = -0.2;
          bikeSub.add(seatPost);

          const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.25), darkPadMat);
          saddle.position.set(0, floorY + 0.8, -0.24);
          bikeSub.add(saddle);

          // Front console & bright yellow U-handlebars
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 10), frameMat);
          stem.position.set(0, floorY + 0.86, 0.25);
          stem.rotation.x = -0.26;
          bikeSub.add(stem);

          const consoleHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), consoleMat);
          consoleHead.position.set(0, floorY + 1.04, 0.29);
          consoleHead.rotation.x = -0.55;
          bikeSub.add(consoleHead);

          for (const hx of [-0.17, 0.17]) {
            const grip = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 16, Math.PI * 1.2), yellowMat);
            grip.rotation.y = Math.PI / 2;
            grip.position.set(hx, floorY + 1.01, 0.22);
            bikeSub.add(grip);
          }
          const barCross = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10), yellowMat);
          barCross.rotation.z = Math.PI / 2;
          barCross.position.set(0, floorY + 0.99, 0.28);
          bikeSub.add(barCross);
        } else if (furn.kind === 'cabinet_tall') {
          // Shabby-chic tall narrow tortora cabinet in NW corner of Camera Roberta + framed print on front door
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const cabMat = new THREE.MeshStandardMaterial({ color: 0xe3dcd0, roughness: 0.58 });
          const cabTrimMat = new THREE.MeshStandardMaterial({ color: 0xd0c7b8, roughness: 0.62 });
          const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5 });

          const bodyH = H - floorY - 0.08;
          const cabBody = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, bodyH, D - 0.02), cabMat);
          cabBody.position.set(0, floorY + 0.07 + bodyH / 2, 0);
          cabBody.castShadow = !isSoftwareGl;
          cabBody.receiveShadow = true;
          furnGroup.add(cabBody);

          const crown = new THREE.Mesh(new THREE.BoxGeometry(W, 0.035, D), cabMat);
          crown.position.set(0, H - 0.0175, 0);
          furnGroup.add(crown);

          for (const fx of [-W / 2 + 0.05, W / 2 - 0.05]) {
            for (const fz of [-D / 2 + 0.05, D / 2 - 0.05]) {
              const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.07, 10), cabMat);
              ft.position.set(fx, floorY + 0.035, fz);
              furnGroup.add(ft);
            }
          }

          const doorPanel = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.09, bodyH - 0.28, 0.014),
            cabTrimMat
          );
          doorPanel.position.set(0, floorY + 0.1 + (bodyH - 0.28) / 2, D / 2 - 0.005);
          furnGroup.add(doorPanel);

          const topDrawer = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.09, 0.16, 0.014),
            cabTrimMat
          );
          topDrawer.position.set(0, H - 0.13, D / 2 - 0.005);
          furnGroup.add(topDrawer);

          const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), darkMetalMat);
          doorKnob.position.set(W / 2 - 0.08, 0.88, D / 2 + 0.01);
          furnGroup.add(doorKnob);
          const drawerKnob = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), darkMetalMat);
          drawerKnob.position.set(0, H - 0.13, D / 2 + 0.01);
          furnGroup.add(drawerKnob);

          // Small vintage framed poster hanging on upper door front
          const posterFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.19, 0.26, 0.012),
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
          );
          posterFrame.position.set(0, 1.06, D / 2 + 0.008);
          furnGroup.add(posterFrame);
          const posterArt = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.22, 0.004),
            new THREE.MeshStandardMaterial({ color: 0xd6b89c, roughness: 0.84 })
          );
          posterArt.position.set(0, 1.06, D / 2 + 0.014);
          furnGroup.add(posterArt);
        } else if (furn.kind === 'side_table') {
          // Tortora curved-leg side table along East wall + cream abat-jour lamp & reed diffuser
          const floorY = 0.016;
          const W = furn.spanX; // 0.38 along X
          const D = furn.spanZ; // 0.48 along Z
          const H = furn.heightM;
          const tblMat = new THREE.MeshStandardMaterial({ color: 0xe3dcd0, roughness: 0.56 });
          const shadeMat = new THREE.MeshStandardMaterial({
            color: 0xf5efe4,
            emissive: 0xfef3c7,
            emissiveIntensity: 0.35,
            roughness: 0.78,
            side: THREE.DoubleSide,
          });
          const glassMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.18,
            transparent: true,
            opacity: 0.65,
          });

          const top = new THREE.Mesh(new THREE.BoxGeometry(W, 0.026, D), tblMat);
          top.position.set(0, H - 0.013, 0);
          top.castShadow = !isSoftwareGl;
          top.receiveShadow = true;
          furnGroup.add(top);

          const apron = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, 0.14, D - 0.05), tblMat);
          apron.position.set(0, H - 0.096, 0);
          furnGroup.add(apron);

          const legH = H - 0.026 - floorY;
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, legH, 10), tblMat);
              leg.position.set(sx * (W / 2 - 0.036), floorY + legH / 2, sz * (D / 2 - 0.036));
              leg.castShadow = !isSoftwareGl;
              furnGroup.add(leg);
            }
          }

          // Abat-jour lamp positioned SE of tabletop (clear of furn_rob_telecamera at dx=-0.05, dz=-0.08)
          const lampX = 0.06;
          const lampZ = 0.11;
          const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.13, 14), tblMat);
          lBase.position.set(lampX, H + 0.065, lampZ);
          furnGroup.add(lBase);
          const lShade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.07, 0.11, 0.14, 18, 1, true),
            shadeMat
          );
          lShade.position.set(lampX, H + 0.19, lampZ);
          lShade.castShadow = !isSoftwareGl;
          furnGroup.add(lShade);

          // Reed diffuser bottle
          const diffBottle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.045), glassMat);
          diffBottle.position.set(-0.02, H + 0.033, 0.02);
          furnGroup.add(diffBottle);
          const stickMat = new THREE.MeshStandardMaterial({ color: 0xc2ab8e, roughness: 0.85 });
          for (let si = 0; si < 4; si++) {
            const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.16, 6), stickMat);
            stick.position.set(-0.02 + (si - 1.5) * 0.006, H + 0.11, 0.02);
            stick.rotation.z = (si - 1.5) * 0.12;
            furnGroup.add(stick);
          }

          // Small silver metal tin on floor beneath table
          const floorTin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.058, 0.058, 0.1, 14),
            new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.65 })
          );
          floorTin.position.set(-0.04, floorY + 0.05, 0.05);
          furnGroup.add(floorTin);
        } else if (furn.kind === 'printer_stand') {
          // White open shelf stand on South wall (printer rendered separately as furn_rob_stampante)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM;
          const wMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });

          const frameH = H - floorY;
          for (const sx of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.BoxGeometry(0.024, frameH, D), wMat);
            side.position.set(sx * (W / 2 - 0.012), floorY + frameH / 2, 0);
            side.castShadow = !isSoftwareGl;
            furnGroup.add(side);
          }
          for (const sy of [floorY + 0.03, floorY + 0.36, H - 0.012]) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, 0.024, D), wMat);
            shelf.position.set(0, sy, 0);
            shelf.castShadow = !isSoftwareGl;
            shelf.receiveShadow = true;
            furnGroup.add(shelf);
          }
          const div = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.33, D - 0.02), wMat);
          div.position.set(0, floorY + 0.195, 0);
          furnGroup.add(div);
        } else if (furn.kind === 'printer') {
          // Black all-in-one printer resting on top of the white stand + vase of red flowers
          const wMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
          const prMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });
          const redFlMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 });
          const greenStMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });

          const printerBody = new THREE.Mesh(
            new THREE.BoxGeometry(furn.widthM, 0.145, furn.depthM),
            prMat
          );
          printerBody.position.set(0, 0.0725, 0);
          printerBody.castShadow = !isSoftwareGl;
          furnGroup.add(printerBody);
          const printerPaper = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.06, 0.014),
            wMat
          );
          printerPaper.position.set(0, 0.155, 0.08);
          printerPaper.rotation.x = -0.25;
          furnGroup.add(printerPaper);

          // Clear glass vase with red flowers on top of printer
          const fVase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.038, 0.03, 0.11, 12),
            new THREE.MeshStandardMaterial({
              color: 0xe2e8f0,
              transparent: true,
              opacity: 0.6,
              roughness: 0.15,
            })
          );
          fVase.position.set(-0.02, 0.2, -0.02);
          furnGroup.add(fVase);
          for (let fi = 0; fi < 5; fi++) {
            const ang = (fi / 5) * Math.PI * 2;
            const stem = new THREE.Mesh(
              new THREE.CylinderGeometry(0.003, 0.003, 0.12, 6),
              greenStMat
            );
            stem.position.set(
              -0.02 + Math.cos(ang) * 0.02,
              0.27,
              -0.02 + Math.sin(ang) * 0.02
            );
            furnGroup.add(stem);
            const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), redFlMat);
            blossom.position.set(
              -0.02 + Math.cos(ang) * 0.028,
              0.33 + (fi % 2) * 0.018,
              -0.02 + Math.sin(ang) * 0.028
            );
            furnGroup.add(blossom);
          }
        } else if (furn.kind === 'floor_lamp') {
          // Standing floor lamp with chrome base/stem & white cylindrical drum shade
          const floorY = 0.016;
          const H = furn.heightM;
          const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });
          const flShadeMat = new THREE.MeshStandardMaterial({
            color: 0xfafaf9,
            emissive: 0xfef3c7,
            emissiveIntensity: 0.42,
            roughness: 0.78,
            side: THREE.DoubleSide,
          });
          const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.018, 20), chromeMat);
          fBase.position.set(0, floorY + 0.009, 0);
          furnGroup.add(fBase);
          const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - 0.26, 12), chromeMat);
          fPole.position.set(0, floorY + (H - 0.26) / 2, 0);
          fPole.castShadow = !isSoftwareGl;
          furnGroup.add(fPole);
          const fShade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.125, 0.165, 0.25, 22, 1, true),
            flShadeMat
          );
          fShade.position.set(0, H - 0.125, 0);
          fShade.castShadow = !isSoftwareGl;
          furnGroup.add(fShade);
        } else if (furn.kind === 'curtain') {
          const isWestAxis = furn.orientation === 'ovest';
          const trackLen = isWestAxis ? furn.spanZ : furn.spanX;
          const curtainH = furn.heightM;
          const trackMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe2e8f0 : 0xf8fafc,
            roughness: 0.38,
            metalness: 0.18,
          });
          const sheerMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe7e5e4 : 0xfbfaf8,
            roughness: 0.9,
            metalness: 0.0,
            transparent: true,
            opacity: furn.curtainMode === 'roman_vertical' ? 0.92 : 0.86,
            side: THREE.DoubleSide,
          });

          if (furn.curtainMode === 'roman_vertical') {
            // Vertical Roman shade whose headrail rests on top of the 2 cm inner frame while fabric covers the upper sash rail + glass
            const headRail = new THREE.Mesh(
              new THREE.BoxGeometry(
                isWestAxis ? 0.028 : trackLen,
                0.016,
                isWestAxis ? trackLen : 0.028
              ),
              trackMat
            );
            headRail.position.set(isWestAxis ? 0.0135 : 0, curtainH + 0.008, 0);
            furnGroup.add(headRail);

            const panelPivot = new THREE.Group();
            panelPivot.position.set(0, curtainH, 0);
            furnGroup.add(panelPivot);

            const uSegs = 2;
            const vSegs = 24;
            const pleatCount = 6;
            const cols = uSegs + 1;
            const rows = vSegs + 1;
            const positions = new Float32Array(cols * rows * 3);
            const uvs = new Float32Array(cols * rows * 2);
            const indices: number[] = [];

            for (let vi = 0; vi <= vSegs; vi++) {
              const v = vi / vSegs; // 0 = top headrail, 1 = bottom hem
              const y = -v * curtainH;
              const pleatWave = Math.sin(v * pleatCount * Math.PI * 2) * 0.0065;
              for (let ui = 0; ui <= uSegs; ui++) {
                const u = ui / uSegs;
                const along = (u - 0.5) * trackLen;
                const idx = (vi * cols + ui) * 3;
                if (isWestAxis) {
                  positions[idx] = pleatWave;
                  positions[idx + 1] = y;
                  positions[idx + 2] = along;
                } else {
                  positions[idx] = along;
                  positions[idx + 1] = y;
                  positions[idx + 2] = pleatWave;
                }
                const uvIdx = (vi * cols + ui) * 2;
                uvs[uvIdx] = u;
                uvs[uvIdx + 1] = 1 - v;
              }
            }

            for (let vi = 0; vi < vSegs; vi++) {
              for (let ui = 0; ui < uSegs; ui++) {
                const a = vi * cols + ui;
                const b = a + 1;
                const c = (vi + 1) * cols + ui;
                const d = c + 1;
                indices.push(a, b, d, a, d, c);
              }
            }

            const romanGeo = new THREE.BufferGeometry();
            romanGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            romanGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
            romanGeo.setIndex(indices);
            romanGeo.computeVertexNormals();

            const romanMesh = new THREE.Mesh(romanGeo, sheerMat);
            romanMesh.castShadow = !isSoftwareGl;
            romanMesh.receiveShadow = true;
            panelPivot.add(romanMesh);

            const hemBar = new THREE.Mesh(
              new THREE.BoxGeometry(
                isWestAxis ? 0.014 : trackLen,
                0.014,
                isWestAxis ? trackLen : 0.014
              ),
              trackMat
            );
            hemBar.position.set(0, -curtainH + 0.007, 0);
            panelPivot.add(hemBar);

            useCustomSelectionParts = true;
            const pW = isWestAxis ? 0.05 : trackLen;
            const pD = isWestAxis ? trackLen : 0.05;
            const cProxyGeo = new THREE.BoxGeometry(pW, curtainH, pD);
            const cProxy = new THREE.Mesh(cProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
            cProxy.position.set(0, -curtainH / 2, 0);
            cProxy.layers.enable(1);
            cProxy.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            panelPivot.add(cProxy);
            clickableTargets.push(cProxy);

            const cHlMat = new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0 });
            const cHl = new THREE.LineSegments(new THREE.EdgesGeometry(cProxyGeo), cHlMat);
            cHl.position.copy(cProxy.position);
            panelPivot.add(cHl);
            customHighlightMats.push(cHlMat);

            const cGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const cGlow = new THREE.Mesh(
              new THREE.PlaneGeometry(isWestAxis ? 0.045 : trackLen - 0.01, isWestAxis ? trackLen - 0.01 : 0.045),
              cGlowMat
            );
            cGlow.rotation.x = -Math.PI / 2;
            cGlow.position.set(0, 0.003, 0);
            cGlow.renderOrder = 4;
            panelPivot.add(cGlow);
            customTopGlowMats.push(cGlowMat);

            curtainVisuals.set(furn.id, {
              panelPivot,
              axis: 'y',
              openScale: 0.18,
            });
            if (furn.id === 'furn_cuc_tenda_nord') {
              kitchenWindowLeftCurtainGroup = furnGroup;
            } else if (furn.id === 'furn_cuc_tenda_sud') {
              kitchenWindowRightCurtainGroup = furnGroup;
            }
          } else {
            const waveCount = Math.max(7, Math.round(trackLen / 0.22));

            // Sleek minimalist ceiling curtain track rail
            const trackRail = new THREE.Mesh(
              new THREE.BoxGeometry(
                isWestAxis ? 0.018 : trackLen + 0.02,
                0.012,
                isWestAxis ? trackLen + 0.02 : 0.018
              ),
              trackMat
            );
            trackRail.position.set(0, curtainH + 0.006, 0);
            furnGroup.add(trackRail);

            const panelPivot = new THREE.Group();
            if (isWestAxis) {
              panelPivot.position.set(0, 0, trackLen / 2);
            } else {
              panelPivot.position.set(trackLen / 2, 0, 0);
            }
            furnGroup.add(panelPivot);

            // Single continuous undulating fabric drape (wave-pleated sheer linen, zero vertical gaps)
            const uSegs = waveCount * 16;
            const vSegs = 10;
            const cols = uSegs + 1;
            const rows = vSegs + 1;
            const positions = new Float32Array(cols * rows * 3);
            const uvs = new Float32Array(cols * rows * 2);
            const indices: number[] = [];

            for (let vi = 0; vi <= vSegs; vi++) {
              const v = vi / vSegs; // 0 = bottom hem, 1 = top track
              const y = v * curtainH;
              const waveAmp = 0.022 + (1 - v) * 0.014;
              const drapeCurve = Math.sin(v * Math.PI) * 0.004;

              for (let ui = 0; ui <= uSegs; ui++) {
                const u = ui / uSegs; // 0..1 along panel length (-trackLen .. 0)
                const along = -trackLen + u * trackLen;
                const wave = Math.sin(u * waveCount * Math.PI * 2) * waveAmp + drapeCurve;
                const idx = (vi * cols + ui) * 3;
                if (isWestAxis) {
                  positions[idx] = wave;
                  positions[idx + 1] = y;
                  positions[idx + 2] = along;
                } else {
                  positions[idx] = along;
                  positions[idx + 1] = y;
                  positions[idx + 2] = wave;
                }
                const uvIdx = (vi * cols + ui) * 2;
                uvs[uvIdx] = u;
                uvs[uvIdx + 1] = v;
              }
            }

            for (let vi = 0; vi < vSegs; vi++) {
              for (let ui = 0; ui < uSegs; ui++) {
                const a = vi * cols + ui;
                const b = a + 1;
                const c = (vi + 1) * cols + ui;
                const d = c + 1;
                indices.push(a, b, d, a, d, c);
              }
            }

            const curtainGeo = new THREE.BufferGeometry();
            curtainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            curtainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
            curtainGeo.setIndex(indices);
            curtainGeo.computeVertexNormals();

            const curtainMesh = new THREE.Mesh(curtainGeo, sheerMat);
            curtainMesh.castShadow = !isSoftwareGl;
            curtainMesh.receiveShadow = true;
            panelPivot.add(curtainMesh);

            useCustomSelectionParts = true;
            const pW = isWestAxis ? 0.1 : trackLen;
            const pD = isWestAxis ? trackLen : 0.1;
            const cProxyGeo = new THREE.BoxGeometry(pW, curtainH, pD);
            const cProxy = new THREE.Mesh(cProxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
            cProxy.position.set(
              isWestAxis ? 0 : -trackLen / 2,
              curtainH / 2,
              isWestAxis ? -trackLen / 2 : 0
            );
            cProxy.layers.enable(1);
            cProxy.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
            panelPivot.add(cProxy);
            clickableTargets.push(cProxy);

            const cHlMat = new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0 });
            const cHl = new THREE.LineSegments(new THREE.EdgesGeometry(cProxyGeo), cHlMat);
            cHl.position.copy(cProxy.position);
            panelPivot.add(cHl);
            customHighlightMats.push(cHlMat);

            const cGlowMat = new THREE.MeshStandardMaterial({
              color: 0x6366f1,
              emissive: 0x4f46e5,
              emissiveIntensity: 0.55,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const cGlow = new THREE.Mesh(
              new THREE.PlaneGeometry(isWestAxis ? 0.08 : trackLen - 0.02, isWestAxis ? trackLen - 0.02 : 0.08),
              cGlowMat
            );
            cGlow.rotation.x = -Math.PI / 2;
            cGlow.position.set(
              isWestAxis ? 0 : -trackLen / 2,
              curtainH + 0.002,
              isWestAxis ? -trackLen / 2 : 0
            );
            cGlow.renderOrder = 4;
            panelPivot.add(cGlow);
            customTopGlowMats.push(cGlowMat);

            curtainVisuals.set(furn.id, {
              panelPivot,
              axis: isWestAxis ? 'z' : 'x',
              openScale: 0.21,
            });
          }
        } else if (furn.kind === 'terrace_prop') {
          const sx = furn.spanX;
          const sz = furn.spanZ;
          const h = furn.heightM;
          const binBodyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.56 });
          const binLidMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, roughness: 0.52 });
          const whiteCabMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.44 });
          const greyCabMat = new THREE.MeshStandardMaterial({ color: 0xc4c9ce, roughness: 0.52 });
          const blackIronMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.45,
            metalness: 0.5,
          });
          const cushionCreamMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.88 });
          const basketMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.86 });
          const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f6f28, roughness: 0.68 });
          const aristonWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeff2f5, roughness: 0.36 });
          const darkGrillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

          if (furn.id === 'furn_terrazza_bidoni') {
            const singleZ = Math.max(0.18, (sz - 0.04) / 2);
            const lidH = Math.min(0.06, h * 0.08);
            const bodyH = Math.max(0.2, h - lidH);
            for (const dir of [-1, 1] as const) {
              const bz = dir * (sz / 2 - singleZ / 2);
              const bin = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.12, sx - 0.02), bodyH, singleZ),
                binBodyMat
              );
              bin.position.set(0, bodyH / 2, bz);
              bin.castShadow = !isSoftwareGl;
              furnGroup.add(bin);
              const lid = new THREE.Mesh(
                new THREE.BoxGeometry(sx, lidH, Math.min(sz / 2, singleZ + 0.02)),
                binLidMat
              );
              lid.position.set(0, bodyH + lidH / 2, bz);
              furnGroup.add(lid);
            }
          } else if (furn.id === 'furn_terrazza_mobile_salone') {
            const cab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), whiteCabMat);
            cab.position.set(0, h / 2, 0);
            cab.castShadow = !isSoftwareGl;
            furnGroup.add(cab);
            const rackH = Math.max(h + 0.4, 1.56);
            for (const rz of [-sz / 2 + 0.04, sz / 2 - 0.04]) {
              const post = new THREE.Mesh(
                new THREE.CylinderGeometry(0.01, 0.01, rackH, 8),
                whiteCabMat
              );
              post.position.set(-sx / 2 + 0.04, rackH / 2, rz);
              furnGroup.add(post);
            }
          } else if (
            furn.id === 'furn_terrazza_mobiletto_bo_1' ||
            furn.id === 'furn_terrazza_mobiletto_bo_2'
          ) {
            const cab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), whiteCabMat);
            cab.position.set(0, h / 2, 0);
            cab.castShadow = !isSoftwareGl;
            furnGroup.add(cab);
          } else if (furn.id === 'furn_terrazza_panchina_bp') {
            const seatY = Math.min(0.41, h * 0.48);
            const backH = Math.max(0.24, h - seatY);
            const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.03, sz), blackIronMat);
            benchSeat.position.set(0, seatY, 0);
            furnGroup.add(benchSeat);
            const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.03, backH, sz), blackIronMat);
            benchBack.position.set(-sx / 2 + 0.02, seatY + backH / 2, 0);
            furnGroup.add(benchBack);
            const benchCush = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.12, sx - 0.04), 0.075, Math.max(0.2, sz - 0.08)),
              cushionCreamMat
            );
            benchCush.position.set(0, seatY + 0.05, 0);
            benchCush.castShadow = !isSoftwareGl;
            furnGroup.add(benchCush);
          } else if (furn.id === 'furn_terrazza_pianta_bp') {
            const rTop = Math.min(sx, sz) * 0.48;
            const rBot = rTop * 0.78;
            const potH = Math.min(0.32, h * 0.34);
            const pot = new THREE.Mesh(
              new THREE.CylinderGeometry(rTop, rBot, potH, 12),
              basketMat
            );
            pot.position.set(0, potH / 2, 0);
            furnGroup.add(pot);
            const leafH = Math.max(0.28, h - potH);
            for (let li = 0; li < 6; li++) {
              const ang = (li / 6) * Math.PI * 2;
              const leaf = new THREE.Mesh(
                new THREE.BoxGeometry(0.12, leafH * 0.78, 0.015),
                leafGreenMat
              );
              leaf.position.set(
                Math.cos(ang) * (rTop * 0.55),
                potH + leafH * 0.38 + (li % 3) * (leafH * 0.14),
                Math.sin(ang) * (rTop * 0.55)
              );
              leaf.rotation.z = Math.cos(ang) * 0.35;
              leaf.rotation.x = Math.sin(ang) * 0.35;
              furnGroup.add(leaf);
            }
          } else if (furn.id === 'furn_terrazza_armadio_mau') {
            const cab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), greyCabMat);
            cab.position.set(0, h / 2, 0);
            cab.castShadow = !isSoftwareGl;
            furnGroup.add(cab);
          } else if (furn.id === 'furn_terrazza_ariston') {
            const body = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), aristonWhiteMat);
            body.position.set(0, h / 2, 0);
            body.castShadow = !isSoftwareGl;
            furnGroup.add(body);
            const fanR = Math.min(0.24, Math.min(h, sz) * 0.34);
            const fan = new THREE.Mesh(
              new THREE.CylinderGeometry(fanR, fanR, 0.016, 18),
              darkGrillMat
            );
            fan.rotation.z = Math.PI / 2;
            fan.position.set(-sx / 2 - 0.002, h * 0.51, 0.03);
            furnGroup.add(fan);
          } else if (furn.id === 'furn_tovest_scaffale_piante') {
            // Galvanized 4-tier metal shelving rack + top white mini-greenhouse + watering can + woven baskets & houseplants
            const metalRackMat = new THREE.MeshStandardMaterial({
              color: 0x9ca3af,
              roughness: 0.42,
              metalness: 0.65,
            });
            const rattanMat = new THREE.MeshStandardMaterial({ color: 0xb08454, roughness: 0.8 });
            const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f3b, roughness: 0.72 });
            const darkLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.76 });
            const whitePotMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
            const ghGlassMat = new THREE.MeshPhysicalMaterial({
              color: 0xe0f2fe,
              transparent: true,
              opacity: 0.42,
              roughness: 0.15,
            });
            const legW = 0.024;
            for (const lx of [-sx / 2 + legW / 2, sx / 2 - legW / 2]) {
              for (const lz of [-sz / 2 + legW / 2, sz / 2 - legW / 2]) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(legW, h, legW), metalRackMat);
                post.position.set(lx, h / 2, lz);
                post.castShadow = !isSoftwareGl;
                furnGroup.add(post);
              }
            }
            const shelfHeights = [0.1, 0.48, 0.86, 1.24];
            for (const sy of shelfHeights) {
              const s = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.022, sz), metalRackMat);
              s.position.set(0, sy, 0);
              s.receiveShadow = true;
              furnGroup.add(s);
            }
            // Top mini glass greenhouse on left + small bonsai on right
            const ghW = sx * 0.64;
            const ghH = 0.25;
            const gh = new THREE.Mesh(new THREE.BoxGeometry(ghW, ghH, sz - 0.05), ghGlassMat);
            gh.position.set(-sx * 0.14, 1.251 + ghH / 2, 0);
            furnGroup.add(gh);
            const ghFrame = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(ghW, ghH, sz - 0.05)),
              new THREE.LineBasicMaterial({ color: 0xf8fafc })
            );
            ghFrame.position.copy(gh.position);
            furnGroup.add(ghFrame);
            for (const px of [-sx * 0.28, -sx * 0.14, 0]) {
              const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.06, 10), whitePotMat);
              p.position.set(px, 1.28, 0.02);
              furnGroup.add(p);
              const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), leafMat);
              foliage.position.set(px, 1.33, 0.02);
              furnGroup.add(foliage);
            }
            // Bonsai right side top
            const bonsai = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkLeafMat);
            bonsai.position.set(sx * 0.34, 1.44, 0);
            furnGroup.add(bonsai);
            // Middle shelf watering can + face planter + rattan basket
            const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 12), metalRackMat);
            can.position.set(-sx * 0.32, 0.96, 0.02);
            furnGroup.add(can);
            const toolBasket = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.13, 12), rattanMat);
            toolBasket.position.set(-sx * 0.05, 0.935, 0.02);
            furnGroup.add(toolBasket);
            const facePot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.14, 12), whitePotMat);
            facePot.position.set(sx * 0.28, 0.94, 0.02);
            furnGroup.add(facePot);
            const facePlant = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), darkLeafMat);
            facePlant.position.set(sx * 0.28, 1.05, 0.02);
            furnGroup.add(facePlant);
            // Lower two shelves: rattan baskets with leafy green plants
            for (const [bx, sy, r] of [
              [-sx * 0.3, 0.491, 0.085],
              [0, 0.491, 0.078],
              [sx * 0.3, 0.491, 0.072],
              [-sx * 0.24, 0.111, 0.072],
              [sx * 0.18, 0.111, 0.085],
            ]) {
              const pot = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.82, 0.13, 12), rattanMat);
              pot.position.set(bx, sy + 0.065, 0.02);
              furnGroup.add(pot);
              const foliage = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 10, 8), leafMat);
              foliage.position.set(bx, sy + 0.19, 0.02);
              furnGroup.add(foliage);
            }
          } else if (furn.id === 'furn_tovest_sdraio_blu') {
            // Folded navy-blue fabric deckchair with tubular steel frame
            const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.78 });
            const frameMat = new THREE.MeshStandardMaterial({
              color: 0xd1d5db,
              roughness: 0.35,
              metalness: 0.72,
            });
            const seat = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.88, 0.04, sz * 0.84), navyMat);
            seat.position.set(0, 0.12, 0);
            seat.rotation.z = -0.18;
            seat.castShadow = !isSoftwareGl;
            furnGroup.add(seat);
            const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, h * 0.78, sz * 0.84), navyMat);
            back.position.set(sx * 0.32, h * 0.48, 0);
            back.rotation.z = 0.22;
            back.castShadow = !isSoftwareGl;
            furnGroup.add(back);
            for (const fz of [-sz * 0.42, sz * 0.42]) {
              const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, sx * 0.9, 10), frameMat);
              bar.rotation.z = Math.PI / 2 - 0.18;
              bar.position.set(0, 0.11, fz);
              furnGroup.add(bar);
              const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, h * 0.85, 10), frameMat);
              leg.position.set(sx * 0.3, h * 0.46, fz);
              leg.rotation.z = 0.22;
              furnGroup.add(leg);
            }
          } else if (furn.id === 'furn_tovest_rubinetto') {
            // Outdoor steel wall faucet with red lever handle
            const brassMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
            const redHandleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
            const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 12), brassMat);
            flange.rotation.z = Math.PI / 2;
            flange.position.set(sx / 2 - 0.008, h * 0.5, 0);
            furnGroup.add(flange);
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, sx * 0.82, 10), brassMat);
            pipe.rotation.z = Math.PI / 2;
            pipe.position.set(0.005, h * 0.5, 0);
            furnGroup.add(pipe);
            const handle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.022), redHandleMat);
            handle.position.set(0.005, h * 0.82, 0);
            furnGroup.add(handle);
          } else if (furn.id === 'furn_tovest_cassetta_muro') {
            // White wall-mounted outdoor intercom/vent box
            const box = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), whiteCabMat);
            box.position.set(0, h / 2, 0);
            box.castShadow = !isSoftwareGl;
            furnGroup.add(box);
          }
        } else if (furn.kind === 'storage_prop') {
          const sx = furn.spanX;
          const sz = furn.spanZ;
          const h = furn.heightM;
          const sWhiteMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xe2e8f0 : 0xf8fafc,
            roughness: 0.36,
            metalness: 0.04,
          });
          const sCubeDoorMat = new THREE.MeshStandardMaterial({
            color: 0xeff2f6,
            roughness: 0.28,
            metalness: 0.05,
            transparent: true,
            opacity: 0.9,
          });
          const sConnectorMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.48,
          });
          const sMetalMat = new THREE.MeshStandardMaterial({
            color: 0xb4b8be,
            roughness: 0.28,
            metalness: 0.84,
          });
          const sDarkMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.4,
            metalness: 0.2,
          });
          const sBracketMat = new THREE.MeshStandardMaterial({
            color: 0xe5e7eb,
            roughness: 0.45,
          });

          const addShoeBoxStack = (
            parent: THREE.Object3D,
            x: number,
            baseY: number,
            z: number,
            bx: number,
            by: number,
            bz: number,
            colorHex: number
          ) => {
            const box = new THREE.Mesh(
              new THREE.BoxGeometry(bx, by, bz),
              new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 })
            );
            box.position.set(x, baseY + by / 2, z);
            box.castShadow = !isSoftwareGl;
            parent.add(box);
          };

          if (furn.id === 'furn_rip_scarpiera_torre') {
            // 6 stacked modular translucent cube shoe boxes + corner connectors + 2 white bins + slippers on top
            const cols = 1;
            const rows = 6;
            const cubeH = h / rows;
            const body = new THREE.Mesh(
              new THREE.BoxGeometry(sx - 0.015, h - 0.01, sz - 0.015),
              new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 })
            );
            body.position.set(-0.005, h / 2, 0);
            body.castShadow = !isSoftwareGl;
            furnGroup.add(body);
            for (let ri = 0; ri < rows; ri++) {
              const cy = ri * cubeH + cubeH / 2;
              const door = new THREE.Mesh(
                new THREE.BoxGeometry(0.012, cubeH - 0.022, sz - 0.026),
                sCubeDoorMat
              );
              door.position.set(sx / 2 - 0.006, cy, 0);
              furnGroup.add(door);
              const hole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.015, 0.015, 0.016, 12),
                sDarkMat
              );
              hole.rotation.z = Math.PI / 2;
              hole.position.set(sx / 2 - 0.003, cy + cubeH * 0.28, 0);
              furnGroup.add(hole);
            }
            for (let ri = 0; ri <= rows; ri++) {
              for (const cz of [-sz / 2, sz / 2]) {
                const node = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10),
                  sConnectorMat
                );
                node.rotation.z = Math.PI / 2;
                node.position.set(sx / 2 - 0.004, Math.min(h - 0.01, Math.max(0.01, ri * cubeH)), cz * 0.96);
                furnGroup.add(node);
              }
            }
            void cols;
            // 2 stacked white rigid storage boxes on top (North/right side)
            for (let bi = 0; bi < 2; bi++) {
              const bin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.135, 0.22), sWhiteMat);
              bin.position.set(0.01, h + 0.068 + bi * 0.138, -0.05);
              furnGroup.add(bin);
              const cut = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.026, 0.036), sDarkMat);
              cut.position.set(0.15, h + 0.095 + bi * 0.138, -0.05);
              furnGroup.add(cut);
            }
            // Small pile of beige wrapped slippers beside the white bins (South side)
            const slippersMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.78 });
            for (let si = 0; si < 4; si++) {
              const sl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.075), slippersMat);
              sl.position.set(0.01, h + 0.03 + si * 0.048, 0.14);
              sl.rotation.y = (si % 2 === 0 ? 1 : -1) * 0.14;
              furnGroup.add(sl);
            }
          } else if (furn.id === 'furn_rip_mensola_ovest') {
            // High West shelf + white L-brackets + boot boxes ("STIVALI") + green patterned box
            const slab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            slab.position.set(0, h / 2, 0);
            slab.castShadow = !isSoftwareGl;
            furnGroup.add(slab);
            for (const bz of [-sz * 0.34, sz * 0.34]) {
              const br = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.65, 0.13, 0.024), sBracketMat);
              br.position.set(-sx * 0.17, -0.065, bz);
              furnGroup.add(br);
            }
            addShoeBoxStack(furnGroup, -0.02, h, 0.14, 0.34, 0.10, 0.56, 0xede9e3);
            addShoeBoxStack(furnGroup, -0.02, h + 0.10, 0.14, 0.34, 0.05, 0.56, 0xf97316);
            addShoeBoxStack(furnGroup, -0.02, h + 0.15, 0.14, 0.34, 0.11, 0.56, 0xfafaf9);
            addShoeBoxStack(furnGroup, -0.02, h + 0.26, 0.14, 0.34, 0.11, 0.56, 0xd6d3d1);
            addShoeBoxStack(furnGroup, -0.02, h + 0.37, 0.14, 0.34, 0.09, 0.56, 0xc7c2ba);
            // Green patterned box on North side
            addShoeBoxStack(furnGroup, -0.02, h, -0.28, 0.34, 0.32, 0.24, 0x6b7c3f);
          } else if (furn.id === 'furn_rip_mensola_nord') {
            // Full-length North shelf + 4 white L-brackets + colorful stacked shoe boxes
            const slab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            slab.position.set(0, h / 2, 0);
            slab.castShadow = !isSoftwareGl;
            furnGroup.add(slab);
            for (const bx of [-sx * 0.42, -sx * 0.14, sx * 0.14, sx * 0.42]) {
              const br = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.13, sz * 0.65), sBracketMat);
              br.position.set(bx, -0.065, -sz * 0.17);
              furnGroup.add(br);
            }
            const stacks: Array<[number, number, number[]]> = [
              [-sx * 0.41, 0.28, [0xd6d3d1, 0xf5f5f4, 0xc8c0b4]],
              [-sx * 0.26, 0.26, [0xf5f5f4, 0xc99c6b, 0x27272a]],
              [-sx * 0.11, 0.26, [0xe7e5e4, 0xd6c7b2, 0xdc2626]],
              [sx * 0.04, 0.26, [0x27272a, 0xe7e5e4, 0xd6c7b2]],
              [sx * 0.20, 0.28, [0x57534e, 0xd6d3d1, 0xf1f5f9]],
              [sx * 0.36, 0.28, [0x1e3a5f, 0xd6c7b2, 0xf4a9a8]],
            ];
            for (const [bx, bw, cols] of stacks) {
              let cy = h;
              cols.forEach((cHex, ci) => {
                const bh = ci === 2 ? 0.11 : 0.125;
                addShoeBoxStack(furnGroup, bx, cy, -0.02, bw, bh, 0.32, cHex);
                cy += bh + 0.004;
              });
            }
          } else if (furn.id === 'furn_rip_barra_appendiabiti') {
            // Chrome rail + hanging coats + 4-tier grey fabric organizer + burgundy & black backpacks at East entrance
            const railY = h - 0.06;
            const rail = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.014, sx, 12),
              sMetalMat
            );
            rail.rotation.z = Math.PI / 2;
            rail.position.set(0, railY, -0.02);
            furnGroup.add(rail);
            for (const bx of [-sx * 0.45, 0, sx * 0.45]) {
              const sup = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.04), sMetalMat);
              sup.position.set(bx, railY + 0.03, -0.02);
              furnGroup.add(sup);
            }
            // Hanging coats (left/West to right/East)
            const coatSpecs: Array<[number, number, number, number, number]> = [
              [-sx * 0.41, 0.13, 0.88, 0.34, 0x0ea5e9], // cyan jacket
              [-sx * 0.33, 0.12, 0.92, 0.36, 0x18181b], // black puffer
              [-sx * 0.25, 0.12, 0.90, 0.36, 0x7c5c43], // brown suede
              [-sx * 0.17, 0.11, 0.86, 0.36, 0x27272a], // dark jacket
              [sx * 0.05, 0.14, 1.06, 0.38, 0xb88f5c],  // camel faux fur
              [sx * 0.16, 0.12, 0.94, 0.36, 0x1e293b],  // dark quilted coat
              [sx * 0.26, 0.13, 0.90, 0.36, 0xc99c6b],  // tan quilted coat
              [sx * 0.36, 0.12, 0.92, 0.35, 0x52525b],  // grey knit coat
              [sx * 0.44, 0.11, 0.96, 0.34, 0x8f663e],  // camel entrance coat
            ];
            for (const [cx, cw, ch, cd, cHex] of coatSpecs) {
              const coat = new THREE.Mesh(
                new THREE.BoxGeometry(cw, ch, cd),
                new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.78 })
              );
              coat.position.set(cx, railY - ch / 2 - 0.04, 0.01);
              coat.castShadow = !isSoftwareGl;
              furnGroup.add(coat);
            }
            // Hanging 4-tier grey fabric organizer (middle-west of rail)
            const orgX = -sx * 0.06;
            const orgW = 0.24;
            const orgH = 1.12;
            const orgD = 0.32;
            const orgFrame = new THREE.Mesh(
              new THREE.BoxGeometry(orgW, orgH, orgD),
              new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.82 })
            );
            orgFrame.position.set(orgX, railY - orgH / 2 - 0.04, 0.01);
            furnGroup.add(orgFrame);
            for (let oi = 0; oi < 4; oi++) {
              const oy = railY - 0.18 - oi * 0.265;
              const drawerMat = new THREE.MeshStandardMaterial({
                color: oi === 2 ? 0x9ca3af : 0x4b5563,
                roughness: 0.8,
              });
              const dr = new THREE.Mesh(new THREE.BoxGeometry(orgW - 0.02, 0.22, orgD + 0.01), drawerMat);
              dr.position.set(orgX, oy, 0.015);
              furnGroup.add(dr);
            }
            // Burgundy & black backpacks hanging at East entrance end
            const burgPack = new THREE.Mesh(
              new THREE.BoxGeometry(0.11, 0.28, 0.22),
              new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.65 })
            );
            burgPack.position.set(sx * 0.48, railY - 0.24, 0.06);
            furnGroup.add(burgPack);
            const blkPack = new THREE.Mesh(
              new THREE.BoxGeometry(0.11, 0.28, 0.22),
              new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.62 })
            );
            blkPack.position.set(sx * 0.48, railY - 0.64, 0.06);
            furnGroup.add(blkPack);
          } else if (furn.id === 'furn_rip_scarpiera_bassa') {
            // Low modular white cube cabinet (3 wide × 2 high) + woven basket on top + 2 hanging umbrellas on East end
            const cols = 3;
            const rows = 2;
            const cw = sx / cols;
            const ch = h / rows;
            const body = new THREE.Mesh(
              new THREE.BoxGeometry(sx - 0.01, h - 0.01, sz - 0.015),
              new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.55 })
            );
            body.position.set(0, h / 2, -0.005);
            body.castShadow = !isSoftwareGl;
            furnGroup.add(body);
            for (let ci = 0; ci < cols; ci++) {
              for (let ri = 0; ri < rows; ri++) {
                const cx = -sx / 2 + cw / 2 + ci * cw;
                const cy = ri * ch + ch / 2;
                const door = new THREE.Mesh(
                  new THREE.BoxGeometry(cw - 0.02, ch - 0.02, 0.012),
                  sCubeDoorMat
                );
                door.position.set(cx, cy, sz / 2 - 0.006);
                furnGroup.add(door);
              }
            }
            for (let ci = 0; ci <= cols; ci++) {
              for (let ri = 0; ri <= rows; ri++) {
                const node = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.014, 0.014, 0.018, 10),
                  sConnectorMat
                );
                node.rotation.x = Math.PI / 2;
                node.position.set(-sx / 2 + ci * cw, Math.max(0.012, Math.min(h - 0.012, ri * ch)), sz / 2 - 0.004);
                furnGroup.add(node);
              }
            }
            // Small woven basket on East end top
            const basket = new THREE.Mesh(
              new THREE.CylinderGeometry(0.11, 0.095, 0.11, 14),
              new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
            );
            basket.position.set(sx / 2 - 0.16, h + 0.055, 0.02);
            furnGroup.add(basket);
            // 2 dark umbrellas hanging on the East end side face
            for (const uz of [-0.07, 0.07]) {
              const umb = new THREE.Mesh(
                new THREE.CylinderGeometry(0.024, 0.018, 0.34, 10),
                new THREE.MeshStandardMaterial({ color: uz < 0 ? 0x18181b : 0x334155, roughness: 0.65 })
              );
              umb.position.set(sx / 2 + 0.026, h * 0.44, uz);
              furnGroup.add(umb);
            }
          } else if (furn.id === 'furn_rip_mensola_est') {
            // High East shelf above entrance door + shoe boxes
            const slab = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            slab.position.set(0, h / 2, 0);
            slab.castShadow = !isSoftwareGl;
            furnGroup.add(slab);
            for (const bz of [-sz * 0.34, sz * 0.34]) {
              const br = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.65, 0.11, 0.024), sBracketMat);
              br.position.set(sx * 0.17, -0.055, bz);
              furnGroup.add(br);
            }
            addShoeBoxStack(furnGroup, 0.01, h, -0.26, 0.28, 0.28, 0.18, 0x1e3a5f);
            addShoeBoxStack(furnGroup, 0.01, h, -0.02, 0.3, 0.12, 0.26, 0x1f2937);
            addShoeBoxStack(furnGroup, 0.01, h + 0.12, -0.02, 0.3, 0.12, 0.26, 0xf3c6bd);
            addShoeBoxStack(furnGroup, 0.01, h + 0.24, -0.02, 0.3, 0.12, 0.26, 0x18181b);
            addShoeBoxStack(furnGroup, 0.01, h, 0.26, 0.3, 0.13, 0.24, 0xc99c6b);
            addShoeBoxStack(furnGroup, 0.01, h + 0.13, 0.26, 0.3, 0.11, 0.24, 0xf5f5f4);
            addShoeBoxStack(furnGroup, 0.01, h + 0.24, 0.26, 0.3, 0.14, 0.24, 0xc08c54);
          } else if (furn.id === 'furn_rip_quadro_elettrico') {
            // Glossy white recessed manifold / electrical panel door
            const frame = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            frame.position.set(0, h / 2, 0);
            furnGroup.add(frame);
            const doorMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              roughness: 0.14,
              metalness: 0.08,
            });
            const door = new THREE.Mesh(new THREE.BoxGeometry(sx - 0.05, h - 0.05, 0.012), doorMat);
            door.position.set(0, h / 2, -sz / 2 - 0.002);
            furnGroup.add(door);
            const seam = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(sx - 0.05, h - 0.05, 0.014)),
              new THREE.LineBasicMaterial({ color: 0xcbd5e1 })
            );
            seam.position.copy(door.position);
            furnGroup.add(seam);
          } else if (furn.id === 'furn_rip_termostato') {
            // Black digital Ariston wall thermostat
            const body = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sDarkMat);
            body.position.set(0, h / 2, 0);
            furnGroup.add(body);
            const screen = new THREE.Mesh(
              new THREE.BoxGeometry(sx - 0.022, h - 0.022, 0.004),
              new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.18 })
            );
            screen.position.set(0, h / 2, -sz / 2 - 0.001);
            furnGroup.add(screen);
            const dial = new THREE.Mesh(
              new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12),
              sMetalMat
            );
            dial.rotation.x = Math.PI / 2;
            dial.position.set(0, h * 0.28, -sz / 2 - 0.003);
            furnGroup.add(dial);
          } else if (furn.id === 'furn_rip_cassetta_alta') {
            // White wall-mounted utility/alarm box near top SW corner with red/blue side label
            const box = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            box.position.set(0, h / 2, 0);
            box.castShadow = !isSoftwareGl;
            furnGroup.add(box);
            const labelBlue = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, h * 0.42, sz * 0.42),
              new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 })
            );
            labelBlue.position.set(sx / 2 + 0.002, h * 0.5, 0);
            furnGroup.add(labelBlue);
            const labelRed = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, h * 0.16, sz * 0.42),
              new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
            );
            labelRed.position.set(sx / 2 + 0.002, h * 0.2, 0);
            furnGroup.add(labelRed);
          } else if (furn.id === 'furn_rip_ripetitore_wifi') {
            // Small white vertical Wi-Fi mesh tower with glowing blue LED strip
            const tower = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), sWhiteMat);
            tower.position.set(0, h / 2, 0);
            tower.castShadow = !isSoftwareGl;
            furnGroup.add(tower);
            const led = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, h * 0.36, 0.004),
              new THREE.MeshStandardMaterial({
                color: 0x3b82f6,
                emissive: 0x2563eb,
                emissiveIntensity: 0.9,
              })
            );
            led.position.set(0, h * 0.26, -sz / 2 - 0.001);
            furnGroup.add(led);
          } else if (furn.id === 'furn_rip_ganci_cappotti') {
            // 3 upper + 3 lower folding grey coat hooks on Ripostiglio south wall (closed vertically by default)
            useCustomSelectionParts = true;
            const plateMat = new THREE.MeshStandardMaterial({
              color: 0x9ca3af,
              roughness: 0.42,
              metalness: 0.35,
            });
            const armMat = new THREE.MeshStandardMaterial({
              color: 0x6b7280,
              roughness: 0.36,
              metalness: 0.45,
            });
            const hookXOffsets = [-sx / 2 + 0.018, 0, sx / 2 - 0.018];
            const hookRowsY = [0.06, h - 0.06];
            for (const rowY of hookRowsY) {
              for (const hx of hookXOffsets) {
                const backplate = new THREE.Mesh(
                  new THREE.BoxGeometry(0.032, 0.088, 0.012),
                  plateMat
                );
                backplate.position.set(hx, rowY, sz / 2 - 0.006);
                backplate.castShadow = !isSoftwareGl;
                furnGroup.add(backplate);

                // Pivot at bottom-front of backplate: 0 = folded vertically up (closed), -75° = tilted open toward North (-Z)
                const armPivot = new THREE.Group();
                armPivot.position.set(hx, rowY - 0.028, sz / 2 - 0.012);
                const arm = new THREE.Mesh(
                  new THREE.BoxGeometry(0.016, 0.068, 0.014),
                  armMat
                );
                arm.position.set(0, 0.034, -0.007);
                arm.castShadow = !isSoftwareGl;
                armPivot.add(arm);

                const lip = new THREE.Mesh(
                  new THREE.BoxGeometry(0.018, 0.014, 0.02),
                  armMat
                );
                lip.position.set(0, 0.065, -0.01);
                armPivot.add(lip);

                furnGroup.add(armPivot);
                ripostiglioHookPivots.push(armPivot);

                const proxyGeo = new THREE.BoxGeometry(0.056, 0.115, 0.09);
                const proxy = new THREE.Mesh(
                  proxyGeo,
                  new THREE.MeshBasicMaterial({ visible: false })
                );
                proxy.position.set(hx, rowY, sz / 2 - 0.036);
                proxy.layers.enable(1);
                proxy.userData.selection = {
                  kind: 'furniture',
                  furniture: furn,
                } satisfies MappaSelection;
                furnGroup.add(proxy);
                clickableTargets.push(proxy);

                const hlMat = new THREE.LineBasicMaterial({
                  color: 0x6366f1,
                  transparent: true,
                  opacity: 0,
                });
                const hlBox = new THREE.LineSegments(new THREE.EdgesGeometry(proxyGeo), hlMat);
                hlBox.position.copy(proxy.position);
                furnGroup.add(hlBox);
                customHighlightMats.push(hlMat);
              }
            }
          } else if (furn.id === 'furn_mau_scatola_derivazione') {
            // Junction box (scatola di derivazione) on Camera Maurizio West wall (+X facing room)
            const frameMat = new THREE.MeshStandardMaterial({
              color: 0xf1f5f9,
              roughness: 0.42,
              metalness: 0.04,
            });
            const coverMat = new THREE.MeshStandardMaterial({
              color: 0xf8fafc,
              roughness: 0.34,
              metalness: 0.03,
            });
            const cavityMat = new THREE.MeshStandardMaterial({
              color: 0x1e242c,
              roughness: 0.92,
              metalness: 0.04,
            });
            const innerRimMat = new THREE.MeshStandardMaterial({
              color: 0x334155,
              roughness: 0.78,
            });
            const screwMat = new THREE.MeshStandardMaterial({
              color: 0x94a3b8,
              roughness: 0.28,
              metalness: 0.78,
            });
            const slotMat = new THREE.MeshStandardMaterial({
              color: 0x1e293b,
              roughness: 0.7,
            });
            const edgeLineMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });

            const wallX = -sx / 2;
            const cy = h / 2;
            const rimThick = 0.018;
            const rimDepth = 0.012;

            // Dark interior backing plate (flush just in front of wall face)
            const back = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, h - rimThick * 1.4, sz - rimThick * 1.4),
              cavityMat
            );
            back.position.set(wallX + 0.002, cy, 0);
            furnGroup.add(back);

            // Inner dark box side walls for realistic recessed feel
            const boxSideTop = new THREE.Mesh(
              new THREE.BoxGeometry(rimDepth, 0.006, sz - rimThick * 1.4),
              innerRimMat
            );
            boxSideTop.position.set(wallX + rimDepth / 2, h - rimThick * 0.7, 0);
            furnGroup.add(boxSideTop);
            const boxSideBot = boxSideTop.clone();
            boxSideBot.position.set(wallX + rimDepth / 2, rimThick * 0.7, 0);
            furnGroup.add(boxSideBot);
            const boxSideL = new THREE.Mesh(
              new THREE.BoxGeometry(rimDepth, h - rimThick * 1.4, 0.006),
              innerRimMat
            );
            boxSideL.position.set(wallX + rimDepth / 2, cy, -sz / 2 + rimThick * 0.7);
            furnGroup.add(boxSideL);
            const boxSideR = boxSideL.clone();
            boxSideR.position.set(wallX + rimDepth / 2, cy, sz / 2 - rimThick * 0.7);
            furnGroup.add(boxSideR);

            // Outer white mounting flange/rim around cavity
            const topRim = new THREE.Mesh(new THREE.BoxGeometry(rimDepth, rimThick, sz), frameMat);
            topRim.position.set(wallX + rimDepth / 2, h - rimThick / 2, 0);
            furnGroup.add(topRim);
            const botRim = topRim.clone();
            botRim.position.set(wallX + rimDepth / 2, rimThick / 2, 0);
            furnGroup.add(botRim);
            const leftRim = new THREE.Mesh(
              new THREE.BoxGeometry(rimDepth, h - rimThick * 2, rimThick),
              frameMat
            );
            leftRim.position.set(wallX + rimDepth / 2, cy, -sz / 2 + rimThick / 2);
            furnGroup.add(leftRim);
            const rightRim = leftRim.clone();
            rightRim.position.set(wallX + rimDepth / 2, cy, sz / 2 - rimThick / 2);
            furnGroup.add(rightRim);

            // Corrugated conduits (corrugati) inside the recessed box
            const addCorrugato = (
              pts: THREE.Vector3[],
              radius: number,
              colorHex: number
            ) => {
              const cMat = new THREE.MeshStandardMaterial({
                color: colorHex,
                roughness: 0.62,
                metalness: 0.05,
              });
              const curve = new THREE.CatmullRomCurve3(pts);
              const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 10, false), cMat);
              furnGroup.add(tube);
              const ringGeo = new THREE.TorusGeometry(radius * 1.12, radius * 0.16, 6, 12);
              for (let t = 0.08; t <= 0.92; t += 0.085) {
                const pos = curve.getPointAt(t);
                const tan = curve.getTangentAt(t);
                const ring = new THREE.Mesh(ringGeo, cMat);
                ring.position.copy(pos);
                ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
                furnGroup.add(ring);
              }
            };

            const xIn = wallX + 0.0065;
            // Black Ø22mm corrugato from bottom-left
            addCorrugato(
              [
                new THREE.Vector3(xIn, 0.016, -0.21),
                new THREE.Vector3(xIn + 0.002, 0.08, -0.19),
                new THREE.Vector3(xIn + 0.002, 0.12, -0.12),
              ],
              0.0075,
              0x18181b
            );
            // Dark grey Ø20mm corrugato from bottom-center-left
            addCorrugato(
              [
                new THREE.Vector3(xIn, 0.016, -0.07),
                new THREE.Vector3(xIn + 0.002, 0.09, -0.06),
                new THREE.Vector3(xIn + 0.002, 0.14, 0.01),
              ],
              0.007,
              0x52525b
            );
            // Blue Ø20mm corrugato from top-center-right (dati / TV)
            addCorrugato(
              [
                new THREE.Vector3(xIn, h - 0.016, 0.14),
                new THREE.Vector3(xIn + 0.002, h - 0.08, 0.12),
                new THREE.Vector3(xIn + 0.002, cy + 0.02, 0.05),
              ],
              0.007,
              0x2563eb
            );
            // Grey-green Ø16mm corrugato from left wall
            addCorrugato(
              [
                new THREE.Vector3(xIn, 0.22, -sz / 2 + 0.016),
                new THREE.Vector3(xIn + 0.002, 0.21, -0.2),
                new THREE.Vector3(xIn + 0.002, 0.18, -0.14),
              ],
              0.006,
              0x4b5563
            );

            // White TV antenna coaxial cable (cavo antenna) with brass F-connector coupling
            const coaxMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
            const coaxCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(xIn + 0.003, 0.12, -0.12),
              new THREE.Vector3(xIn + 0.005, 0.21, -0.06),
              new THREE.Vector3(xIn + 0.005, 0.23, 0.05),
              new THREE.Vector3(xIn + 0.004, 0.16, 0.15),
              new THREE.Vector3(xIn + 0.002, 0.016, 0.18),
            ]);
            furnGroup.add(
              new THREE.Mesh(new THREE.TubeGeometry(coaxCurve, 26, 0.0034, 8, false), coaxMat)
            );
            // Brass F-connector barrel on coax cable
            const brassMat = new THREE.MeshStandardMaterial({
              color: 0xd97706,
              roughness: 0.3,
              metalness: 0.85,
            });
            const fConnPos = coaxCurve.getPointAt(0.45);
            const fConnTan = coaxCurve.getTangentAt(0.45);
            const fConn = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0055, 0.0055, 0.022, 8),
              brassMat
            );
            fConn.position.copy(fConnPos);
            fConn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fConnTan);
            furnGroup.add(fConn);

            // Blue Ethernet cable (cavo ethernet Cat6) curving through box
            const ethMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
            const ethCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(xIn + 0.003, cy + 0.02, 0.05),
              new THREE.Vector3(xIn + 0.006, 0.11, 0.02),
              new THREE.Vector3(xIn + 0.006, 0.09, 0.12),
              new THREE.Vector3(xIn + 0.004, 0.14, 0.22),
              new THREE.Vector3(xIn + 0.002, 0.24, 0.24),
              new THREE.Vector3(xIn + 0.002, h - 0.016, 0.22),
            ]);
            furnGroup.add(
              new THREE.Mesh(new THREE.TubeGeometry(ethCurve, 28, 0.003, 8, false), ethMat)
            );
            // Small dark-grey cable tie / RJ45 boot accent
            const bootMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });
            const ethBoot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.011, 0.016), bootMat);
            ethBoot.position.set(xIn + 0.006, 0.095, 0.11);
            furnGroup.add(ethBoot);

            // Removable white cover plate (coperchio) + 4 corner Phillips screws
            const coverGroup = new THREE.Group();
            mauJunctionCoverGroup = coverGroup;
            furnGroup.add(coverGroup);

            const coverW = sz - 0.006;
            const coverH = h - 0.006;
            const coverThick = 0.006;
            const coverMesh = new THREE.Mesh(
              new THREE.BoxGeometry(coverThick, coverH, coverW),
              coverMat
            );
            coverMesh.position.set(wallX + rimDepth + coverThick / 2, cy, 0);
            coverMesh.castShadow = !isSoftwareGl;
            coverGroup.add(coverMesh);

            const coverEdge = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(coverThick + 0.001, coverH, coverW)),
              edgeLineMat
            );
            coverEdge.position.copy(coverMesh.position);
            coverGroup.add(coverEdge);

            // 4 corner screws (viti a croce negli angoli)
            const screwInsetY = 0.022;
            const screwInsetZ = 0.024;
            const screwCoords = [
              { y: cy - coverH / 2 + screwInsetY, z: -coverW / 2 + screwInsetZ },
              { y: cy - coverH / 2 + screwInsetY, z: coverW / 2 - screwInsetZ },
              { y: cy + coverH / 2 - screwInsetY, z: -coverW / 2 + screwInsetZ },
              { y: cy + coverH / 2 - screwInsetY, z: coverW / 2 - screwInsetZ },
            ];
            for (const sc of screwCoords) {
              const screwGroup = new THREE.Group();
              screwGroup.position.set(0.0118, sc.y, sc.z);

              const head = new THREE.Mesh(
                new THREE.CylinderGeometry(0.006, 0.006, 0.003, 12),
                screwMat
              );
              head.rotation.z = Math.PI / 2;
              screwGroup.add(head);

              const slotH = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0015, 0.0072), slotMat);
              slotH.position.set(0.0014, 0, 0);
              screwGroup.add(slotH);

              const slotV = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0072, 0.0015), slotMat);
              slotV.position.set(0.0014, 0, 0);
              screwGroup.add(slotV);

              // Subtle threaded shank visible when unscrewed
              const shank = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 8),
                screwMat
              );
              shank.rotation.z = Math.PI / 2;
              shank.position.set(-0.009, 0, 0);
              screwGroup.add(shank);

              coverGroup.add(screwGroup);
              mauJunctionScrewGroups.push(screwGroup);
            }
          } else if (furn.id === 'furn_rip_pannelli_derivazione') {
            useCustomSelectionParts = true;
            const built = buildRipostiglioManifoldPanels({
              totalWidth: sx,
              maxHeight: h,
              depth: sz,
              isDark: dark,
              isSoftwareGl,
              maxAnisotropy: maxAniso,
            });
            furnGroup.add(built.group);
            ripPanelsCoverRigs = built.coverRigs;
            const furnSelection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            for (const cm of built.clickMeshes) {
              cm.layers.enable(1);
              cm.userData.selection = furnSelection;
              cm.userData.toggleDoorKey = 'ripostiglio_pannelli_derivazione';
              alwaysVisibleFurnClickables.push(cm);
            }
            customHighlightMats.push(...built.highlightMats);
          } else if (furn.id === 'furn_corr_grata_deumidificatore') {
            useCustomSelectionParts = true;
            const built = buildCorridoioDehumidifierGrille({
              width: sz,
              height: h,
              depth: sx,
              isDark: dark,
              isSoftwareGl,
              maxAnisotropy: maxAniso,
            });
            furnGroup.add(built.group);
            corrDehumidGrillePivot = built.grillePivot;
            corrDehumidFilterGroup = built.filterSlideGroup;
            const furnSelection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            for (const cm of built.clickMeshes) {
              cm.layers.enable(1);
              cm.userData.selection = furnSelection;
              cm.userData.toggleDoorKey = 'corridoio_grata_deumidificatore';
              alwaysVisibleFurnClickables.push(cm);
            }
            customHighlightMats.push(...built.highlightMats);
          }
        }

        // Generic Raycast proxy + highlight for single-volume furniture items
        if (!useCustomSelectionParts) {
          const proxySpanZ = furn.kind === 'robot_dock' ? furn.spanZ + 0.14 : furn.spanZ + 0.03;
          const proxyOffsetZ = furn.kind === 'robot_dock' ? 0.055 : 0;
          const proxyGeo = new THREE.BoxGeometry(furn.spanX + 0.03, furn.heightM, proxySpanZ);
          const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          proxy.position.set(0, furn.heightM / 2, proxyOffsetZ);
          proxy.layers.enable(1);
          proxy.userData.selection = { kind: 'furniture', furniture: furn } satisfies MappaSelection;
          furnGroup.add(proxy);
          if (alwaysVisibleFurnIds.has(furn.id)) {
            alwaysVisibleFurnClickables.push(proxy);
          } else {
            clickableTargets.push(proxy);
          }

          const hlMat = new THREE.LineBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(new THREE.EdgesGeometry(proxyGeo), hlMat);
          hlBox.position.copy(proxy.position);
          furnGroup.add(hlBox);
          customHighlightMats.push(hlMat);

          const topGlowMat = new THREE.MeshStandardMaterial({
            color: 0x6366f1,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const topGlow = new THREE.Mesh(
            new THREE.PlaneGeometry(furn.spanX - 0.02, furn.spanZ - 0.02),
            topGlowMat
          );
          topGlow.rotation.x = -Math.PI / 2;
          topGlow.position.set(
            0,
            furn.kind === 'bed'
              ? 0.34
              : furn.kind === 'chandelier'
                ? 0.14
                : furn.heightM + 0.006,
            0
          );
          topGlow.renderOrder = 4;
          furnGroup.add(topGlow);
          customTopGlowMats.push(topGlowMat);
        }

          furnitureVisuals.set(furn.id, {
            highlightMats: customHighlightMats,
            topGlowMats: customTopGlowMats,
            furniture: furn,
            labelWorldPos: new THREE.Vector3(
              furn.cx,
              (furn.baseY ?? 0) +
                (furn.kind === 'bed'
                  ? furn.heightM + 0.22
                  : furn.kind === 'chandelier'
                    ? 0.34
                    : furn.kind === 'ceiling_light'
                      ? -0.22
                      : furn.kind === 'curtain'
                        ? furn.heightM * 0.56
                        : furn.heightM + 0.24),
              furn.cz
            ),
          });
        }

        // Bagno Ospiti: architectural wall plate (in modelRoot) + non-clickable decor (in furnitureRoot)
        const ospRoom = cur.rooms.find((r) => r.id === 'bagno_ospiti');
        const ospQuad = ospRoom?.floorQuads?.[0];
        if (ospQuad && ospQuad.length >= 4) {
          const ospWestNorthX = ospQuad[0].x;
          const ospStartZ = ospQuad[0].z;
          const ospEastX = ospQuad[1].x;
          const ospEndZ = ospQuad[3].z;
          const ospWestSouthX = ospQuad[3].x;

          // North wall white switch plate (in 21 cm gap between vanity and bidet)
          const switchPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.115, 0.008),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
          );
          switchPlate.position.set(ospWestNorthX + 1.23, 1.15, ospStartZ + 0.004);
          modelRoot.add(switchPlate);

          // Non-clickable Bagno Ospiti props inside furnitureRoot (instant toggle with Arredi)
          const ospDecor = new THREE.Group();
          furnitureRoot.add(ospDecor);

          // 1. Blue & white floral canvas art beside mirror on North wall (above bidet/gap)
          const artGroup = new THREE.Group();
          artGroup.position.set(ospWestNorthX + 1.42, 1.56, ospStartZ + 0.016);
          const canvasBlock = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.38, 0.022),
            new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.86 })
          );
          artGroup.add(canvasBlock);
          const artVase = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.10, 0.004),
            new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.75 })
          );
          artVase.position.set(0, -0.055, 0.011);
          artGroup.add(artVase);
          for (const [fx, fy, fc] of [
            [-0.04, 0.05, 0x60a5fa],
            [0.035, 0.06, 0x93c5fd],
            [0.0, 0.09, 0xf8fafc],
            [-0.05, 0.015, 0x4d7c59],
            [0.045, 0.02, 0x6c9a76],
          ] as const) {
            const fl = new THREE.Mesh(
              new THREE.CircleGeometry(0.028, 12),
              new THREE.MeshStandardMaterial({ color: fc, roughness: 0.85 })
            );
            fl.position.set(fx, fy, 0.012);
            artGroup.add(fl);
          }
          ospDecor.add(artGroup);

          // 2. Small green hand towel hanging between vanity & bidet
          const handTowel = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.24, 0.022),
            new THREE.MeshStandardMaterial({ color: 0x6c9a76, roughness: 0.9 })
          );
          handTowel.position.set(ospWestNorthX + 1.23, 0.80, ospStartZ + 0.018);
          ospDecor.add(handTowel);

          // 3. Toilet paper roll holder on East wall by WC
          const tpGroup = new THREE.Group();
          tpGroup.position.set(ospEastX - 0.045, 0.68, ospStartZ + 0.28);
          const tpArm = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, 0.012, 0.012),
            new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.2 })
          );
          tpArm.position.set(0.01, 0, 0);
          tpGroup.add(tpArm);
          const tpRoll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 0.105, 16),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 })
          );
          tpRoll.rotation.x = Math.PI / 2;
          tpGroup.add(tpRoll);
          ospDecor.add(tpGroup);

          // 4. Leafy potted plant in SE floor area before shower
          const plantZ = ospStartZ + 0.88;
          const plantX = ospEastX - 0.15;
          const pot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.068, 0.14, 16),
            new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.72 })
          );
          pot.position.set(plantX, 0.016 + 0.07, plantZ);
          ospDecor.add(pot);
          const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f5e39, roughness: 0.86 });
          for (let li = 0; li < 6; li++) {
            const ang = (li / 6) * Math.PI * 2;
            const r = li === 5 ? 0 : 0.06;
            const lf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), foliageMat);
            lf.scale.set(1, 1.35, 1);
            lf.position.set(
              plantX + Math.cos(ang) * r,
              0.24 + (li % 3) * 0.06,
              plantZ + Math.sin(ang) * r
            );
            ospDecor.add(lf);
          }

          // 5. Storage tubs & vertical perforated pegboard inside the beige laundry cabinet
          const blueTub = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.22, 0.36),
            new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
          );
          blueTub.position.set(ospWestSouthX + 0.19, 1.91, ospEndZ - 0.30);
          ospDecor.add(blueTub);

          const whiteBasket = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.14, 0.34),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
          );
          whiteBasket.position.set(ospWestSouthX + 0.49, 1.87, ospEndZ - 0.30);
          ospDecor.add(whiteBasket);

          // Vertical white perforated pegboard mounted inside East divider panel of the 75 cm open bay
          const pegboard = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.92, 0.46),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
          );
          pegboard.position.set(ospWestSouthX + 0.728, 1.28, ospEndZ - 0.34);
          ospDecor.add(pegboard);
        }

        // Bagno Principale: architectural wall plates/ventilation grille (in modelRoot) + non-clickable bath decor (in furnitureRoot)
        const bpRoom = cur.rooms.find((r) => r.id === 'bagno_principale');
        const bpQuad = bpRoom?.floorQuads?.[0];
        if (bpQuad && bpQuad.length >= 4) {
          const bpWestNorthX = bpQuad[0].x;
          const bpStartZ = bpQuad[0].z;
          const bpEastX = bpQuad[1].x;
          const bpEndZ = bpQuad[3].z;
          const bpWestSouthX = bpQuad[3].x;
          const bpWc = cur.furniture.find((f) => f.id === 'furn_bagno_wc');
          const bpPensile = cur.furniture.find((f) => f.id === 'furn_bagno_pensile');
          const bpWin = cur.openings.find((o) => o.id === 'op_finestra_bagno_principale');
          const bpPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });

          // South wall light switch plate + upper smart Netatmo box (beside doorframe, visible in IMG_7462)
          const swX = bpWestSouthX + 0.21;
          const swSouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.009), bpPlateMat);
          swSouth.position.set(swX, 1.10, bpEndZ - 0.005);
          modelRoot.add(swSouth);

          const smartBox = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.032), bpPlateMat);
          smartBox.position.set(swX, 1.56, bpEndZ - 0.017);
          smartBox.castShadow = !isSoftwareGl;
          modelRoot.add(smartBox);

          // North wall WC dual-flush plate (above/behind North-wall WC)
          const wcX = bpWc ? bpWc.cx : bpEastX - 0.46;
          const flushPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.215, 0.145, 0.01),
            bpPlateMat
          );
          flushPlate.position.set(wcX, 1.06, bpStartZ + 0.006);
          modelRoot.add(flushPlate);

          // East wall outlet/switch plate between Pensile and Window
          const eastOutletZ = bpWin ? bpWin.cz - bpWin.widthM / 2 - 0.12 : bpStartZ + 1.24;
          const eastOutlet = new THREE.Mesh(
            new THREE.BoxGeometry(0.009, 0.075, 0.11),
            bpPlateMat
          );
          eastOutlet.position.set(bpEastX - 0.005, 1.18, eastOutletZ);
          modelRoot.add(eastOutlet);

          // East wall top ventilation grille above Pensile in white plaster band
          const ventZ = bpPensile ? bpPensile.cz : bpStartZ + 0.72;
          const ventY = Math.min(cur.config.ceilingHeightM - 0.12, 2.48);
          const ventGrille = new THREE.Mesh(
            new THREE.BoxGeometry(0.008, 0.13, 0.23),
            bpPlateMat
          );
          ventGrille.position.set(bpEastX - 0.005, ventY, ventZ);
          modelRoot.add(ventGrille);

          // Non-clickable Bagno Principale props inside furnitureRoot (toggle instantly with Arredi)
          const bpDecor = new THREE.Group();
          furnitureRoot.add(bpDecor);

          // 1. Dark grey bath mat on parquet floor in front of shower glass
          const bathMat = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.012, 0.38),
            new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.94 })
          );
          bathMat.position.set(bpWestNorthX + 0.85, 0.016 + 0.006, bpStartZ + 0.92);
          bpDecor.add(bathMat);

          // 2. Chrome toilet paper holder with white roll on East wall beside North-wall WC
          const tpGroup = new THREE.Group();
          tpGroup.position.set(bpEastX - 0.045, 0.68, bpStartZ + 0.44);
          const tpArm = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, 0.012, 0.012),
            new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.2 })
          );
          tpArm.position.set(0.01, 0, 0);
          tpGroup.add(tpArm);
          const tpRoll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 0.105, 16),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 })
          );
          tpRoll.rotation.x = Math.PI / 2;
          tpGroup.add(tpRoll);
          bpDecor.add(tpGroup);

          // 3. Decorative floor vase with dried reeds in South-East corner + small black wall towel
          const reedsX = bpEastX - 0.14;
          const reedsZ = bpEndZ - 0.15;
          const reedVase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.068, 0.056, 0.24, 16),
            new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.68 })
          );
          reedVase.position.set(reedsX, 0.016 + 0.12, reedsZ);
          bpDecor.add(reedVase);

          const reedMat = new THREE.MeshStandardMaterial({ color: 0xc2ab8e, roughness: 0.88 });
          for (let ri = 0; ri < 9; ri++) {
            const ang = (ri / 9) * Math.PI * 2;
            const reed = new THREE.Mesh(
              new THREE.CylinderGeometry(0.004, 0.006, 0.56, 6),
              reedMat
            );
            reed.position.set(
              reedsX + Math.cos(ang) * 0.04,
              0.50 + (ri % 3) * 0.05,
              reedsZ + Math.sin(ang) * 0.04
            );
            reed.rotation.z = Math.cos(ang) * 0.22;
            reed.rotation.x = Math.sin(ang) * 0.22;
            bpDecor.add(reed);
          }

          const smallBlackTowel = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.22, 0.14),
            new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 })
          );
          smallBlackTowel.position.set(bpEastX - 0.022, 0.84, bpEndZ - 0.34);
          bpDecor.add(smallBlackTowel);

          // 4. Two dark bathrobes hanging on chrome hooks on the North wall BETWEEN shower glass and WC (never inside shower)
          const bpShower = cur.furniture.find((f) => f.id === 'furn_bagno_box_doccia');
          const showerEastX = bpShower
            ? bpShower.cx + bpShower.spanX / 2
            : bpWestNorthX + 1.2;
          const wcWestX = bpWc ? bpWc.cx - bpWc.spanX / 2 : bpEastX - 0.64;
          const gapCenterX = (showerEastX + wcWestX) / 2;
          const robeChromeMat = new THREE.MeshStandardMaterial({
            color: 0xe4e4e7,
            roughness: 0.18,
            metalness: 0.92,
          });
          const robeHookY = 1.68;
          const robeSpecs = [
            { x: Math.max(showerEastX + 0.14, gapCenterX - 0.095), color: 0x1c1917 },
            { x: Math.min(wcWestX - 0.14, gapCenterX + 0.095), color: 0x27272a },
          ];
          for (const spec of robeSpecs) {
            const robeMat = new THREE.MeshStandardMaterial({
              color: spec.color,
              roughness: 0.92,
            });
            const robeGroup = new THREE.Group();
            robeGroup.position.set(spec.x, 0, bpStartZ);

            // Chrome wall hook on North marble wall
            const hookBase = new THREE.Mesh(
              new THREE.CylinderGeometry(0.02, 0.02, 0.008, 14),
              robeChromeMat
            );
            hookBase.rotation.x = Math.PI / 2;
            hookBase.position.set(0, robeHookY, 0.005);
            robeGroup.add(hookBase);

            const hookStem = new THREE.Mesh(
              new THREE.CylinderGeometry(0.005, 0.005, 0.044, 10),
              robeChromeMat
            );
            hookStem.rotation.x = Math.PI / 2;
            hookStem.position.set(0, robeHookY, 0.026);
            robeGroup.add(hookStem);

            const hookTip = new THREE.Mesh(
              new THREE.SphereGeometry(0.009, 10, 8),
              robeChromeMat
            );
            hookTip.position.set(0, robeHookY + 0.008, 0.046);
            robeGroup.add(hookTip);

            // Draped bathrobe shoulders, body, lapel, waist sash & sleeves hanging flush along North wall
            const shoulders = new THREE.Mesh(
              new THREE.CylinderGeometry(0.036, 0.088, 0.17, 14),
              robeMat
            );
            shoulders.scale.set(1.15, 1, 0.36);
            shoulders.position.set(0, robeHookY - 0.105, 0.046);
            robeGroup.add(shoulders);

            const body = new THREE.Mesh(
              new THREE.CylinderGeometry(0.072, 0.098, 0.66, 14),
              robeMat
            );
            body.scale.set(1.12, 1, 0.40);
            body.position.set(0, robeHookY - 0.51, 0.05);
            robeGroup.add(body);

            const lapel = new THREE.Mesh(
              new THREE.BoxGeometry(0.038, 0.56, 0.022),
              robeMat
            );
            lapel.position.set(0, robeHookY - 0.48, 0.078);
            robeGroup.add(lapel);

            const belt = new THREE.Mesh(
              new THREE.CylinderGeometry(0.075, 0.075, 0.028, 14),
              robeMat
            );
            belt.scale.set(1.14, 1, 0.44);
            belt.position.set(0, robeHookY - 0.43, 0.052);
            robeGroup.add(belt);

            for (const sx of [-1, 1]) {
              const sleeve = new THREE.Mesh(
                new THREE.CylinderGeometry(0.021, 0.026, 0.42, 10),
                robeMat
              );
              sleeve.rotation.z = sx * -0.07;
              sleeve.position.set(sx * 0.078, robeHookY - 0.35, 0.052);
              robeGroup.add(sleeve);
            }

            bpDecor.add(robeGroup);
          }
        }

        // Corridoio West wall: electrical controls (alarm keypad, 4-quadrant VMC, light switch, low outlet) in modelRoot + Tree-of-Life painting in furnitureRoot
        modelRoot.add(buildCorridoioWallControls3D(maxAniso));
        furnitureRoot.add(buildCorridoioTreePainting3D(maxAniso));

        // Camera Maurizio: architectural wall plates in modelRoot + curtains, framed diplomas & South wall art in furnitureRoot
        const mauEastFace = cur.faces.find((f) => f.id === 'face_mau_est');
        const mauSouthFace = cur.faces.find((f) => f.id === 'face_mau_sud');
        const mauWestFace = cur.faces.find((f) => f.id === 'face_mau_ovest');
        const mauVet = cur.openings.find((o) => o.id === 'op_vetrata_maurizio');
        if (mauEastFace && mauSouthFace && mauWestFace) {
          const mEastX = mauEastFace.x1;
          const mSouthZ = mauSouthFace.z1;
          const mPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });

          // (Junction box cover on lower West wall is now interactive furn_mau_scatola_derivazione)

          // Air vent grille on North-East wall near baseboard
          const neVent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.008), mPlateMat);
          neVent.position.set(mEastX - 0.22, 0.24, 0.005);
          modelRoot.add(neVent);

          // Wall switches & outlets (next to desk on North wall, and above amp on East wall)
          const deskSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.008), mPlateMat);
          deskSwitch.position.set(1.4, 1.15, 0.005);
          modelRoot.add(deskSwitch);

          const eastSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.12), mPlateMat);
          eastSwitch.position.set(mEastX - 0.005, 1.15, 1.98);
          modelRoot.add(eastSwitch);
          const eastOutlet = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.12), mPlateMat);
          eastOutlet.position.set(mEastX - 0.005, 0.38, 1.98);
          modelRoot.add(eastOutlet);

          // Non-clickable Camera Maurizio decor (toggles cleanly with Arredi)
          const mauDecor = new THREE.Group();
          furnitureRoot.add(mauDecor);

          // 1. Two black-framed diplomas/certificates on West wall (Laurea in Informatica + Apple Developer Academy)
          const dFrameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.44, metalness: 0.08 });
          const dMatBoard = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.85 });

          // Larger frame: Laurea in Informatica (classic parchment diploma)
          const laureaCanvas = document.createElement('canvas');
          laureaCanvas.width = 512;
          laureaCanvas.height = 680;
          const lCtx = laureaCanvas.getContext('2d');
          if (lCtx) {
            lCtx.fillStyle = '#fcf8ec';
            lCtx.fillRect(0, 0, 512, 680);
            // Ornate double gold/navy border
            lCtx.strokeStyle = '#1e3a5f';
            lCtx.lineWidth = 6;
            lCtx.strokeRect(20, 20, 472, 640);
            lCtx.strokeStyle = '#b48a3e';
            lCtx.lineWidth = 2.5;
            lCtx.strokeRect(32, 32, 448, 616);
            // Corner flourishes
            for (const [cx, cy] of [
              [36, 36],
              [476, 36],
              [36, 644],
              [476, 644],
            ]) {
              lCtx.fillStyle = '#b48a3e';
              lCtx.beginPath();
              lCtx.arc(cx, cy, 5, 0, Math.PI * 2);
              lCtx.fill();
            }
            // Academic seal crest at top center
            lCtx.fillStyle = '#1e3a5f';
            lCtx.beginPath();
            lCtx.arc(256, 108, 38, 0, Math.PI * 2);
            lCtx.fill();
            lCtx.strokeStyle = '#d4af37';
            lCtx.lineWidth = 3;
            lCtx.beginPath();
            lCtx.arc(256, 108, 31, 0, Math.PI * 2);
            lCtx.stroke();
            lCtx.fillStyle = '#f3d98b';
            lCtx.font = 'bold 26px Georgia, serif';
            lCtx.textAlign = 'center';
            lCtx.fillText('★', 256, 117);

            // Diploma typography
            lCtx.fillStyle = '#1e3a5f';
            lCtx.font = '600 18px Georgia, serif';
            lCtx.fillText('UNIVERSITÀ DEGLI STUDI', 256, 184);
            lCtx.fillStyle = '#7c5d26';
            lCtx.font = 'italic 16px Georgia, serif';
            lCtx.fillText('Repubblica Italiana', 256, 210);

            lCtx.strokeStyle = '#d4af37';
            lCtx.lineWidth = 1.5;
            lCtx.beginPath();
            lCtx.moveTo(116, 232);
            lCtx.lineTo(396, 232);
            lCtx.stroke();

            lCtx.fillStyle = '#1c1917';
            lCtx.font = 'bold 30px Georgia, serif';
            lCtx.fillText('DIPLOMA DI LAUREA', 256, 286);

            lCtx.fillStyle = '#44403c';
            lCtx.font = 'italic 18px Georgia, serif';
            lCtx.fillText('in', 256, 322);

            lCtx.fillStyle = '#1e3a5f';
            lCtx.font = 'bold 36px Georgia, serif';
            lCtx.fillText('INFORMATICA', 256, 368);

            // Name & body text lines
            lCtx.fillStyle = '#57534e';
            lCtx.font = 'italic 15px Georgia, serif';
            lCtx.fillText('conferito con successo al Dott.', 256, 422);
            lCtx.fillStyle = '#1c1917';
            lCtx.font = 'bold 24px Georgia, serif';
            lCtx.fillText('Maurizio', 256, 462);

            lCtx.strokeStyle = '#a8a29e';
            lCtx.lineWidth = 1.5;
            for (const ly of [498, 520, 542]) {
              lCtx.beginPath();
              lCtx.moveTo(106, ly);
              lCtx.lineTo(406, ly);
              lCtx.stroke();
            }

            // Signature lines
            lCtx.fillStyle = '#57534e';
            lCtx.font = '12px Georgia, serif';
            lCtx.fillText('Il Rettore', 142, 608);
            lCtx.fillText('La Commissione', 370, 608);
            lCtx.strokeStyle = '#44403c';
            lCtx.lineWidth = 1.2;
            lCtx.beginPath();
            lCtx.moveTo(86, 590);
            lCtx.lineTo(198, 590);
            lCtx.moveTo(314, 590);
            lCtx.lineTo(426, 590);
            lCtx.stroke();

            // Red/gold academic wax seal at bottom center
            lCtx.fillStyle = '#991b1b';
            lCtx.beginPath();
            lCtx.arc(256, 590, 22, 0, Math.PI * 2);
            lCtx.fill();
            lCtx.strokeStyle = '#f59e0b';
            lCtx.lineWidth = 2;
            lCtx.beginPath();
            lCtx.arc(256, 590, 16, 0, Math.PI * 2);
            lCtx.stroke();
          }
          const laureaTex = new THREE.CanvasTexture(laureaCanvas);
          laureaTex.colorSpace = THREE.SRGBColorSpace;

          // Smaller frame: Apple Developer Academy certificate
          const academyCanvas = document.createElement('canvas');
          academyCanvas.width = 512;
          academyCanvas.height = 680;
          const acCtx = academyCanvas.getContext('2d');
          if (acCtx) {
            acCtx.fillStyle = '#ffffff';
            acCtx.fillRect(0, 0, 512, 680);

            // Subtle crisp border + bottom Apple-blue accent strip
            acCtx.strokeStyle = '#e2e8f0';
            acCtx.lineWidth = 3;
            acCtx.strokeRect(22, 22, 468, 636);
            const barGrad = acCtx.createLinearGradient(0, 636, 512, 636);
            barGrad.addColorStop(0, '#0284c7');
            barGrad.addColorStop(0.5, '#1d4ed8');
            barGrad.addColorStop(1, '#3b82f6');
            acCtx.fillStyle = barGrad;
            acCtx.fillRect(22, 634, 468, 24);

            // Minimalist Apple silhouette logo at top center
            acCtx.save();
            acCtx.translate(256 - 48, 86);
            acCtx.scale(0.75, 0.75);
            acCtx.fillStyle = '#18181b';
            acCtx.beginPath();
            acCtx.ellipse(72, 22, 11, 6, -0.65, 0, Math.PI * 2);
            acCtx.fill();
            acCtx.beginPath();
            acCtx.moveTo(64, 41);
            acCtx.bezierCurveTo(50, 32, 26, 40, 26, 67);
            acCtx.bezierCurveTo(26, 94, 42, 112, 53, 112);
            acCtx.bezierCurveTo(59, 112, 61, 108, 65, 108);
            acCtx.bezierCurveTo(69, 108, 72, 112, 78, 112);
            acCtx.bezierCurveTo(89, 112, 102, 95, 102, 74);
            acCtx.bezierCurveTo(86, 70, 86, 49, 100, 44);
            acCtx.bezierCurveTo(92, 34, 76, 33, 64, 41);
            acCtx.closePath();
            acCtx.fill();
            acCtx.restore();

            // Clean SF-style typography
            acCtx.textAlign = 'center';
            acCtx.fillStyle = '#0f172a';
            acCtx.font = 'bold 31px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('Apple Developer', 256, 226);
            acCtx.fillText('Academy', 256, 266);

            acCtx.fillStyle = '#2563eb';
            acCtx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('CERTIFICATE OF GRADUATION', 256, 316);

            acCtx.strokeStyle = '#cbd5e1';
            acCtx.lineWidth = 2;
            acCtx.beginPath();
            acCtx.moveTo(136, 348);
            acCtx.lineTo(376, 348);
            acCtx.stroke();

            acCtx.fillStyle = '#475569';
            acCtx.font = '16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('Awarded to', 256, 396);
            acCtx.fillStyle = '#0f172a';
            acCtx.font = 'bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('Maurizio', 256, 440);

            acCtx.fillStyle = '#64748b';
            acCtx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('iOS · Design · Coding · Innovation', 256, 488);

            // Signature lines
            acCtx.strokeStyle = '#94a3b8';
            acCtx.lineWidth = 1.5;
            acCtx.beginPath();
            acCtx.moveTo(92, 570);
            acCtx.lineTo(208, 570);
            acCtx.moveTo(304, 570);
            acCtx.lineTo(420, 570);
            acCtx.stroke();
            acCtx.fillStyle = '#64748b';
            acCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            acCtx.fillText('Academy Director', 150, 592);
            acCtx.fillText('Mentor Lead', 362, 592);
          }
          const academyTex = new THREE.CanvasTexture(academyCanvas);
          academyTex.colorSpace = THREE.SRGBColorSpace;

          for (const dip of [
            { z: 1.32, y: 1.66, w: 0.48, h: 0.62, tex: laureaTex },
            { z: 0.78, y: 1.64, w: 0.34, h: 0.44, tex: academyTex },
          ]) {
            const df = new THREE.Mesh(new THREE.BoxGeometry(0.016, dip.h, dip.w), dFrameMat);
            df.position.set(0.008, dip.y, dip.z);
            df.castShadow = !isSoftwareGl;
            mauDecor.add(df);
            const dm = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, dip.h - 0.044, dip.w - 0.044),
              dMatBoard
            );
            dm.position.set(0.0155, dip.y, dip.z);
            mauDecor.add(dm);
            const dp = new THREE.Mesh(
              new THREE.PlaneGeometry(dip.w - 0.095, dip.h - 0.095),
              new THREE.MeshStandardMaterial({
                map: dip.tex,
                roughness: 0.76,
                metalness: 0.02,
              })
            );
            dp.rotation.y = Math.PI / 2;
            dp.position.set(0.0185, dip.y, dip.z);
            mauDecor.add(dp);
          }

          // 3. Two tall vertical African silhouette canvases on South wall
          const canvasBgMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.84 });
          const silhouetteMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.68 });
          const darkAccentMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.75 });
          for (const cxPos of [2.46, 1.72]) {
            const cv = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.98, 0.018), canvasBgMat);
            cv.position.set(cxPos, 1.66, mSouthZ - 0.012);
            cv.castShadow = !isSoftwareGl;
            mauDecor.add(cv);

            const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.38, 0.004), silhouetteMat);
            skirt.position.set(cxPos, 1.54, mSouthZ - 0.023);
            mauDecor.add(skirt);

            const torso = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.004), darkAccentMat);
            torso.position.set(cxPos, 1.82, mSouthZ - 0.023);
            mauDecor.add(torso);

            const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.005, 14), silhouetteMat);
            head.rotation.x = Math.PI / 2;
            head.position.set(cxPos, 1.98, mSouthZ - 0.023);
            mauDecor.add(head);
          }
        }

        // Camera Roberta: architectural switch plate (modelRoot) + sheer curtain, floral poppies canvas & heart stickers (furnitureRoot)
        const robRoom = cur.rooms.find((r) => r.id === 'camera_roberta');
        const robRect = robRoom?.floorRects?.[0];
        if (robRect) {
          const robWestX = robRect.x1;
          const robEastX = robRect.x2;
          const robStartZ = robRect.z1;
          const robEndZ = robRect.z2;
          const robSofa = cur.furniture.find((f) => f.id === 'furn_rob_divano');
          const rPlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.44 });

          // White wall light switch plate on East wall right South of doorframe
          const robSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.11), rPlateMat);
          robSwitch.position.set(robEastX - 0.005, 1.12, robStartZ + 1.09);
          modelRoot.add(robSwitch);

          const robDecor = new THREE.Group();
          furnitureRoot.add(robDecor);

          // 1. Small white pot with tall green grass blades between NW cabinet and desk
          const grassPot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.058, 0.14, 14),
            rPlateMat
          );
          grassPot.position.set(robWestX + 0.9, 0.016 + 0.07, robStartZ + 0.28);
          robDecor.add(grassPot);
          const grassMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.82 });
          for (let gi = 0; gi < 9; gi++) {
            const blade = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.44, 5), grassMat);
            const ang = (gi / 9) * Math.PI * 2;
            blade.position.set(
              robWestX + 0.9 + Math.cos(ang) * 0.03,
              0.34 + (gi % 3) * 0.04,
              robStartZ + 0.28 + Math.sin(ang) * 0.03
            );
            blade.rotation.z = Math.cos(ang) * 0.22;
            blade.rotation.x = Math.sin(ang) * 0.22;
            robDecor.add(blade);
          }

          // 3. Wide Floral Poppies/Tulips Canvas Painting on South wall centered above red sofa
          const artX = robSofa ? robSofa.cx : robEastX - 1.3;
          const artY = 1.66;
          const artZ = robEndZ - 0.012;
          const artCanvas = new THREE.Mesh(
            new THREE.BoxGeometry(1.22, 0.6, 0.018),
            new THREE.MeshStandardMaterial({ color: 0xb8b5b2, roughness: 0.85 })
          );
          artCanvas.position.set(artX, artY, artZ);
          artCanvas.castShadow = !isSoftwareGl;
          robDecor.add(artCanvas);

          const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
          const redPoppyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
          const deepPoppyMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 });
          const whiteTulipMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 });
          const petalZ = artZ - 0.011;
          for (let si = 0; si < 11; si++) {
            const sx = artX - 0.48 + si * 0.096;
            const stem = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.004), stemMat);
            stem.position.set(sx, artY - 0.16, petalZ);
            robDecor.add(stem);
          }
          const flowerSpots: Array<[number, number, number, THREE.Material]> = [
            [-0.45, 0.04, 0.055, redPoppyMat],
            [-0.36, 0.11, 0.062, deepPoppyMat],
            [-0.26, -0.01, 0.05, whiteTulipMat],
            [-0.16, 0.13, 0.058, redPoppyMat],
            [-0.06, 0.02, 0.054, whiteTulipMat],
            [0.05, 0.09, 0.062, redPoppyMat],
            [0.15, -0.02, 0.048, whiteTulipMat],
            [0.24, 0.14, 0.056, deepPoppyMat],
            [0.34, 0.04, 0.058, redPoppyMat],
            [0.44, 0.09, 0.052, whiteTulipMat],
            [0.49, -0.03, 0.046, redPoppyMat],
          ];
          for (const [fx, fy, fr, fMat] of flowerSpots) {
            const petal = new THREE.Mesh(new THREE.CircleGeometry(fr, 12), fMat);
            petal.rotation.y = Math.PI; // face North (-Z) into room
            petal.position.set(artX + fx, artY + fy, petalZ);
            robDecor.add(petal);
          }

          // 4. Red heart wall stickers above SW corner / floor lamp
          const heartWallMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
          const mainHeart = new THREE.Mesh(new THREE.CircleGeometry(0.052, 14), heartWallMat);
          mainHeart.rotation.y = Math.PI;
          mainHeart.position.set(robWestX + 0.56, 1.86, robEndZ - 0.006);
          robDecor.add(mainHeart);
          for (const [hx, hy, hr] of [
            [0.52, 1.76, 0.022],
            [0.61, 1.72, 0.024],
            [0.57, 1.64, 0.018],
            [0.62, 1.56, 0.016],
          ] as const) {
            const dot = new THREE.Mesh(new THREE.CircleGeometry(hr, 10), heartWallMat);
            dot.rotation.y = Math.PI;
            dot.position.set(robWestX + hx, hy, robEndZ - 0.006);
            robDecor.add(dot);
          }
        }

        // Terrazza Est minor non-furniture decor (toggles cleanly with Arredi)
        const terrRmProps = cur.rooms.find((r) => r.id === 'terrazza_est');
        if (terrRmProps && terrRmProps.floorRects.length >= 4) {
          const nRect = terrRmProps.floorRects[3];
          const tMaurNorthExtZ = nRect.z2;
          const terrDecor = new THREE.Group();
          furnitureRoot.add(terrDecor);

          const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f6f28, roughness: 0.68 });
          const darkGrillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

          // Small potted plant beside Vetrata Maurizio North jamb (terrazzaest10)
          const vetMauProps = cur.openings.find((o) => o.id === 'op_vetrata_maurizio');
          if (vetMauProps) {
            const potX = vetMauProps.cx - vetMauProps.widthM / 2 - 0.11;
            const smPot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.09, 10), darkGrillMat);
            smPot.position.set(potX, 0.012 + 0.045, tMaurNorthExtZ - 0.09);
            terrDecor.add(smPot);
            const smBush = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), leafGreenMat);
            smBush.position.set(potX, 0.012 + 0.13, tMaurNorthExtZ - 0.09);
            terrDecor.add(smBush);
          }
        }
      }
      furnitureClickableTargets = [
        ...clickableTargets.slice(baseClickableTargets.length),
        ...compositeFurnitureClickables,
      ];
      baseClickableTargets.push(...alwaysVisibleFurnClickables);

      openingVisuals.forEach((ov) => {
        const physKey = getMappaPhysicalOpeningKey(ov.opening);
        const isOpen =
          ov.opening.kind === 'door'
            ? doorOpenByKeyRef.current[physKey] ?? !(ov.opening.defaultClosed ?? false)
            : vetrataOpenByKeyRef.current[physKey] ?? false;
        const ratio = currentOpenRatios.get(physKey) ?? (isOpen ? 1 : 0);
        currentOpenRatios.set(physKey, ratio);
        if (ov.doorPivot) {
          if (ov.opening.doorStyle === 'sliding' && ov.doorSlideMaxM) {
            ov.doorPivot.position.x =
              (ov.doorSlideAxisSign ?? -1) * ratio * ov.doorSlideMaxM;
          } else {
            ov.doorPivot.rotation.y =
              (ov.doorSwingSign ?? 1) * ratio * (ov.doorMaxOpenRad ?? Math.PI * 0.5);
          }
        }
        if (ov.vetrataSlidePivot && ov.vetrataSlideMaxM !== undefined) {
          const startX = ov.vetrataSlideStartX ?? ov.vetrataSlidePivot.position.x;
          ov.vetrataSlidePivot.position.x =
            startX + (ov.vetrataSlideAxisSign ?? 1) * ratio * ov.vetrataSlideMaxM;
        } else if (ov.vetrataLeftPivot) {
          const inwardSign = ov.vetrataInwardSign ?? 1;
          const maxAng = ov.vetrataRightPivot ? Math.PI * 0.42 : Math.PI * 0.28;
          const openAng = ratio * maxAng;
          ov.vetrataLeftPivot.rotation.y = -openAng * inwardSign;
          if (ov.vetrataRightPivot) {
            ov.vetrataRightPivot.rotation.y = openAng * inwardSign;
          }
        }
      });

      if (laundryCabinetDoorPivot) {
        const isCabOpen = doorOpenByKeyRef.current['bagno_ospiti_lavanderia'] ?? false;
        const cabRatio = currentOpenRatios.get('bagno_ospiti_lavanderia') ?? (isCabOpen ? 1 : 0);
        currentOpenRatios.set('bagno_ospiti_lavanderia', cabRatio);
        laundryCabinetDoorPivot.rotation.y = -cabRatio * (Math.PI * 0.53);
      }

      if (boilerDoorLeftPivot && boilerDoorRightPivot) {
        const isBoilerOpen = doorOpenByKeyRef.current['terrazza_caldaia_sportelli'] ?? false;
        const bRatio = currentOpenRatios.get('terrazza_caldaia_sportelli') ?? (isBoilerOpen ? 1 : 0);
        currentOpenRatios.set('terrazza_caldaia_sportelli', bRatio);
        const swingRad = bRatio * (Math.PI * 0.56);
        boilerDoorLeftPivot.rotation.y = swingRad;
        boilerDoorRightPivot.rotation.y = -swingRad;
      }

      if (ovenDrawerSlideGroup) {
        const drawerRatio =
          currentOpenRatios.get('cucina_forno_cassettone') ??
          (doorOpenByKeyRef.current['cucina_forno_cassettone'] ? 1 : 0);
        currentOpenRatios.set('cucina_forno_cassettone', drawerRatio);
        ovenDrawerSlideGroup.position.z = drawerRatio * 0.36;
      }
      if (ovenUpperDoorPivot) {
        const upperRatio =
          currentOpenRatios.get('cucina_forno_dispensa') ??
          (doorOpenByKeyRef.current['cucina_forno_dispensa'] ? 1 : 0);
        currentOpenRatios.set('cucina_forno_dispensa', upperRatio);
        ovenUpperDoorPivot.rotation.y = upperRatio * (Math.PI * 0.55);
      }
      if (ovenDoorPivot) {
        const ovRatio =
          currentOpenRatios.get('cucina_forno_anta') ??
          (doorOpenByKeyRef.current['cucina_forno_anta'] ? 1 : 0);
        currentOpenRatios.set('cucina_forno_anta', ovRatio);
        ovenDoorPivot.rotation.x = ovRatio * (Math.PI * 0.46);
      }
      if (microwaveDoorPivot) {
        const microRatio =
          currentOpenRatios.get('cucina_microonde_anta') ??
          (doorOpenByKeyRef.current['cucina_microonde_anta'] ? 1 : 0);
        currentOpenRatios.set('cucina_microonde_anta', microRatio);
        microwaveDoorPivot.rotation.y = -microRatio * (Math.PI * 0.55);
      }
      if (fridgeUpperDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_frigo_sup') ??
          (doorOpenByKeyRef.current['cucina_frigo_sup'] ? 1 : 0);
        currentOpenRatios.set('cucina_frigo_sup', r);
        fridgeUpperDoorPivot.rotation.y = -r * (Math.PI * 0.48);
      }
      if (fridgeLowerDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_frigo_inf') ??
          (doorOpenByKeyRef.current['cucina_frigo_inf'] ? 1 : 0);
        currentOpenRatios.set('cucina_frigo_inf', r);
        fridgeLowerDoorPivot.rotation.y = -r * (Math.PI * 0.48);
      }
      if (fridgeFreezerDrawers.length === 3) {
        const fDoorR =
          currentOpenRatios.get('cucina_frigo_inf') ??
          (doorOpenByKeyRef.current['cucina_frigo_inf'] ? 1 : 0);
        const r1 =
          currentOpenRatios.get('cucina_freezer_cassetto_1') ??
          (doorOpenByKeyRef.current['cucina_freezer_cassetto_1'] ? 1 : 0);
        const r2 =
          currentOpenRatios.get('cucina_freezer_cassetto_2') ??
          (doorOpenByKeyRef.current['cucina_freezer_cassetto_2'] ? 1 : 0);
        const r3 =
          currentOpenRatios.get('cucina_freezer_cassetto_3') ??
          (doorOpenByKeyRef.current['cucina_freezer_cassetto_3'] ? 1 : 0);
        currentOpenRatios.set('cucina_freezer_cassetto_1', r1);
        currentOpenRatios.set('cucina_freezer_cassetto_2', r2);
        currentOpenRatios.set('cucina_freezer_cassetto_3', r3);
        applyFreezerDrawerAnimations(fridgeFreezerDrawers, [r3, r2, r1], fDoorR);
      }
      if (pantryUpperDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_dispensa_sup') ??
          (doorOpenByKeyRef.current['cucina_dispensa_sup'] ? 1 : 0);
        currentOpenRatios.set('cucina_dispensa_sup', r);
        pantryUpperDoorPivot.rotation.y = r * (Math.PI * 0.55);
      }
      if (pantryLowerDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_dispensa_inf') ??
          (doorOpenByKeyRef.current['cucina_dispensa_inf'] ? 1 : 0);
        currentOpenRatios.set('cucina_dispensa_inf', r);
        pantryLowerDoorPivot.rotation.y = r * (Math.PI * 0.55);
      }
      if (inductionTopDrawerSlide || inductionBotDrawerSlide) {
        const rt =
          currentOpenRatios.get('cucina_induzione_sup') ??
          (doorOpenByKeyRef.current['cucina_induzione_sup'] ? 1 : 0);
        const rb =
          currentOpenRatios.get('cucina_induzione_inf') ??
          (doorOpenByKeyRef.current['cucina_induzione_inf'] ? 1 : 0);
        const rc =
          currentOpenRatios.get('cucina_induzione_posate') ??
          (doorOpenByKeyRef.current['cucina_induzione_posate'] ? 1 : 0);
        currentOpenRatios.set('cucina_induzione_sup', rt);
        currentOpenRatios.set('cucina_induzione_inf', rb);
        currentOpenRatios.set('cucina_induzione_posate', rc);
        applyInductionDrawerAnimations(
          inductionTopDrawerSlide,
          inductionBotDrawerSlide,
          inductionCutleryTraySlide,
          rt,
          rb,
          rc
        );
      }
      if (dishwasherDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_lavastoviglie_anta') ??
          (doorOpenByKeyRef.current['cucina_lavastoviglie_anta'] ? 1 : 0);
        currentOpenRatios.set('cucina_lavastoviglie_anta', r);
        dishwasherDoorPivot.rotation.x = r * (Math.PI * 0.45);
      }
      if (peninsulaPantryDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_penisola_dispensa') ??
          (doorOpenByKeyRef.current['cucina_penisola_dispensa'] ? 1 : 0);
        currentOpenRatios.set('cucina_penisola_dispensa', r);
        peninsulaPantryDoorPivot.rotation.y = r * (Math.PI * 0.45);
      }
      if (kitchenHoodDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_pensile_cappa') ??
          (doorOpenByKeyRef.current['cucina_pensile_cappa'] ? 1 : 0);
        currentOpenRatios.set('cucina_pensile_cappa', r);
        kitchenHoodDoorPivot.rotation.x = -r * (Math.PI * 0.48);
      }
      if (kitchenPensileSudDoorPivot) {
        const r =
          currentOpenRatios.get('cucina_pensile_sud') ??
          (doorOpenByKeyRef.current['cucina_pensile_sud'] ? 1 : 0);
        currentOpenRatios.set('cucina_pensile_sud', r);
        kitchenPensileSudDoorPivot.rotation.x = -r * (Math.PI * 0.48);
      }
      if (kitchenWindowLeftPivot && kitchenWindowRightPivot) {
        // Attach Roman shades to each sash pivot while sashes are still closed so they preserve exact world placement and swing with the sashes
        modelRoot.updateMatrixWorld(true);
        if (kitchenWindowLeftCurtainGroup) {
          kitchenWindowLeftPivot.attach(kitchenWindowLeftCurtainGroup);
        }
        if (kitchenWindowRightCurtainGroup) {
          kitchenWindowRightPivot.attach(kitchenWindowRightCurtainGroup);
        }
        const r =
          currentOpenRatios.get('cucina_finestra') ??
          (doorOpenByKeyRef.current['cucina_finestra'] ? 1 : 0);
        currentOpenRatios.set('cucina_finestra', r);
        kitchenWindowLeftPivot.rotation.y = -r * (Math.PI * 0.44);
        kitchenWindowRightPivot.rotation.y = r * (Math.PI * 0.44);
      }
      if (sideboardLeftDoorPivot && sideboardRightDoorPivot) {
        const r =
          currentOpenRatios.get('salone_madia_ante') ??
          (doorOpenByKeyRef.current['salone_madia_ante'] ? 1 : 0);
        currentOpenRatios.set('salone_madia_ante', r);
        sideboardLeftDoorPivot.rotation.y = -r * (Math.PI * 0.56);
        sideboardRightDoorPivot.rotation.y = r * (Math.PI * 0.56);
      }
      if (tvLowboardLeftDrawerSlide) {
        const r =
          currentOpenRatios.get('salone_tv_cassetto_sx') ??
          (doorOpenByKeyRef.current['salone_tv_cassetto_sx'] ? 1 : 0);
        currentOpenRatios.set('salone_tv_cassetto_sx', r);
        tvLowboardLeftDrawerSlide.position.z = r * 0.34;
      }
      if (tvLowboardRightDrawerSlide) {
        const r =
          currentOpenRatios.get('salone_tv_cassetto_dx') ??
          (doorOpenByKeyRef.current['salone_tv_cassetto_dx'] ? 1 : 0);
        currentOpenRatios.set('salone_tv_cassetto_dx', r);
        tvLowboardRightDrawerSlide.position.z = r * 0.34;
      }
      if (tvWallLeftFlapPivot) {
        const r =
          currentOpenRatios.get('salone_tv_pensile_sx') ??
          (doorOpenByKeyRef.current['salone_tv_pensile_sx'] ? 1 : 0);
        currentOpenRatios.set('salone_tv_pensile_sx', r);
        tvWallLeftFlapPivot.rotation.x = -r * (Math.PI * 0.48);
      }
      if (tvWallRightFlapPivot) {
        const r =
          currentOpenRatios.get('salone_tv_pensile_dx') ??
          (doorOpenByKeyRef.current['salone_tv_pensile_dx'] ? 1 : 0);
        currentOpenRatios.set('salone_tv_pensile_dx', r);
        tvWallRightFlapPivot.rotation.x = -r * (Math.PI * 0.48);
      }
      if (kitchenSouthTopDrawerSlide) {
        const r =
          currentOpenRatios.get('cucina_sud_cassetto_sup') ??
          (doorOpenByKeyRef.current['cucina_sud_cassetto_sup'] ? 1 : 0);
        currentOpenRatios.set('cucina_sud_cassetto_sup', r);
        kitchenSouthTopDrawerSlide.position.z = r * 0.36;
      }
      if (kitchenSouthBotDrawerSlide) {
        const r =
          currentOpenRatios.get('cucina_sud_cassetto_inf') ??
          (doorOpenByKeyRef.current['cucina_sud_cassetto_inf'] ? 1 : 0);
        currentOpenRatios.set('cucina_sud_cassetto_inf', r);
        kitchenSouthBotDrawerSlide.position.z = r * 0.36;
      }
      if (kitchenDrawer40Slide) {
        const r =
          currentOpenRatios.get('cucina_cassettone_40') ??
          (doorOpenByKeyRef.current['cucina_cassettone_40'] ? 1 : 0);
        currentOpenRatios.set('cucina_cassettone_40', r);
        kitchenDrawer40Slide.position.z = r * 0.38;
      }
      if (kitchenSinkTopDrawerSlide) {
        const r =
          currentOpenRatios.get('cucina_lavello_sup') ??
          (doorOpenByKeyRef.current['cucina_lavello_sup'] ? 1 : 0);
        currentOpenRatios.set('cucina_lavello_sup', r);
        kitchenSinkTopDrawerSlide.position.z = r * 0.36;
      }
      if (kitchenSinkBotDrawerSlide) {
        const r =
          currentOpenRatios.get('cucina_lavello_inf') ??
          (doorOpenByKeyRef.current['cucina_lavello_inf'] ? 1 : 0);
        currentOpenRatios.set('cucina_lavello_inf', r);
        kitchenSinkBotDrawerSlide.position.z = r * 0.41;
      }
      if (wardrobeDoorPivots.length > 0) {
        const r =
          currentOpenRatios.get('matrimoniale_armadio_ante') ??
          (doorOpenByKeyRef.current['matrimoniale_armadio_ante'] ? 1 : 0);
        currentOpenRatios.set('matrimoniale_armadio_ante', r);
        for (const entry of wardrobeDoorPivots) {
          entry.pivot.rotation.y =
            (entry.side === 'left' ? -1 : 1) * r * (Math.PI * 0.44);
        }
      }
      if (ripostiglioHookPivots.length > 0) {
        const r =
          currentOpenRatios.get('ripostiglio_ganci') ??
          (doorOpenByKeyRef.current['ripostiglio_ganci'] ? 1 : 0);
        currentOpenRatios.set('ripostiglio_ganci', r);
        for (const hp of ripostiglioHookPivots) {
          hp.rotation.x = -r * (Math.PI * 0.42);
        }
      }
      if (mauJunctionCoverGroup) {
        const r =
          currentOpenRatios.get('maurizio_scatola_derivazione') ??
          (doorOpenByKeyRef.current['maurizio_scatola_derivazione'] ? 1 : 0);
        currentOpenRatios.set('maurizio_scatola_derivazione', r);
        mauJunctionCoverGroup.position.set(r * 0.048, 0, r * 0.63);
        mauJunctionCoverGroup.rotation.y = r * 0.08;
        for (const sg of mauJunctionScrewGroups) {
          sg.position.x = 0.0118 + r * 0.026;
          sg.rotation.x = r * Math.PI * 2.5;
        }
      }
      if (ripPanelsCoverRigs.length > 0) {
        const r =
          currentOpenRatios.get('ripostiglio_pannelli_derivazione') ??
          (doorOpenByKeyRef.current['ripostiglio_pannelli_derivazione'] ? 1 : 0);
        currentOpenRatios.set('ripostiglio_pannelli_derivazione', r);
        applyRipostiglioPanelsAnimation(ripPanelsCoverRigs, r);
      }
      if (corrDehumidGrillePivot) {
        const r =
          currentOpenRatios.get('corridoio_grata_deumidificatore') ??
          (doorOpenByKeyRef.current['corridoio_grata_deumidificatore'] ? 1 : 0);
        currentOpenRatios.set('corridoio_grata_deumidificatore', r);
        applyDehumidifierGrilleAnimation(
          corrDehumidGrillePivot,
          corrDehumidFilterGroup,
          r
        );
      }
      if (bedLiftPivot) {
        const r =
          currentOpenRatios.get('matrimoniale_letto_contenitore') ??
          (doorOpenByKeyRef.current['matrimoniale_letto_contenitore'] ? 1 : 0);
        currentOpenRatios.set('matrimoniale_letto_contenitore', r);
        bedLiftPivot.rotation.x = -r * (Math.PI * 0.24);
      }
      nightstandDrawersById.forEach((drawers, nsId) => {
        const key = `comodino_${nsId}`;
        const r =
          currentOpenRatios.get(key) ?? (doorOpenByKeyRef.current[key] ? 1 : 0);
        currentOpenRatios.set(key, r);
        if (drawers[0]) drawers[0].position.z = r * 0.14;
        if (drawers[1]) drawers[1].position.z = r * 0.22;
      });
      if (dresserDrawerGroups.length > 0) {
        const r =
          currentOpenRatios.get('matrimoniale_como_cassetti') ??
          (doorOpenByKeyRef.current['matrimoniale_como_cassetti'] ? 1 : 0);
        currentOpenRatios.set('matrimoniale_como_cassetti', r);
        if (dresserDrawerGroups[0]) dresserDrawerGroups[0].position.z = r * 0.12;
        if (dresserDrawerGroups[1]) dresserDrawerGroups[1].position.z = r * 0.20;
        if (dresserDrawerGroups[2]) dresserDrawerGroups[2].position.z = r * 0.28;
      }
      if (bathPrincipaleDrawerGroups.length > 0) {
        const r =
          currentOpenRatios.get('bagno_principale_mobile') ??
          (doorOpenByKeyRef.current['bagno_principale_mobile'] ? 1 : 0);
        currentOpenRatios.set('bagno_principale_mobile', r);
        if (bathPrincipaleDrawerGroups[0]) bathPrincipaleDrawerGroups[0].position.z = r * 0.16;
        if (bathPrincipaleDrawerGroups[1]) bathPrincipaleDrawerGroups[1].position.z = r * 0.26;
      }
      if (bathOspitiDrawerGroups.length > 0) {
        const r =
          currentOpenRatios.get('bagno_ospiti_mobile') ??
          (doorOpenByKeyRef.current['bagno_ospiti_mobile'] ? 1 : 0);
        currentOpenRatios.set('bagno_ospiti_mobile', r);
        if (bathOspitiDrawerGroups[0]) bathOspitiDrawerGroups[0].position.z = r * 0.16;
        if (bathOspitiDrawerGroups[1]) bathOspitiDrawerGroups[1].position.z = r * 0.26;
      }

      curtainVisuals.forEach((cv, curtainId) => {
        const isCurtainOpen = curtainOpenByKeyRef.current[curtainId] ?? true;
        const ratioKey = `curtain_${curtainId}`;
        const curRatio = currentOpenRatios.get(ratioKey) ?? (isCurtainOpen ? 1 : 0);
        currentOpenRatios.set(ratioKey, curRatio);
        cv.panelPivot.scale[cv.axis] = 1 - curRatio * (1 - cv.openScale);
        if (cv.hemBar && cv.hemTopY !== undefined && cv.hemBottomY !== undefined) {
          cv.hemBar.position.y = cv.hemTopY + (1 - curRatio) * (cv.hemBottomY - cv.hemTopY);
        }
      });

      syncFurnitureVisibility();
      syncSelectionVisuals();
      syncLighting();
      renderer.shadowMap.needsUpdate = true;
    }

    function syncFurnitureVisibility(forceVisible?: boolean) {
      const vis = forceVisible ?? showFurnitureRef.current;
      if (spotlightsRoot) spotlightsRoot.visible = vis;
      if (furnitureRoot) furnitureRoot.visible = vis;
      if (kitchenSouthPaintingGroup) kitchenSouthPaintingGroup.visible = vis;
      if (saloneEastSouthPhotosGroup) saloneEastSouthPhotosGroup.visible = vis;
      if (saloneWestSouthPaintingGroup) saloneWestSouthPaintingGroup.visible = vis;
      if (kitchenWindowLeftCurtainGroup) kitchenWindowLeftCurtainGroup.visible = vis;
      if (kitchenWindowRightCurtainGroup) kitchenWindowRightCurtainGroup.visible = vis;
      for (const g of bathWindowCurtainGroups) {
        g.visible = vis;
      }
      clickableTargets = vis
        ? [...baseClickableTargets, ...furnitureClickableTargets]
        : [...baseClickableTargets, ...bareWallClickables];
      renderer.shadowMap.needsUpdate = true;
      if (forceVisible === undefined) {
        requestRender();
      }
    }

    function syncSelectionVisuals() {
      const sel = selectionRef.current;
      const selectedCompositeWallId =
        sel?.kind === 'composite_wall' ? sel.compositeWall.id : null;
      const selectedSegmentId =
        !selectedCompositeWallId &&
        sel?.compositeSegmentId &&
        segmentHighlightVisuals.has(sel.compositeSegmentId)
          ? sel.compositeSegmentId
          : null;
      const selectedFaceId =
        !selectedCompositeWallId && !selectedSegmentId && sel?.kind === 'face'
          ? sel.face.id
          : null;
      const selectedOpeningId =
        !selectedCompositeWallId && !selectedSegmentId && sel?.kind === 'opening'
          ? sel.opening.id
          : null;
      const selectedFurnitureId =
        sel?.kind === 'furniture' &&
        !(sel.furniture.id === 'furn_cuc_finestra' && selectedSegmentId)
          ? sel.furniture.id
          : null;
      const selectedWallpaperId = sel?.kind === 'wallpaper' ? sel.wallpaper.id : null;
      const activeCompositeId =
        sel?.kind === 'composite_wall'
          ? sel.compositeWall.id
          : sel?.kind === 'face'
            ? (sel.compositeGroupId ?? sel.face.compositeGroupId)
            : sel?.kind === 'opening' && (sel.focusPart === 'upper' || Boolean(sel.compositeSegmentId))
              ? (sel.compositeGroupId ?? sel.opening.compositeGroupId)
              : sel?.kind === 'furniture'
                ? (sel.compositeGroupId ?? sel.furniture.compositeGroupId)
                : undefined;

      compositeWallHighlightVisuals.forEach((entry, id) => {
        const isSel = id === selectedCompositeWallId;
        const allExact = entry.group.segments.every((s) => Boolean(s.isExact));
        entry.planeMat.opacity = isSel ? (allExact ? 0.38 : 0.42) : 0;
        entry.outlineMat.opacity = isSel ? 0.98 : 0;
        entry.topCapMat.opacity = isSel ? 0.85 : 0;
      });

      wallpaperVisuals.forEach((entry, id) => {
        const isSel = id === selectedWallpaperId;
        entry.planeMat.opacity = isSel ? 0.28 : 0;
        entry.outlineMat.opacity = isSel ? 0.95 : 0;
      });

      const isBoilerDoorsOpen = Boolean(doorOpenByKeyRef.current['terrazza_caldaia_sportelli']);
      segmentHighlightVisuals.forEach((entry, id) => {
        const isSel = id === selectedSegmentId;
        const hidePlaneForOpenBoiler = id === 'seg_terr_casa_nord_caldaia' && isBoilerDoorsOpen;
        entry.planeMat.opacity =
          isSel && !hidePlaneForOpenBoiler ? (entry.segment.isExact ? 0.44 : 0.48) : 0;
        entry.outlineMat.opacity = isSel && !hidePlaneForOpenBoiler ? 0.98 : 0;
        entry.topCapMat.opacity = isSel ? 0.82 : 0;
      });

      faceVisuals.forEach((entry, id) => {
        const isSel = id === selectedFaceId;
        entry.planeMat.opacity = isSel ? (entry.face.isExact ? 0.44 : 0.48) : 0;
        entry.outlineMat.opacity = isSel ? 0.98 : 0;
        entry.topCapMat.opacity = isSel ? 0.8 : 0;
      });

      const isUpperFocus = sel?.kind === 'opening' && sel.focusPart === 'upper';
      openingVisuals.forEach((entry, id) => {
        const isSel = id === selectedOpeningId;
        const showUpperWithDoor = isSel && isUpperFocus;
        const showThicknessInfo = isSel && !isUpperFocus;
        entry.highlightMat.opacity = isSel ? 0.95 : 0;
        if (entry.wallThickMat) entry.wallThickMat.opacity = showThicknessInfo ? 0.58 : 0;
        if (entry.wallThickLineMat) entry.wallThickLineMat.opacity = showThicknessInfo ? 0.98 : 0;
        if (entry.corniceTickMat) entry.corniceTickMat.opacity = showThicknessInfo ? 0.95 : 0;
        if (entry.floorThickMat) entry.floorThickMat.opacity = showThicknessInfo ? 0.62 : 0;
        if (entry.upperPlaneMat) entry.upperPlaneMat.opacity = showUpperWithDoor ? 0.4 : 0;
        if (entry.upperOutlineMat) entry.upperOutlineMat.opacity = showUpperWithDoor ? 0.98 : 0;
        if (entry.upperDoorColumnMat) entry.upperDoorColumnMat.opacity = showUpperWithDoor ? 0.24 : 0;
      });

      compositeVisuals.forEach((entry, id) => {
        const showWithoutFurn =
          entry.group.segments.some(
            (s) => s.kind === 'opening' || ALWAYS_VISIBLE_FURNITURE_IDS.has(s.targetId)
          ) || !entry.group.segments.some((s) => s.kind === 'furniture');
        const rootVis = id === activeCompositeId && (showFurnitureRef.current || showWithoutFurn);
        entry.root.visible = rootVis;
        if (rootVis) {
          for (const child of entry.root.children) {
            if (child.userData.furnitureOnly) {
              child.visible = showFurnitureRef.current;
            }
          }
        }
      });

      const selectedFurnitureGroupId =
        sel?.kind === 'furniture' ? sel.furniture.groupId : undefined;
      furnitureVisuals.forEach((entry, id) => {
        const isSel = id === selectedFurnitureId;
        const isGroupSibling =
          !isSel &&
          Boolean(selectedFurnitureGroupId) &&
          entry.furniture.groupId === selectedFurnitureGroupId;
        const hlOp = isSel ? 0.96 : isGroupSibling ? 0.45 : 0;
        const glowOp = isSel ? 0.28 : isGroupSibling ? 0.12 : 0;
        entry.highlightMats.forEach((mat) => {
          mat.opacity = hlOp;
        });
        entry.topGlowMats.forEach((mat) => {
          mat.opacity = glowOp;
        });
      });

      requestRender();
    }

    function applyCameraTarget(pos: THREE.Vector3, target: THREE.Vector3, instant?: boolean) {
      if (instant || isSoftwareGl) {
        camera.position.copy(pos);
        controls.target.copy(target);
        controls.update();
        camAnimPos = null;
        camAnimTarget = null;
      } else {
        camAnimPos = pos.clone();
        camAnimTarget = target.clone();
      }
      requestRender();
    }

    function warmUpFurniture() {
      if (isSoftwareGl) return;
      const alreadyShowingFurniture = showFurnitureRef.current;
      // On mobile devices, skip compiling/rendering hidden furniture during initial open
      // so the floorplan renders immediately instead of stalling the main thread.
      if (isMobileGpu && !alreadyShowingFurniture) return;
      if (isLowEndMobile) {
        renderer.shadowMap.needsUpdate = true;
        return;
      }
      syncFurnitureVisibility(true);
      renderer.shadowMap.needsUpdate = true;
      renderer.compile(scene, camera);
      if (isActiveRef.current) {
        renderer.render(scene, camera);
      }
      if (!alreadyShowingFurniture) {
        syncFurnitureVisibility();
        renderer.shadowMap.needsUpdate = true;
      }
    }

    sceneHandlesRef.current = {
      rebuildGeometry,
      warmUpFurniture,
      syncSelectionVisuals,
      syncFurnitureVisibility: () => syncFurnitureVisibility(),
      syncTheme,
      syncLighting,
      applyCameraTarget,
      handleResize: () => handleViewportResize(),
      triggerAnimationStep: () => requestRender(),
      requestRender,
    };

    // Initial setup: compile & upload furniture/spotlight buffers once while visible, then apply visibility
    syncTheme();
    rebuildGeometry();
    warmUpFurniture();
    requestRender();

    // Pointer raycasting with drag guard (never trigger wall click during orbit drag)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const ndc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let pointerActive = false;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      downX = e.clientX;
      downY = e.clientY;
      pointerActive = true;
    };

    const pickFrontmostHit = (
      hits: THREE.Intersection[],
      rayDir: THREE.Vector3
    ): THREE.Intersection | undefined => {
      for (const h of hits) {
        const n2 = h.object.userData.normal2D as { nx: number; nz: number } | undefined;
        if (n2 && rayDir.x * n2.nx + rayDir.z * n2.nz > 0.05) {
          continue;
        }
        return h;
      }
      return hits[0];
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerActive) return;
      pointerActive = false;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // drag/orbit gesture, not a click

      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      const hit = pickFrontmostHit(hits, raycaster.ray.direction);
      if (hit) {
        const lightKey = hit.object.userData.toggleLightKey as string | undefined;
        if (lightKey && onToggleLightKeyRef.current) {
          onToggleLightKeyRef.current(lightKey);
          return;
        }
        let hitSel = hit.object.userData.selection as MappaSelection | undefined;
        if (hitSel) {
          if (hitSel.kind === 'opening' && hitSel.opening.kind === 'vetrata') {
            const op = hitSel.opening;
            const nxOp = op.orientation === 'v' ? op.inwardNormalX || 1 : 0;
            const nzOp = op.orientation === 'v' ? 0 : op.inwardNormalZ || 1;
            const camSide = (camera.position.x - op.cx) * nxOp + (camera.position.z - op.cz) * nzOp;
            if (Math.abs(camSide) > 0.01) {
              const curModel = modelRef.current;
              const curCgId = hitSel.compositeGroupId;
              const curSegId = hitSel.compositeSegmentId;
              const curCg = curCgId
                ? curModel.compositeWalls.find((c) => c.id === curCgId)
                : undefined;
              const curMatchesCam = curCg
                ? (curCg.nx * nxOp + curCg.nz * nzOp) * camSide > 0.1
                : false;
              if (!curMatchesCam) {
                const candidates: Array<{
                  cg: MappaCompositeWallGroup;
                  seg: MappaCompositeSegment;
                  midX: number;
                  midZ: number;
                }> = [];
                for (const cg of curModel.compositeWalls) {
                  if ((cg.nx * nxOp + cg.nz * nzOp) * camSide <= 0.1) continue;
                  const cgDx = cg.x2 - cg.x1;
                  const cgDz = cg.z2 - cg.z1;
                  const cgLen = Math.hypot(cgDx, cgDz) || 1;
                  const cgUx = cgDx / cgLen;
                  const cgUz = cgDz / cgLen;
                  const segSum = cg.segments.reduce((s, item) => s + item.lengthM, 0) || cgLen;
                  const scale = cgLen / segSum;
                  let acc = 0;
                  for (const seg of cg.segments) {
                    if (seg.targetKind === 'opening' && seg.targetId === op.id) {
                      const mid = (acc + seg.lengthM / 2) * scale;
                      candidates.push({
                        cg,
                        seg,
                        midX: cg.x1 + cgUx * mid,
                        midZ: cg.z1 + cgUz * mid,
                      });
                    }
                    acc += seg.lengthM;
                  }
                }
                if (candidates.length > 0) {
                  const wantCornice = Boolean(curSegId?.includes('cornice'));
                  const filtered = candidates.filter((c) =>
                    wantCornice ? c.seg.id.includes('cornice') : !c.seg.id.includes('cornice')
                  );
                  const pool = filtered.length > 0 ? filtered : candidates;
                  let best = pool[0];
                  let bestDist = Math.hypot(best.midX - hit.point.x, best.midZ - hit.point.z);
                  for (let i = 1; i < pool.length; i++) {
                    const d = Math.hypot(pool[i].midX - hit.point.x, pool[i].midZ - hit.point.z);
                    if (d < bestDist) {
                      bestDist = d;
                      best = pool[i];
                    }
                  }
                  hitSel = {
                    ...hitSel,
                    focusPart: 'upper',
                    compositeGroupId: best.cg.id,
                    compositeSegmentId: best.seg.id,
                  };
                }
              }
            }
          } else if (
            hitSel.kind === 'furniture' &&
            hitSel.furniture.id === 'furn_cuc_finestra' &&
            !hitSel.compositeSegmentId
          ) {
            const cucCg = modelRef.current.compositeWalls.find(
              (c) => c.id === 'composite_cuc_est'
            );
            if (cucCg) {
              const cgDx = cucCg.x2 - cucCg.x1;
              const cgDz = cucCg.z2 - cucCg.z1;
              const cgLen = Math.hypot(cgDx, cgDz) || 1;
              const cgUx = cgDx / cgLen;
              const cgUz = cgDz / cgLen;
              const segSum = cucCg.segments.reduce((s, item) => s + item.lengthM, 0) || cgLen;
              const scale = cgLen / segSum;
              let acc = 0;
              let bestSeg: MappaCompositeSegment | null = null;
              let bestDist = Infinity;
              for (const seg of cucCg.segments) {
                if (seg.targetId === 'furn_cuc_finestra') {
                  const mid = (acc + seg.lengthM / 2) * scale;
                  const midX = cucCg.x1 + cgUx * mid;
                  const midZ = cucCg.z1 + cgUz * mid;
                  const d = Math.hypot(midX - hit.point.x, midZ - hit.point.z);
                  if (d < bestDist) {
                    bestDist = d;
                    bestSeg = seg;
                  }
                }
                acc += seg.lengthM;
              }
              if (bestSeg) {
                hitSel = {
                  ...hitSel,
                  compositeGroupId: cucCg.id,
                  compositeSegmentId: bestSeg.id,
                };
              }
            }
          }
          if (hitSel.kind === 'furniture' && hitSel.furniture.id === 'furn_salone_pianoforte') {
            onOpenPianoRef.current?.();
          }
          onSelectRef.current(hitSel);
          return;
        }
      }
      onSelectRef.current(null);
    };

    let lastHoverCheckTs = 0;
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.buttons !== 0) {
        if (renderer.domElement.style.cursor !== 'grabbing') {
          renderer.domElement.style.cursor = 'grabbing';
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheckTs < 90) return;
      lastHoverCheckTs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      const nextCursor = hits.length > 0 ? 'pointer' : 'grab';
      if (renderer.domElement.style.cursor !== nextCursor) {
        renderer.domElement.style.cursor = nextCursor;
      }
    };

    const handleControlsStart = () => {
      camAnimPos = null;
      camAnimTarget = null;
    };
    const handleControlsChange = () => requestRender();

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };

    const handleViewportResize = () => {
      if (disposed || !isActiveRef.current) return;
      const rect = container.getBoundingClientRect();
      if ((rect.width || container.clientWidth) < 2 || (rect.height || container.clientHeight) < 2) {
        return;
      }
      const { w: nw, h: nh } = readViewportSize();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
      requestRender();
    };

    const ro = new ResizeObserver(handleViewportResize);
    ro.observe(container);
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
    window.visualViewport?.addEventListener('resize', handleViewportResize);
    const initialResizeRaf = window.requestAnimationFrame(handleViewportResize);

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.cancelAnimationFrame(initialResizeRaf);
      window.clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeObjectSubtree(scene);
      protectedTextures.forEach((t) => t.dispose());
      envRT.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneHandlesRef.current = null;
      didInitialBuildRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild geometry whenever model or dark theme changes (skip redundant initial mount pass)
  useEffect(() => {
    if (!didInitialBuildRef.current) {
      didInitialBuildRef.current = true;
      return;
    }
    sceneHandlesRef.current?.syncTheme();
    sceneHandlesRef.current?.rebuildGeometry();
    sceneHandlesRef.current?.warmUpFurniture();
  }, [model, isDark]);

  // Instantaneous furniture toggle without rebuilding 3D geometry
  useEffect(() => {
    sceneHandlesRef.current?.syncFurnitureVisibility();
    sceneHandlesRef.current?.syncSelectionVisuals();
  }, [showFurniture]);

  useEffect(() => {
    sceneHandlesRef.current?.syncSelectionVisuals();
  }, [selection]);

  useEffect(() => {
    sceneHandlesRef.current?.requestRender();
  }, [linkedProductTitles]);

  useEffect(() => {
    sceneHandlesRef.current?.syncSelectionVisuals();
    sceneHandlesRef.current?.triggerAnimationStep();
  }, [doorOpenByKey, vetrataOpenByKey, curtainOpenByKey, showRoomLabels]);

  useEffect(() => {
    sceneHandlesRef.current?.syncTheme();
  }, [timeOfDay, sunMinute, lightsOnByKey]);

  useEffect(() => {
    if (!isActive || !sceneHandlesRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      sceneHandlesRef.current?.handleResize();
      sceneHandlesRef.current?.syncSelectionVisuals();
      sceneHandlesRef.current?.requestRender();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isActive]);

  useEffect(() => {
    if (!cameraRequest || !sceneHandlesRef.current) return;
    const handles = sceneHandlesRef.current;
    const curModel = modelRef.current;
    const b = curModel.bounds;

    if (cameraRequest.type === 'maurizio') {
      handles.applyCameraTarget(
        new THREE.Vector3(1.8, 5.2, 7.1),
        new THREE.Vector3(1.8, 0.9, 1.5)
      );
    } else if (cameraRequest.type === 'house') {
      handles.applyCameraTarget(
        new THREE.Vector3(b.centerX + 5.8, Math.max(9.5, b.depth * 0.85), b.centerZ + 9.2),
        new THREE.Vector3(b.centerX, 0.7, b.centerZ)
      );
    } else if (cameraRequest.type === 'top') {
      handles.applyCameraTarget(
        new THREE.Vector3(b.centerX, Math.max(14, b.depth * 1.25), b.centerZ + 0.01),
        new THREE.Vector3(b.centerX, 0, b.centerZ)
      );
    } else if (cameraRequest.type === 'door') {
      handles.applyCameraTarget(
        new THREE.Vector3(0.45, 1.8, 4.9),
        new THREE.Vector3(0.55, 1.1, 2.35)
      );
    } else if (cameraRequest.type === 'room') {
      const rm = curModel.rooms.find((r) => r.id === cameraRequest.roomId);
      if (rm) {
        _targetVec.set(rm.centerX, 0.8, rm.centerZ);
        handles.applyCameraTarget(
          new THREE.Vector3(
            rm.centerX + 0.6,
            rm.focusDistance * 0.78,
            rm.centerZ + rm.focusDistance * 0.88
          ),
          _targetVec
        );
      }
    } else if (cameraRequest.type === 'furniture') {
      const furn = curModel.furniture.find((f) => f.id === cameraRequest.furnitureId);
      if (furn) {
        const baseY = furn.baseY ?? 0;
        const targetY = baseY + Math.max(0.22, furn.heightM * 0.52);
        const tx = furn.cx;
        const tz = furn.cz;
        const maxDim = Math.max(furn.spanX, furn.spanZ, furn.heightM);
        const idealDist = Math.min(4.2, Math.max(2.15, maxDim * 2.15 + 0.7));

        const frontAngle =
          furn.orientation === 'nord'
            ? Math.PI / 2
            : furn.orientation === 'sud'
              ? -Math.PI / 2
              : furn.orientation === 'ovest'
                ? 0
                : Math.PI;

        const segmentHitsBox = (
          ax: number,
          ay: number,
          az: number,
          bx: number,
          by: number,
          bz: number,
          minX: number,
          minY: number,
          minZ: number,
          maxX: number,
          maxY: number,
          maxZ: number
        ): boolean => {
          let tMin = 0;
          let tMax = 1;
          const clip = (a: number, d: number, mn: number, mx: number): boolean => {
            if (Math.abs(d) < 1e-6) return a >= mn && a <= mx;
            let t1 = (mn - a) / d;
            let t2 = (mx - a) / d;
            if (t1 > t2) {
              const tmp = t1;
              t1 = t2;
              t2 = tmp;
            }
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            return tMin <= tMax;
          };
          if (!clip(ax, bx - ax, minX, maxX)) return false;
          if (!clip(ay, by - ay, minY, maxY)) return false;
          if (!clip(az, bz - az, minZ, maxZ)) return false;
          return tMax >= 0.02 && tMin <= 0.98;
        };

        const wallBoxes = curModel.walls
          .filter((w) => Math.abs(w.y2 - w.y1) > 0.25)
          .map((w) => ({
            minX: Math.min(w.x1, w.x1South ?? w.x1, w.x2, w.x2South ?? w.x2) - 0.03,
            maxX: Math.max(w.x1, w.x1South ?? w.x1, w.x2, w.x2South ?? w.x2) + 0.03,
            minY: Math.min(w.y1, w.y2),
            maxY: Math.max(w.y1, w.y2) + 0.02,
            minZ: Math.min(w.z1, w.z2) - 0.03,
            maxZ: Math.max(w.z1, w.z2) + 0.03,
            isExact: w.isExact,
          }));

        const nonOccluderKinds = new Set([
          'rug',
          'curtain',
          'ceiling_light',
          'mirror',
          'wall_shelf',
        ]);
        const furnBoxes = curModel.furniture
          .filter((other) => {
            if (other.id === furn.id) return false;
            if (nonOccluderKinds.has(other.kind)) return false;
            if (other.heightM < 0.28) return false;
            const oBase = other.baseY ?? 0;
            if (oBase + other.heightM < targetY - 0.1) return false;
            return true;
          })
          .map((other) => {
            const oBase = other.baseY ?? 0;
            const hx = Math.max(0.02, other.spanX * 0.5 - 0.015);
            const hz = Math.max(0.02, other.spanZ * 0.5 - 0.015);
            return {
              minX: other.cx - hx,
              maxX: other.cx + hx,
              minY: oBase,
              maxY: oBase + other.heightM,
              minZ: other.cz - hz,
              maxZ: other.cz + hz,
            };
          });

        const distCandidates = [
          idealDist,
          idealDist + 0.7,
          Math.max(1.95, idealDist - 0.45),
          idealDist + 1.5,
        ];
        const azDegs = [0, 22, -22, 42, -42, 65, -65, 90, -90, 125, -125, 160, -160, 180];
        const elDegs = [28, 38, 48, 58, 68, 76];

        let bestScore = Infinity;
        let bestPos: THREE.Vector3 | null = null;
        const upperY = baseY + Math.max(0.32, furn.heightM * 0.85);

        for (const dist of distCandidates) {
          for (const elDeg of elDegs) {
            const elRad = (elDeg * Math.PI) / 180;
            const horiz = dist * Math.cos(elRad);
            const cy = targetY + dist * Math.sin(elRad);
            if (cy < 0.9 || cy > 9.8) continue;

            for (const azDeg of azDegs) {
              const azRad = frontAngle + (azDeg * Math.PI) / 180;
              const cx = tx + Math.cos(azRad) * horiz;
              const cz = tz + Math.sin(azRad) * horiz;

              let score = 0;

              // Never park the camera inside a wall slab
              for (const wb of wallBoxes) {
                if (
                  cx >= wb.minX - 0.12 &&
                  cx <= wb.maxX + 0.12 &&
                  cy >= wb.minY &&
                  cy <= wb.maxY + 0.15 &&
                  cz >= wb.minZ - 0.12 &&
                  cz <= wb.maxZ + 0.12
                ) {
                  score += 10000;
                  break;
                }
              }
              if (score >= 10000) continue;

              // Count line-of-sight wall intersections (center + upper edge of item)
              for (const wb of wallBoxes) {
                if (segmentHitsBox(cx, cy, cz, tx, targetY, tz, wb.minX, wb.minY, wb.minZ, wb.maxX, wb.maxY, wb.maxZ)) {
                  score += wb.isExact ? 1000 : 260;
                } else if (
                  segmentHitsBox(cx, cy, cz, tx, upperY, tz, wb.minX, wb.minY, wb.minZ, wb.maxX, wb.maxY, wb.maxZ)
                ) {
                  score += wb.isExact ? 180 : 45;
                }
              }

              // Avoid hiding behind desks, wardrobes, shower boxes, etc.
              for (const fb of furnBoxes) {
                if (segmentHitsBox(cx, cy, cz, tx, targetY, tz, fb.minX, fb.minY, fb.minZ, fb.maxX, fb.maxY, fb.maxZ)) {
                  score += 85;
                } else if (
                  segmentHitsBox(cx, cy, cz, tx, upperY, tz, fb.minX, fb.minY, fb.minZ, fb.maxX, fb.maxY, fb.maxZ)
                ) {
                  score += 20;
                }
              }

              // Aesthetic tie-breakers: favor front-ish 3/4 view at comfortable distance & angle
              score += Math.abs(azDeg) * 0.18;
              score += Math.abs(elDeg - 38) * 0.28 + (elDeg > 60 ? (elDeg - 60) * 1.1 : 0);
              score += Math.abs(dist - idealDist) * 4;

              if (score < bestScore) {
                bestScore = score;
                bestPos = new THREE.Vector3(cx, cy, cz);
              }
            }
          }
        }

        _targetVec.set(tx, targetY, tz);
        handles.applyCameraTarget(
          bestPos ??
            new THREE.Vector3(
              tx + Math.cos(frontAngle) * 1.6,
              Math.max(curModel.config.ceilingHeightM + 1.5, targetY + 2.6),
              tz + Math.sin(frontAngle) * 1.6
            ),
          _targetVec,
          cameraRequest.instant
        );
      }
    } else if (cameraRequest.type === 'wallpaper') {
      const wp = curModel.wallpapers.find((w) => w.id === cameraRequest.wallpaperId);
      if (wp) {
        const midX = (wp.x1 + wp.x2) / 2;
        const midZ = (wp.z1 + wp.z2) / 2;
        const targetY = Math.max(0.95, wp.heightM * 0.52);
        const rm = curModel.rooms.find((r) => r.id === wp.roomId);
        const dist = rm
          ? Math.min(3.4, Math.max(2.2, Math.hypot(rm.centerX - midX, rm.centerZ - midZ) * 1.35))
          : 2.7;
        const tx = -wp.nz;
        const tz = wp.nx;
        _targetVec.set(midX, targetY, midZ);
        handles.applyCameraTarget(
          new THREE.Vector3(
            midX + wp.nx * dist + tx * 0.35,
            Math.max(2.4, wp.heightM * 0.95),
            midZ + wp.nz * dist + tz * 0.35
          ),
          _targetVec,
          cameraRequest.instant
        );
      }
    }
  }, [cameraRequest]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Projected 3D Room & Selected Wall Callouts (Semantic DOM Overlay) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {overlays.map((item) => {
          if (item.kind === 'room') {
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 will-change-transform px-2 py-0.5 rounded-md text-center leading-tight border ${
                  item.isExact
                    ? isDark
                      ? 'bg-stone-950/90 border-indigo-400/50 text-white'
                      : 'bg-white/95 border-indigo-300 text-slate-900 shadow-xs'
                    : isDark
                      ? 'bg-stone-950/80 border-sky-400/30 text-sky-100'
                      : 'bg-white/85 border-slate-300/90 text-slate-700'
                }`}
              >
                <div className="text-[11px] font-semibold whitespace-nowrap">{item.label}</div>
                {item.sublabel && (
                  <div className="text-[10px] opacity-75 font-mono tabular-nums whitespace-nowrap">
                    {item.sublabel}
                  </div>
                )}
              </div>
            );
          }

          if (item.kind === 'segment') {
            const segStyle =
              item.segmentKind === 'opening'
                ? 'bg-sky-600/95 border-sky-300 text-white'
                : item.segmentKind === 'furniture' || item.isFurnSegment
                  ? 'bg-emerald-600/95 border-emerald-300 text-white'
                  : 'bg-slate-900/90 border-slate-400/70 text-slate-100';
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 will-change-transform px-1.5 py-0.5 rounded border shadow-sm text-center whitespace-nowrap ${segStyle}`}
              >
                <div className="text-[10px] font-mono font-bold tabular-nums leading-tight">
                  {item.label}
                </div>
              </div>
            );
          }

          if (item.kind === 'total_span') {
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -100%)`,
                }}
                className="absolute top-0 left-0 will-change-transform px-2.5 py-1 rounded-lg border border-amber-400 bg-amber-600 text-white shadow-md text-center"
              >
                <div className="text-xs font-mono font-bold tabular-nums whitespace-nowrap">
                  {item.label}
                </div>
                {item.sublabel && (
                  <div className="text-[10px] text-amber-50 font-mono tabular-nums whitespace-nowrap">
                    {item.sublabel}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div
              key={item.id}
              style={{
                transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) translate(-50%, -100%)`,
              }}
              className={`absolute top-0 left-0 will-change-transform px-2.5 py-1 rounded-lg border shadow-md text-center ${
                item.isExact
                  ? 'bg-indigo-600 border-indigo-400 text-white'
                  : 'bg-sky-600 border-sky-400 text-white'
              }`}
            >
              <div className="text-xs font-mono font-bold tabular-nums whitespace-nowrap">
                {item.label}
              </div>
              {item.sublabel && (
                <div className="text-[10px] text-white/90 whitespace-nowrap max-w-[340px] truncate">
                  {item.sublabel}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/90 text-white text-sm p-6 text-center">
          Ripristino vista 3D in corso...
        </div>
      )}
    </div>
  );
}
