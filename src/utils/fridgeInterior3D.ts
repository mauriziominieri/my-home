import * as THREE from 'three';

export interface FridgeInteriorBuildParams {
  W: number;
  D: number;
  floorY: number;
  plinthH: number;
  lowerDoorH: number;
  upperDoorH: number;
  gapH: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  colWhiteMat: THREE.Material;
}

export interface FridgeInteriorBuildResult {
  carcassGroup: THREE.Group;
  upperInteriorGroup: THREE.Group;
  lowerInteriorGroup: THREE.Group;
  upperDoorRackGroup: THREE.Group;
  freezerDrawers: THREE.Group[];
  freezerDrawerClickMeshes: THREE.Mesh[];
  carcassClickMeshes: THREE.Mesh[];
  highlightMat: THREE.LineBasicMaterial;
  highlightBox: THREE.LineSegments;
}

function makeLabelTexture(
  bg: string,
  bandColor: string,
  title: string,
  subtitle: string,
  textColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 192;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bandColor;
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, 18);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(subtitle, w / 2, 78);

    ctx.strokeStyle = bandColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeFrozenPackTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  bandHex: string,
  textHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = bandHex;
    ctx.fillRect(0, 0, w, 40);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`❄ ${subtitle}`, w / 2, 20);

    ctx.fillStyle = textHex;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(title, w / 2, h * 0.56);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeFreezerFrontLabel(label: string, maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 48;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(14, 116, 144, 0.72)';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`❄ ${label}`, w / 2, h / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRearTowerTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Top small display badge
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(24, 16, 80, 32);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4°C', w / 2, 32);

    // Multi-flow air vent louvers
    ctx.fillStyle = '#94a3b8';
    for (let y = 70; y < h - 20; y += 18) {
      ctx.fillRect(22, y, 36, 7);
      ctx.fillRect(70, y, 36, 7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Animates the 3 sliding freezer drawers along +Z (clamped safely to 0 whenever
 * the lower freezer door is nearly closed so drawers never poke through).
 */
export function applyFreezerDrawerAnimations(
  drawers: THREE.Group[],
  ratios: [number, number, number],
  freezerDoorRatio: number
): void {
  const doorAllow = Math.max(0, Math.min(1, (freezerDoorRatio - 0.55) / 0.35));
  for (let i = 0; i < drawers.length; i++) {
    const g = drawers[i];
    if (!g) continue;
    const raw = Math.max(0, Math.min(1, ratios[i] ?? 0));
    const effective = raw * doorAllow;
    const eased = effective * effective * (3 - 2 * effective);
    g.position.z = eased * 0.3;
  }
}

/**
 * Builds the hollow insulated refrigerator & freezer carcass, stocked upper fridge shelves,
 * upper door racks (egg tray on top, sauces middle, water & drinks on bottom), and
 * lower freezer with 3 individually openable stocked drawers.
 */
export function buildFridgeAndFreezer3D(
  params: FridgeInteriorBuildParams
): FridgeInteriorBuildResult {
  const {
    W,
    D,
    floorY,
    plinthH,
    lowerDoorH,
    upperDoorH,
    gapH,
    isDark,
    isSoftwareGl,
    maxAnisotropy,
    colWhiteMat,
  } = params;

  const carcassGroup = new THREE.Group();
  const upperInteriorGroup = new THREE.Group();
  const lowerInteriorGroup = new THREE.Group();
  const upperDoorRackGroup = new THREE.Group();
  const freezerDrawers: THREE.Group[] = [];
  const freezerDrawerClickMeshes: THREE.Mesh[] = [];
  const carcassClickMeshes: THREE.Mesh[] = [];

  // Shared geometry dimensions (local +Z faces East into kitchen; +X points North)
  const frontZ = D / 2 - 0.022; // Back side of closed doors
  const backOuterZ = -D / 2;
  const carcassDepth = frontZ - backOuterZ; // ~0.613 m
  const wallT = 0.044; // Side insulation thickness
  const topBotT = 0.04;
  const divT = 0.044; // Insulated divider between freezer and fridge
  const backT = 0.048;

  const innerW = W - wallT * 2; // ~0.712 m
  const innerBackZ = backOuterZ + backT; // ~ -0.2695 m
  const totalDoorH = lowerDoorH + gapH + upperDoorH;
  const lowerBottomY = floorY + plinthH;
  const lowerTopY = lowerBottomY + lowerDoorH;
  const upperBottomY = lowerTopY + gapH;
  const upperTopY = upperBottomY + upperDoorH;

  // Materials
  const linerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xdfe9f5 : 0xf6fafe,
    roughness: 0.28,
    metalness: 0.02,
  });
  const gasketMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.55,
    metalness: 0.05,
  });
  const glassShelfMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.1,
    metalness: 0.08,
    transparent: true,
    opacity: 0.5,
  });
  const shelfTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.72,
  });
  const rackPlasticMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.18,
    metalness: 0.06,
    transparent: true,
    opacity: 0.62,
  });
  const rackRailMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.12,
  });
  const drawerFrontMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.16,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
  });
  const drawerTubMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.32,
    metalness: 0.03,
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });

  // =========================================================================
  // 1. HOLLOW INSULATED CABINET CARCASS (left, right, back, top, bottom, mid)
  // =========================================================================
  const addWall = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    registerClick = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    carcassGroup.add(m);
    if (registerClick) carcassClickMeshes.push(m);
    return m;
  };

  // Outer left & right walls
  addWall(wallT, totalDoorH, carcassDepth, -W / 2 + wallT / 2, lowerBottomY + totalDoorH / 2, (backOuterZ + frontZ) / 2, colWhiteMat);
  addWall(wallT, totalDoorH, carcassDepth, W / 2 - wallT / 2, lowerBottomY + totalDoorH / 2, (backOuterZ + frontZ) / 2, colWhiteMat);
  // Outer back wall
  addWall(W - 0.004, totalDoorH, backT, 0, lowerBottomY + totalDoorH / 2, backOuterZ + backT / 2, colWhiteMat);
  // Top ceiling panel
  addWall(W - 0.004, topBotT, carcassDepth, 0, upperTopY - topBotT / 2, (backOuterZ + frontZ) / 2, colWhiteMat);
  // Bottom floor panel
  addWall(W - 0.004, topBotT, carcassDepth, 0, lowerBottomY + topBotT / 2, (backOuterZ + frontZ) / 2, colWhiteMat);
  // Insulated center divider between freezer and fridge
  addWall(W - 0.008, divT, carcassDepth, 0, lowerTopY + gapH / 2, (backOuterZ + frontZ) / 2, colWhiteMat);

  // Bright glossy interior liner plates (back, left, right, ceilings)
  const upperInnerMinY = upperBottomY + divT / 2;
  const upperInnerMaxY = upperTopY - topBotT;
  const upperInnerH = upperInnerMaxY - upperInnerMinY;
  const upperMidY = (upperInnerMinY + upperInnerMaxY) / 2;

  const lowerInnerMinY = lowerBottomY + topBotT;
  const lowerInnerMaxY = lowerTopY - divT / 2;
  const lowerInnerH = lowerInnerMaxY - lowerInnerMinY;
  const lowerMidY = (lowerInnerMinY + lowerInnerMaxY) / 2;

  const innerMidZ = (innerBackZ + frontZ) / 2;
  const innerDepthFull = frontZ - innerBackZ; // ~0.565 m

  const addLiner = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), linerMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    carcassGroup.add(m);
  };

  // Upper liner
  addLiner(innerW, upperInnerH, 0.006, 0, upperMidY, innerBackZ + 0.003);
  addLiner(0.006, upperInnerH, innerDepthFull, -innerW / 2 + 0.003, upperMidY, innerMidZ);
  addLiner(0.006, upperInnerH, innerDepthFull, innerW / 2 - 0.003, upperMidY, innerMidZ);
  addLiner(innerW, 0.006, innerDepthFull, 0, upperInnerMaxY - 0.003, innerMidZ);
  addLiner(innerW, 0.006, innerDepthFull, 0, upperInnerMinY + 0.003, innerMidZ);

  // Lower liner
  addLiner(innerW, lowerInnerH, 0.006, 0, lowerMidY, innerBackZ + 0.003);
  addLiner(0.006, lowerInnerH, innerDepthFull, -innerW / 2 + 0.003, lowerMidY, innerMidZ);
  addLiner(0.006, lowerInnerH, innerDepthFull, innerW / 2 - 0.003, lowerMidY, innerMidZ);
  addLiner(innerW, 0.006, innerDepthFull, 0, lowerInnerMaxY - 0.003, innerMidZ);
  addLiner(innerW, 0.006, innerDepthFull, 0, lowerInnerMinY + 0.003, innerMidZ);

  // Front perimeter rubber seal frames
  const addSealFrame = (minY: number, maxY: number) => {
    const h = maxY - minY;
    const midY = (minY + maxY) / 2;
    const t = 0.012;
    for (const [sw, sh, sx, sy] of [
      [innerW + t * 2, t, 0, maxY + t / 2],
      [innerW + t * 2, t, 0, minY - t / 2],
      [t, h, -innerW / 2 - t / 2, midY],
      [t, h, innerW / 2 + t / 2, midY],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.008), gasketMat);
      m.position.set(sx, sy, frontZ - 0.002);
      carcassGroup.add(m);
    }
  };
  addSealFrame(upperInnerMinY, upperInnerMaxY);
  addSealFrame(lowerInnerMinY, lowerInnerMaxY);

  // Selection outline matching full exterior column
  const highlightMat = new THREE.LineBasicMaterial({
    color: 0x6366f1,
    transparent: true,
    opacity: 0,
  });
  const highlightBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.012, totalDoorH + plinthH + 0.01, D + 0.02)),
    highlightMat
  );
  highlightBox.position.set(0, floorY + (totalDoorH + plinthH) / 2, 0);

  // =========================================================================
  // 2. UPPER FRIDGE INTERIOR (recessed behind door racks: z <= frontZ - 0.13)
  // =========================================================================
  const shelfFrontZ = frontZ - 0.132; // Clears door balconies cleanly when closed
  const shelfBackZ = innerBackZ + 0.018;
  const shelfDepth = shelfFrontZ - shelfBackZ; // ~0.415 m
  const shelfMidZ = (shelfBackZ + shelfFrontZ) / 2;

  // Rear Multi-Flow cooling tower & 4°C panel
  const towerTex = makeRearTowerTexture(maxAnisotropy);
  const rearTower = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, upperInnerH * 0.62, 0.016),
    [
      linerMat,
      linerMat,
      linerMat,
      linerMat,
      new THREE.MeshBasicMaterial({ map: towerTex }),
      linerMat,
    ]
  );
  rearTower.position.set(0, upperInnerMinY + upperInnerH * 0.62, innerBackZ + 0.01);
  upperInteriorGroup.add(rearTower);

  // Interior cool-white ceiling LED bar
  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(innerW * 0.68, 0.012, 0.032),
    ledStripMat
  );
  ledBar.position.set(0, upperInnerMaxY - 0.014, shelfMidZ + 0.06);
  upperInteriorGroup.add(ledBar);

  // Two clear crisper drawers at bottom of upper fridge
  const crisperH = 0.21;
  const crisperY = upperInnerMinY + crisperH / 2 + 0.012;
  const crisperW = (innerW - 0.038) / 2;
  for (const [idx, cx] of [
    [-crisperW / 2 - 0.006, -crisperW / 2 - 0.006],
    [crisperW / 2 + 0.006, crisperW / 2 + 0.006],
  ] as const) {
    // Drawer bin
    const bin = new THREE.Mesh(
      new THREE.BoxGeometry(crisperW, crisperH, shelfDepth - 0.01),
      rackPlasticMat
    );
    bin.position.set(cx, crisperY, shelfMidZ);
    upperInteriorGroup.add(bin);

    const binEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(crisperW, crisperH, shelfDepth - 0.01)),
      new THREE.LineBasicMaterial({ color: 0x93c5fd })
    );
    binEdge.position.copy(bin.position);
    upperInteriorGroup.add(binEdge);

    // Handle slot on top front edge
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(crisperW * 0.42, 0.012, 0.014),
      rackRailMat
    );
    handle.position.set(cx, crisperY + crisperH / 2 - 0.018, shelfFrontZ - 0.002);
    upperInteriorGroup.add(handle);

    // Colorful fresh produce visible inside translucent crispers
    if (idx < 0) {
      // Left crisper: lettuce, cucumber, zucchini, broccoli
      const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72 });
      const darkGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });
      const lettuce1 = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), lettuceMat);
      lettuce1.position.set(cx - 0.065, crisperY - 0.015, shelfMidZ + 0.04);
      upperInteriorGroup.add(lettuce1);
      const lettuce2 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), darkGreenMat);
      lettuce2.position.set(cx + 0.07, crisperY - 0.025, shelfMidZ - 0.02);
      upperInteriorGroup.add(lettuce2);
      for (let z = 0; z < 2; z++) {
        const zuc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.019, 0.019, 0.16, 10),
          darkGreenMat
        );
        zuc.rotation.z = Math.PI / 2;
        zuc.rotation.y = 0.25 + z * 0.3;
        zuc.position.set(cx + 0.02, crisperY - 0.04 + z * 0.035, shelfMidZ + 0.09);
        upperInteriorGroup.add(zuc);
      }
    } else {
      // Right crisper: tomatoes, oranges, apples, red/yellow peppers
      const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.34 });
      const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.56 });
      const pepperYMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 });
      for (const [px, py, pz, r, mat] of [
        [-0.08, -0.02, 0.06, 0.042, tomatoMat],
        [0.01, -0.025, 0.08, 0.038, tomatoMat],
        [0.085, -0.02, 0.04, 0.043, orangeMat],
        [-0.03, -0.018, -0.04, 0.044, pepperYMat],
        [0.055, -0.02, -0.06, 0.041, orangeMat],
        [-0.09, -0.03, -0.08, 0.036, tomatoMat],
      ] as const) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        fruit.position.set(cx + px, crisperY + py, shelfMidZ + pz);
        upperInteriorGroup.add(fruit);
      }
    }
  }

  // 3 Glass Shelves above crispers
  const shelfYs = [
    upperInnerMinY + crisperH + 0.022, // Cover shelf over crispers
    upperInnerMinY + crisperH + 0.285, // Middle shelf
    upperInnerMinY + crisperH + 0.565, // Upper shelf
  ];

  const addGlassShelf = (y: number) => {
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(innerW - 0.016, 0.009, shelfDepth),
      glassShelfMat
    );
    pane.position.set(0, y, shelfMidZ);
    upperInteriorGroup.add(pane);

    const frontTrim = new THREE.Mesh(
      new THREE.BoxGeometry(innerW - 0.016, 0.013, 0.012),
      shelfTrimMat
    );
    frontTrim.position.set(0, y, shelfFrontZ);
    upperInteriorGroup.add(frontTrim);
    return y + 0.0045; // Top surface Y
  };

  // --- SHELF 0 (just above crispers): Milk, jars, cheese, meal-prep boxes, mozzarella ---
  const s0Y = addGlassShelf(shelfYs[0]);

  const milkTex = makeLabelTexture('#f8fafc', '#0284c7', 'LATTE', '1L', '#0c4a6e', maxAnisotropy);
  const milkCarton = new THREE.Mesh(
    new THREE.BoxGeometry(0.074, 0.2, 0.074),
    [
      new THREE.MeshStandardMaterial({ map: milkTex, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ map: milkTex, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ map: milkTex, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ map: milkTex, roughness: 0.48 }),
    ]
  );
  milkCarton.position.set(-0.24, s0Y + 0.1, shelfMidZ - 0.02);
  upperInteriorGroup.add(milkCarton);
  const milkCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.012, 10),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
  );
  milkCap.position.set(-0.24, s0Y + 0.206, shelfMidZ + 0.004);
  upperInteriorGroup.add(milkCap);

  // Two glass jars (pesto & tomato sugo)
  for (const [jx, jz, bodyColor, lidColor] of [
    [-0.12, shelfMidZ + 0.05, 0x22c55e, 0xd4d4d8],
    [-0.03, shelfMidZ + 0.02, 0xdc2626, 0xca8a04],
  ] as const) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.105, 12),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35 })
    );
    jar.position.set(jx, s0Y + 0.0525, jz);
    upperInteriorGroup.add(jar);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.014, 12),
      new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.32, metalness: 0.72 })
    );
    lid.position.set(jx, s0Y + 0.11, jz);
    upperInteriorGroup.add(lid);
  }

  // Round mozzarella bowl
  const mozzTub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.048, 0.068, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36 })
  );
  mozzTub.position.set(0.09, s0Y + 0.034, shelfMidZ + 0.06);
  upperInteriorGroup.add(mozzTub);
  const mozzLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.057, 0.057, 0.008, 14),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 })
  );
  mozzLid.position.set(0.09, s0Y + 0.072, shelfMidZ + 0.06);
  upperInteriorGroup.add(mozzLid);

  // Stacked meal-prep food containers & sliced ham pack
  const prepBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.065, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 })
  );
  prepBox.position.set(0.22, s0Y + 0.0325, shelfMidZ - 0.04);
  upperInteriorGroup.add(prepBox);
  const prepLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.166, 0.012, 0.126),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 })
  );
  prepLid.position.set(0.22, s0Y + 0.071, shelfMidZ - 0.04);
  upperInteriorGroup.add(prepLid);

  const hamPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.022, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.38 })
  );
  hamPack.position.set(0.23, s0Y + 0.011, shelfMidZ + 0.09);
  upperInteriorGroup.add(hamPack);

  // --- SHELF 1 (middle): Yogurt cups, berry bowl, wine bottle, cheese wedge, lasagne tray ---
  const s1Y = addGlassShelf(shelfYs[1]);

  // White wine / prosecco bottle lying slightly angled on right back
  const wineGroup = new THREE.Group();
  wineGroup.position.set(0.21, s1Y + 0.038, shelfMidZ - 0.04);
  wineGroup.rotation.x = Math.PI / 2;
  wineGroup.rotation.z = 0.25;
  const wineBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.19, 12),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.16, metalness: 0.15 })
  );
  wineGroup.add(wineBody);
  const wineNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.026, 0.085, 10),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.16 })
  );
  wineNeck.position.set(0, 0.13, 0);
  wineGroup.add(wineNeck);
  const wineFoil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0145, 0.0145, 0.035, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.78 })
  );
  wineFoil.position.set(0, 0.16, 0);
  wineGroup.add(wineFoil);
  upperInteriorGroup.add(wineGroup);

  // Greek yogurt cups (2x2 neat pack)
  for (const [yx, yz, lidCol] of [
    [-0.25, shelfMidZ + 0.04, 0x0ea5e9],
    [-0.17, shelfMidZ + 0.04, 0xec4899],
    [-0.25, shelfMidZ - 0.05, 0x0ea5e9],
    [-0.17, shelfMidZ - 0.05, 0x22c55e],
  ] as const) {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.026, 0.072, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 })
    );
    cup.position.set(yx, s1Y + 0.036, yz);
    upperInteriorGroup.add(cup);
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.033, 0.004, 12),
      new THREE.MeshStandardMaterial({ color: lidCol, roughness: 0.32 })
    );
    top.position.set(yx, s1Y + 0.074, yz);
    upperInteriorGroup.add(top);
  }

  // White ceramic bowl with fresh strawberries / berries
  const berryBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.058, 0.068, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
  );
  berryBowl.position.set(-0.02, s1Y + 0.034, shelfMidZ + 0.04);
  upperInteriorGroup.add(berryBowl);
  for (const [bx, bz, c] of [
    [-0.03, 0.02, 0xdc2626],
    [0.02, 0.03, 0xb91c1c],
    [0.0, -0.02, 0xdc2626],
    [0.04, -0.01, 0x7e22ce],
    [-0.04, -0.02, 0x6b21a8],
  ] as const) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 8, 8),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
    );
    b.position.set(-0.02 + bx, s1Y + 0.07, shelfMidZ + 0.04 + bz);
    upperInteriorGroup.add(b);
  }

  // Parmigiano cheese wedge
  const cheese = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.058, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.62 })
  );
  cheese.position.set(0.11, s1Y + 0.029, shelfMidZ + 0.08);
  cheese.rotation.y = 0.22;
  upperInteriorGroup.add(cheese);

  // Two chilled soda/beer cans
  for (const [cx, col] of [
    [0.24, 0xdc2626],
    [0.295, 0x16a34a],
  ] as const) {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.112, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.24, metalness: 0.68 })
    );
    can.position.set(cx, s1Y + 0.056, shelfMidZ + 0.08);
    upperInteriorGroup.add(can);
  }

  // --- SHELF 2 (upper): Glass baking dish, orange juice pitcher, ricotta & leftovers ---
  const s2Y = addGlassShelf(shelfYs[2]);

  // Casserole pot / stainless dish with lid
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.088, 0.095, 16),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 })
  );
  dish.position.set(-0.18, s2Y + 0.0475, shelfMidZ - 0.02);
  upperInteriorGroup.add(dish);
  const dishKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  dishKnob.position.set(-0.18, s2Y + 0.105, shelfMidZ - 0.02);
  upperInteriorGroup.add(dishKnob);

  // Orange juice carton
  const ojTex = makeLabelTexture('#fff7ed', '#f97316', 'SUCCO', 'ARANCIA', '#c2410c', maxAnisotropy);
  const ojCarton = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.195, 0.072),
    [
      new THREE.MeshStandardMaterial({ map: ojTex, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: ojTex, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: ojTex, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: ojTex, roughness: 0.45 }),
    ]
  );
  ojCarton.position.set(0.02, s2Y + 0.0975, shelfMidZ - 0.03);
  upperInteriorGroup.add(ojCarton);

  // Ricotta & butter tubs
  const ricotta = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.044, 0.088, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  ricotta.position.set(0.14, s2Y + 0.044, shelfMidZ + 0.05);
  upperInteriorGroup.add(ricotta);

  // Aluminum leftovers tray / lasagna
  const foilTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.058, 0.115),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.32, metalness: 0.78 })
  );
  foilTray.position.set(0.22, s2Y + 0.029, shelfMidZ - 0.05);
  upperInteriorGroup.add(foilTray);

  // Small blue water carafe at front-left
  const carafe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.046, 0.16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.12,
      transparent: true,
      opacity: 0.68,
    })
  );
  carafe.position.set(-0.04, s2Y + 0.08, shelfMidZ + 0.09);
  upperInteriorGroup.add(carafe);

  // =========================================================================
  // 3. UPPER DOOR RACKS (inside upperPivot: local x ∈ [0, W], z < -0.011)
  //    Top balcony: EGG TRAY (mensoletta uova)
  //    Middle balcony: Condiments / butter / sauces
  //    Bottom balcony: WATER & DRINKS (acqua e bibite)
  // =========================================================================
  const doorInnerX = W / 2; // Center of door along X inside upperPivot
  const doorInnerZ = -0.011; // Inner face of the door slab
  const rackW = innerW - 0.06;
  const rackD = 0.098;
  const rackCz = doorInnerZ - rackD / 2;

  const buildDoorBalcony = (centerY: number, wallH: number, hasRetainerBar = true) => {
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(rackW, 0.01, rackD),
      rackPlasticMat
    );
    floor.position.set(doorInnerX, centerY, rackCz);
    upperDoorRackGroup.add(floor);

    const railBack = new THREE.Mesh(
      new THREE.BoxGeometry(rackW, wallH, 0.008),
      rackPlasticMat
    );
    railBack.position.set(doorInnerX, centerY + wallH / 2, rackCz - rackD / 2 + 0.004);
    upperDoorRackGroup.add(railBack);

    for (const sx of [-rackW / 2 + 0.005, rackW / 2 - 0.005]) {
      const side = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, wallH, rackD),
        rackPlasticMat
      );
      side.position.set(doorInnerX + sx, centerY + wallH / 2, rackCz);
      upperDoorRackGroup.add(side);
    }

    if (hasRetainerBar) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(rackW, 0.012, 0.012),
        rackRailMat
      );
      bar.position.set(doorInnerX, centerY + wallH - 0.004, rackCz - rackD / 2 + 0.006);
      upperDoorRackGroup.add(bar);
    }

    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(rackW, wallH, rackD)),
      new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.5 })
    );
    outline.position.set(doorInnerX, centerY + wallH / 2, rackCz);
    upperDoorRackGroup.add(outline);
  };

  // --- TOP DOOR BALCONY: Classic Egg Rack (mensoletta uova) ---
  const eggBalconyY = upperDoorH * 0.28;
  buildDoorBalcony(eggBalconyY, 0.056);

  // Molded white egg tray holding 10 realistic oval eggs (2 rows × 5)
  const eggTrayW = Math.min(0.28, rackW * 0.48);
  const eggTray = new THREE.Mesh(
    new THREE.BoxGeometry(eggTrayW, 0.016, 0.076),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  eggTray.position.set(doorInnerX - rackW * 0.16, eggBalconyY + 0.013, rackCz);
  upperDoorRackGroup.add(eggTray);

  const eggLightMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 });
  const eggBrownMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa0, roughness: 0.48 });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const ex =
        doorInnerX -
        rackW * 0.16 -
        eggTrayW * 0.38 +
        (col / 4) * (eggTrayW * 0.76);
      const ez = rackCz + (row === 0 ? -0.019 : 0.019);
      const egg = new THREE.Mesh(
        new THREE.SphereGeometry(0.0185, 10, 10),
        (row + col) % 3 === 0 ? eggBrownMat : eggLightMat
      );
      egg.scale.set(0.88, 1.24, 0.88);
      egg.position.set(ex, eggBalconyY + 0.036, ez);
      upperDoorRackGroup.add(egg);
    }
  }

  // Hinged clear protective cover tilted slightly open above eggs
  const eggLid = new THREE.Mesh(
    new THREE.BoxGeometry(eggTrayW + 0.004, 0.004, 0.076),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.1,
      transparent: true,
      opacity: 0.38,
    })
  );
  eggLid.position.set(doorInnerX - rackW * 0.16, eggBalconyY + 0.072, rackCz + 0.022);
  eggLid.rotation.x = 0.65;
  upperDoorRackGroup.add(eggLid);

  // Butter dish right beside eggs on the top shelf
  const butterBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.012, 0.068),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  butterBase.position.set(doorInnerX + rackW * 0.24, eggBalconyY + 0.011, rackCz);
  upperDoorRackGroup.add(butterBase);
  const butterStick = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.032, 0.048),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 })
  );
  butterStick.position.set(doorInnerX + rackW * 0.24, eggBalconyY + 0.033, rackCz);
  upperDoorRackGroup.add(butterStick);

  // --- MIDDLE DOOR BALCONY: Sauces, Jam, Mustard, Ketchup ---
  const midBalconyY = -0.02;
  buildDoorBalcony(midBalconyY, 0.068);
  for (const [bx, r, bh, bodyColor, capColor] of [
    [-0.21, 0.026, 0.135, 0xdc2626, 0xfef2f2], // Ketchup
    [-0.14, 0.025, 0.125, 0xeab308, 0xca8a04], // Mustard
    [-0.06, 0.03, 0.085, 0x991b1b, 0xd4d4d8], // Jam jar
    [0.04, 0.028, 0.115, 0x16a34a, 0xffffff], // Pesto / herb sauce
    [0.14, 0.026, 0.14, 0xf8fafc, 0x0284c7], // Mayo / cream
    [0.23, 0.024, 0.12, 0x7c2d12, 0x1f2937], // Soy / balsamic
  ] as const) {
    const bBody = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.96, bh, 12),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.34 })
    );
    bBody.position.set(doorInnerX + bx, midBalconyY + 0.005 + bh / 2, rackCz);
    upperDoorRackGroup.add(bBody);

    const bCap = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.56, r * 0.62, 0.02, 10),
      new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.38 })
    );
    bCap.position.set(doorInnerX + bx, midBalconyY + 0.005 + bh + 0.01, rackCz);
    upperDoorRackGroup.add(bCap);
  }

  // --- BOTTOM DOOR BALCONY: Water & Soft Drinks (mensoletta acqua e bibite) ---
  const botBalconyY = -upperDoorH * 0.39;
  buildDoorBalcony(botBalconyY, 0.095);

  const buildPetBottle = (
    offsetX: number,
    heightM: number,
    radius: number,
    liquidColor: number,
    labelColor: number,
    capColor: number,
    transparentLiquid = true
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(doorInnerX + offsetX, botBalconyY + 0.005, rackCz);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.96, heightM * 0.72, 14),
      new THREE.MeshStandardMaterial({
        color: liquidColor,
        roughness: 0.14,
        metalness: 0.06,
        transparent: transparentLiquid,
        opacity: transparentLiquid ? 0.76 : 1,
      })
    );
    body.position.set(0, heightM * 0.36, 0);
    bGroup.add(body);

    // Shoulder taper
    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.36, radius, heightM * 0.22, 14),
      new THREE.MeshStandardMaterial({
        color: liquidColor,
        roughness: 0.14,
        transparent: transparentLiquid,
        opacity: transparentLiquid ? 0.7 : 1,
      })
    );
    shoulder.position.set(0, heightM * 0.72 + heightM * 0.11, 0);
    bGroup.add(shoulder);

    // Color label band
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.0012, radius + 0.0012, heightM * 0.26, 14),
      new THREE.MeshStandardMaterial({ color: labelColor, roughness: 0.44 })
    );
    label.position.set(0, heightM * 0.38, 0);
    bGroup.add(label);

    // Bottle cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.39, radius * 0.39, 0.022, 10),
      new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.36 })
    );
    cap.position.set(0, heightM * 0.94 + 0.011, 0);
    bGroup.add(cap);

    upperDoorRackGroup.add(bGroup);
  };

  // 2 tall water bottles (still & sparkling), 1 cola, 1 orange soda, 1 tea/juice, 1 milk bottle
  buildPetBottle(-0.23, 0.305, 0.036, 0xbae6fd, 0x0284c7, 0x0369a1, true); // Acqua naturale
  buildPetBottle(-0.145, 0.305, 0.036, 0x99f6e4, 0x0d9488, 0x0f766e, true); // Acqua frizzante
  buildPetBottle(-0.06, 0.285, 0.035, 0x3b1a0c, 0xdc2626, 0xb91c1c, false); // Cola
  buildPetBottle(0.025, 0.275, 0.034, 0xf97316, 0xea580c, 0xfacc15, true); // Aranciata
  buildPetBottle(0.11, 0.265, 0.033, 0xb45309, 0xf59e0b, 0x78350f, true); // Thè pesca/limone
  buildPetBottle(0.195, 0.245, 0.034, 0xf8fafc, 0x2563eb, 0x1d4ed8, false); // Latte fresco

  // =========================================================================
  // 4. LOWER FREEZER: 3 Individually Openable & Stocked Drawers (cassettoni)
  // =========================================================================
  const drawerCount = 3;
  const dGap = 0.016;
  const drawerAvailH = lowerInnerH - 0.03 - dGap * (drawerCount - 1);
  const drawerH = drawerAvailH / drawerCount; // ~0.238 m each
  const drawerW = innerW - 0.028;
  const drawerD = innerDepthFull - 0.055; // ~0.51 m deep!
  const drawerBaseZ = innerBackZ + 0.026 + drawerD / 2;

  const drawerLabels = ['CONTORNI', 'PESCE', 'CARNE'];

  for (let i = 0; i < drawerCount; i++) {
    // Index 0 = bottom drawer, 1 = middle drawer, 2 = top drawer
    const yBottom = lowerInnerMinY + 0.016 + i * (drawerH + dGap);
    const drawerPivot = new THREE.Group();
    drawerPivot.position.set(0, yBottom, 0);
    lowerInteriorGroup.add(drawerPivot);

    // Subtle side runner rails inside cabinet
    for (const rx of [-innerW / 2 + 0.012, innerW / 2 - 0.012]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.012, innerDepthFull - 0.04),
        shelfTrimMat
      );
      rail.position.set(rx, yBottom + 0.02, innerMidZ);
      lowerInteriorGroup.add(rail);
    }

    // Drawer solid white bottom + side walls + back wall
    const dWallT = 0.01;
    const tubBot = new THREE.Mesh(
      new THREE.BoxGeometry(drawerW, dWallT, drawerD),
      drawerTubMat
    );
    tubBot.position.set(0, dWallT / 2, drawerBaseZ);
    drawerPivot.add(tubBot);

    const tubBack = new THREE.Mesh(
      new THREE.BoxGeometry(drawerW, drawerH * 0.86, dWallT),
      drawerTubMat
    );
    tubBack.position.set(0, drawerH * 0.43, drawerBaseZ - drawerD / 2 + dWallT / 2);
    drawerPivot.add(tubBack);

    for (const sx of [-drawerW / 2 + dWallT / 2, drawerW / 2 - dWallT / 2]) {
      const side = new THREE.Mesh(
        new THREE.BoxGeometry(dWallT, drawerH * 0.86, drawerD),
        drawerTubMat
      );
      side.position.set(sx, drawerH * 0.43, drawerBaseZ);
      drawerPivot.add(side);
    }

    // Translucent frosted ice-blue front panel + top handle lip
    const frontPanelZ = drawerBaseZ + drawerD / 2 - dWallT / 2;
    const frontPanel = new THREE.Mesh(
      new THREE.BoxGeometry(drawerW, drawerH * 0.94, dWallT),
      drawerFrontMat
    );
    frontPanel.position.set(0, drawerH * 0.47, frontPanelZ);
    drawerPivot.add(frontPanel);

    const frontOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(drawerW, drawerH * 0.94, dWallT + 0.002)),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc })
    );
    frontOutline.position.copy(frontPanel.position);
    drawerPivot.add(frontOutline);

    // Molded white handle bar across upper front edge
    const handleBar = new THREE.Mesh(
      new THREE.BoxGeometry(drawerW * 0.46, 0.018, 0.018),
      rackRailMat
    );
    handleBar.position.set(0, drawerH * 0.86, frontPanelZ + 0.006);
    drawerPivot.add(handleBar);

    // Crisp snowflake/label text on front of each drawer
    const fLabelTex = makeFreezerFrontLabel(drawerLabels[i], maxAnisotropy);
    const fLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(drawerW * 0.62, 0.044),
      new THREE.MeshBasicMaterial({ map: fLabelTex, transparent: true })
    );
    fLabel.position.set(0, drawerH * 0.42, frontPanelZ + dWallT / 2 + 0.002);
    drawerPivot.add(fLabel);

    // Click proxy moving with the drawer so clicking it toggles that specific drawer!
    const clickProxy = new THREE.Mesh(
      new THREE.BoxGeometry(drawerW, drawerH, drawerD + 0.02),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    clickProxy.position.set(0, drawerH / 2, drawerBaseZ + 0.005);
    drawerPivot.add(clickProxy);
    freezerDrawerClickMeshes.push(clickProxy);

    // ---- STOCK EACH FREEZER DRAWER WITH RECOGNIZABLE FROZEN FOODS ----
    const floorItemY = dWallT;
    if (i === 2) {
      // TOP DRAWER (1): Carne (bistecche, pollo, hamburger, macinato, salsicce, lonza)
      const steakTex = makeFrozenPackTexture(
        'BISTECCA',
        'MANZO',
        '#fee2e2',
        '#991b1b',
        '#7f1d1d',
        maxAnisotropy
      );
      const chickenTex = makeFrozenPackTexture(
        'POLLO',
        'PETTO',
        '#fff1f2',
        '#e11d48',
        '#9f1239',
        maxAnisotropy
      );

      const steakTray = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.068, 0.19),
        [
          new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ map: steakTex, roughness: 0.36 }),
          new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42 }),
          new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42 }),
        ]
      );
      steakTray.position.set(-0.16, floorItemY + 0.034, drawerBaseZ + 0.09);
      drawerPivot.add(steakTray);

      const chickenTray = new THREE.Mesh(
        new THREE.BoxGeometry(0.23, 0.064, 0.18),
        [
          new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ map: chickenTex, roughness: 0.36 }),
          new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.44 }),
          new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.44 }),
        ]
      );
      chickenTray.position.set(0.14, floorItemY + 0.032, drawerBaseZ + 0.09);
      drawerPivot.add(chickenTray);

      const meatPacks: Array<[number, number, number, number, number, number]> = [
        [-0.19, 0.072, drawerBaseZ - 0.11, 0.19, 0.16, 0x7f1d1d], // Hamburger / polpette
        [0.02, 0.062, drawerBaseZ - 0.11, 0.18, 0.15, 0xdc2626], // Macinato sottovuoto
        [0.21, 0.066, drawerBaseZ - 0.1, 0.15, 0.17, 0xb45309], // Salsicce / arrosticini
        [0.0, 0.056, drawerBaseZ + 0.11, 0.075, 0.16, 0xfecdd3], // Lonza / braciole
      ];
      for (const [px, ph, pz, pw, pd, col] of meatPacks) {
        const pack = new THREE.Mesh(
          new THREE.BoxGeometry(pw, ph, pd),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.48, metalness: 0.04 })
        );
        pack.position.set(px, floorItemY + ph / 2, pz);
        drawerPivot.add(pack);
      }
    } else if (i === 1) {
      // MIDDLE DRAWER (2): Pesce (merluzzo, bastoncini, salmone, gamberi, calamari, misto scoglio)
      const codTex = makeFrozenPackTexture(
        'MERLUZZO',
        'FILETTI',
        '#e0f2fe',
        '#0369a1',
        '#0c4a6e',
        maxAnisotropy
      );
      const sticksTex = makeFrozenPackTexture(
        'BASTONCINI',
        'DI PESCE',
        '#fef9c3',
        '#1d4ed8',
        '#1e3a8a',
        maxAnisotropy
      );

      const codBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.064, 0.19),
        [
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ map: codTex, roughness: 0.4 }),
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.46 }),
        ]
      );
      codBox.position.set(-0.16, floorItemY + 0.032, drawerBaseZ + 0.09);
      drawerPivot.add(codBox);

      const sticksBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.062, 0.18),
        [
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ map: sticksTex, roughness: 0.4 }),
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.48 }),
          new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.46 }),
          new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.46 }),
        ]
      );
      sticksBox.position.set(0.14, floorItemY + 0.031, drawerBaseZ + 0.09);
      drawerPivot.add(sticksBox);

      // Salmon fillets tray (pale coral strips inside icy tray)
      const salmonTray = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.048, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.25, transparent: true, opacity: 0.85 })
      );
      salmonTray.position.set(-0.18, floorItemY + 0.024, drawerBaseZ - 0.11);
      drawerPivot.add(salmonTray);
      for (const sx of [-0.045, 0.045]) {
        const fillet = new THREE.Mesh(
          new THREE.BoxGeometry(0.072, 0.028, 0.13),
          new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 })
        );
        fillet.position.set(-0.18 + sx, floorItemY + 0.048, drawerBaseZ - 0.11);
        drawerPivot.add(fillet);
      }

      const fishBags: Array<[number, number, number, number, number, number]> = [
        [0.03, 0.062, drawerBaseZ - 0.11, 0.17, 0.15, 0xfda4af], // Gamberi
        [0.21, 0.068, drawerBaseZ - 0.11, 0.15, 0.16, 0x1e3a8a], // Misto scoglio / cozze
        [0.0, 0.046, drawerBaseZ + 0.11, 0.075, 0.16, 0x38bdf8], // Calamari / totani
      ];
      for (const [bx, bh, bz, bw, bd, col] of fishBags) {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.48 })
        );
        bag.position.set(bx, floorItemY + bh / 2, bz);
        drawerPivot.add(bag);
      }
    } else {
      // BOTTOM DRAWER (3): Contorni (patatine, piselli, spinaci, verdure grigliate, fagiolini, minestrone)
      const friesTex = makeFrozenPackTexture(
        'PATATINE',
        'CROCCANTI',
        '#fef9c3',
        '#ca8a04',
        '#854d0e',
        maxAnisotropy
      );
      const peasTex = makeFrozenPackTexture(
        'PISELLI',
        'FINISSIMI',
        '#dcfce7',
        '#15803d',
        '#14532d',
        maxAnisotropy
      );

      const friesBag = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.072, 0.19),
        [
          new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ map: friesTex, roughness: 0.44 }),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52 }),
        ]
      );
      friesBag.position.set(-0.16, floorItemY + 0.036, drawerBaseZ + 0.09);
      drawerPivot.add(friesBag);

      const peasBag = new THREE.Mesh(
        new THREE.BoxGeometry(0.23, 0.066, 0.18),
        [
          new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ map: peasTex, roughness: 0.44 }),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.52 }),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.52 }),
        ]
      );
      peasBag.position.set(0.14, floorItemY + 0.033, drawerBaseZ + 0.09);
      drawerPivot.add(peasBag);

      const vegBags: Array<[number, number, number, number, number, number]> = [
        [-0.19, 0.068, drawerBaseZ - 0.11, 0.19, 0.16, 0x15803d], // Spinaci
        [0.02, 0.064, drawerBaseZ - 0.11, 0.18, 0.15, 0xea580c], // Verdure grigliate / peperoni
        [0.21, 0.066, drawerBaseZ - 0.1, 0.15, 0.17, 0x65a30d], // Minestrone / zucchine
        [0.0, 0.052, drawerBaseZ + 0.11, 0.075, 0.16, 0x22c55e], // Fagiolini / broccoli
      ];
      for (const [bx, bh, bz, bw, bd, col] of vegBags) {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.52 })
        );
        bag.position.set(bx, floorItemY + bh / 2, bz);
        drawerPivot.add(bag);
      }
    }

    freezerDrawers.push(drawerPivot);
  }

  return {
    carcassGroup,
    upperInteriorGroup,
    lowerInteriorGroup,
    upperDoorRackGroup,
    freezerDrawers,
    freezerDrawerClickMeshes,
    carcassClickMeshes,
    highlightMat,
    highlightBox,
  };
}
