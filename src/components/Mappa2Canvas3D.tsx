import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  formatMappa2Measurement,
  getMappa2PhysicalOpeningKey,
  Mappa2ClickableFace,
  Mappa2CompositeWallGroup,
  Mappa2FurnitureItem,
  Mappa2ModelState,
  Mappa2Opening,
  Mappa2RoomId,
  Mappa2Selection,
} from '../utils/mappa2Model';

export type Mappa2CameraPreset =
  | { type: 'maurizio'; nonce: number }
  | { type: 'house'; nonce: number }
  | { type: 'top'; nonce: number }
  | { type: 'door'; nonce: number }
  | { type: 'room'; roomId: Mappa2RoomId; nonce: number };

interface Mappa2Canvas3DProps {
  model: Mappa2ModelState;
  selection: Mappa2Selection | null;
  onSelect: (sel: Mappa2Selection | null) => void;
  doorOpenByKey: Record<string, boolean>;
  vetrataOpenByKey: Record<string, boolean>;
  showRoomLabels: boolean;
  showFurniture?: boolean;
  isDark: boolean;
  cameraRequest: Mappa2CameraPreset | null;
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

export function Mappa2Canvas3D({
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
}: Mappa2Canvas3DProps) {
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
    const cachedWallpaperTex = createBotanicalWallpaperTexture();
    cachedWallpaperTex.anisotropy = maxAniso;
    const cachedFabricTex = createUpholsteryTexture();
    cachedFabricTex.anisotropy = maxAniso;
    const cachedContactShadowTex = createContactShadowTexture();
    const protectedTextures = new Set<THREE.Texture>([
      cachedWoodLightTex,
      cachedWoodDarkTex,
      cachedWallpaperTex,
      cachedFabricTex,
      cachedContactShadowTex,
    ]);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    // Interactive state registries rebuilt on geometry rebuild
    let clickableTargets: THREE.Object3D[] = [];
    const faceVisuals = new Map<
      string,
      {
        plane: THREE.Mesh;
        planeMat: THREE.MeshStandardMaterial;
        outline: THREE.LineLoop;
        outlineMat: THREE.LineBasicMaterial;
        face: Mappa2ClickableFace;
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
        opening: Mappa2Opening;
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
      }
    >();
    const compositeVisuals = new Map<
      string,
      {
        root: THREE.Group;
        group: Mappa2CompositeWallGroup;
        labelWorldPos: THREE.Vector3;
      }
    >();
    const furnitureVisuals = new Map<
      string,
      {
        highlightMat: THREE.LineBasicMaterial;
        topGlowMat: THREE.MeshStandardMaterial;
        furniture: Mappa2FurnitureItem;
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
              label: formatMappa2Measurement(curSel.face.lengthM),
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
                label: formatMappa2Measurement(curSel.opening.widthM),
                sublabel: `${curSel.opening.roomName} · ${curSel.opening.label}`,
                x: THREE.MathUtils.clamp(((_vec3.x + 1) / 2) * w, 84, w - 84),
                y: THREE.MathUtils.clamp(((-_vec3.y + 1) / 2) * h, 48, h - 72),
                visible: true,
                kind: 'measure',
                isExact: curSel.opening.isExact,
              });
            } else {
              const wallSp = formatMappa2Measurement(curSel.opening.wallThicknessM);
              const corniceSuffix = curSel.opening.corniceDepthM
                ? ` (con cornici ${formatMappa2Measurement(curSel.opening.corniceDepthM)})`
                : '';
              const antaSp = formatMappa2Measurement(curSel.opening.leafThicknessM);
              items.push({
                id: `sel:${curSel.opening.id}`,
                label: `Spessore ${wallSp}${corniceSuffix} · Anta ${antaSp}`,
                sublabel: `${curSel.opening.label} · ${formatMappa2Measurement(curSel.opening.widthM)} × ${formatMappa2Measurement(curSel.opening.heightM)}`,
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
            const linkedTitle = curSel.furniture.linkedProductId
              ? linkedProductTitlesRef.current[curSel.furniture.linkedProductId]
              : undefined;
            items.push({
              id: `sel:${curSel.furniture.id}`,
              label: `${formatMappa2Measurement(curSel.furniture.widthM)} × ${formatMappa2Measurement(curSel.furniture.depthM)}`,
              sublabel: linkedTitle
                ? `${curSel.furniture.label} · ${linkedTitle}`
                : `${curSel.furniture.label} (H ${formatMappa2Measurement(curSel.furniture.heightM)})`,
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
              .map((s) => formatMappa2Measurement(s.lengthM))
              .join(' + ');
            items.push({
              id: `comp:${compEntry.group.id}`,
              label: `Totale parete: ${formatMappa2Measurement(compEntry.group.totalLengthM)}`,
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
          const physKey = getMappa2PhysicalOpeningKey(ov.opening);
          const isOpen =
            ov.opening.kind === 'door'
              ? doorOpenByKeyRef.current[physKey] ?? true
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
                (ov.doorSwingSign ?? 1) * curRatio * (Math.PI * 0.47);
            }
          }
          if (ov.vetrataLeftPivot && ov.vetrataRightPivot) {
            // Vetrata opens inward (+Z into Camera Maurizio): left wing rotates negative Y, right wing rotates positive Y
            const openAng = curRatio * (Math.PI * 0.42);
            ov.vetrataLeftPivot.rotation.y = -openAng;
            ov.vetrataRightPivot.rotation.y = openAng;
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
      clickableTargets = [];
      faceVisuals.clear();
      openingVisuals.clear();
      compositeVisuals.clear();
      furnitureVisuals.clear();

      const houseWoodTex = dark ? cachedWoodDarkTex : cachedWoodLightTex;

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
      const baseboardMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xf1f5f9 : 0xffffff,
        roughness: 0.38,
        metalness: 0.03,
      });

      // 1. Floors for the entire house (uniform East-West wood-effect porcelain planks)
      for (const rm of cur.rooms) {
        for (const rect of rm.floorRects) {
          const rw = rect.x2 - rect.x1;
          const rd = rect.z2 - rect.z1;
          if (rw < 0.02 || rd < 0.02) continue;
          const cx = (rect.x1 + rect.x2) / 2;
          const cy = 0.008;
          const cz = (rect.z1 + rect.z2) / 2;
          const geo = new THREE.BoxGeometry(rw, 0.016, rd);
          applyEastWestFloorUVs(geo, cx, cy, cz);
          const mesh = new THREE.Mesh(geo, houseFloorMat);
          mesh.position.set(cx, cy, cz);
          mesh.receiveShadow = true;
          modelRoot.add(mesh);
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

      // 3. White baseboard trim (7.5 cm H x 1 cm D) inside exact confirmed wall faces
      for (const face of cur.faces) {
        if (!face.isExact) continue;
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
      const glassFrameMat = new THREE.MeshStandardMaterial({
        color: dark ? 0xe2e8f0 : 0xf8fafc,
        roughness: 0.28,
        metalness: 0.35,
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
            // Jamb reveals inside wall thickness
            const leftJamb = new THREE.Mesh(
              new THREE.BoxGeometry(jambT, op.heightM, wallD + 0.008),
              whiteTrimMat
            );
            leftJamb.position.set(-halfW + jambT / 2, op.heightM / 2, 0);
            leftJamb.layers.enable(1);
            leftJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies Mappa2Selection;
            group.add(leftJamb);
            clickableTargets.push(leftJamb);

            const rightJamb = new THREE.Mesh(
              new THREE.BoxGeometry(jambT, op.heightM, wallD + 0.008),
              whiteTrimMat
            );
            rightJamb.position.set(halfW - jambT / 2, op.heightM / 2, 0);
            rightJamb.layers.enable(1);
            rightJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies Mappa2Selection;
            group.add(rightJamb);
            clickableTargets.push(rightJamb);

            const topJamb = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, jambT, wallD + 0.008),
              whiteTrimMat
            );
            topJamb.position.set(0, op.heightM - jambT / 2, 0);
            topJamb.layers.enable(1);
            topJamb.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'leaf',
            } satisfies Mappa2Selection;
            group.add(topJamb);
            clickableTargets.push(topJamb);

            // Exterior & interior cornici (e.g. 15 cm total = 13 cm wall + 1 cm each side)
            const leftCornice = new THREE.Mesh(
              new THREE.BoxGeometry(cSide, op.heightM + cTop, corniceDepth),
              whiteTrimMat
            );
            leftCornice.position.set(-halfW - cSide / 2, (op.heightM + cTop) / 2, 0);
            leftCornice.castShadow = !isSoftwareGl;
            group.add(leftCornice);

            const rightCornice = new THREE.Mesh(
              new THREE.BoxGeometry(cSide, op.heightM + cTop, corniceDepth),
              whiteTrimMat
            );
            rightCornice.position.set(halfW + cSide / 2, (op.heightM + cTop) / 2, 0);
            rightCornice.castShadow = !isSoftwareGl;
            group.add(rightCornice);

            const topCornice = new THREE.Mesh(
              new THREE.BoxGeometry(op.widthM, cTop, corniceDepth),
              whiteTrimMat
            );
            topCornice.position.set(0, op.heightM + cTop / 2, 0);
            topCornice.castShadow = !isSoftwareGl;
            topCornice.layers.enable(1);
            topCornice.userData.selection = {
              kind: 'opening',
              opening: op,
              focusPart: 'upper',
            } satisfies Mappa2Selection;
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
              } satisfies Mappa2Selection;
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
              } satisfies Mappa2Selection;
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

              // Floor swing arc (nLocal * Z inward)
              const arcPts: THREE.Vector3[] = [new THREE.Vector3(0, 0.019, 0)];
              const arcSegs = 24;
              for (let i = 0; i <= arcSegs; i++) {
                const th = (i / arcSegs) * (Math.PI * 0.48);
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
          } satisfies Mappa2Selection;
          group.add(proxy);
          clickableTargets.push(proxy);

          // Exact wall-thickness perimeter wireframe (no door-face overlay or solid opening volume)
          const hlGeo = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(op.widthM - 0.004, op.heightM - 0.028, wallD + 0.002)
          );
          const hlMat = new THREE.LineBasicMaterial({
            color: 0x0ea5e9,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(hlGeo, hlMat);
          hlBox.position.set(0, op.heightM / 2 + 0.008, 0);
          hlBox.renderOrder = 6;
          group.add(hlBox);

          // Wall-thickness reveal strips (left jamb, right jamb, top lintel soffit) matching exact wallD
          const wallThickMat = new THREE.MeshStandardMaterial({
            color: 0x0ea5e9,
            emissive: 0x0284c7,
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
            color: 0x0ea5e9,
            emissive: 0x0284c7,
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
            color: 0x38bdf8,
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
            } satisfies Mappa2Selection;
            group.add(upperProxy);
            clickableTargets.push(upperProxy);

            upperPlaneMat = new THREE.MeshStandardMaterial({
              color: 0x0284c7,
              emissive: 0x0369a1,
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
              color: 0x0ea5e9,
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
              color: 0x0ea5e9,
              emissive: 0x0284c7,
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
        } else {
          // VETRATA: 141.5cm wide x 240cm tall, floor-to-top (sill=0), 6cm cornici, twin inward leaves
          const frameDepth = wallD + 0.02;
          const leftOuter = new THREE.Mesh(
            new THREE.BoxGeometry(cSide, op.heightM, frameDepth),
            glassFrameMat
          );
          leftOuter.position.set(-halfW + cSide / 2, op.heightM / 2, 0);
          group.add(leftOuter);

          const rightOuter = new THREE.Mesh(
            new THREE.BoxGeometry(cSide, op.heightM, frameDepth),
            glassFrameMat
          );
          rightOuter.position.set(halfW - cSide / 2, op.heightM / 2, 0);
          group.add(rightOuter);

          const topOuter = new THREE.Mesh(
            new THREE.BoxGeometry(op.widthM, cTop, frameDepth),
            glassFrameMat
          );
          topOuter.position.set(0, op.heightM - cTop / 2, 0);
          group.add(topOuter);

          // Twin inward-opening glass sashes (+Z into Camera Maurizio!)
          const innerW = op.widthM - cSide * 2;
          const sashW = innerW / 2;
          const sashH = op.heightM - cTop;
          const sashStile = 0.05;

          const buildSash = (pivotX: number, dirSign: 1 | -1): THREE.Group => {
            const pivot = new THREE.Group();
            pivot.position.set(pivotX, 0, wallD / 2 - 0.04);
            group.add(pivot);

            const cxLocal = dirSign * (sashW / 2);
            const stileGeo = new THREE.BoxGeometry(sashStile, sashH, op.leafThicknessM);
            const leftStile = new THREE.Mesh(stileGeo, glassFrameMat);
            leftStile.position.set(cxLocal - sashW / 2 + sashStile / 2, sashH / 2, 0);
            pivot.add(leftStile);

            const rightStile = new THREE.Mesh(stileGeo, glassFrameMat);
            rightStile.position.set(cxLocal + sashW / 2 - sashStile / 2, sashH / 2, 0);
            pivot.add(rightStile);

            const railGeo = new THREE.BoxGeometry(sashW - sashStile * 2, sashStile, op.leafThicknessM);
            const topRail = new THREE.Mesh(railGeo, glassFrameMat);
            topRail.position.set(cxLocal, sashH - sashStile / 2, 0);
            pivot.add(topRail);

            const botRail = new THREE.Mesh(railGeo, glassFrameMat);
            botRail.position.set(cxLocal, sashStile / 2, 0);
            pivot.add(botRail);

            const pane = new THREE.Mesh(
              new THREE.BoxGeometry(sashW - sashStile * 2, sashH - sashStile * 2, 0.014),
              glassPaneMat
            );
            pane.position.set(cxLocal, sashH / 2, 0);
            pivot.add(pane);

            for (const sashPart of [leftStile, rightStile, topRail, botRail, pane]) {
              sashPart.layers.enable(1);
              sashPart.userData.selection = {
                kind: 'opening',
                opening: op,
                focusPart: 'upper',
              } satisfies Mappa2Selection;
              clickableTargets.push(sashPart);
            }

            // Handle near center meeting stile
            const handleX = dirSign === 1 ? sashW - 0.032 : -sashW + 0.032;
            const handle = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, 0.14, 0.032),
              brushedMetalMat
            );
            handle.position.set(handleX, 1.08, op.leafThicknessM / 2 + 0.016);
            pivot.add(handle);

            return pivot;
          };

          const leftPivot = buildSash(-innerW / 2, 1);
          const rightPivot = buildSash(innerW / 2, -1);

          // Double inward swing arcs on the floor (+Z into Camera Maurizio)
          for (const [px, sign] of [
            [-innerW / 2, 1],
            [innerW / 2, -1],
          ] as const) {
            const pts: THREE.Vector3[] = [new THREE.Vector3(0, 0.019, 0)];
            for (let i = 0; i <= 20; i++) {
              const th = (i / 20) * (Math.PI * 0.42);
              pts.push(
                new THREE.Vector3(sign * Math.cos(th) * sashW, 0.019, Math.sin(th) * sashW)
              );
            }
            const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), swingArcMat);
            arc.position.set(px, 0, wallD / 2 - 0.04);
            group.add(arc);
          }

          const proxyGeo = new THREE.BoxGeometry(op.widthM, op.heightM, wallD + 0.16);
          const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
          proxy.position.set(0, op.heightM / 2, 0);
          proxy.layers.enable(1);
          proxy.userData.selection = {
            kind: 'opening',
            opening: op,
            focusPart: 'upper',
          } satisfies Mappa2Selection;
          group.add(proxy);
          clickableTargets.push(proxy);

          const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(op.widthM, op.heightM, wallD));
          const hlMat = new THREE.LineBasicMaterial({
            color: 0x0ea5e9,
            transparent: true,
            opacity: 0,
          });
          const hlBox = new THREE.LineSegments(hlGeo, hlMat);
          hlBox.position.copy(proxy.position);
          group.add(hlBox);

          const floorThickMat = new THREE.MeshStandardMaterial({
            color: 0x0ea5e9,
            emissive: 0x0284c7,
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
            } satisfies Mappa2Selection;
            group.add(upperProxy);
            clickableTargets.push(upperProxy);

            upperPlaneMat = new THREE.MeshStandardMaterial({
              color: 0x0284c7,
              emissive: 0x0369a1,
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
            upperPlane.position.set(0, upperY, op.inwardNormalZ * (wallD / 2 + 0.005));
            upperPlane.renderOrder = 4;
            group.add(upperPlane);

            upperOutlineMat = new THREE.LineBasicMaterial({
              color: 0x0ea5e9,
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
              color: 0x0ea5e9,
              emissive: 0x0284c7,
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
              op.inwardNormalZ * (wallD / 2 + 0.01)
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
            vetrataLeftPivot: leftPivot,
            vetrataRightPivot: rightPivot,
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
        plane.userData.selection = { kind: 'face', face } satisfies Mappa2Selection;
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

      // 7b. Accent Wall Paint Finishes (e.g. Salone North brick-red wall with 2.7 cm white border)
      for (const wf of cur.wallFinishes) {
        const bw = Math.max(0, wf.borderWidthM ?? 0);
        const ix1 = wf.x1 + bw;
        const ix2 = wf.x2 - bw;
        const iyBot = wf.yBottom;
        const iyTop = wf.yTop - bw;
        const zFace = wf.z + wf.nz * 0.0022;

        const paintMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(wf.colorHex),
          roughness: 0.88,
          metalness: 0.0,
          side: THREE.FrontSide,
        });

        const addPaintRect = (rx1: number, rx2: number, ry1: number, ry2: number, mat: THREE.Material) => {
          const rw = rx2 - rx1;
          const rh = ry2 - ry1;
          if (rw < 0.004 || rh < 0.004) return;
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), mat);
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
          addPaintRect(ix1, cx1, iyBot, iyTop, paintMat);
          addPaintRect(cx1, cx2, cyTop, iyTop, paintMat);
          addPaintRect(cx2, ix2, iyBot, iyTop, paintMat);
        } else {
          addPaintRect(ix1, ix2, iyBot, iyTop, paintMat);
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
          addPaintRect(wf.x1, ix1, iyBot, iyTop, borderMat);
          addPaintRect(ix2, wf.x2, iyBot, iyTop, borderMat);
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

      if (showFurnitureRef.current) {
        for (const furn of cur.furniture) {
          const furnGroup = new THREE.Group();
          furnGroup.position.set(furn.cx, furn.baseY ?? 0, furn.cz);
          modelRoot.add(furnGroup);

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
          // Stazione Narwal Flow 2 nera (36 x 25 x H 53 cm)
          const floorY = 0.016;
          const W = furn.widthM;
          const D = furn.depthM;
          const H = furn.heightM - floorY;

          const dockBlackMat = new THREE.MeshStandardMaterial({
            color: 0x111216,
            roughness: 0.42,
            metalness: 0.16,
          });
          const dockAccentMat = new THREE.MeshStandardMaterial({
            color: 0x27272a,
            roughness: 0.28,
            metalness: 0.45,
          });
          const dockRampMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            roughness: 0.56,
            metalness: 0.12,
          });
          const dockLedMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.85,
            roughness: 0.2,
          });

          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W + 0.1, D + 0.12),
            contactShadowMat
          );
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(0, floorY + 0.002, 0);
          furnGroup.add(shadowPlane);

          // Main vertical tower body (rear 72% of total depth)
          const towerD = D * 0.72;
          const towerCenterZ = -D / 2 + towerD / 2;
          const tower = new THREE.Mesh(
            new THREE.BoxGeometry(W, H, towerD),
            dockBlackMat
          );
          tower.position.set(0, floorY + H / 2, towerCenterZ);
          tower.castShadow = !isSoftwareGl;
          tower.receiveShadow = true;
          furnGroup.add(tower);

          // Front upper access cover & horizontal metallic trim line
          const frontDoor = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.02, H * 0.56, 0.012),
            dockAccentMat
          );
          frontDoor.position.set(0, floorY + H * 0.68, towerCenterZ + towerD / 2 + 0.002);
          furnGroup.add(frontDoor);

          // Subtle top status LED strip
          const ledStrip = new THREE.Mesh(
            new THREE.BoxGeometry(0.048, 0.005, 0.004),
            dockLedMat
          );
          ledStrip.position.set(0, floorY + H - 0.022, towerCenterZ + towerD / 2 + 0.009);
          furnGroup.add(ledStrip);

          // Front docking base tray / ramp extending to +D/2
          const trayD = D - towerD;
          const trayH = 0.018;
          const tray = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.01, trayH, trayD),
            dockRampMat
          );
          tray.position.set(0, floorY + trayH / 2, D / 2 - trayD / 2);
          tray.receiveShadow = true;
          furnGroup.add(tray);

          // Docked circular black robot unit nested in lower bay
          const botRadius = Math.min(W * 0.44, 0.155);
          const botH = 0.088;
          const robotBody = new THREE.Mesh(
            new THREE.CylinderGeometry(botRadius, botRadius, botH, 28),
            dockBlackMat
          );
          robotBody.position.set(0, floorY + trayH + botH / 2, D / 2 - botRadius + 0.035);
          robotBody.castShadow = !isSoftwareGl;
          furnGroup.add(robotBody);

          const robotTopRing = new THREE.Mesh(
            new THREE.CylinderGeometry(botRadius * 0.72, botRadius * 0.72, 0.006, 24),
            dockAccentMat
          );
          robotTopRing.position.set(0, floorY + trayH + botH + 0.002, D / 2 - botRadius + 0.035);
          furnGroup.add(robotTopRing);

          const dockEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, towerD)),
            new THREE.LineBasicMaterial({
              color: dark ? 0x52525b : 0x3f3f46,
              transparent: true,
              opacity: 0.68,
            })
          );
          dockEdges.position.copy(tower.position);
          furnGroup.add(dockEdges);
        } else {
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
        }

        // Raycast proxy covering full furniture footprint + height
        const proxyGeo = new THREE.BoxGeometry(furn.spanX + 0.03, furn.heightM, furn.spanZ + 0.03);
        const proxy = new THREE.Mesh(proxyGeo, new THREE.MeshBasicMaterial({ visible: false }));
        proxy.position.set(0, furn.heightM / 2, 0);
        proxy.layers.enable(1);
        proxy.userData.selection = { kind: 'furniture', furniture: furn } satisfies Mappa2Selection;
        furnGroup.add(proxy);
        clickableTargets.push(proxy);

        // Selection highlight (strictly opacity 0 unless clicked)
        const hlMat = new THREE.LineBasicMaterial({
          color: 0x6366f1,
          transparent: true,
          opacity: 0,
        });
        const hlBox = new THREE.LineSegments(new THREE.EdgesGeometry(proxyGeo), hlMat);
        hlBox.position.copy(proxy.position);
        furnGroup.add(hlBox);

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
        topGlow.position.set(0, furn.kind === 'bed' ? 0.34 : furn.heightM + 0.006, 0);
        topGlow.renderOrder = 4;
        furnGroup.add(topGlow);

          furnitureVisuals.set(furn.id, {
            highlightMat: hlMat,
            topGlowMat,
            furniture: furn,
            labelWorldPos: new THREE.Vector3(
              furn.cx,
              (furn.baseY ?? 0) + (furn.kind === 'bed' ? furn.heightM + 0.22 : furn.heightM + 0.24),
              furn.cz
            ),
          });
        }
      }

      openingVisuals.forEach((ov) => {
        const physKey = getMappa2PhysicalOpeningKey(ov.opening);
        const isOpen =
          ov.opening.kind === 'door'
            ? doorOpenByKeyRef.current[physKey] ?? true
            : vetrataOpenByKeyRef.current[physKey] ?? false;
        const ratio = currentOpenRatios.get(physKey) ?? (isOpen ? 1 : 0);
        currentOpenRatios.set(physKey, ratio);
        if (ov.doorPivot) {
          if (ov.opening.doorStyle === 'sliding' && ov.doorSlideMaxM) {
            ov.doorPivot.position.x =
              (ov.doorSlideAxisSign ?? -1) * ratio * ov.doorSlideMaxM;
          } else {
            ov.doorPivot.rotation.y =
              (ov.doorSwingSign ?? 1) * ratio * (Math.PI * 0.47);
          }
        }
        if (ov.vetrataLeftPivot && ov.vetrataRightPivot) {
          const openAng = ratio * (Math.PI * 0.42);
          ov.vetrataLeftPivot.rotation.y = -openAng;
          ov.vetrataRightPivot.rotation.y = openAng;
        }
      });

      syncSelectionVisuals();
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

      furnitureVisuals.forEach((entry, id) => {
        const isSel = id === selectedFurnitureId;
        entry.highlightMat.opacity = isSel ? 0.96 : 0;
        entry.topGlowMat.opacity = isSel ? 0.28 : 0;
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
      syncTheme,
      applyCameraTarget,
      triggerAnimationStep: () => requestRender(),
      requestRender,
    };

    // Initial setup
    syncTheme();
    rebuildGeometry();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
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
        const hitSel = hits[0].object.userData.selection as Mappa2Selection | undefined;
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

  // Rebuild geometry whenever model, dark theme, or furniture visibility changes
  useEffect(() => {
    sceneHandlesRef.current?.syncTheme();
    sceneHandlesRef.current?.rebuildGeometry();
  }, [model, isDark, showFurniture]);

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
