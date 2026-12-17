import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  formatMappaMeasurement,
  getMappaPhysicalOpeningKey,
  MappaClickableFace,
  MappaCompositeWallGroup,
  MappaFurnitureItem,
  MappaModelState,
  MappaOpening,
  MappaRoomId,
  MappaSelection,
  resolveFurnitureEffectiveLinkedProductId,
} from '../utils/mappaModel';

export type MappaCameraPreset =
  | { type: 'maurizio'; nonce: number }
  | { type: 'house'; nonce: number }
  | { type: 'top'; nonce: number }
  | { type: 'door'; nonce: number }
  | { type: 'room'; roomId: MappaRoomId; nonce: number };

interface MappaCanvas3DProps {
  model: MappaModelState;
  selection: MappaSelection | null;
  onSelect: (sel: MappaSelection | null) => void;
  doorOpenByKey: Record<string, boolean>;
  vetrataOpenByKey: Record<string, boolean>;
  showRoomLabels: boolean;
  showFurniture?: boolean;
  isDark: boolean;
  cameraRequest: MappaCameraPreset | null;
  linkedProductTitles?: Record<string, string>;
}

interface ProjectedOverlayItem {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'room' | 'measure' | 'total_span';
  isExact?: boolean;
}

const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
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
    ctx.fillStyle = isDark ? '#9a948a' : '#e6e1d7';
    ctx.fillRect(0, 0, size, size);

    let seed = 5521;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const grid = 4; // 4x4 tiles in 1.36 m => 34 cm square tiles
    const cell = size / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const delta = Math.round((rand() - 0.5) * 10);
        const baseR = (isDark ? 156 : 232) + delta;
        const baseG = (isDark ? 150 : 227) + delta;
        const baseB = (isDark ? 140 : 216) + delta;
        const px = c * cell;
        const py = r * cell;
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(px, py, cell, cell);

        // Subtle outdoor stoneware texture micro-flecks
        for (let k = 0; k < 28; k++) {
          const sx = px + rand() * cell;
          const sy = py + rand() * cell;
          ctx.fillStyle =
            rand() > 0.5
              ? isDark
                ? 'rgba(220,214,204,0.08)'
                : 'rgba(255,252,245,0.22)'
              : isDark
                ? 'rgba(65,60,54,0.08)'
                : 'rgba(130,122,110,0.07)';
          ctx.fillRect(sx, sy, 2, 2);
        }

        // Clean outdoor tile grout lines
        ctx.fillStyle = isDark ? 'rgba(54,50,45,0.55)' : 'rgba(138,132,122,0.45)';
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
  const tileSpan = 1.36; // 4 x 34cm square ceramic tiles per texture repeat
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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#706e6a' : '#cfccc6';
    ctx.fillRect(0, 0, size, size);

    const tile = size / 2; // 2x2 large-format 60x60cm rectified porcelain slabs (1.20m repeat)
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = c * tile;
        const ty = r * tile;
        const shade = ((r * 3 + c * 5) % 4) - 1.5;
        const grad = ctx.createLinearGradient(tx, ty, tx + tile, ty + tile);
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
        ctx.fillRect(tx, ty, tile, tile);

        // Subtle stone/concrete mineral clouding inside each slab
        for (let i = 0; i < 18; i++) {
          const sx = tx + ((i * 79 + c * 43 + r * 29) % tile);
          const sy = ty + ((i * 113 + r * 67 + c * 17) % tile);
          const sr = 20 + ((i * 19 + c * 11) % 34);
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
    ctx.lineWidth = 2.5;
    for (let k = 0; k <= 2; k++) {
      const p = k === 0 ? 1 : k === 2 ? size - 1 : tile;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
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
  tileRepeatM: number
): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (uOffset + u * wM) / tileRepeatM, (vOffset + v * hM) / tileRepeatM);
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
    if (std.map && !protectedTextures?.has(std.map)) textures.add(std.map);
    if (std.normalMap && !protectedTextures?.has(std.normalMap)) textures.add(std.normalMap);
    if (std.roughnessMap && !protectedTextures?.has(std.roughnessMap)) textures.add(std.roughnessMap);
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
  vetrataOpenByKey,
  showRoomLabels,
  showFurniture = false,
  isDark,
  cameraRequest,
  linkedProductTitles,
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
  const vetrataOpenByKeyRef = useRef(vetrataOpenByKey);
  vetrataOpenByKeyRef.current = vetrataOpenByKey;
  const showLabelsRef = useRef(showRoomLabels);
  showLabelsRef.current = showRoomLabels;
  const showFurnitureRef = useRef(showFurniture);
  showFurnitureRef.current = showFurniture;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const linkedProductTitlesRef = useRef<Record<string, string>>(linkedProductTitles || {});
  linkedProductTitlesRef.current = linkedProductTitles || {};

  // Imperative handles exposed to reactive effects
  const sceneHandlesRef = useRef<{
    rebuildGeometry: () => void;
    syncSelectionVisuals: () => void;
    syncFurnitureVisibility: () => void;
    syncTheme: () => void;
    applyCameraTarget: (pos: THREE.Vector3, target: THREE.Vector3) => void;
    triggerAnimationStep: () => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    // Start centered nicely on Camera Maurizio + surrounding home
    camera.position.set(1.8, 5.4, 7.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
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
    keyLight.shadow.mapSize.set(2048, 2048);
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

    // Base architectural ground & grid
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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const cachedWoodLightTex = createWoodParquetTexture(false);
    cachedWoodLightTex.anisotropy = maxAniso;
    const cachedWoodDarkTex = createWoodParquetTexture(true);
    cachedWoodDarkTex.anisotropy = maxAniso;
    const cachedTerraceTileLightTex = createTerraceTileTexture(false);
    cachedTerraceTileLightTex.anisotropy = maxAniso;
    const cachedTerraceTileDarkTex = createTerraceTileTexture(true);
    cachedTerraceTileDarkTex.anisotropy = maxAniso;
    const cachedWallpaperTex = createBotanicalWallpaperTexture();
    cachedWallpaperTex.anisotropy = maxAniso;
    const cachedFabricTex = createUpholsteryTexture();
    cachedFabricTex.anisotropy = maxAniso;
    const cachedContactShadowTex = createContactShadowTexture();
    const cachedNarwalFrontTex = createNarwalFrontTexture();
    cachedNarwalFrontTex.anisotropy = maxAniso;
    const cachedBathTileLightTex = createBathTileTexture(false);
    cachedBathTileLightTex.anisotropy = maxAniso;
    const cachedBathTileDarkTex = createBathTileTexture(true);
    cachedBathTileDarkTex.anisotropy = maxAniso;
    const protectedTextures = new Set<THREE.Texture>([
      cachedWoodLightTex,
      cachedWoodDarkTex,
      cachedTerraceTileLightTex,
      cachedTerraceTileDarkTex,
      cachedWallpaperTex,
      cachedFabricTex,
      cachedContactShadowTex,
      cachedNarwalFrontTex,
      cachedBathTileLightTex,
      cachedBathTileDarkTex,
    ]);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);
    let spotlightsRoot: THREE.Group | null = null;
    let furnitureRoot: THREE.Group | null = null;

    // Interactive state registries rebuilt on geometry rebuild
    let baseClickableTargets: THREE.Object3D[] = [];
    let furnitureClickableTargets: THREE.Object3D[] = [];
    let clickableTargets: THREE.Object3D[] = [];
    const faceVisuals = new Map<
      string,
      {
        plane: THREE.Mesh;
        planeMat: THREE.MeshStandardMaterial;
        outline: THREE.LineLoop;
        outlineMat: THREE.LineBasicMaterial;
        face: MappaClickableFace;
        labelWorldPos: THREE.Vector3;
        midWallLabelPos: THREE.Vector3;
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

    // Animated targets (per physical door / vetrata key)
    const currentOpenRatios = new Map<string, number>();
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

      if (curSel?.kind === 'face') {
        activeCompositeId = curSel.face.compositeGroupId;
        const entry = faceVisuals.get(curSel.face.id);
        if (entry) {
          const anchor = activeCompositeId ? entry.midWallLabelPos : entry.labelWorldPos;
          _vec3.copy(anchor).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            items.push({
              id: `sel:${curSel.face.id}`,
              label: formatMappaMeasurement(curSel.face.lengthM),
              sublabel: `${curSel.face.roomName} · ${curSel.face.label}`,
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: curSel.face.isExact,
            });
          }
        }
      } else if (curSel?.kind === 'opening') {
        const isUpperFocus = curSel.focusPart === 'upper';
        activeCompositeId = isUpperFocus ? curSel.opening.compositeGroupId : undefined;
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
                label: `Spessore ${wallSp}${corniceSuffix} · Anta ${antaSp}`,
                sublabel: `${curSel.opening.label} · ${formatMappaMeasurement(curSel.opening.widthM)} × ${formatMappaMeasurement(curSel.opening.heightM)}`,
                x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 140, w - 140),
                y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 52, Math.max(88, h - 160)),
                visible: true,
                kind: 'measure',
                isExact: curSel.opening.isExact,
              });
            }
          }
        }
      } else if (curSel?.kind === 'furniture') {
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
            const sublabelParts = [
              curSel.furniture.label,
              groupSuffix,
              linkedTitle ?? `H ${formatMappaMeasurement(curSel.furniture.heightM)}`,
            ].filter(Boolean);
            items.push({
              id: `sel:${curSel.furniture.id}`,
              label: `${formatMappaMeasurement(curSel.furniture.widthM)} × ${formatMappaMeasurement(curSel.furniture.depthM)}`,
              sublabel: sublabelParts.join(' · '),
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 96, w - 96),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
              visible: true,
              kind: 'measure',
              isExact: true,
            });
          }
        }
      }

      if (activeCompositeId) {
        const compEntry = compositeVisuals.get(activeCompositeId);
        if (compEntry) {
          _vec3.copy(compEntry.labelWorldPos).project(camera);
          if (_vec3.z >= -1 && _vec3.z <= 1) {
            const segExpr = compEntry.group.segments
              .map((s) => formatMappaMeasurement(s.lengthM))
              .join(' + ');
            items.push({
              id: `comp:${compEntry.group.id}`,
              label: `Totale parete: ${formatMappaMeasurement(compEntry.group.totalLengthM)}`,
              sublabel: segExpr,
              x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 108, w - 108),
              y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 84),
              visible: true,
              kind: 'total_span',
              isExact: true,
            });
          }
        }
      }
      setOverlays(items);
    }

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
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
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
                (ov.doorSwingSign ?? 1) * curRatio * (Math.PI * 0.5);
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

    function syncTheme() {
      const dark = isDarkRef.current;
      const bgHex = dark ? 0x161513 : 0xf4f5f7;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, 0.018);
      groundMat.color.setHex(dark ? 0x1c1b18 : 0xf1f5f9);
      groundGroup.remove(gridHelper);
      gridHelper.dispose();
      gridHelper = new THREE.GridHelper(
        36,
        36,
        dark ? 0x3f3d38 : 0xcbd5e1,
        dark ? 0x262522 : 0xe2e8f0
      );
      gridHelper.position.set(0, -0.005, 5);
      groundGroup.add(gridHelper);
      requestRender();
    }

    function rebuildGeometry() {
      const cur = modelRef.current;
      const dark = isDarkRef.current;
      while (modelRoot.children.length > 0) {
        const child = modelRoot.children[0];
        modelRoot.remove(child);
        disposeObjectSubtree(child, protectedTextures);
      }
      spotlightsRoot = null;
      furnitureRoot = null;
      baseClickableTargets = [];
      furnitureClickableTargets = [];
      clickableTargets = [];
      faceVisuals.clear();
      openingVisuals.clear();
      compositeVisuals.clear();
      furnitureVisuals.clear();

      const houseWoodTex = dark ? cachedWoodDarkTex : cachedWoodLightTex;
      const terraceTileTex = dark ? cachedTerraceTileDarkTex : cachedTerraceTileLightTex;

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

      // 3. White baseboard trim (7.5 cm H x 1 cm D) inside exact confirmed indoor wall faces
      for (const face of cur.faces) {
        if (!face.isExact || face.roomId === 'terrazza_est' || face.roomId === 'bagno_ospiti') continue;
        const dx = face.x2 - face.x1;
        const dz = face.z2 - face.z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.04) continue;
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
      const glassPaneMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        metalness: 0,
        roughness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.72,
        transparent: true,
        opacity: isSoftwareGl ? 0.36 : 1,
        ior: 1.5,
        thickness: 0.03,
        clearcoat: 1.0,
      });
      const swingArcMat = new THREE.LineBasicMaterial({
        color: dark ? 0x94a3b8 : 0x64748b,
        transparent: true,
        opacity: 0.55,
      });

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

        if (op.kind === 'door') {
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
            leftJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies MappaSelection;
            group.add(leftJamb);
            clickableTargets.push(leftJamb);

            const rightJamb = new THREE.Mesh(
              new THREE.BoxGeometry(jambT, op.heightM, wallD + 0.008),
              corniceTrimMat
            );
            rightJamb.position.set(halfW - jambT / 2, op.heightM / 2, 0);
            rightJamb.layers.enable(1);
            rightJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies MappaSelection;
            group.add(rightJamb);
            clickableTargets.push(rightJamb);

            const topJamb = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, jambT, wallD + 0.008),
              corniceTrimMat
            );
            topJamb.position.set(0, op.heightM - jambT / 2, 0);
            topJamb.layers.enable(1);
            topJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies MappaSelection;
            group.add(topJamb);
            clickableTargets.push(topJamb);

            // Exterior & interior cornici (e.g. 15 cm total = 13 cm wall + 1 cm each side)
            const leftCornice = new THREE.Mesh(
              new THREE.BoxGeometry(cSide, op.heightM + cTop, corniceDepth),
              corniceTrimMat
            );
            leftCornice.position.set(-halfW - cSide / 2, (op.heightM + cTop) / 2, 0);
            leftCornice.castShadow = !isSoftwareGl;
            group.add(leftCornice);

            const rightCornice = new THREE.Mesh(
              new THREE.BoxGeometry(cSide, op.heightM + cTop, corniceDepth),
              corniceTrimMat
            );
            rightCornice.position.set(halfW + cSide / 2, (op.heightM + cTop) / 2, 0);
            rightCornice.castShadow = !isSoftwareGl;
            group.add(rightCornice);

            const topCornice = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, cTop, corniceDepth),
              corniceTrimMat
            );
            topCornice.position.set(0, op.heightM + cTop / 2, 0);
            topCornice.castShadow = !isSoftwareGl;
            topCornice.layers.enable(1);
            topCornice.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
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
              leafMesh.userData.selection = {
                kind: 'opening',
                opening: op,
                focusPart: 'leaf',
              } satisfies MappaSelection;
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
              doorPivot = new THREE.Group();
              doorPivot.position.set(
                hingeSign * (halfW - jambT),
                0,
                nLocal * (wallD / 2 - op.leafThicknessM / 2)
              );
              group.add(doorPivot);

              const leafMesh = new THREE.Mesh(
                new THREE.BoxGeometry(leafW, op.heightM - jambT, op.leafThicknessM),
                whiteWoodMat
              );
              leafMesh.position.set(leafDir * (leafW / 2), (op.heightM - jambT) / 2, 0);
              leafMesh.castShadow = !isSoftwareGl;
              leafMesh.receiveShadow = true;
              leafMesh.layers.enable(1);
              leafMesh.userData.selection = {
                kind: 'opening',
                opening: op,
                focusPart: 'leaf',
              } satisfies MappaSelection;
              doorPivot.add(leafMesh);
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
              doorPivot.add(groove);

              const innerPanel = new THREE.Mesh(
                new THREE.BoxGeometry(leafW - 0.22, op.heightM - 0.38, op.leafThicknessM + 0.006),
                whiteWoodMat
              );
              innerPanel.position.copy(leafMesh.position);
              doorPivot.add(innerPanel);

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
                doorPivot.add(rose);

                const lever = new THREE.Mesh(
                  new THREE.BoxGeometry(0.115, 0.016, 0.018),
                  brushedMetalMat
                );
                lever.position.set(
                  leafDir * (leafW - 0.12),
                  1.02,
                  sideSign * (op.leafThicknessM / 2 + 0.028)
                );
                doorPivot.add(lever);
              }

              for (const hy of [0.28, 1.05, 1.82]) {
                const hinge = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12),
                  brushedMetalMat
                );
                hinge.position.set(0, hy, nLocal * (op.leafThicknessM / 2));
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
                doorPivot.add(peephole);

                const secCylinder = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.022, 0.022, op.leafThicknessM + 0.012, 16),
                  brushedMetalMat
                );
                secCylinder.rotation.x = Math.PI / 2;
                secCylinder.position.set(leafDir * (leafW - 0.075), 1.44, 0);
                doorPivot.add(secCylinder);
              }

              // Floor swing arc (nLocal * Z inward)
              const arcPts: THREE.Vector3[] = [new THREE.Vector3(0, 0.019, 0)];
              const arcSegs = 24;
              for (let i = 0; i <= arcSegs; i++) {
                const th = (i / arcSegs) * (Math.PI * 0.5);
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

          // Side-scoped raycast proxy & wall-thickness-only portion highlight
          const sideDepth = corniceDepth / 2 + 0.036;
          const sideCenterZ = nLocal * (sideDepth / 2 + 0.001);

          const proxyGeo = new THREE.BoxGeometry(op.widthM, op.heightM, sideDepth);
          const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
          const proxy = new THREE.Mesh(proxyGeo, proxyMat);
          proxy.position.set(0, op.heightM / 2, sideCenterZ);
          proxy.layers.enable(1);
          proxy.userData.selection = {
            kind: 'opening',
            opening: op,
            focusPart: 'leaf',
          } satisfies MappaSelection;
          group.add(proxy);
          clickableTargets.push(proxy);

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
            upperProxy.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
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
            doorSlideAxisSign: slideAxisSign,
            doorSlideMaxM: slideMaxM,
          });
        } else if (op.kind === 'window') {
          // FINESTRA SINGOLA CON TENDA A VETRO (Bagno Ospiti Est)
          const sillY = op.sillM ?? 1.04;
          const winH = op.heightM;
          const topY = sillY + winH;
          const nLocalVetrata: 1 | -1 =
            (op.orientation === 'v' ? -(op.inwardNormalX || 1) : op.inwardNormalZ || 1) >= 0
              ? 1
              : -1;
          const frameDepth = wallD + 0.016;
          const oakTopH = cTop;
          const oakSideW = cSide;

          const leftOuter = new THREE.Mesh(
            new THREE.BoxGeometry(oakSideW, winH, frameDepth),
            vetrataOuterBeigeMat
          );
          leftOuter.position.set(-halfW + oakSideW / 2, sillY + winH / 2, 0);
          group.add(leftOuter);

          const rightOuter = new THREE.Mesh(
            new THREE.BoxGeometry(oakSideW, winH, frameDepth),
            vetrataOuterBeigeMat
          );
          rightOuter.position.set(halfW - oakSideW / 2, sillY + winH / 2, 0);
          group.add(rightOuter);

          const topOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, oakTopH, frameDepth),
            vetrataOuterBeigeMat
          );
          topOuter.position.set(0, topY - oakTopH / 2, 0);
          group.add(topOuter);

          const botOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, oakTopH, frameDepth),
            vetrataOuterBeigeMat
          );
          botOuter.position.set(0, sillY + oakTopH / 2, 0);
          group.add(botOuter);

          // Inner protruding oak window sill (davanzale)
          const sillBoard = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM + 0.02, 0.024, 0.04),
            vetrataOuterBeigeMat
          );
          sillBoard.position.set(0, sillY + 0.012, nLocalVetrata * (frameDepth / 2 + 0.014));
          group.add(sillBoard);

          // Single tilt-turn glazed sash hinged on North side (-halfW + oakSideW)
          const sashW = Math.max(0.24, op.widthM - oakSideW * 2);
          const sashH = Math.max(0.24, winH - oakTopH * 2);
          const sashStile = 0.064;
          const sashRail = 0.064;
          const paneW = Math.max(0.12, sashW - sashStile * 2);
          const paneH = Math.max(0.12, sashH - sashRail * 2);
          const pivotX = -halfW + oakSideW;
          const pivotZ = nLocalVetrata * (wallD / 2 - 0.04);

          const sashPivot = new THREE.Group();
          sashPivot.position.set(pivotX, sillY + oakTopH, pivotZ);
          group.add(sashPivot);

          const leftStile = new THREE.Mesh(
            new THREE.BoxGeometry(sashStile, sashH, op.leafThicknessM),
            glassFrameMat
          );
          leftStile.position.set(sashStile / 2, sashH / 2, 0);
          sashPivot.add(leftStile);

          const rightStile = new THREE.Mesh(
            new THREE.BoxGeometry(sashStile, sashH, op.leafThicknessM),
            glassFrameMat
          );
          rightStile.position.set(sashW - sashStile / 2, sashH / 2, 0);
          sashPivot.add(rightStile);

          const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(paneW, sashRail, op.leafThicknessM),
            glassFrameMat
          );
          topRail.position.set(sashW / 2, sashH - sashRail / 2, 0);
          sashPivot.add(topRail);

          const botRail = new THREE.Mesh(
            new THREE.BoxGeometry(paneW, sashRail, op.leafThicknessM),
            glassFrameMat
          );
          botRail.position.set(sashW / 2, sashRail / 2, 0);
          sashPivot.add(botRail);

          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(paneW, paneH, 0.014),
            glassPaneMat
          );
          pane.position.set(sashW / 2, sashH / 2, 0);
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
          const blindW = paneW + 0.036;
          const blindH = paneH + 0.025;
          const blindZ = nLocalVetrata * (op.leafThicknessM / 2 + 0.008);
          const blindMesh = new THREE.Mesh(new THREE.BoxGeometry(blindW, blindH, 0.006), blindMat);
          blindMesh.position.set(sashW / 2, sashH / 2, blindZ);
          sashPivot.add(blindMesh);

          for (const ry of [sashRail - 0.01, sashH - sashRail + 0.01]) {
            const rod = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, blindW + 0.016, 12),
              rodMat
            );
            rod.rotation.z = Math.PI / 2;
            rod.position.set(sashW / 2, ry, blindZ + nLocalVetrata * 0.005);
            sashPivot.add(rod);
          }

          // Silver window handle on South stile (opposite hinge)
          const esc = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.068, 0.012),
            brushedMetalMat
          );
          esc.position.set(
            sashW - sashStile * 0.5,
            sashH * 0.44,
            nLocalVetrata * (op.leafThicknessM / 2 + 0.006)
          );
          sashPivot.add(esc);

          const lever = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.12, 0.024),
            brushedMetalMat
          );
          lever.position.set(
            sashW - sashStile * 0.5,
            sashH * 0.44 - 0.045,
            nLocalVetrata * (op.leafThicknessM / 2 + 0.024)
          );
          sashPivot.add(lever);

          for (const sashPart of [leftStile, rightStile, topRail, botRail, pane, blindMesh]) {
            sashPart.layers.enable(1);
            sashPart.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies MappaSelection;
            clickableTargets.push(sashPart);
          }

          const proxyGeo = new THREE.BoxGeometry(op.widthM, winH, wallD + 0.16);
          const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          proxy.position.set(0, sillY + winH / 2, 0);
          proxy.layers.enable(1);
          proxy.userData.selection = {
            kind: 'opening',
            opening: op,
            focusPart: 'upper',
          } satisfies MappaSelection;
          group.add(proxy);
          clickableTargets.push(proxy);

          const wPrimaryHex = op.isExact ? 0x4f46e5 : 0x0ea5e9;
          const wFillHex = op.isExact ? 0x4f46e5 : 0x0284c7;
          const wEmissiveHex = op.isExact ? 0x4338ca : 0x0284c7;
          const wUpperEmissiveHex = op.isExact ? 0x4338ca : 0x0369a1;

          const hlMat = new THREE.LineBasicMaterial({
            color: wPrimaryHex,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, winH, wallD)),
            hlMat
          );
          hlBox.position.set(0, sillY + winH / 2, 0);
          group.add(hlBox);

          let upperPlaneMat: THREE.MeshStandardMaterial | undefined;
          let upperOutlineMat: THREE.LineBasicMaterial | undefined;
          let upperDoorColumnMat: THREE.MeshStandardMaterial | undefined;
          const upperH = cur.config.ceilingHeightM - topY;
          if (upperH > 0.02) {
            const upperY = topY + upperH / 2;
            const upperProxy = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, upperH, wallD + 0.04),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            upperProxy.position.set(0, upperY, 0);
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
              new THREE.PlaneGeometry(op.widthM, upperH),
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
              new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, upperH, wallD)),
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
              new THREE.PlaneGeometry(op.widthM, winH),
              upperDoorColumnMat
            );
            upperDoorColumnPlane.position.set(
              0,
              sillY + winH / 2,
              nLocalVetrata * (wallD / 2 + 0.01)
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
            vetrataInwardSign: nLocalVetrata,
          });
        } else {
          // VETRATA: either symmetric 2-wing glazing (Camera Maurizio) or custom asymmetrical/sliding vetrataSpec (Salone)
          const spec = op.vetrataSpec;
          const isVetrataSliding = op.doorStyle === 'sliding';
          const vetrataSlideSign: 1 | -1 = op.slideDirection ?? 1;
          const nLocalVetrata: 1 | -1 =
            (op.orientation === 'v' ? -(op.inwardNormalX || 1) : op.inwardNormalZ || 1) >= 0
              ? 1
              : -1;
          const frameDepth = wallD + 0.02;
          const outerStartW = spec ? spec.outerStartM : cSide;
          const outerEndW = spec ? spec.outerEndM : cSide;
          const innerStartW = spec ? spec.innerStartM : 0;

          const leftOuter = new THREE.Mesh(
            new THREE.BoxGeometry(outerStartW, op.heightM, frameDepth),
            vetrataOuterBeigeMat
          );
          leftOuter.position.set(-halfW + outerStartW / 2, op.heightM / 2, 0);
          group.add(leftOuter);

          const rightOuter = new THREE.Mesh(
            new THREE.BoxGeometry(outerEndW, op.heightM, frameDepth),
            vetrataOuterBeigeMat
          );
          rightOuter.position.set(halfW - outerEndW / 2, op.heightM / 2, 0);
          group.add(rightOuter);

          const topOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, cTop, frameDepth),
            vetrataOuterBeigeMat
          );
          topOuter.position.set(0, op.heightM - cTop / 2, 0);
          group.add(topOuter);

          const sashH = op.heightM - cTop;
          const leafCenterZ = nLocalVetrata * (wallD / 2 - (isVetrataSliding ? 0.07 : 0.04));

          if (innerStartW > 0.002) {
            const innerFrameDepth = Math.max(0.09, wallD * 0.56);
            const innerStartMesh = new THREE.Mesh(
              new THREE.BoxGeometry(innerStartW, sashH, innerFrameDepth),
              glassFrameMat
            );
            innerStartMesh.position.set(
              -halfW + outerStartW + innerStartW / 2,
              sashH / 2,
              nLocalVetrata * Math.max(0, wallD / 2 - innerFrameDepth / 2 - 0.01)
            );
            group.add(innerStartMesh);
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

          const buildSash = (
            pivotX: number,
            pivotZ: number,
            dirSign: 1 | -1,
            outerStileW: number,
            paneW: number,
            innerStileW: number
          ): { pivot: THREE.Group; totalW: number } => {
            const sashW = outerStileW + paneW + innerStileW;
            const pivot = new THREE.Group();
            pivot.position.set(pivotX, 0, pivotZ);
            group.add(pivot);

            const outerStile = new THREE.Mesh(
              new THREE.BoxGeometry(outerStileW, sashH, op.leafThicknessM),
              glassFrameMat
            );
            outerStile.position.set(dirSign * (outerStileW / 2), sashH / 2, 0);
            pivot.add(outerStile);

            const innerStile = new THREE.Mesh(
              new THREE.BoxGeometry(innerStileW, sashH, op.leafThicknessM),
              glassFrameMat
            );
            innerStile.position.set(
              dirSign * (outerStileW + paneW + innerStileW / 2),
              sashH / 2,
              0
            );
            pivot.add(innerStile);

            const railH = 0.055;
            const railGeo = new THREE.BoxGeometry(paneW, railH, op.leafThicknessM);
            const paneCenterX = dirSign * (outerStileW + paneW / 2);
            const topRail = new THREE.Mesh(railGeo, glassFrameMat);
            topRail.position.set(paneCenterX, sashH - railH / 2, 0);
            pivot.add(topRail);

            const botRail = new THREE.Mesh(railGeo, glassFrameMat);
            botRail.position.set(paneCenterX, railH / 2, 0);
            pivot.add(botRail);

            const pane = new THREE.Mesh(
              new THREE.BoxGeometry(paneW, sashH - railH * 2, 0.014),
              glassPaneMat
            );
            pane.position.set(paneCenterX, sashH / 2, 0);
            pivot.add(pane);

            for (const sashPart of [outerStile, innerStile, topRail, botRail, pane]) {
              sashPart.layers.enable(1);
              sashPart.userData.selection = {
                kind: 'opening',
                opening: op,
                focusPart: 'upper',
              } satisfies MappaSelection;
              clickableTargets.push(sashPart);
            }

            // Handle near center meeting stile (or outer pull side for sliding)
            const handleX = isVetrataSliding
              ? dirSign * Math.min(outerStileW * 0.55, 0.045)
              : dirSign * (outerStileW + paneW + Math.min(0.028, innerStileW * 0.45));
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
          let leftSashW: number;
          let rightSashW: number;
          let leftPivot: THREE.Group;
          let rightPivot: THREE.Group;

          if (spec) {
            const halfCenter = spec.centerMullionM / 2;
            const leftBuilt = buildSash(
              leftPivotX,
              leftTrackZ,
              1,
              spec.stileStartM,
              spec.pane1WidthM,
              halfCenter
            );
            const rightBuilt = buildSash(
              rightPivotX,
              rightTrackZ,
              -1,
              spec.stileEndM,
              spec.pane2WidthM,
              halfCenter
            );
            leftPivot = leftBuilt.pivot;
            rightPivot = rightBuilt.pivot;
            leftSashW = leftBuilt.totalW;
            rightSashW = rightBuilt.totalW;
          } else {
            const innerW = op.widthM - cSide * 2;
            const symSashW = innerW / 2;
            const sashStile = 0.05;
            const paneW = symSashW - sashStile * 2;
            const leftBuilt = buildSash(-innerW / 2, leftTrackZ, 1, sashStile, paneW, sashStile);
            const rightBuilt = buildSash(innerW / 2, rightTrackZ, -1, sashStile, paneW, sashStile);
            leftPivot = leftBuilt.pivot;
            rightPivot = rightBuilt.pivot;
            leftSashW = leftBuilt.totalW;
            rightSashW = rightBuilt.totalW;
          }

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

          const proxyGeo = new THREE.BoxGeometry(op.widthM, op.heightM, wallD + 0.16);
          const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          proxy.position.set(0, op.heightM / 2, 0);
          proxy.layers.enable(1);
          proxy.userData.selection = {
            kind: 'opening',
            opening: op,
            focusPart: 'upper',
          } satisfies MappaSelection;
          group.add(proxy);
          clickableTargets.push(proxy);

          const vPrimaryHex = op.isExact ? 0x4f46e5 : 0x0ea5e9;
          const vFillHex = op.isExact ? 0x4f46e5 : 0x0284c7;
          const vEmissiveHex = op.isExact ? 0x4338ca : 0x0284c7;
          const vUpperEmissiveHex = op.isExact ? 0x4338ca : 0x0369a1;

          const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, op.heightM, wallD));
          const hlMat = new THREE.LineBasicMaterial({
            color: vPrimaryHex,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(hlGeo, hlMat);
          hlBox.position.copy(proxy.position);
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
            new THREE.PlaneGeometry(op.widthM, wallD),
            floorThickMat
          );
          floorThickStrip.rotation.x = -Math.PI / 2;
          floorThickStrip.position.set(0, 0.022, 0);
          floorThickStrip.renderOrder = 5;
          group.add(floorThickStrip);

          // Upper wall architrave portion (y = op.heightM .. ceilingHeightM) highlight + raycast
          let upperPlaneMat: THREE.MeshStandardMaterial | undefined;
          let upperOutlineMat: THREE.LineBasicMaterial | undefined;
          let upperDoorColumnMat: THREE.MeshStandardMaterial | undefined;
          const upperH = cur.config.ceilingHeightM - op.heightM;
          if (upperH > 0.02) {
            const upperY = op.heightM + upperH / 2;
            const upperProxyGeo = new THREE.BoxGeometry(op.widthM, upperH, wallD + 0.04);
            const upperProxy = new THREE.Mesh(
              upperProxyGeo,
              new THREE.MeshBasicMaterial({ visible: false })
            );
            upperProxy.position.set(0, upperY, 0);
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
            const upperPlane = new THREE.Mesh(new THREE.PlaneGeometry(op.widthM, upperH), upperPlaneMat);
            upperPlane.position.set(0, upperY, nLocalVetrata * (wallD / 2 + 0.005));
            upperPlane.renderOrder = 4;
            group.add(upperPlane);

            upperOutlineMat = new THREE.LineBasicMaterial({
              color: vPrimaryHex,
              transparent: true,
              opacity: 0,
            });
            const upperEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, upperH, wallD)),
              upperOutlineMat
            );
            upperEdges.position.set(0, upperY, 0);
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
              new THREE.PlaneGeometry(op.widthM, op.heightM),
              upperDoorColumnMat
            );
            upperDoorColumnPlane.position.set(
              0,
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
          emissiveIntensity: 0.45,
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
          face.compositeGroupId === 'composite_mau_porta' ||
          face.compositeGroupId === 'composite_corr_porta' ||
          face.compositeGroupId === 'composite_corr_est' ||
          face.compositeGroupId === 'composite_corr_ovest' ||
          face.compositeGroupId === 'composite_corr_sud' ||
          face.compositeGroupId === 'composite_mat_est' ||
          face.compositeGroupId === 'composite_rob_est' ||
          face.compositeGroupId === 'composite_bagno_ovest' ||
          face.compositeGroupId === 'composite_ospiti_ovest';
        const faceOffset = isDoorShoulder ? 0.019 : 0.005;
        const midX = (face.x1 + face.x2) / 2 + face.nx * faceOffset;
        const midZ = (face.z1 + face.z2) / 2 + face.nz * faceOffset;
        plane.position.set(midX, face.heightM / 2, midZ);
        plane.rotation.y = yaw;
        plane.layers.enable(1);
        plane.renderOrder = 4;
        plane.userData.selection = { kind: 'face', face } satisfies MappaSelection;
        modelRoot.add(plane);
        clickableTargets.push(plane);

        const hw = len / 2;
        const hh = face.heightM / 2;
        const borderPts = [
          new THREE.Vector3(-hw, -hh, 0.004),
          new THREE.Vector3(hw, -hh, 0.004),
          new THREE.Vector3(hw, hh, 0.004),
          new THREE.Vector3(-hw, hh, 0.004),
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

        faceVisuals.set(face.id, {
          plane,
          planeMat,
          outline,
          outlineMat,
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
        const offX = cg.nx * 0.06;
        const offZ = cg.nz * 0.06;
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
        // Intermediate segment divider ticks (at end of segment 0 and end of segment 1)
        let accum = 0;
        for (let i = 0; i < cg.segments.length - 1; i++) {
          accum += cg.segments[i].lengthM;
          const px = ax + ux * accum;
          const pz = az + uz * accum;
          root.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(px, cg.heightM + 0.14, pz),
                new THREE.Vector3(px, cg.heightM + 0.28, pz),
              ]),
              subTickMat
            )
          );
        }

        modelRoot.add(root);
        compositeVisuals.set(cg.id, {
          root,
          group: cg,
          labelWorldPos: new THREE.Vector3((ax + bx) / 2, cg.heightM + 0.36, (az + bz) / 2),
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
        modelRoot.add(wpMesh);

        // White baseboard along wallpaper base (7.5 cm H x 1 cm D, skip if wall face already confirmed)
        const wpWallFaceConfirmed = cur.faces.some(
          (f) =>
            f.isExact &&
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

      // 7b. Accent Wall Paint Finishes & Ceramic Tiles (Salone, Cucina, Bagno Ospiti)
      const bathTileTex = dark ? cachedBathTileDarkTex : cachedBathTileLightTex;
      const bathTileMat = new THREE.MeshStandardMaterial({
        map: bathTileTex,
        roughness: 0.72,
        metalness: 0.03,
        side: THREE.FrontSide,
      });

      for (const wf of cur.wallFinishes) {
        const bw = Math.max(0, wf.borderWidthM ?? 0);
        const isBathTile = wf.style === 'tiles_bagno_ospiti';
        const baseMat = isBathTile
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
              setPlanarTileUVs(geo, rz1 - zMin, ry1 - wf.yBottom, rw, rh, 1.2);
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
            setPlanarTileUVs(geo, rx1 - wf.x1, ry1 - wf.yBottom, rw, rh, 1.2);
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
          // Square red poppies painting centered on South kitchen wall
          const pSize = 0.46;
          const canvasBg = new THREE.Mesh(
            new THREE.BoxGeometry(pSize, pSize, 0.018),
            new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.78 })
          );
          canvasBg.position.set(midX, 1.66, wallZ);
          canvasBg.castShadow = !isSoftwareGl;
          modelRoot.add(canvasBg);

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
            modelRoot.add(stem);
            const blossom = new THREE.Mesh(
              new THREE.CylinderGeometry(fl.r, fl.r, 0.005, 16),
              petalMat
            );
            blossom.rotation.x = Math.PI / 2;
            blossom.position.set(midX + fl.x, 1.66 + fl.y, wallZ - 0.012);
            modelRoot.add(blossom);
            const core = new THREE.Mesh(
              new THREE.CylinderGeometry(fl.r * 0.28, fl.r * 0.28, 0.006, 12),
              centerMat
            );
            core.rotation.x = Math.PI / 2;
            core.position.set(midX + fl.x, 1.66 + fl.y, wallZ - 0.013);
            modelRoot.add(core);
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
            modelRoot.add(frame);

            const passepartout = new THREE.Mesh(
              new THREE.BoxGeometry(0.006, fr.h - 0.026, fr.w - 0.026),
              sMatBoardMat
            );
            passepartout.position.set(wallX - 0.007, fr.y, gz);
            modelRoot.add(passepartout);

            const inner = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, fr.h - 0.065, fr.w - 0.065),
              fr.artMat
            );
            inner.position.set(wallX - 0.01, fr.y, gz);
            modelRoot.add(inner);
          }

          // Delicate wire heart accent beside frames
          const heartRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.048, 0.003, 6, 18),
            sBlackFrameMat
          );
          heartRing.rotation.y = Math.PI / 2;
          heartRing.position.set(wallX - 0.004, 1.44, zBase + 0.16);
          modelRoot.add(heartRing);
        }

        // Videocitofono + 2 stacked switch plates east of Porta blindata d'ingresso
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

          for (const sy of [1.15, 1.03]) {
            const sw = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.082, 0.01), sPlateMat);
            sw.position.set(vX, sy, vZ);
            modelRoot.add(sw);
          }
        }

        // Framed botanical print on West wall between Vetrata Ovest and Piano/Medallion
        const westSudFace = cur.faces.find((f) => f.id === 'face_salone_ovest_sud');
        if (westSudFace && westSudFace.lengthM >= 0.25) {
          const fWallX = westSudFace.x1 + 0.008;
          const fMidZ = (westSudFace.z1 + westSudFace.z2) / 2;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.38, 0.3), sBlackFrameMat);
          frame.position.set(fWallX, 1.72, fMidZ);
          frame.castShadow = !isSoftwareGl;
          modelRoot.add(frame);
          const matBoard = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.34, 0.26), sMatBoardMat);
          matBoard.position.set(fWallX + 0.007, 1.72, fMidZ);
          modelRoot.add(matBoard);
          const artCenter = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.16, 0.14), sArtTone2);
          artCenter.position.set(fWallX + 0.01, 1.73, fMidZ);
          modelRoot.add(artCenter);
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

        // Flush square recessed ceiling spotlights (faretti) in Salone — part of Arredi (initially hidden)
        spotlightsRoot = new THREE.Group();
        modelRoot.add(spotlightsRoot);
        {
          const saloneNordO = cur.faces.find((f) => f.id === 'face_salone_nord_o');
          const ripNord = cur.faces.find((f) => f.id === 'face_salone_rip_nord');
          if (saloneNordO && ripNord) {
            const ceilY = cur.config.ceilingHeightM - 0.003;
            const farettoTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
            const farettoBulbMat = new THREE.MeshStandardMaterial({
              color: 0xfffbeb,
              emissive: 0xfef3c7,
              emissiveIntensity: 0.75,
            });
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

      // 7c. Terrazza Est Architectural Parapet, Terracotta Pillar & Frosted Blue Glass Balustrade
      {
        const terrRm = cur.rooms.find((r) => r.id === 'terrazza_est');
        if (terrRm && terrRm.floorRects.length >= 2) {
          const innerRect = terrRm.floorRects[0];
          const outerRect = terrRm.floorRects[1];
          const tWestX = innerRect.x1;
          const tCucEastX = outerRect.x1;
          const tEastX = outerRect.x2;
          const tNorthZ = outerRect.z1;
          const tCucNorthZ = innerRect.z2;
          const tSouthZ = outerRect.z2;
          const H = cur.config.ceilingHeightM;

          const terracottaStuccoMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xa87656 : 0xc68e6b,
            roughness: 0.86,
            metalness: 0.02,
          });
          const lightStuccoMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xbab3a8 : 0xebe6dd,
            roughness: 0.84,
            metalness: 0.02,
          });
          const copingStoneMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x9c968d : 0xdad5cc,
            roughness: 0.62,
            metalness: 0.04,
          });
          const skirtingTileMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x8d867d : 0xdcd7cd,
            roughness: 0.72,
          });
          const aluRailMat = new THREE.MeshStandardMaterial({
            color: dark ? 0xcbd5e1 : 0xe2e8f0,
            roughness: 0.32,
            metalness: 0.62,
          });
          const louverFrameMat = new THREE.MeshStandardMaterial({
            color: dark ? 0x334155 : 0x475569,
            roughness: 0.5,
            metalness: 0.25,
          });
          const frostedBlueGlassMat = new THREE.MeshPhysicalMaterial({
            color: dark ? 0x7dd3fc : 0xa5def9,
            emissive: dark ? 0x0ea5e9 : 0xbae6fd,
            emissiveIntensity: 0.12,
            roughness: 0.36,
            metalness: 0.02,
            transmission: isSoftwareGl ? 0 : 0.24,
            transparent: true,
            opacity: 0.84,
            ior: 1.5,
            thickness: 0.02,
          });

          // Threshold sill right outside Vetrata Est Salone
          const vetEst = cur.openings.find((o) => o.id === 'op_vetrata_salone');
          if (vetEst) {
            const sillMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.014, vetEst.widthM),
              copingStoneMat
            );
            sillMesh.position.set(tWestX + 0.035, 0.013, vetEst.cz);
            sillMesh.receiveShadow = true;
            modelRoot.add(sillMesh);
          }

          // North-East Terracotta Structural Pillar (visible through Vetrata Est in both photos)
          const pillarW = Math.min(0.34, Math.max(0.24, (tEastX - tWestX) * 0.22));
          const pillarD = 0.38;
          const pillarMesh = new THREE.Mesh(
            new THREE.BoxGeometry(pillarW, H, pillarD),
            terracottaStuccoMat
          );
          pillarMesh.position.set(tEastX - pillarW / 2, H / 2, tNorthZ + pillarD / 2);
          pillarMesh.castShadow = !isSoftwareGl;
          pillarMesh.receiveShadow = true;
          modelRoot.add(pillarMesh);
          const pillarEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(pillarW, H, pillarD)),
            exactEdgeLineMat
          );
          pillarEdges.position.copy(pillarMesh.position);
          modelRoot.add(pillarEdges);

          // North Terrace Wall + Louvered Utility Niche (seen through right pane looking NE in photo 2)
          const northSpanW = Math.max(0.3, tEastX - pillarW - tWestX);
          const northWallT = 0.22;
          const northWall = new THREE.Mesh(
            new THREE.BoxGeometry(northSpanW, H, northWallT),
            terracottaStuccoMat
          );
          northWall.position.set(tWestX + northSpanW / 2, H / 2, tNorthZ - northWallT / 2);
          northWall.castShadow = !isSoftwareGl;
          northWall.receiveShadow = true;
          modelRoot.add(northWall);

          // White/cream exterior return strip immediately adjacent to Vetrata Est North corner
          const whiteReturnW = Math.min(0.45, northSpanW * 0.35);
          const whiteReturn = new THREE.Mesh(
            new THREE.BoxGeometry(whiteReturnW, H, 0.012),
            lightStuccoMat
          );
          whiteReturn.position.set(tWestX + whiteReturnW / 2, H / 2, tNorthZ + 0.004);
          modelRoot.add(whiteReturn);

          // Dark grey vertical slatted shutter / utility panel beside NE terracotta pillar
          const louverZoneStart = tWestX + whiteReturnW + 0.1;
          const louverZoneEnd = tEastX - pillarW - 0.08;
          if (louverZoneEnd - louverZoneStart > 0.35) {
            const lW = louverZoneEnd - louverZoneStart;
            const lH = Math.min(2.15, H - 0.3);
            const lY = 0.22 + lH / 2;
            const lBack = new THREE.Mesh(
              new THREE.BoxGeometry(lW, lH, 0.025),
              louverFrameMat
            );
            lBack.position.set((louverZoneStart + louverZoneEnd) / 2, lY, tNorthZ + 0.01);
            modelRoot.add(lBack);

            const slatCount = Math.max(6, Math.floor(lW / 0.045));
            const slatStep = lW / slatCount;
            for (let si = 0; si < slatCount; si++) {
              const sx = louverZoneStart + (si + 0.5) * slatStep;
              const slat = new THREE.Mesh(
                new THREE.BoxGeometry(0.014, lH - 0.06, 0.032),
                aluRailMat
              );
              slat.position.set(sx, lY, tNorthZ + 0.018);
              modelRoot.add(slat);
            }
          }

          // Terracotta outer facade cladding on North face of Cucina overlooking Terrazza
          const cucNorthW = Math.max(0.2, tCucEastX - tWestX);
          const cucFacade = new THREE.Mesh(
            new THREE.BoxGeometry(cucNorthW, H, 0.012),
            lightStuccoMat
          );
          cucFacade.position.set(tWestX + cucNorthW / 2, H / 2, tCucNorthZ - 0.004);
          cucFacade.receiveShadow = true;
          modelRoot.add(cucFacade);

          // Low tile skirting (zoccolino 7 cm) along West & Cucina terrace walls
          const zocNorthW = tEastX - tWestX;
          const zocNorth = new THREE.Mesh(
            new THREE.BoxGeometry(zocNorthW, 0.07, 0.014),
            skirtingTileMat
          );
          zocNorth.position.set(tWestX + zocNorthW / 2, 0.012 + 0.035, tNorthZ + 0.007);
          modelRoot.add(zocNorth);

          const zocCucNorth = new THREE.Mesh(
            new THREE.BoxGeometry(cucNorthW, 0.07, 0.014),
            skirtingTileMat
          );
          zocCucNorth.position.set(tWestX + cucNorthW / 2, 0.012 + 0.035, tCucNorthZ - 0.007);
          modelRoot.add(zocCucNorth);

          // Helper to build a balustrade run (low stucco curb + coping + frosted blue glass + handrail & posts)
          const buildParapetRun = (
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
            const curbH = 0.24;
            const curbBaseY = 0.012;
            const curb = new THREE.Mesh(
              new THREE.BoxGeometry(len, curbH, curbT),
              lightStuccoMat
            );
            curb.position.set(0, curbBaseY + curbH / 2, 0);
            curb.castShadow = !isSoftwareGl;
            curb.receiveShadow = true;
            runGroup.add(curb);

            const copingH = 0.03;
            const coping = new THREE.Mesh(
              new THREE.BoxGeometry(len + 0.01, copingH, curbT + 0.025),
              copingStoneMat
            );
            coping.position.set(0, curbBaseY + curbH + copingH / 2, 0);
            coping.receiveShadow = true;
            runGroup.add(coping);

            // Inner tile skirting on curb
            const curbZoc = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.065, 0.012),
              skirtingTileMat
            );
            const innerSideSign =
              Math.abs(dx) >= Math.abs(dz) ? (inwardNz >= 0 ? 1 : -1) : inwardNx >= 0 ? -1 : 1;
            curbZoc.position.set(0, curbBaseY + 0.032, innerSideSign * (curbT / 2 + 0.006));
            runGroup.add(curbZoc);

            const glassBaseY = curbBaseY + curbH + copingH;
            const railY = 1.06;
            const glassH = Math.max(0.2, railY - glassBaseY - 0.035);

            // Bottom & top aluminum rails
            const botChannel = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.028, 0.032),
              aluRailMat
            );
            botChannel.position.set(0, glassBaseY + 0.014, 0);
            runGroup.add(botChannel);

            const topHandrail = new THREE.Mesh(
              new THREE.BoxGeometry(len, 0.034, 0.048),
              aluRailMat
            );
            topHandrail.position.set(0, railY, 0);
            topHandrail.castShadow = !isSoftwareGl;
            runGroup.add(topHandrail);

            // Frosted pale-blue glass panel
            const glassMesh = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, len - 0.04), glassH, 0.016),
              frostedBlueGlassMat
            );
            glassMesh.position.set(0, glassBaseY + 0.028 + glassH / 2, 0);
            runGroup.add(glassMesh);

            // Vertical metallic balustrade posts every ~1.05 m
            const postCount = Math.max(2, Math.round(len / 1.05) + 1);
            const postH = railY - glassBaseY;
            for (let pi = 0; pi < postCount; pi++) {
              const px = -len / 2 + 0.025 + ((len - 0.05) * pi) / (postCount - 1);
              const post = new THREE.Mesh(
                new THREE.BoxGeometry(0.034, postH, 0.038),
                aluRailMat
              );
              post.position.set(px, glassBaseY + postH / 2, 0);
              runGroup.add(post);
            }
          };

          // East perimeter balustrade (from NE terracotta pillar down to SE corner)
          const parapetX = tEastX - 0.06;
          buildParapetRun(
            parapetX,
            tNorthZ + pillarD,
            parapetX,
            tSouthZ - 0.06,
            -1,
            0
          );

          // South-East return balustrade closing terrace to Cucina NE corner
          if (tEastX - tCucEastX > 0.2) {
            buildParapetRun(
              tCucEastX,
              tSouthZ - 0.06,
              parapetX,
              tSouthZ - 0.06,
              0,
              -1
            );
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
      {
        const venetaPrimaryFurn = cur.furniture.find((f) => f.id === 'furn_cuc_veneta');
        for (const furn of cur.furniture) {
          const furnGroup = new THREE.Group();
          furnGroup.position.set(furn.cx, furn.baseY ?? 0, furn.cz);
          furnitureRoot.add(furnGroup);
          const customHighlightMats: THREE.LineBasicMaterial[] = [];
          const customTopGlowMats: THREE.MeshStandardMaterial[] = [];
          let useCustomSelectionParts = false;

        if (furn.kind === 'desk') {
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

          // Wide Sunset Landscape Painting on wall behind Desk (monitors & chair are independent products)
          const deskSetup = new THREE.Group();
          deskSetup.rotation.y = furn.orientation === 'ovest' ? Math.PI / 2 : 0;
          furnGroup.add(deskSetup);

          const sunsetFrameMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 });
          const sunsetSkyMat = new THREE.MeshStandardMaterial({
            color: 0x991b1b,
            emissive: 0x7c2d12,
            emissiveIntensity: 0.25,
          });
          const sunsetSunMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.35,
          });

          const artZ = -furn.depthM / 2 - 0.032;
          const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.022), sunsetFrameMat);
          pFrame.position.set(0, 1.62, artZ);
          deskSetup.add(pFrame);
          const pSky = new THREE.Mesh(new THREE.PlaneGeometry(0.91, 0.51), sunsetSkyMat);
          pSky.position.set(0, 1.62, artZ + 0.012);
          deskSetup.add(pSky);
          const pHorizon = new THREE.Mesh(new THREE.PlaneGeometry(0.91, 0.17), sunsetSunMat);
          pHorizon.position.set(0, 1.56, artZ + 0.013);
          deskSetup.add(pHorizon);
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
        } else if (furn.kind === 'desk_chair') {
          const floorTopY = 0.016;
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

          // 3. Recessed Interior Dark Well + Charcoal Steel Slats Perimeter & Center Spine
          const innerW = W - railThick * 2;
          const innerD = D - hbThick - footThick;
          const innerCenterZ = (hbThick - footThick) / 2;

          const darkWell = new THREE.Mesh(
            new THREE.BoxGeometry(innerW - 0.01, 0.02, innerD - 0.01),
            bedWellDarkMat
          );
          darkWell.position.set(0, floorY + 0.14, innerCenterZ);
          bedSub.add(darkWell);

          const slatFrameY = floorY + 0.255;
          // Center spine + outer perimeter steel bars
          for (const bx of [-innerW / 2 + 0.025, 0, innerW / 2 - 0.025]) {
            const bar = new THREE.Mesh(
              new THREE.BoxGeometry(0.032, 0.03, innerD - 0.02),
              bedSteelMat
            );
            bar.position.set(bx, slatFrameY, innerCenterZ);
            bedSub.add(bar);
          }
          for (const bz of [-innerD / 2 + 0.025, innerD / 2 - 0.025]) {
            const crossBar = new THREE.Mesh(
              new THREE.BoxGeometry(innerW - 0.02, 0.03, 0.032),
              bedSteelMat
            );
            crossBar.position.set(0, slatFrameY, innerCenterZ + bz);
            bedSub.add(crossBar);
          }

          // 4. 28 Wooden Beech Slats via InstancedMesh (14 left bay + 14 right bay)
          const slatRows = 14;
          const bayW = innerW / 2 - 0.055;
          const slatGeo = new THREE.BoxGeometry(bayW, 0.012, 0.058);
          const slatsInst = new THREE.InstancedMesh(slatGeo, bedWoodSlatMat, slatRows * 2);
          const dummy = new THREE.Object3D();
          let idx = 0;
          const zStart = innerCenterZ - innerD / 2 + 0.095;
          const zStep = (innerD - 0.19) / (slatRows - 1);
          for (let r = 0; r < slatRows; r++) {
            const sz = zStart + r * zStep;
            for (const side of [-1, 1]) {
              dummy.position.set(side * (innerW / 4), slatFrameY + 0.018, sz);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              slatsInst.setMatrixAt(idx++, dummy.matrix);
            }
          }
          slatsInst.instanceMatrix.needsUpdate = true;
          slatsInst.computeBoundingSphere();
          bedSub.add(slatsInst);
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

          // Main carcase (excluding 2 cm front doors)
          const bodyH = H - plinthH;
          const doorThick = 0.022;
          const carcase = new THREE.Mesh(
            new THREE.BoxGeometry(W, bodyH, D - doorThick),
            sideboardWhiteMat
          );
          carcase.position.set(0, floorY + plinthH + bodyH / 2, -doorThick / 2);
          carcase.castShadow = !isSoftwareGl;
          carcase.receiveShadow = true;
          furnGroup.add(carcase);

          // Twin full-height handleless push-pull vertical doors with single center vertical reveal line
          const doorW = (W - 0.01) / 2;
          const fullDoorH = bodyH - 0.006;
          const doorFrontZ = D / 2 - doorThick / 2;

          for (const sx of [-1, 1]) {
            const dx = sx * (doorW / 2 + 0.0025);
            const doorMesh = new THREE.Mesh(
              new THREE.BoxGeometry(doorW, fullDoorH, doorThick),
              sideboardWhiteMat
            );
            doorMesh.position.set(dx, floorY + plinthH + 0.003 + fullDoorH / 2, doorFrontZ);
            doorMesh.castShadow = !isSoftwareGl;
            doorMesh.receiveShadow = true;
            furnGroup.add(doorMesh);
          }

          // Single crisp vertical center reveal line
          const vGroove = new THREE.Mesh(
            new THREE.BoxGeometry(0.004, bodyH - 0.006, 0.008),
            sideboardGrooveMat
          );
          vGroove.position.set(0, floorY + plinthH + bodyH / 2, D / 2 - 0.005);
          furnGroup.add(vGroove);

          const sbEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, bodyH, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.68,
            })
          );
          sbEdges.position.set(0, floorY + plinthH + bodyH / 2, 0);
          furnGroup.add(sbEdges);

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

          for (const mxSign of [-1, 1]) {
            const mx = mxSign * (modW / 2 + modGap / 2);

            // Recessed shadow plinth
            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(modW - 0.04, plinthH, D - 0.04),
              sideboardPlinthMat
            );
            plinth.position.set(mx, floorY + plinthH / 2, -0.006);
            furnGroup.add(plinth);

            // Carcase
            const carcase = new THREE.Mesh(
              new THREE.BoxGeometry(modW, bodyH, D - frontThick),
              sideboardWhiteMat
            );
            carcase.position.set(mx, floorY + plinthH + bodyH / 2, -frontThick / 2);
            carcase.castShadow = !isSoftwareGl;
            carcase.receiveShadow = true;
            furnGroup.add(carcase);

            // Clean handleless push-pull drawer front
            const drawerFront = new THREE.Mesh(
              new THREE.BoxGeometry(modW - 0.004, bodyH - 0.004, frontThick),
              sideboardWhiteMat
            );
            drawerFront.position.set(mx, floorY + plinthH + bodyH / 2, D / 2 - frontThick / 2);
            drawerFront.castShadow = !isSoftwareGl;
            drawerFront.receiveShadow = true;
            furnGroup.add(drawerFront);

            // Crisp module outline
            const modEdges = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(modW, bodyH, D)),
              new THREE.LineBasicMaterial({
                color: dark ? 0x71717a : 0x94a3b8,
                transparent: true,
                opacity: 0.7,
              })
            );
            modEdges.position.set(mx, floorY + plinthH + bodyH / 2, 0);
            furnGroup.add(modEdges);
          }

          // Lowboard Tabletop Decor: Burgundy Table Lamp (left of TV) + White Security Camera (right of TV)
          const lbTopY = furn.heightM;
          const lampRedMat = new THREE.MeshStandardMaterial({
            color: 0x5c0f1e,
            roughness: 0.28,
            metalness: 0.06,
          });
          const lampShadeMat = new THREE.MeshStandardMaterial({
            color: 0x631122,
            roughness: 0.85,
          });
          const lampX = -W / 2 + 0.19;
          const lampBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.065, 0.078, 0.24, 16),
            lampRedMat
          );
          lampBase.position.set(lampX, lbTopY + 0.12, -0.02);
          lampBase.castShadow = !isSoftwareGl;
          furnGroup.add(lampBase);

          const lampShade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.24, 20),
            lampShadeMat
          );
          lampShade.position.set(lampX, lbTopY + 0.36, -0.02);
          lampShade.castShadow = !isSoftwareGl;
          furnGroup.add(lampShade);

          // Small red ceramic coral/heart accent beside lamp
          const redAccent = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), lampRedMat);
          redAccent.position.set(lampX + 0.16, lbTopY + 0.045, 0.08);
          furnGroup.add(redAccent);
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

          const upperDoorH = unitH - panelT - (midShelfY + panelT / 2);
          const upperDoorW = (innerW - 0.006) / 2;
          for (const sx of [-1, 1]) {
            const uDoor = new THREE.Mesh(
              new THREE.BoxGeometry(upperDoorW, upperDoorH - 0.004, 0.022),
              sideboardWhiteMat
            );
            uDoor.position.set(
              sx * (upperDoorW / 2 + 0.002),
              midShelfY + panelT / 2 + upperDoorH / 2,
              unitD / 2 - 0.011
            );
            uDoor.castShadow = !isSoftwareGl;
            furnGroup.add(uDoor);
          }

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
          // Compact Indoor Smart Wi-Fi Security Camera (+Z local points forward; ovest rotates -PI/2 so +Z faces -X West)
          const camSub = new THREE.Group();
          camSub.rotation.y = furn.orientation === 'ovest' ? -Math.PI / 2 : 0;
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
        } else if (furn.kind === 'tv') {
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
        } else if (furn.kind === 'kitchen_run') {
          // Veneta Cucine East run (H = 89.5 cm): white matte bases/cestoni, anthracite Gola & plinth, white marble top & backsplashes, dark walnut peninsula, induction + Pensile Cappa, twin-shade window + taupe sink, and matte white Pensile Sud
          const kitchenSub = new THREE.Group();
          kitchenSub.rotation.y = furn.orientation === 'est' ? -Math.PI / 2 : 0;
          furnGroup.add(kitchenSub);

          const W = furn.widthM; // e.g. 3.40 m (North -W/2 -> South +W/2)
          const D = furn.depthM; // 0.62 m (East back -D/2 -> West front +D/2)
          const H = furn.heightM; // 0.895 m exact
          const floorY = 0.016;
          const topThick = 0.022;
          const golaH = 0.03;
          const plinthH = 0.095;
          const doorH = Math.max(0.4, H - floorY - topThick - golaH - plinthH);

          const registerKitchenHit = (mesh: THREE.Object3D) => {
            mesh.layers.enable(1);
            mesh.userData.selection = {
              kind: 'furniture',
              furniture: furn,
            } satisfies MappaSelection;
            clickableTargets.push(mesh);
          };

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
          const kShadeFabricMat = new THREE.MeshStandardMaterial({
            color: 0xfdfcf9,
            roughness: 0.9,
            metalness: 0.0,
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

          // Recessed anthracite toe-kick plinth
          const plinthMesh = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.02, plinthH, D - 0.05),
            kGolaMat
          );
          plinthMesh.position.set(0, floorY + plinthH / 2, -0.02);
          kitchenSub.add(plinthMesh);

          // Matte white carcase + recessed dark Gola groove strip
          const bodyMesh = new THREE.Mesh(
            new THREE.BoxGeometry(W, doorH, D - 0.022),
            kWhiteMat
          );
          bodyMesh.position.set(0, floorY + plinthH + doorH / 2, -0.011);
          bodyMesh.castShadow = !isSoftwareGl;
          bodyMesh.receiveShadow = true;
          kitchenSub.add(bodyMesh);
          registerKitchenHit(bodyMesh);

          const golaMesh = new THREE.Mesh(
            new THREE.BoxGeometry(W, golaH, D - 0.018),
            kGolaMat
          );
          golaMesh.position.set(0, H - topThick - golaH / 2, -0.009);
          kitchenSub.add(golaMesh);

          // Authentic modular base fronts (peninsula corner, 2-drawer cooktop, dishwasher door, 2-drawer sink, end 2-drawer)
          const modSpecs: Array<{ frac: number; drawers: boolean }> = [
            { frac: 0.18, drawers: false },
            { frac: 0.24, drawers: true },
            { frac: 0.16, drawers: false },
            { frac: 0.23, drawers: true },
            { frac: 0.19, drawers: true },
          ];
          const modGap = 0.005;
          const usableW = W - modGap * (modSpecs.length - 1);
          let cursorX = -W / 2;
          for (const spec of modSpecs) {
            const mw = usableW * spec.frac;
            const mx = cursorX + mw / 2;
            cursorX += mw + modGap;
            if (spec.drawers) {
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
              registerKitchenHit(topDrawer);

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
              registerKitchenHit(botDrawer);
            } else {
              const doorFront = new THREE.Mesh(
                new THREE.BoxGeometry(mw, doorH - 0.004, 0.02),
                kWhiteMat
              );
              doorFront.position.set(mx, floorY + plinthH + doorH / 2, D / 2 - 0.01);
              doorFront.castShadow = !isSoftwareGl;
              doorFront.receiveShadow = true;
              kitchenSub.add(doorFront);
              registerKitchenHit(doorFront);
            }
          }

          // White marble / quartz countertop finishing at exact 89.5 cm (H)
          const counterTop = new THREE.Mesh(new THREE.BoxGeometry(W, topThick, D), kMarbleMat);
          counterTop.position.set(0, H - topThick / 2, 0);
          counterTop.castShadow = !isSoftwareGl;
          counterTop.receiveShadow = true;
          kitchenSub.add(counterTop);
          registerKitchenHit(counterTop);

          // Open-frame Dark Walnut Peninsula on North-West Kitchen entrance + Silver Sled Leg + 2 Burgundy Stools + 2 Hanging Pendant Lights
          const penWidthX = 0.66;
          const penProtrude = 0.96;
          const penTotalZ = D + penProtrude;
          const penHeight = H - 0.02;
          const penTopT = 0.036;
          const penCenterX = -W / 2 + penWidthX / 2;
          const penCenterZ = -D / 2 + penTotalZ / 2;
          const penOuterEdgeZ = D / 2 + penProtrude;

          // Subtle matte white support gable bridging from base units toward the peninsula
          const penInnerSupport = new THREE.Mesh(
            new THREE.BoxGeometry(penWidthX - 0.08, penHeight - floorY - penTopT, 0.22),
            kWhiteMat
          );
          penInnerSupport.position.set(
            penCenterX,
            floorY + (penHeight - floorY - penTopT) / 2,
            D / 2 + 0.05
          );
          kitchenSub.add(penInnerSupport);
          registerKitchenHit(penInnerSupport);

          // Dark walnut dining/snack peninsula slab
          const penSlab = new THREE.Mesh(
            new THREE.BoxGeometry(penWidthX, penTopT, penTotalZ),
            kWalnutMat
          );
          penSlab.position.set(penCenterX, penHeight - penTopT / 2, penCenterZ);
          penSlab.castShadow = !isSoftwareGl;
          penSlab.receiveShadow = true;
          kitchenSub.add(penSlab);
          registerKitchenHit(penSlab);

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
            registerKitchenHit(vLeg);
          }
          const sledTopBar = new THREE.Mesh(
            new THREE.BoxGeometry(sledSpread + 0.034, 0.032, 0.044),
            kSteelMat
          );
          sledTopBar.position.set(penCenterX, penHeight - penTopT - 0.016, sledZ);
          kitchenSub.add(sledTopBar);
          const sledBotBar = new THREE.Mesh(
            new THREE.BoxGeometry(sledSpread + 0.034, 0.022, 0.044),
            kSteelMat
          );
          sledBotBar.position.set(penCenterX, floorY + 0.011, sledZ);
          kitchenSub.add(sledBotBar);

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
            color: 0xfffbeb,
            emissive: 0xffd27d,
            emissiveIntensity: 0.95,
          });
          const pendY = 1.56;
          for (const pz of [D / 2 + 0.18, D / 2 + 0.74]) {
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

          // Hob + White Marble Alzatina + White Matte Pensile Cappa directly South of Paretina attrezzata
          const hoodStartRel = 0.725;
          const hoodW = Math.min(0.88, Math.max(0.75, W * 0.25));
          const hoodCenterX = -W / 2 + hoodStartRel + hoodW / 2;
          const alzatinaH = 0.54;
          const alzatina = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW, alzatinaH, 0.016),
            kMarbleMat
          );
          alzatina.position.set(hoodCenterX, H + alzatinaH / 2, -D / 2 + 0.008);
          kitchenSub.add(alzatina);
          registerKitchenHit(alzatina);

          // Low white marble backsplash continuing south behind sink & right counter (matching photos)
          const lowSplashStart = -W / 2 + hoodStartRel + hoodW;
          const lowSplashW = Math.max(0.2, W / 2 - lowSplashStart);
          const lowSplashH = 0.15;
          const lowSplash = new THREE.Mesh(
            new THREE.BoxGeometry(lowSplashW, lowSplashH, 0.016),
            kMarbleMat
          );
          lowSplash.position.set(
            lowSplashStart + lowSplashW / 2,
            H + lowSplashH / 2,
            -D / 2 + 0.008
          );
          kitchenSub.add(lowSplash);
          registerKitchenHit(lowSplash);

          // Wall outlet plate on marble alzatina
          const outlet = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.072, 0.008),
            kSocketMat
          );
          outlet.position.set(hoodCenterX + hoodW * 0.28, H + 0.42, -D / 2 + 0.018);
          kitchenSub.add(outlet);

          // Matte white Veneta Cucine Pensile Cappa above induction hob (top flush at ~2.155 m with Paretina)
          const hoodH = 0.72;
          const hoodD = 0.34;
          const hoodY = H + alzatinaH + hoodH / 2;
          const hoodBody = new THREE.Mesh(
            new THREE.BoxGeometry(hoodW, hoodH, hoodD),
            kWhiteMat
          );
          hoodBody.position.set(hoodCenterX, hoodY, -D / 2 + hoodD / 2);
          hoodBody.castShadow = !isSoftwareGl;
          hoodBody.receiveShadow = true;
          kitchenSub.add(hoodBody);
          registerKitchenHit(hoodBody);

          const hoodEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(hoodW, hoodH, hoodD)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.6,
            })
          );
          hoodEdges.position.copy(hoodBody.position);
          kitchenSub.add(hoodEdges);

          // South Pensile + Window + Sink & Mixer Tap
          const rightPensileW = Math.min(0.72, Math.max(0.55, W * 0.2));
          const southGap = 0.03;
          const winGap = 0.04;
          const winStartRel = hoodStartRel + hoodW + winGap;
          const winEndRel = W - southGap - rightPensileW - winGap;
          const winW = Math.max(0.86, winEndRel - winStartRel);
          const winCenterX = -W / 2 + winStartRel + winW / 2;
          const winH = 1.06;
          const winY = H + 0.16 + winH / 2;
          const winDepth = 0.06;
          const winZ = -D / 2 + 0.015;

          // Second matte white Veneta Cucine Pensile Sud (2 doors, right of window)
          const rpH = 0.64;
          const rpD = 0.34;
          const rpTopY = H + alzatinaH + hoodH; // 2.155 m aligned with Pensile Cappa & columns
          const rpCenterX = W / 2 - southGap - rightPensileW / 2;
          const rpBody = new THREE.Mesh(
            new THREE.BoxGeometry(rightPensileW, rpH, rpD),
            kWhiteMat
          );
          rpBody.position.set(rpCenterX, rpTopY - rpH / 2, -D / 2 + rpD / 2);
          rpBody.castShadow = !isSoftwareGl;
          rpBody.receiveShadow = true;
          kitchenSub.add(rpBody);
          registerKitchenHit(rpBody);

          const rpSeam = new THREE.Mesh(
            new THREE.BoxGeometry(0.004, rpH - 0.004, 0.006),
            kGolaMat
          );
          rpSeam.position.set(rpCenterX, rpTopY - rpH / 2, -D / 2 + rpD + 0.001);
          kitchenSub.add(rpSeam);

          const rpEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(rightPensileW, rpH, rpD)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x94a3b8,
              transparent: true,
              opacity: 0.6,
            })
          );
          rpEdges.position.copy(rpBody.position);
          kitchenSub.add(rpEdges);

          // Countertop mini-oven (fornetto) under Pensile Sud near South corner (matching photos)
          const miniOven = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.24, 0.3),
            kGlassBlackMat
          );
          miniOven.position.set(W / 2 - 0.26, H + 0.12, -D / 2 + 0.18);
          miniOven.castShadow = !isSoftwareGl;
          kitchenSub.add(miniOven);
          const miniOvenHandle = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.012, 0.016),
            kSteelMat
          );
          miniOvenHandle.position.set(W / 2 - 0.26, H + 0.19, -D / 2 + 0.335);
          kitchenSub.add(miniOvenHandle);

          // Beige/marroncino window outer & center mullion frames
          const winOuterFrame = 0.055;
          const topBar = new THREE.Mesh(
            new THREE.BoxGeometry(winW, winOuterFrame, winDepth),
            kBeigeFrameMat
          );
          topBar.position.set(winCenterX, winY + winH / 2 - winOuterFrame / 2, winZ);
          kitchenSub.add(topBar);
          const botBar = new THREE.Mesh(
            new THREE.BoxGeometry(winW, winOuterFrame, winDepth),
            kBeigeFrameMat
          );
          botBar.position.set(winCenterX, winY - winH / 2 + winOuterFrame / 2, winZ);
          kitchenSub.add(botBar);
          for (const vx of [
            winCenterX - winW / 2 + winOuterFrame / 2,
            winCenterX,
            winCenterX + winW / 2 - winOuterFrame / 2,
          ]) {
            const vBar = new THREE.Mesh(
              new THREE.BoxGeometry(winOuterFrame, winH, winDepth),
              kBeigeFrameMat
            );
            vBar.position.set(vx, winY, winZ);
            kitchenSub.add(vBar);
          }

          // Glass + Two crisp white Roman fabric shades
          const winGlass = new THREE.Mesh(
            new THREE.BoxGeometry(winW - 0.06, winH - 0.06, 0.01),
            glassPaneMat
          );
          winGlass.position.set(winCenterX, winY, winZ - 0.008);
          kitchenSub.add(winGlass);

          const shadePaneW = winW / 2 - 0.095;
          const shadeH = winH * 0.64;
          for (const sx of [winCenterX - winW / 4, winCenterX + winW / 4]) {
            const shade = new THREE.Mesh(
              new THREE.BoxGeometry(shadePaneW, shadeH, 0.014),
              kShadeFabricMat
            );
            shade.position.set(sx, winY + winH / 2 - 0.06 - shadeH / 2, winZ + 0.016);
            kitchenSub.add(shade);
          }

          // Taupe single sink bowl + dark slotted drainer mat + tall brushed steel L-tap under the window
          const sinkX = winCenterX - 0.02;
          const sinkBowl = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.014, 0.44),
            kSinkTaupeMat
          );
          sinkBowl.position.set(sinkX - 0.14, H + 0.002, 0.01);
          kitchenSub.add(sinkBowl);
          registerKitchenHit(sinkBowl);

          const sinkDrainer = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.006, 0.44),
            kGolaMat
          );
          sinkDrainer.position.set(sinkX + 0.25, H + 0.002, 0.01);
          kitchenSub.add(sinkDrainer);
          registerKitchenHit(sinkDrainer);

          const tapPost = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.022, 0.28, 12),
            kSteelMat
          );
          tapPost.position.set(sinkX - 0.14, H + 0.14, -D / 2 + 0.12);
          kitchenSub.add(tapPost);
          const tapSpout = new THREE.Mesh(
            new THREE.CylinderGeometry(0.011, 0.011, 0.18, 10),
            kSteelMat
          );
          tapSpout.rotation.x = Math.PI / 2;
          tapSpout.position.set(sinkX - 0.14, H + 0.26, -D / 2 + 0.19);
          kitchenSub.add(tapSpout);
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
          // 2 Burgundy/Red Velvet Barstools tucked under South side of kitchen peninsula (1 shared product)
          const floorY = 0.016;
          const stoolSeatY = 0.64;
          const stoolVelvetMat = new THREE.MeshStandardMaterial({
            color: 0x881337,
            roughness: 0.82,
            metalness: 0.04,
          });
          const stoolLegMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.36,
            metalness: 0.65,
          });
          useCustomSelectionParts = true;

          for (const sx of [0.215, -0.215]) {
            const seat = new THREE.Mesh(
              new THREE.BoxGeometry(0.36, 0.065, 0.36),
              stoolVelvetMat
            );
            seat.position.set(sx, stoolSeatY, 0);
            seat.castShadow = !isSoftwareGl;
            furnGroup.add(seat);

            const backRest = new THREE.Mesh(
              new THREE.BoxGeometry(0.34, 0.22, 0.055),
              stoolVelvetMat
            );
            backRest.position.set(sx, stoolSeatY + 0.125, 0.155);
            backRest.castShadow = !isSoftwareGl;
            furnGroup.add(backRest);

            for (const lx of [-0.14, 0.14]) {
              for (const lz of [-0.14, 0.14]) {
                const sLeg = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.011, 0.009, stoolSeatY - floorY - 0.03, 8),
                  stoolLegMat
                );
                sLeg.position.set(
                  sx + lx,
                  floorY + (stoolSeatY - floorY - 0.03) / 2,
                  lz
                );
                furnGroup.add(sLeg);
              }
            }
            const footRest = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, 0.014, 0.28),
              stoolLegMat
            );
            footRest.position.set(sx, floorY + 0.22, 0);
            furnGroup.add(footRest);

            // Hit proxies kept below peninsula top slab overhang so peninsula remains directly clickable
            const seatProxy = new THREE.Mesh(
              new THREE.BoxGeometry(0.38, 0.81, 0.38),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            seatProxy.position.set(sx, 0.42, 0);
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
            backProxy.position.set(sx, stoolSeatY + 0.125, 0.155);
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
            stoolHl.position.set(sx, 0.45, 0);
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
            stoolGlow.position.set(sx, stoolSeatY + 0.036, 0);
            stoolGlow.renderOrder = 4;
            furnGroup.add(stoolGlow);
            customTopGlowMats.push(stoolGlowMat);
          }
        } else if (furn.kind === 'kitchen_microwave') {
          // Built-in Microwave above Oven in central West kitchen column (baseY = 1.331, H = 0.38)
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

          const microFrame = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.02, microH, 0.024),
            colSteelMat
          );
          microFrame.position.set(0, microH / 2, D / 2 - 0.008);
          colSub.add(microFrame);

          const microGlass = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.11, microH - 0.05, 0.026),
            colGlassMat
          );
          microGlass.position.set(-0.025, microH / 2, D / 2 - 0.004);
          colSub.add(microGlass);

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

          const W = furn.widthM; // 0.60 m
          const D = furn.depthM; // 0.60 m
          const baseOffY = furn.kind === 'kitchen_oven' ? furn.baseY ?? 0.729 : 0;
          const H = furn.kind === 'kitchen_oven' ? 2.155 : furn.heightM;
          const floorY = 0.016;
          const plinthH = 0.095;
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

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.12, D + 0.14),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002 - baseOffY, 0.02);
          colSub.add(shadowPlane);

          // Recessed anthracite toe-kick plinth
          const colPlinth = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.008, plinthH, D - 0.05),
            colGolaMat
          );
          colPlinth.position.set(0, floorY + plinthH / 2 - baseOffY, -0.02);
          colSub.add(colPlinth);

          // Main carcase body
          const colBody = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.004, colDoorH, D - 0.022),
            colWhiteMat
          );
          colBody.position.set(0, floorY + plinthH + colDoorH / 2 - baseOffY, -0.011);
          colBody.castShadow = !isSoftwareGl;
          colBody.receiveShadow = true;
          colSub.add(colBody);

          if (furn.kind === 'kitchen_oven') {
            // Built-in Oven in column (lower/upper matte white doors belong visually to column / Veneta Cucine; Oven own hitbox strictly covers 0 .. 0.595)
            const lowerDoorH = 0.61;
            const lowerDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, lowerDoorH, 0.022),
              colWhiteMat
            );
            lowerDoor.position.set(0, floorY + plinthH + lowerDoorH / 2 - baseOffY, D / 2 - 0.011);
            lowerDoor.castShadow = !isSoftwareGl;
            colSub.add(lowerDoor);

            const revealY = floorY + plinthH + lowerDoorH;
            const ovenBottomY = revealY + 0.008;
            const ovenH = furn.heightM;
            const ovenGlass = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.02, ovenH - 0.11, 0.026),
              colGlassMat
            );
            ovenGlass.position.set(0, ovenBottomY + (ovenH - 0.11) / 2 - baseOffY, D / 2 - 0.006);
            colSub.add(ovenGlass);

            const ovenSteelBar = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.02, 0.105, 0.026),
              colSteelMat
            );
            ovenSteelBar.position.set(0, ovenBottomY + ovenH - 0.0525 - baseOffY, D / 2 - 0.006);
            colSub.add(ovenSteelBar);

            const ovenHandle = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.09, 0.014, 0.026),
              colSteelMat
            );
            ovenHandle.position.set(0, ovenBottomY + ovenH - 0.13 - baseOffY, D / 2 + 0.016);
            colSub.add(ovenHandle);

            const microBottomY = ovenBottomY + ovenH + 0.012;
            const microH = 0.38;
            const upperDoorBottomY = microBottomY + microH + 0.008;
            const upperDoorH = Math.max(0.25, H - upperDoorBottomY);
            const upperDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, upperDoorH, 0.022),
              colWhiteMat
            );
            upperDoor.position.set(0, upperDoorBottomY + upperDoorH / 2 - baseOffY, D / 2 - 0.011);
            upperDoor.castShadow = !isSoftwareGl;
            colSub.add(upperDoor);

            if (venetaPrimaryFurn) {
              for (const colPart of [lowerDoor, upperDoor]) {
                colPart.layers.enable(1);
                colPart.userData.selection = {
                  kind: 'furniture',
                  furniture: venetaPrimaryFurn,
                } satisfies MappaSelection;
                clickableTargets.push(colPart);
              }
            }

            useCustomSelectionParts = true;
            const ovenProxyGeo = new THREE.BoxGeometry(W + 0.015, ovenH + 0.01, D + 0.03);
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
              new THREE.PlaneGeometry(W - 0.02, D - 0.02),
              ovenGlowMat
            );
            ovenGlow.rotation.x = -Math.PI / 2;
            ovenGlow.position.set(0, ovenBottomY + ovenH - baseOffY + 0.006, 0);
            ovenGlow.renderOrder = 4;
            colSub.add(ovenGlow);
            customTopGlowMats.push(ovenGlowMat);
          } else {
            // Fridge or Pantry 2 flush matte white doors with crisp horizontal reveal
            const lowerFrac = 0.42;
            const gapH = 0.008;
            const lowerDoorH = (colDoorH - gapH) * lowerFrac;
            const upperDoorH = colDoorH - gapH - lowerDoorH;

            const lowerDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, lowerDoorH, 0.022),
              colWhiteMat
            );
            lowerDoor.position.set(0, floorY + plinthH + lowerDoorH / 2, D / 2 - 0.011);
            lowerDoor.castShadow = !isSoftwareGl;
            colSub.add(lowerDoor);

            const midReveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, gapH, 0.014),
              colGolaMat
            );
            midReveal.position.set(0, floorY + plinthH + lowerDoorH + gapH / 2, D / 2 - 0.014);
            colSub.add(midReveal);

            const upperDoor = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, upperDoorH, 0.022),
              colWhiteMat
            );
            upperDoor.position.set(
              0,
              floorY + plinthH + lowerDoorH + gapH + upperDoorH / 2,
              D / 2 - 0.011
            );
            upperDoor.castShadow = !isSoftwareGl;
            colSub.add(upperDoor);

            // Potted plant directly North (+X local at +PI/2 rotation) of northernmost column (Dispensa) matching Photo 1
            if (furn.kind === 'kitchen_pantry') {
              const plantPot = new THREE.Mesh(
                new THREE.CylinderGeometry(0.11, 0.085, 0.28, 14),
                new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.72 })
              );
              plantPot.position.set(W / 2 + 0.22, floorY + 0.14, -D / 2 + 0.2);
              plantPot.castShadow = !isSoftwareGl;
              colSub.add(plantPot);

              const foliageMat = new THREE.MeshStandardMaterial({
                color: 0x166534,
                roughness: 0.76,
              });
              const leavesOffsets = [
                { x: 0, y: 0.44, z: 0, r: 0.15 },
                { x: -0.07, y: 0.62, z: 0.04, r: 0.14 },
                { x: 0.08, y: 0.58, z: -0.03, r: 0.13 },
                { x: 0.01, y: 0.76, z: 0.01, r: 0.12 },
              ];
              for (const lf of leavesOffsets) {
                const tuft = new THREE.Mesh(new THREE.SphereGeometry(lf.r, 10, 8), foliageMat);
                tuft.position.set(W / 2 + 0.22 + lf.x, floorY + lf.y, -D / 2 + 0.2 + lf.z);
                tuft.castShadow = !isSoftwareGl;
                colSub.add(tuft);
              }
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
          colEdges.position.set(0, floorY + (H - floorY) / 2, 0);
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

          const carcase = new THREE.Mesh(
            new THREE.BoxGeometry(W, doorH, D - 0.024),
            wBodyMat
          );
          carcase.position.set(0, floorY + plinthH + doorH / 2, -0.012);
          carcase.castShadow = !isSoftwareGl;
          carcase.receiveShadow = true;
          wSub.add(carcase);

          // 7 doors (East -> West = -W/2 -> +W/2) with vertical full-height handle channels after doors 1, 2, 4, 6
          const handleThick = 0.022;
          const seamGap = 0.004;
          const doorWeights = [0.132, 0.145, 0.148, 0.148, 0.148, 0.148, 0.131];
          const handleAfterIndices = new Set([0, 1, 3, 5]);
          const seamAfterIndices = new Set([2, 4]);
          const totalHandlesW = handleAfterIndices.size * handleThick;
          const totalSeamsW = seamAfterIndices.size * seamGap;
          const availDoorsW = W - totalHandlesW - totalSeamsW;

          let cxCursor = -W / 2;
          for (let di = 0; di < doorWeights.length; di++) {
            const dw = availDoorsW * doorWeights[di];
            const dMesh = new THREE.Mesh(
              new THREE.BoxGeometry(dw, doorH - 0.004, 0.022),
              wBodyMat
            );
            dMesh.position.set(cxCursor + dw / 2, floorY + plinthH + doorH / 2, D / 2 - 0.011);
            dMesh.castShadow = !isSoftwareGl;
            dMesh.receiveShadow = true;
            wSub.add(dMesh);
            cxCursor += dw;

            if (handleAfterIndices.has(di)) {
              const handleStrip = new THREE.Mesh(
                new THREE.BoxGeometry(handleThick, doorH - 0.004, 0.026),
                wProfileMat
              );
              handleStrip.position.set(
                cxCursor + handleThick / 2,
                floorY + plinthH + doorH / 2,
                D / 2 - 0.005
              );
              wSub.add(handleStrip);
              cxCursor += handleThick;
            } else if (seamAfterIndices.has(di)) {
              const seamLine = new THREE.Mesh(
                new THREE.BoxGeometry(seamGap, doorH - 0.004, 0.014),
                wSeamMat
              );
              seamLine.position.set(
                cxCursor + seamGap / 2,
                floorY + plinthH + doorH / 2,
                D / 2 - 0.014
              );
              wSub.add(seamLine);
              cxCursor += seamGap;
            }
          }

          const wEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H - floorY, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          wEdges.position.set(0, floorY + (H - floorY) / 2, 0);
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

          // 3 full-width horizontal drawers with crisp finger-pull shadow reveals
          const drawerGap = 0.008;
          const drawerH = (bodyH - drawerGap * 3) / 3;
          for (let di = 0; di < 3; di++) {
            const dy = floorY + plinthH + drawerH / 2 + di * (drawerH + drawerGap);
            const drawerFront = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.004, drawerH, 0.022),
              dBodyMat
            );
            drawerFront.position.set(0, dy, D / 2 - 0.011);
            drawerFront.castShadow = !isSoftwareGl;
            drawerFront.receiveShadow = true;
            dSub.add(drawerFront);

            const reveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.01, drawerGap, 0.018),
              dGapMat
            );
            reveal.position.set(0, dy + drawerH / 2 + drawerGap / 2, D / 2 - 0.014);
            dSub.add(reveal);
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
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H - floorY, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          dEdges.position.set(0, floorY + (H - floorY) / 2, 0);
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
          // Brass & Clear Glass-Tube Chandelier suspended from ceiling centered over the dining table (local y=0 starts at furn.baseY=1.88)
          const totalDrop = furn.heightM;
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
            color: 0xfffbeb,
            emissive: 0xfef08a,
            emissiveIntensity: 0.95,
          });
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
          const armW = 0.24;
          const armH = 0.62;
          const backThick = 0.26;
          const backH = 0.92;
          const wingD = 0.98;

          // South horizontal run (facing North -Z): spans full width W along South (+Z) edge
          const southZ = D / 2 - wingD / 2;
          const southBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - armW, baseH, wingD),
            sofaMat
          );
          southBase.position.set(-armW / 2, baseY, southZ);
          southBase.castShadow = !isSoftwareGl;
          southBase.receiveShadow = true;
          furnGroup.add(southBase);

          // East armrest at +X end of South run
          const eastArm = new THREE.Mesh(new THREE.BoxGeometry(armW, armH, wingD), sofaMat);
          eastArm.position.set(W / 2 - armW / 2, floorY + 0.04 + armH / 2, southZ);
          eastArm.castShadow = !isSoftwareGl;
          eastArm.receiveShadow = true;
          furnGroup.add(eastArm);

          // 3 seat cushions + 3 sculpted backrest cushions along South run
          const usableSouthW = W - armW - backThick;
          const cushCount = 3;
          const cushW = (usableSouthW - 0.02) / cushCount;
          for (let ci = 0; ci < cushCount; ci++) {
            const cx = -W / 2 + backThick + cushW / 2 + ci * (cushW + 0.008);
            const seatCush = new THREE.Mesh(
              new THREE.BoxGeometry(cushW - 0.008, seatCushH, wingD - backThick - 0.02),
              sofaMat
            );
            seatCush.position.set(cx, seatTopY - seatCushH / 2, southZ - backThick / 2);
            seatCush.castShadow = !isSoftwareGl;
            seatCush.receiveShadow = true;
            furnGroup.add(seatCush);

            const backCush = new THREE.Mesh(
              new THREE.BoxGeometry(cushW - 0.012, 0.5, 0.2),
              sofaMat
            );
            backCush.position.set(cx, seatTopY + 0.23, D / 2 - backThick - 0.02);
            backCush.rotation.x = 0.12;
            furnGroup.add(backCush);
          }

          // Continuous South backrest frame + 3 segmented quilted headrest pillows (visible from behind looking North)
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
          rearSeam.position.set(-W / 2 + wingD, floorY + (backH - 0.14) / 2 + 0.02, D / 2 - 0.002);
          furnGroup.add(rearSeam);

          // West wing (facing East +X along Vetrata Ovest) running North (-Z) from corner to ottoman
          const westRunD = D - wingD;
          const westZ = -D / 2 + westRunD / 2;
          const westX = -W / 2 + wingD / 2;

          const westBase = new THREE.Mesh(new THREE.BoxGeometry(wingD, baseH, westRunD), sofaMat);
          westBase.position.set(westX, baseY, westZ);
          westBase.castShadow = !isSoftwareGl;
          westBase.receiveShadow = true;
          furnGroup.add(westBase);

          // Backless square ottoman end at the North tip (-Z) + folded cream throw
          const ottoLen = 0.62;
          const seatWestD = westRunD - ottoLen;
          const westSeatCush = new THREE.Mesh(
            new THREE.BoxGeometry(wingD - backThick - 0.02, seatCushH, seatWestD - 0.015),
            sofaMat
          );
          westSeatCush.position.set(
            westX + backThick / 2,
            seatTopY - seatCushH / 2,
            -D / 2 + ottoLen + seatWestD / 2
          );
          westSeatCush.castShadow = !isSoftwareGl;
          furnGroup.add(westSeatCush);

          const westBackFrame = new THREE.Mesh(
            new THREE.BoxGeometry(backThick, backH - 0.04, D - ottoLen),
            sofaMat
          );
          westBackFrame.position.set(
            -W / 2 + backThick / 2,
            floorY + 0.04 + (backH - 0.04) / 2,
            ottoLen / 2
          );
          westBackFrame.castShadow = !isSoftwareGl;
          furnGroup.add(westBackFrame);

          const westBackCushLen = Math.max(0.24, seatWestD + 0.08);
          const westBackCush = new THREE.Mesh(
            new THREE.BoxGeometry(0.2, 0.5, westBackCushLen),
            sofaMat
          );
          westBackCush.position.set(
            -W / 2 + backThick + 0.04,
            seatTopY + 0.23,
            -D / 2 + ottoLen + westBackCushLen / 2
          );
          westBackCush.rotation.z = -0.12;
          furnGroup.add(westBackCush);

          // North Ottoman block + seam + folded beige knit throw
          const ottoCush = new THREE.Mesh(
            new THREE.BoxGeometry(wingD - 0.02, seatCushH, ottoLen - 0.02),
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
          pEast1.position.set(W / 2 - armW - 0.1, seatTopY + 0.15, southZ + 0.06);
          pEast1.rotation.z = 0.28;
          furnGroup.add(pEast1);

          const pEast2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.24), crimsonMat);
          pEast2.position.set(W / 2 - armW - 0.16, seatTopY + 0.1, southZ - 0.04);
          pEast2.rotation.z = 0.38;
          furnGroup.add(pEast2);

          const pCorner1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.09), crimsonMat);
          pCorner1.position.set(-W / 2 + backThick + 0.34, seatTopY + 0.16, southZ + 0.08);
          pCorner1.rotation.set(0.24, 0.2, 0);
          furnGroup.add(pCorner1);

          const pCorner2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.34), crimsonMat);
          pCorner2.position.set(-W / 2 + backThick + 0.14, seatTopY + 0.16, westZ + 0.18);
          pCorner2.rotation.z = -0.22;
          furnGroup.add(pCorner2);

          const redBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.56), crimsonMat);
          redBlanket.position.set(westX + 0.18, seatTopY + 0.025, westZ + 0.15);
          redBlanket.rotation.y = 0.28;
          furnGroup.add(redBlanket);

          // L-shaped raycast proxies & highlights so empty open floor inside the L still selects the rug underneath
          useCustomSelectionParts = true;
          const wingProxies: Array<{ w: number; h: number; d: number; x: number; z: number }> = [
            { w: W + 0.03, h: furn.heightM, d: wingD + 0.03, x: 0, z: southZ },
            { w: wingD + 0.03, h: furn.heightM, d: westRunD + 0.03, x: westX, z: westZ },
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
          const poufX = W / 2 + 0.34;
          const poufZ = 0.04;
          const poufR = 0.22;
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

          // Two front drawer faces with horizontal dark reveal gap
          const drawerH = (bodyH - 0.026) / 2;
          for (let dIdx = 0; dIdx < 2; dIdx++) {
            const dy = floorY + plinthH + 0.008 + drawerH / 2 + dIdx * (drawerH + 0.012);
            const drawerMesh = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.008, drawerH, 0.022),
              nsBodyMat
            );
            drawerMesh.position.set(0, dy, D / 2 - 0.011);
            drawerMesh.castShadow = !isSoftwareGl;
            nsSub.add(drawerMesh);

            // Subtle finger-pull shadow line on top edge of drawer
            const reveal = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.014, 0.006, 0.018),
              nsGapMat
            );
            reveal.position.set(0, dy + drawerH / 2 + 0.003, D / 2 - 0.014);
            nsSub.add(reveal);
          }

          const nsEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0x78716c,
              transparent: true,
              opacity: 0.48,
            })
          );
          nsEdges.position.set(0, floorY + H / 2, 0);
          nsSub.add(nsEdges);
        } else if (furn.kind === 'bath_vanity') {
          const vanityGroup = new THREE.Group();
          furnGroup.add(vanityGroup);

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

          for (const dy of [0.123, 0.375]) {
            const drawer = new THREE.Mesh(
              new THREE.BoxGeometry(W - 0.006, 0.242, 0.018),
              cabMat
            );
            drawer.position.set(0, dy, D / 2 - 0.009);
            vanityGroup.add(drawer);
          }

          const reveal = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.01, 0.006, 0.008),
            grooveMat
          );
          reveal.position.set(0, 0.249, D / 2 - 0.002);
          vanityGroup.add(reveal);

          const vanEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, cabH, D)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x71717a : 0xa1a1aa,
              transparent: true,
              opacity: 0.42,
            })
          );
          vanEdges.position.set(0, cabH / 2, 0);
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
          const sinkX = 0.04;
          const sinkZ = 0.025;
          const sinkH = 0.125;
          const sinkOuter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.185, 0.14, sinkH, 32, 1, false),
            ceramicMat
          );
          sinkOuter.scale.set(1.25, 1, 0.92);
          sinkOuter.position.set(sinkX, topY + sinkH / 2, sinkZ);
          sinkOuter.castShadow = !isSoftwareGl;
          vanityGroup.add(sinkOuter);

          const sinkInner = new THREE.Mesh(
            new THREE.CylinderGeometry(0.165, 0.12, 0.025, 28),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22 })
          );
          sinkInner.scale.set(1.22, 1, 0.88);
          sinkInner.position.set(sinkX, topY + sinkH - 0.011, sinkZ);
          vanityGroup.add(sinkInner);

          const sinkDrain = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.018, 0.008, 16),
            chromeMat
          );
          sinkDrain.position.set(sinkX, topY + sinkH + 0.002, sinkZ);
          vanityGroup.add(sinkDrain);

          // Tall chrome basin mixer behind sink
          const tapStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.015, 0.019, 0.21, 16),
            chromeMat
          );
          tapStem.position.set(sinkX, topY + 0.105, -0.145);
          vanityGroup.add(tapStem);

          const tapSpout = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.014, 0.115),
            chromeMat
          );
          tapSpout.position.set(sinkX, topY + 0.19, -0.095);
          vanityGroup.add(tapSpout);

          const tapLever = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.012, 0.06),
            chromeMat
          );
          tapLever.position.set(sinkX, topY + 0.215, -0.135);
          tapLever.rotation.x = 0.22;
          vanityGroup.add(tapLever);

          // Chrome West towel rail + folded sage green towel
          const barX = -W / 2 - 0.022;
          for (const bz of [-0.14, 0.14]) {
            const bracket = new THREE.Mesh(
              new THREE.BoxGeometry(0.024, 0.018, 0.018),
              chromeMat
            );
            bracket.position.set(-W / 2 - 0.01, 0.36, bz);
            vanityGroup.add(bracket);
          }
          const towelBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, 0.32, 10),
            chromeMat
          );
          towelBar.rotation.x = Math.PI / 2;
          towelBar.position.set(barX, 0.36, 0);
          vanityGroup.add(towelBar);

          const foldedTowel = new THREE.Mesh(
            new THREE.BoxGeometry(0.026, 0.19, 0.26),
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
        } else if (furn.kind === 'bath_mirror') {
          useCustomSelectionParts = true;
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
          furnGroup.add(halo);

          // Dark bronze/black outer metal frame
          const rim = new THREE.Mesh(
            new THREE.CylinderGeometry(R, R, 0.022, 48),
            new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.72 })
          );
          rim.rotation.x = Math.PI / 2;
          rim.position.set(0, mirrorY, 0.004);
          rim.castShadow = !isSoftwareGl;
          furnGroup.add(rim);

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
          furnGroup.add(glassDisc);

          const proxyMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.06, 28),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          proxyMesh.rotation.x = Math.PI / 2;
          proxyMesh.position.set(0, mirrorY, 0.01);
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
            new THREE.EdgesGeometry(new THREE.CircleGeometry(R + 0.02, 48)),
            hlMat
          );
          hlRing.position.set(0, mirrorY, 0.024);
          furnGroup.add(hlRing);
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
          furnGroup.add(glowDisc);
          customTopGlowMats.push(glowMat);
        } else if (furn.kind === 'bidet') {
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
          furnGroup.add(backBlock);

          // Rounded protruding ceramic bowl
          const frontBowl = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR, bowlR * 0.65, H * 0.88, 28),
            cerMat
          );
          frontBowl.scale.set(1, 1, (D * 0.55) / bowlR);
          frontBowl.position.set(0, H * 0.5, 0.04);
          frontBowl.castShadow = !isSoftwareGl;
          furnGroup.add(frontBowl);

          const basin = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.72, bowlR * 0.45, 0.025, 24),
            bowlDarkMat
          );
          basin.scale.set(1, 1, 1.25);
          basin.position.set(0, H * 0.935, 0.05);
          furnGroup.add(basin);

          // Chrome mixer tap at rear deck
          const mixerBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.022, 0.09, 14),
            chromeMat
          );
          mixerBase.position.set(0, H * 0.94 + 0.045, -D / 2 + 0.075);
          furnGroup.add(mixerBase);

          const mixerSpout = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.014, 0.07),
            chromeMat
          );
          mixerSpout.position.set(0, H * 0.94 + 0.08, -D / 2 + 0.11);
          mixerSpout.rotation.x = 0.25;
          furnGroup.add(mixerSpout);
        } else if (furn.kind === 'toilet') {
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
          furnGroup.add(rear);

          const front = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR, bowlR * 0.62, H * 0.86, 28),
            cerMat
          );
          front.scale.set(1, 1, (D * 0.56) / bowlR);
          front.position.set(0, H * 0.48, 0.04);
          front.castShadow = !isSoftwareGl;
          furnGroup.add(front);

          // Slim closed toilet seat & lid
          const seam = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.96, bowlR * 0.96, 0.008, 28),
            lidSeamMat
          );
          seam.scale.set(1, 1, 1.32);
          seam.position.set(0, H * 0.915, 0.02);
          furnGroup.add(seam);

          const lid = new THREE.Mesh(
            new THREE.CylinderGeometry(bowlR * 0.97, bowlR * 0.97, 0.026, 28),
            cerMat
          );
          lid.scale.set(1, 1, 1.34);
          lid.position.set(0, H * 0.95, 0.015);
          furnGroup.add(lid);
        } else if (furn.kind === 'shower_enclosure') {
          // Oriented 'sud' (rotation.y = Math.PI):
          // local +Z = North (front entry), local -Z = South wall, local -X = East wall, local +X = West glass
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
            opacity: 0.22,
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
          drain.position.set(-W / 2 + 0.22, trayH + 0.002, 0);
          furnGroup.add(drain);

          const glassBot = trayH;
          const glassH = H - trayH;
          const frostedY1 = 0.25;
          const frostedY2 = 1.32;
          const frostedH = frostedY2 - frostedY1;
          const lowerClearH = frostedY1 - glassBot;
          const upperClearH = H - frostedY2;

          // Chrome top & bottom perimeter tracks + corner posts
          for (const py of [glassBot + 0.012, H - 0.015]) {
            const frontRail = new THREE.Mesh(
              new THREE.BoxGeometry(W, 0.026, 0.028),
              chromeMat
            );
            frontRail.position.set(0, py, D / 2 - 0.014);
            furnGroup.add(frontRail);

            const westRail = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, 0.026, D),
              chromeMat
            );
            westRail.position.set(W / 2 - 0.014, py, 0);
            furnGroup.add(westRail);
          }

          for (const [px, pz] of [
            [-W / 2 + 0.014, D / 2 - 0.014],
            [W / 2 - 0.014, D / 2 - 0.014],
            [W / 2 - 0.014, -D / 2 + 0.014],
            [0, D / 2 - 0.014],
            [W / 2 - 0.014, 0],
          ]) {
            const post = new THREE.Mesh(
              new THREE.BoxGeometry(0.024, glassH, 0.024),
              chromeMat
            );
            post.position.set(px, glassBot + glassH / 2, pz);
            furnGroup.add(post);
          }

          // Front (+Z, North) glass bands: clear below, wide frosted band middle, clear top
          const frontZ = D / 2 - 0.014;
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
          const westX = W / 2 - 0.014;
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
                      : furn.heightM + 0.24),
              furn.cz
            ),
          });
        }

        // Bagno Ospiti: architectural masonry laundry niche spalletta (in modelRoot) + non-clickable decor (in furnitureRoot)
        const ospRoom = cur.rooms.find((r) => r.id === 'bagno_ospiti');
        const ospQuad = ospRoom?.floorQuads?.[0];
        if (ospQuad && ospQuad.length >= 4) {
          const ospWestNorthX = ospQuad[0].x;
          const ospStartZ = ospQuad[0].z;
          const ospEastX = ospQuad[1].x;
          const ospEndZ = ospQuad[3].z;
          const ospWestSouthX = ospQuad[3].x;

          const spallettaX1 = ospWestSouthX + 0.675;
          const spallettaW = 0.085;
          const spallettaD = 0.66;
          const spallettaH = 2.24;
          const nicheW = spallettaX1 - ospWestSouthX;

          // Tiled masonry laundry dividing wall (spalletta) + top masonry bulkhead
          const spMat = bathTileMat;
          const spallettaMesh = new THREE.Mesh(
            new THREE.BoxGeometry(spallettaW, spallettaH, spallettaD),
            spMat
          );
          spallettaMesh.position.set(
            spallettaX1 + spallettaW / 2,
            0.016 + spallettaH / 2,
            ospEndZ - spallettaD / 2
          );
          spallettaMesh.castShadow = !isSoftwareGl;
          spallettaMesh.receiveShadow = true;
          modelRoot.add(spallettaMesh);

          const spCapMesh = new THREE.Mesh(
            new THREE.BoxGeometry(nicheW + spallettaW + 0.02, 0.055, spallettaD),
            spMat
          );
          spCapMesh.position.set(
            ospWestSouthX + (nicheW + spallettaW) / 2,
            0.016 + spallettaH - 0.0275,
            ospEndZ - spallettaD / 2
          );
          spCapMesh.receiveShadow = true;
          modelRoot.add(spCapMesh);

          const spEdgeMat = new THREE.LineBasicMaterial({
            color: dark ? 0x71717a : 0x94a3b8,
            transparent: true,
            opacity: 0.45,
          });
          const spEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(spallettaW, spallettaH, spallettaD)),
            spEdgeMat
          );
          spEdges.position.copy(spallettaMesh.position);
          modelRoot.add(spEdges);

          // North wall white switch plate
          const switchPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.115, 0.008),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
          );
          switchPlate.position.set(ospWestNorthX + 1.32, 1.15, ospStartZ + 0.004);
          modelRoot.add(switchPlate);

          // Non-clickable Bagno Ospiti props inside furnitureRoot (instant toggle with Arredi)
          const ospDecor = new THREE.Group();
          furnitureRoot.add(ospDecor);

          // 1. Blue & white floral canvas art beside mirror on North wall
          const artGroup = new THREE.Group();
          artGroup.position.set(ospWestNorthX + 1.24, 1.56, ospStartZ + 0.016);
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
          handTowel.position.set(ospWestNorthX + 1.04, 0.80, ospStartZ + 0.018);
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

          // 5. Laundry niche upper shelf, blue tub, white perforated basket, top chevron roller blind & pegboard
          const shelfMesh = new THREE.Mesh(
            new THREE.BoxGeometry(nicheW - 0.01, 0.022, spallettaD - 0.06),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 })
          );
          shelfMesh.position.set(
            ospWestSouthX + nicheW / 2,
            1.79,
            ospEndZ - spallettaD / 2 + 0.02
          );
          ospDecor.add(shelfMesh);

          const blueTub = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.22, 0.36),
            new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
          );
          blueTub.position.set(ospWestSouthX + 0.16, 1.91, ospEndZ - 0.30);
          ospDecor.add(blueTub);

          const whiteBasket = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.14, 0.34),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
          );
          whiteBasket.position.set(ospWestSouthX + 0.47, 1.87, ospEndZ - 0.30);
          ospDecor.add(whiteBasket);

          // Rolled green/white patterned blind pelmet at top front of laundry niche
          const blindRoll = new THREE.Mesh(
            new THREE.BoxGeometry(nicheW - 0.02, 0.10, 0.075),
            new THREE.MeshStandardMaterial({ color: 0x6b9078, roughness: 0.85 })
          );
          blindRoll.position.set(
            ospWestSouthX + nicheW / 2,
            2.15,
            ospEndZ - spallettaD + 0.045
          );
          ospDecor.add(blindRoll);

          const blindStripe = new THREE.Mesh(
            new THREE.BoxGeometry(nicheW - 0.024, 0.045, 0.078),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })
          );
          blindStripe.position.set(
            ospWestSouthX + nicheW / 2,
            2.15,
            ospEndZ - spallettaD + 0.045
          );
          ospDecor.add(blindStripe);

          // Vertical white perforated pegboard inside masonry spalletta
          const pegboard = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.92, 0.46),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
          );
          pegboard.position.set(spallettaX1 - 0.008, 1.28, ospEndZ - 0.34);
          ospDecor.add(pegboard);
        }
      }
      furnitureClickableTargets = clickableTargets.slice(baseClickableTargets.length);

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
              (ov.doorSwingSign ?? 1) * ratio * (Math.PI * 0.5);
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

      syncFurnitureVisibility();
      syncSelectionVisuals();
    }

    function syncFurnitureVisibility(forceVisible?: boolean) {
      const vis = forceVisible ?? showFurnitureRef.current;
      if (spotlightsRoot) spotlightsRoot.visible = vis;
      if (furnitureRoot) furnitureRoot.visible = vis;
      clickableTargets = vis
        ? [...baseClickableTargets, ...furnitureClickableTargets]
        : baseClickableTargets;
      if (forceVisible === undefined) {
        requestRender();
      }
    }

    function syncSelectionVisuals() {
      const sel = selectionRef.current;
      const selectedFaceId = sel?.kind === 'face' ? sel.face.id : null;
      const selectedOpeningId = sel?.kind === 'opening' ? sel.opening.id : null;
      const selectedFurnitureId = sel?.kind === 'furniture' ? sel.furniture.id : null;
      const activeCompositeId =
        sel?.kind === 'face'
          ? sel.face.compositeGroupId
          : sel?.kind === 'opening' && sel.focusPart === 'upper'
            ? sel.opening.compositeGroupId
            : undefined;

      faceVisuals.forEach((entry, id) => {
        const isSel = id === selectedFaceId;
        entry.planeMat.opacity = isSel ? (entry.face.isExact ? 0.36 : 0.42) : 0;
        entry.outlineMat.opacity = isSel ? 0.96 : 0;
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
        entry.root.visible = id === activeCompositeId;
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

    function applyCameraTarget(pos: THREE.Vector3, target: THREE.Vector3) {
      if (isSoftwareGl) {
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

    sceneHandlesRef.current = {
      rebuildGeometry,
      syncSelectionVisuals,
      syncFurnitureVisibility: () => syncFurnitureVisibility(),
      syncTheme,
      applyCameraTarget,
      triggerAnimationStep: () => requestRender(),
      requestRender,
    };

    // Initial setup: compile furniture & spotlight shaders once while visible, then apply visibility
    syncTheme();
    rebuildGeometry();
    if (!isSoftwareGl) {
      syncFurnitureVisibility(true);
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      syncFurnitureVisibility();
    }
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
      if (hits.length > 0) {
        const hitSel = hits[0].object.userData.selection as MappaSelection | undefined;
        if (hitSel) {
          onSelectRef.current(hitSel);
          return;
        }
      }
      onSelectRef.current(null);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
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

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
      requestRender();
    });
    ro.observe(container);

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
      window.clearTimeout(frameId);
      ro.disconnect();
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
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneHandlesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild geometry whenever model or dark theme changes
  useEffect(() => {
    sceneHandlesRef.current?.syncTheme();
    sceneHandlesRef.current?.rebuildGeometry();
  }, [model, isDark]);

  // Instantaneous furniture toggle without rebuilding 3D geometry
  useEffect(() => {
    sceneHandlesRef.current?.syncFurnitureVisibility();
  }, [showFurniture]);

  useEffect(() => {
    sceneHandlesRef.current?.syncSelectionVisuals();
  }, [selection]);

  useEffect(() => {
    sceneHandlesRef.current?.requestRender();
  }, [linkedProductTitles]);

  useEffect(() => {
    sceneHandlesRef.current?.triggerAnimationStep();
  }, [doorOpenByKey, vetrataOpenByKey, showRoomLabels]);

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
    }
  }, [cameraRequest]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected 3D Room & Selected Wall Callouts (Semantic DOM Overlay) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {overlays.map((item) => {
          if (item.kind === 'room') {
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded-md text-center leading-tight border ${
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

          if (item.kind === 'total_span') {
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px) translate(-50%, -100%)`,
                }}
                className="absolute top-0 left-0 px-2.5 py-1 rounded-lg border border-amber-400 bg-amber-600 text-white shadow-md text-center"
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
                transform: `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px) translate(-50%, -100%)`,
              }}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded-lg border shadow-md text-center ${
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
