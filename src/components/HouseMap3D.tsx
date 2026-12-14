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
} from 'lucide-react';
import {
  FLOORPLAN_BOUNDS,
  FLOORPLAN_FURNITURE,
  FLOORPLAN_NO_GO_ZONES,
  FLOORPLAN_ROBOT_DOCK,
  FLOORPLAN_ROBOT_PATH,
  FLOORPLAN_ROBOT_POSITION,
  FLOORPLAN_ROOMS,
  FLOORPLAN_RUG,
  FLOORPLAN_WALLS,
  FloorPlanRoomId,
  mapTo3dX,
  mapTo3dZ,
} from '../utils/houseFloorplan';
import { triggerHaptic } from '../utils/haptics';

type CameraPresetId = 'iso' | 'top' | 'living' | 'night';

interface HouseMap3DProps {
  selectedRoomId: FloorPlanRoomId | null;
  onSelectRoom: (roomId: FloorPlanRoomId | null) => void;
  showFurniture: boolean;
  showRobotAndNoGo: boolean;
  showLabels: boolean;
  isDark?: boolean;
  focusRequest?: { roomId: FloorPlanRoomId; nonce: number } | null;
}

const _projVec = new THREE.Vector3();
const _targetPosGoal = new THREE.Vector3();
const _cameraPosGoal = new THREE.Vector3();
const _robotTargetPos = new THREE.Vector3();

const ROOM_CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { pos: [9.8, 12.6, 11.4], target: [0, 0.3, 0.2] },
  top: { pos: [0.01, 18.8, 0.01], target: [0, 0, 0] },
  living: { pos: [6.4, 7.6, 8.8], target: [0, 0.3, 2.8] },
  night: { pos: [-6.8, 8.2, -7.2], target: [0, 0.3, -3.6] },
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
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9be98';
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 64;
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const toneOffset = ((row * 37) % 18) - 9;
      ctx.fillStyle = `rgb(${216 + toneOffset}, ${186 + toneOffset}, ${146 + toneOffset})`;
      ctx.fillRect(0, y, 512, plankH - 2);
      ctx.fillStyle = 'rgba(130, 92, 54, 0.14)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(0, y + 6 + g * 9, 512, 1.5);
      }
      ctx.fillStyle = 'rgba(92, 62, 34, 0.22)';
      ctx.fillRect(0, y + plankH - 2, 512, 2);
      const seamX = ((row % 2) * 190 + row * 73) % 480;
      ctx.fillRect(seamX, y, 2, plankH);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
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
  tex.repeat.set(2, 2);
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

function buildDoubleBedGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x9c744f, roughness: 0.62, metalness: 0.05 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0 });
  const duvetMat = new THREE.MeshStandardMaterial({ color: 0xcbd5f5, roughness: 0.88, metalness: 0 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });

  // Base platform & legs
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.22, h - 0.16), oakMat);
  frame.position.set(-0.04, 0.14, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Headboard on +X side
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, h + 0.06), oakMat);
  headboard.position.set(w / 2 - 0.06, 0.46, 0);
  headboard.castShadow = true;
  headboard.receiveShadow = true;
  group.add(headboard);

  // Mattress
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.22, h - 0.28), mattressMat);
  mattress.position.set(-0.06, 0.34, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  group.add(mattress);

  // Folded duvet blanket
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.12, h - 0.22), duvetMat);
  duvet.position.set(-w * 0.18, 0.44, 0);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  group.add(duvet);

  // Two pillows
  [-h * 0.22, h * 0.22].forEach((pz) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.66), pillowMat);
    pillow.position.set(w / 2 - 0.42, 0.48, pz);
    pillow.castShadow = true;
    group.add(pillow);
  });

  // Flanking nightstands + warm lamps
  [-h / 2 - 0.22, h / 2 + 0.22].forEach((nz) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.38), oakMat);
    stand.position.set(w / 2 - 0.24, 0.22, nz);
    stand.castShadow = true;
    group.add(stand);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 })
    );
    lampBase.position.set(w / 2 - 0.24, 0.5, nz);
    group.add(lampBase);

    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 14), lampShadeMat);
    shade.position.set(w / 2 - 0.24, 0.62, nz);
    group.add(shade);
  });

  return group;
}

function buildSofaLGroup(w: number, h: number): THREE.Group {
  const group = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.02 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.02 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe0e7ff, roughness: 0.82 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.55, metalness: 0.1 });

  // Vertical wing (left side along -X)
  const wingW = 0.92;
  const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.28, h), fabricMat);
  baseLeft.position.set(-w / 2 + wingW / 2, 0.18, 0);
  baseLeft.castShadow = true;
  baseLeft.receiveShadow = true;
  group.add(baseLeft);

  // Bottom horizontal wing (along +Z)
  const botH = 0.92;
  const baseBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, botH), fabricMat);
  baseBot.position.set(0, 0.18, h / 2 - botH / 2);
  baseBot.castShadow = true;
  baseBot.receiveShadow = true;
  group.add(baseBot);

  // Backrests
  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, h), fabricMat);
  backLeft.position.set(-w / 2 + 0.11, 0.4, 0);
  backLeft.castShadow = true;
  group.add(backLeft);

  const backBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, 0.22), fabricMat);
  backBot.position.set(0, 0.4, h / 2 - 0.11);
  backBot.castShadow = true;
  group.add(backBot);

  // Armrest on right end
  const armRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, botH), fabricMat);
  armRight.position.set(w / 2 - 0.09, 0.31, h / 2 - botH / 2);
  armRight.castShadow = true;
  group.add(armRight);

  // Seat cushions
  const seatCushionLeft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, h - 0.24), cushionMat);
  seatCushionLeft.position.set(-w / 2 + 0.54, 0.37, -0.06);
  seatCushionLeft.castShadow = true;
  group.add(seatCushionLeft);

  const seatCushionBot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.38, 0.14, 0.68), cushionMat);
  seatCushionBot.position.set(0.08, 0.37, h / 2 - 0.54);
  seatCushionBot.castShadow = true;
  group.add(seatCushionBot);

  // Accent pillow
  const throwPillow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.14), accentMat);
  throwPillow.position.set(w / 2 - 0.42, 0.56, h / 2 - 0.32);
  throwPillow.rotation.set(-0.22, -0.35, 0);
  group.add(throwPillow);

  // 4 grounded corner legs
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

  // Lower cabinet body (faces -Z into living room)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, h * 0.62), ebonyMat);
  lowerBody.position.set(0, 0.36, h * 0.14);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Upper upright soundboard
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, h * 0.48), ebonyMat);
  upperBody.position.set(0, 0.94, h * 0.22);
  upperBody.castShadow = true;
  group.add(upperBody);

  // Keybed shelf jutting forward
  const keybed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, h * 0.45), ebonyMat);
  keybed.position.set(0, 0.72, -h * 0.12);
  keybed.castShadow = true;
  group.add(keybed);

  // Piano keys surface
  const keysMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h * 0.34), keysMat);
  keysMesh.rotation.x = -Math.PI / 2;
  keysMesh.position.set(0, 0.765, -h * 0.14);
  group.add(keysMesh);

  // Pedals
  [-0.08, 0, 0.08].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.08), brassMat);
    pedal.position.set(px, 0.05, -0.04);
    group.add(pedal);
  });

  // Bench in front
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
  id: FloorPlanRoomId;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

export function HouseMap3D({
  selectedRoomId,
  onSelectRoom,
  showFurniture,
  showRobotAndNoGo,
  showLabels,
  isDark = false,
  focusRequest,
}: HouseMap3DProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [highWalls, setHighWalls] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('iso');
  const [simulateRobot, setSimulateRobot] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  // Reactive refs so Three.js mount stays stable across React updates
  const selectedRoomIdRef = useRef<FloorPlanRoomId | null>(selectedRoomId);
  selectedRoomIdRef.current = selectedRoomId;
  const showFurnitureRef = useRef(showFurniture);
  showFurnitureRef.current = showFurniture;
  const showRobotRef = useRef(showRobotAndNoGo);
  showRobotRef.current = showRobotAndNoGo;
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const highWallsRef = useRef(highWalls);
  highWallsRef.current = highWalls;
  const simulateRobotRef = useRef(simulateRobot);
  simulateRobotRef.current = simulateRobot;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const onSelectRoomRef = useRef(onSelectRoom);
  onSelectRoomRef.current = onSelectRoom;

  const sceneApiRef = useRef<{
    requestRender: () => void;
    applyTheme: (dark: boolean) => void;
    syncVisibility: () => void;
    syncSelectedHighlight: (roomId: FloorPlanRoomId | null) => void;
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
    scene.fog = new THREE.FogExp2(isDarkRef.current ? darkBgHex : lightBgHex, 0.013);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.15, 120);
    camera.position.set(...ROOM_CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ROOM_CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

    // 3-Point Architectural Lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.72);
    hemiLight.position.set(0, 14, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.45);
    keyLight.position.set(8.5, 16, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    const d = 10.5;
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

    // Grounded Plinth & Surrounding Matte Backdrop Plane (prevents floating void)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const parquetTex = createProceduralWoodTexture(maxAniso);
    const bathTileTex = createProceduralTileTexture('#e2ecf4', '#cbd5e1', 8, maxAniso);
    const kitchenTileTex = createProceduralTileTexture('#e9e5f5', '#cbd5e1', 6, maxAniso);
    const corridorTex = createProceduralTileTexture('#dcecf7', '#bdd4e7', 6, maxAniso);
    const rugTex = createRugTexture(maxAniso);
    const noGoTex = createNoGoStripeTexture(maxAniso);
    const pianoKeysTex = createPianoKeysTexture(maxAniso);

    const surroundMat = new THREE.MeshStandardMaterial({
      color: isDarkRef.current ? 0x171b22 : 0xe2e8f0,
      roughness: 0.94,
      metalness: 0,
    });
    const surroundGround = new THREE.Mesh(new THREE.CircleGeometry(38, 48), surroundMat);
    surroundGround.rotation.x = -Math.PI / 2;
    surroundGround.position.y = -0.14;
    surroundGround.receiveShadow = true;
    scene.add(surroundGround);

    const floorMaterials: Record<string, THREE.MeshStandardMaterial> = {
      parquet: new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.56, metalness: 0.04 }),
      corridor: new THREE.MeshStandardMaterial({ map: corridorTex, roughness: 0.42, metalness: 0.05 }),
      tile_bath: new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.34, metalness: 0.06 }),
      tile_kitchen: new THREE.MeshStandardMaterial({ map: kitchenTileTex, roughness: 0.36, metalness: 0.06 }),
      tile_utility: new THREE.MeshStandardMaterial({ map: corridorTex, roughness: 0.5, metalness: 0.04 }),
    };

    const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, metalness: 0.02 });
    const wallCapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.1 });

    // Room Floor Slabs + Selection Highlights + Raycast Proxies
    const hitMeshes: THREE.Mesh[] = [];
    const roomHighlightMeshes = new Map<FloorPlanRoomId, THREE.Mesh[]>();

    for (const room of FLOORPLAN_ROOMS) {
      const hlList: THREE.Mesh[] = [];
      const hlMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(room.accentColor),
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      for (const r of room.rects) {
        const cx = mapTo3dX(r.x + r.w / 2);
        const cz = mapTo3dZ(r.y + r.h / 2);

        // Structural floor plinth beneath room
        const slab = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.14, r.h), slabMat);
        slab.position.set(cx, -0.07, cz);
        slab.receiveShadow = true;
        scene.add(slab);

        // Finished floor surface at y = 0.005
        const floorMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(r.w, r.h),
          floorMaterials[room.floorKind] || floorMaterials.parquet
        );
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(cx, 0.004, cz);
        floorMesh.receiveShadow = true;
        floorMesh.layers.enable(1);
        floorMesh.userData.roomId = room.id;
        scene.add(floorMesh);
        hitMeshes.push(floorMesh);

        // Selection highlight overlay
        const hlMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w - 0.06, r.h - 0.06), hlMat);
        hlMesh.rotation.x = -Math.PI / 2;
        hlMesh.position.set(cx, 0.012, cz);
        hlMesh.visible = selectedRoomIdRef.current === room.id;
        scene.add(hlMesh);
        hlList.push(hlMesh);
      }

      roomHighlightMeshes.set(room.id, hlList);
    }

    // Extruded Architectural Walls inside a scalable pivot group (`y = 0`)
    const wallsPivot = new THREE.Group();
    const WALL_UNIT_HEIGHT = 1.0;
    const WALL_THICK = 0.12;
    const WALL_EXT_THICK = 0.15;

    for (const w of FLOORPLAN_WALLS) {
      const dx = w.x2 - w.x1;
      const dz = w.y2 - w.y1;
      const len = Math.hypot(dx, dz);
      if (len < 0.02) continue;

      const thick = w.exterior ? WALL_EXT_THICK : WALL_THICK;
      const midX = mapTo3dX((w.x1 + w.x2) / 2);
      const midZ = mapTo3dZ((w.y1 + w.y2) / 2);
      const angle = -Math.atan2(dz, dx);

      const wallUnit = new THREE.Group();
      wallUnit.position.set(midX, 0, midZ);
      wallUnit.rotation.y = angle;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(len + thick * 0.45, WALL_UNIT_HEIGHT, thick),
        wallMat
      );
      body.position.y = WALL_UNIT_HEIGHT / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      wallUnit.add(body);

      // Subtle architectural top trim
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(len + thick * 0.46, 0.025, thick + 0.012),
        wallCapMat
      );
      cap.position.y = WALL_UNIT_HEIGHT + 0.01;
      wallUnit.add(cap);

      wallsPivot.add(wallUnit);
    }

    const initialWallScaleY = highWallsRef.current ? 2.45 : 0.42;
    wallsPivot.scale.y = initialWallScaleY;
    scene.add(wallsPivot);

    // Furniture Group
    const furnitureGroup = new THREE.Group();
    // Living Room Rug
    const rugMesh = new THREE.Mesh(
      new THREE.BoxGeometry(FLOORPLAN_RUG.w, 0.018, FLOORPLAN_RUG.h),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9, metalness: 0 })
    );
    rugMesh.position.set(
      mapTo3dX(FLOORPLAN_RUG.x + FLOORPLAN_RUG.w / 2),
      0.016,
      mapTo3dZ(FLOORPLAN_RUG.y + FLOORPLAN_RUG.h / 2)
    );
    rugMesh.receiveShadow = true;
    furnitureGroup.add(rugMesh);

    for (const item of FLOORPLAN_FURNITURE) {
      const cx = mapTo3dX(item.x + item.w / 2);
      const cz = mapTo3dZ(item.y + item.h / 2);
      let model: THREE.Group | null = null;

      switch (item.kind) {
        case 'double_bed':
          model = buildDoubleBedGroup(item.w, item.h);
          break;
        case 'sofa_l':
          model = buildSofaLGroup(item.w, item.h);
          break;
        case 'sofa_2':
          model = buildSofa2Group(item.w, item.h);
          break;
        case 'piano':
          model = buildPianoGroup(item.w, item.h, pianoKeysTex);
          break;
        case 'coffee_table':
          model = buildTableGroup(item.w, item.h, false);
          break;
        case 'desk_lamp':
          model = buildTableGroup(item.w, item.h, true);
          break;
        case 'toilet':
          model = buildToiletGroup(item.w, item.h);
          break;
        case 'vanity':
          model = buildVanityGroup(item.w, item.h);
          break;
        case 'kitchen_counter':
          model = buildKitchenCounterGroup(item.w, item.h);
          break;
        case 'shelf':
          model = buildShelfGroup(item.w, item.h);
          break;
        default:
          break;
      }

      if (model) {
        model.position.set(cx, 0.004, cz);
        furnitureGroup.add(model);
      }
    }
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

    robotGroupContainer.visible = showRobotRef.current;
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
      if (!showLabelsRef.current || !containerEl) {
        setProjectedLabels((prev) => (prev.length === 0 ? prev : []));
        return;
      }
      const width = containerEl.clientWidth || 1;
      const height = containerEl.clientHeight || 1;
      const next: ProjectedLabel[] = [];
      for (const room of FLOORPLAN_ROOMS) {
        _projVec.set(mapTo3dX(room.labelPos.x), 0.25, mapTo3dZ(room.labelPos.y));
        _projVec.project(camera);
        const visible = _projVec.z >= -1 && _projVec.z <= 1;
        next.push({
          id: room.id,
          label: room.shortName,
          x: ((_projVec.x + 1) / 2) * width,
          y: ((-_projVec.y + 1) / 2) * height,
          visible,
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

        // Smooth wall height transition
        const targetWallScaleY = highWallsRef.current ? 2.45 : 0.42;
        if (Math.abs(currentWallScaleY - targetWallScaleY) > 0.004) {
          currentWallScaleY = THREE.MathUtils.damp(currentWallScaleY, targetWallScaleY, 9, delta);
          wallsPivot.scale.y = currentWallScaleY;
          needsMoreFrames = true;
        } else if (currentWallScaleY !== targetWallScaleY) {
          currentWallScaleY = targetWallScaleY;
          wallsPivot.scale.y = targetWallScaleY;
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
        if (simulateRobotRef.current && showRobotRef.current && FLOORPLAN_ROBOT_PATH.length >= 2) {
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
        requestRender();
      },
      syncVisibility: () => {
        furnitureGroup.visible = showFurnitureRef.current;
        robotGroupContainer.visible = showRobotRef.current;
        if (!showRobotRef.current) {
          robotUnit.position.set(
            mapTo3dX(FLOORPLAN_ROBOT_POSITION.x),
            0.004,
            mapTo3dZ(FLOORPLAN_ROBOT_POSITION.y)
          );
        }
        requestRender();
      },
      syncSelectedHighlight: (roomId: FloorPlanRoomId | null) => {
        for (const [id, meshes] of roomHighlightMeshes.entries()) {
          const active = id === roomId;
          for (const m of meshes) m.visible = active;
        }
        requestRender();
      },
      animateCameraTo: (pos, target) => {
        _cameraPosGoal.set(pos[0], pos[1], pos[2]);
        _targetPosGoal.set(target[0], target[1], target[2]);
        cameraAnim.active = true;
        requestRender();
      },
      focusRoom: (roomId) => {
        const room = FLOORPLAN_ROOMS.find((r) => r.id === roomId);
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

    // Click / Tap Raycasting (Layer 1 floor hit proxies)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!downPt) return;
      const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (moved > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const hitRoomId = hits[0].object.userData.roomId as FloorPlanRoomId | undefined;
        if (hitRoomId) {
          triggerHaptic('selection');
          onSelectRoomRef.current(selectedRoomIdRef.current === hitRoomId ? null : hitRoomId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // WebGL Context Loss Safety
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

    // Resize Observer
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
      sceneApiRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      [
        parquetTex,
        bathTileTex,
        kitchenTileTex,
        corridorTex,
        rugTex,
        noGoTex,
        pianoKeysTex,
        envTex,
      ].forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, []);

  // React prop bridges -> Three.js imperative updates (without tearing down WebGL)
  useEffect(() => {
    sceneApiRef.current?.applyTheme(isDark);
  }, [isDark]);

  useEffect(() => {
    sceneApiRef.current?.syncVisibility();
  }, [showFurniture, showRobotAndNoGo]);

  useEffect(() => {
    sceneApiRef.current?.syncSelectedHighlight(selectedRoomId);
  }, [selectedRoomId]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [showLabels, highWalls, simulateRobot]);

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
    <div className="relative w-full h-full min-h-[440px] sm:min-h-[560px] overflow-hidden bg-slate-100 dark:bg-[#111419] select-none">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0" />

      {/* Semantic Projected Room Labels (no backdrop-filter over WebGL) */}
      {showLabels && !webglError && !contextLost && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {projectedLabels.map((lbl) => {
            if (!lbl.visible) return null;
            const isSelected = selectedRoomId === lbl.id;
            return (
              <div
                key={lbl.id}
                style={{
                  transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -50%)`,
                }}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap border shadow-xs transition-colors ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-500 dark:bg-brand-400 dark:text-slate-950 dark:border-brand-300'
                    : 'bg-white/95 text-slate-900 border-slate-300/80 dark:bg-slate-900/95 dark:text-stone-100 dark:border-white/15'
                }`}
              >
                {lbl.label}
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
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(94%,720px)] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setDockCollapsed((prev) => !prev);
          }}
          className="pointer-events-auto mb-1.5 min-h-[28px] px-3 py-1 rounded-t-xl rounded-b-md bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-stone-200 border border-slate-200/90 dark:border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm whitespace-nowrap hover:bg-white dark:hover:bg-slate-800 transition-colors"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              <span>Mostra comandi 3D</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              <span>Nascondi comandi</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/15 shadow-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
            {/* Camera Presets */}
            <div className="flex items-center gap-1 flex-wrap">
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
            <div className="flex items-center gap-1.5 flex-wrap">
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
                {highWalls ? 'Muri alti' : 'Muri bassi'}
              </button>

              {showRobotAndNoGo && (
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
