import * as THREE from 'three';

function makeFoodBoxTex(
  bg: string,
  band: string,
  title: string,
  sub: string,
  textColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 160;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, 18);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(sub, w / 2, 76);

    ctx.strokeStyle = band;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeLabeledBox(
  w: number,
  h: number,
  d: number,
  bodyColor: number,
  tex: THREE.CanvasTexture
): THREE.Mesh {
  const sideMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.5 });
  const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    frontMat,
    frontMat,
  ]);
}

// ============================================================================
// 1. TALL PANTRY COLUMN (Dispensa alta & bassa)
// ============================================================================

export interface PantryBuildParams {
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

export interface PantryBuildResult {
  carcassGroup: THREE.Group;
  contentsGroup: THREE.Group;
  carcassClickMeshes: THREE.Mesh[];
  highlightMat: THREE.LineBasicMaterial;
  highlightBox: THREE.LineSegments;
}

export function buildPantryCabinet3D(params: PantryBuildParams): PantryBuildResult {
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
  const contentsGroup = new THREE.Group();
  const carcassClickMeshes: THREE.Mesh[] = [];

  const frontZ = D / 2 - 0.022;
  const backOuterZ = -D / 2;
  const carcassDepth = frontZ - backOuterZ;
  const wallT = 0.022;
  const divT = 0.024;
  const backT = 0.018;

  const innerW = W - wallT * 2;
  const innerBackZ = backOuterZ + backT;
  const totalDoorH = lowerDoorH + gapH + upperDoorH;
  const lowerBottomY = floorY + plinthH;
  const lowerTopY = lowerBottomY + lowerDoorH;
  const upperBottomY = lowerTopY + gapH;
  const upperTopY = upperBottomY + upperDoorH;
  const shelfDepth = frontZ - innerBackZ - 0.02;
  const shelfMidZ = (innerBackZ + frontZ - 0.02) / 2;

  const innerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe5e7eb : 0xf8fafc,
    roughness: 0.44,
    metalness: 0.02,
  });

  const addCarcassWall = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), colWhiteMat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    carcassGroup.add(m);
    carcassClickMeshes.push(m);
  };

  addCarcassWall(wallT, totalDoorH, carcassDepth, -W / 2 + wallT / 2, lowerBottomY + totalDoorH / 2, (backOuterZ + frontZ) / 2);
  addCarcassWall(wallT, totalDoorH, carcassDepth, W / 2 - wallT / 2, lowerBottomY + totalDoorH / 2, (backOuterZ + frontZ) / 2);
  addCarcassWall(W - 0.004, totalDoorH, backT, 0, lowerBottomY + totalDoorH / 2, backOuterZ + backT / 2);
  addCarcassWall(W - 0.004, wallT, carcassDepth, 0, upperTopY - wallT / 2, (backOuterZ + frontZ) / 2);
  addCarcassWall(W - 0.004, wallT, carcassDepth, 0, lowerBottomY + wallT / 2, (backOuterZ + frontZ) / 2);
  addCarcassWall(W - 0.008, divT, carcassDepth, 0, lowerTopY + gapH / 2, (backOuterZ + frontZ) / 2);

  const addShelf = (y: number) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.018, shelfDepth), innerMat);
    s.position.set(0, y, shelfMidZ);
    s.receiveShadow = true;
    contentsGroup.add(s);
    return y + 0.009;
  };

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

  // ---- LOWER PANTRY (Dispensa bassa: scorte, acqua, latte, olio, carta) ----
  const lowBaseY = lowerBottomY + wallT;
  const lowShelf1Y = addShelf(lowerBottomY + lowerDoorH * 0.48);

  // Bottom floor: 6-pack water bottles + milk bricks
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const bx = -0.22 + c * 0.082;
      const bz = shelfMidZ + 0.06 - r * 0.09;
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.29, 10),
        new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          roughness: 0.14,
          transparent: true,
          opacity: 0.72,
        })
      );
      bottle.position.set(bx, lowBaseY + 0.145, bz);
      contentsGroup.add(bottle);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.016, 8),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.36 })
      );
      cap.position.set(bx, lowBaseY + 0.298, bz);
      contentsGroup.add(cap);
    }
  }

  // Olive oil metal tin (5L) + kitchen paper roll twin-pack
  const oilTinTex = makeFoodBoxTex('#fef9c3', '#15803d', 'OLIO EVO', '5L', '#14532d', maxAnisotropy);
  const oilTin = makeLabeledBox(0.14, 0.26, 0.13, 0x15803d, oilTinTex);
  oilTin.position.set(0.12, lowBaseY + 0.13, shelfMidZ + 0.04);
  contentsGroup.add(oilTin);

  for (let p = 0; p < 2; p++) {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    roll.position.set(0.265, lowBaseY + 0.12, shelfMidZ + 0.08 - p * 0.12);
    contentsGroup.add(roll);
  }

  // Lower shelf 1: Multipack milk bricks, passata bottles, large rice/pasta canisters
  const milkTex = makeFoodBoxTex('#f8fafc', '#0284c7', 'LATTE', 'UHT 1L', '#0c4a6e', maxAnisotropy);
  for (let m = 0; m < 3; m++) {
    const brick = makeLabeledBox(0.072, 0.2, 0.072, 0xf8fafc, milkTex);
    brick.position.set(-0.26 + m * 0.082, lowShelf1Y + 0.1, shelfMidZ + 0.06);
    contentsGroup.add(brick);
  }
  for (let j = 0; j < 3; j++) {
    const passata = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.25, 12),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3 })
    );
    passata.position.set(0.02 + j * 0.085, lowShelf1Y + 0.125, shelfMidZ + 0.05);
    contentsGroup.add(passata);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10),
      new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.3, metalness: 0.72 })
    );
    lid.position.set(0.02 + j * 0.085, lowShelf1Y + 0.258, shelfMidZ + 0.05);
    contentsGroup.add(lid);
  }
  // Bulk flour/sugar glass canister back right
  const canister = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.22, 14),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
  );
  canister.position.set(0.26, lowShelf1Y + 0.11, shelfMidZ - 0.06);
  contentsGroup.add(canister);

  // ---- UPPER PANTRY (Dispensa alta: pasta, cereali, biscotti, olio, scatolame) ----
  const upBaseY = upperBottomY + divT / 2;
  const upS1 = addShelf(upperBottomY + upperDoorH * 0.26);
  const upS2 = addShelf(upperBottomY + upperDoorH * 0.52);
  const upS3 = addShelf(upperBottomY + upperDoorH * 0.77);

  // Upper floor: Olive oil bottle, vinegar, sauces, pasta boxes
  const evooBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.18 })
  );
  evooBottle.position.set(-0.26, upBaseY + 0.12, shelfMidZ + 0.08);
  contentsGroup.add(evooBottle);
  const vinBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.21, 12),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.22 })
  );
  vinBottle.position.set(-0.18, upBaseY + 0.105, shelfMidZ + 0.07);
  contentsGroup.add(vinBottle);

  const pastaBlueTex = makeFoodBoxTex('#1e3a8a', '#dc2626', 'PASTA', 'PENNE', '#ffffff', maxAnisotropy);
  const pastaYellowTex = makeFoodBoxTex('#fef08a', '#15803d', 'PASTA', 'FUSILLI', '#14532d', maxAnisotropy);
  for (let i = 0; i < 3; i++) {
    const pBox = makeLabeledBox(0.095, 0.18, 0.07, i === 1 ? 0xfef08a : 0x1e3a8a, i === 1 ? pastaYellowTex : pastaBlueTex);
    pBox.position.set(-0.04 + i * 0.11, upBaseY + 0.09, shelfMidZ + 0.07);
    contentsGroup.add(pBox);
  }
  const saltBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.16, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
  );
  saltBox.position.set(0.28, upBaseY + 0.08, shelfMidZ + 0.05);
  contentsGroup.add(saltBox);

  // Upper shelf 1: Breakfast cereal boxes, biscuits, crackers, coffee tin
  const cerTex = makeFoodBoxTex('#fff7ed', '#ea580c', 'CEREALI', 'MUESLI', '#9a3412', maxAnisotropy);
  const biscTex = makeFoodBoxTex('#fef3c7', '#92400e', 'BISCOTTI', 'FROLLINI', '#78350f', maxAnisotropy);
  const cerBox = makeLabeledBox(0.16, 0.24, 0.075, 0xfed7aa, cerTex);
  cerBox.position.set(-0.22, upS1 + 0.12, shelfMidZ + 0.04);
  contentsGroup.add(cerBox);
  const biscBox = makeLabeledBox(0.15, 0.21, 0.095, 0xfde68a, biscTex);
  biscBox.position.set(-0.03, upS1 + 0.105, shelfMidZ + 0.05);
  contentsGroup.add(biscBox);
  const crackBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.17, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  crackBox.position.set(0.14, upS1 + 0.085, shelfMidZ + 0.04);
  contentsGroup.add(crackBox);
  const coffeeTin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28, metalness: 0.62 })
  );
  coffeeTin.position.set(0.28, upS1 + 0.07, shelfMidZ + 0.06);
  contentsGroup.add(coffeeTin);

  // Upper shelf 2: Rice, flour, canned tomatoes/beans, tuna stacks
  const riceTex = makeFoodBoxTex('#f0fdf4', '#16a34a', 'RISO', 'CARNAROLI', '#14532d', maxAnisotropy);
  const flourTex = makeFoodBoxTex('#fefce8', '#ca8a04', 'FARINA', 'TIPO 00', '#713f12', maxAnisotropy);
  const riceBox = makeLabeledBox(0.11, 0.18, 0.08, 0xdcfce7, riceTex);
  riceBox.position.set(-0.25, upS2 + 0.09, shelfMidZ + 0.05);
  contentsGroup.add(riceBox);
  const flourBox = makeLabeledBox(0.11, 0.18, 0.08, 0xfef9c3, flourTex);
  flourBox.position.set(-0.12, upS2 + 0.09, shelfMidZ + 0.05);
  contentsGroup.add(flourBox);

  // Stacked cans (pelati, ceci, fagioli)
  for (const [cx, col, stacked] of [
    [0.03, 0xdc2626, true],
    [0.12, 0x16a34a, true],
    [0.21, 0xeab308, false],
    [0.29, 0x0284c7, true],
  ] as const) {
    const can1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.34, metalness: 0.45 })
    );
    can1.position.set(cx, upS2 + 0.05, shelfMidZ + 0.07);
    contentsGroup.add(can1);
    if (stacked) {
      const can2 = can1.clone();
      can2.position.set(cx, upS2 + 0.15, shelfMidZ + 0.07);
      contentsGroup.add(can2);
    }
  }

  // Upper shelf 3: Extra pasta/sugar canisters, tea boxes, paper packs
  for (let i = 0; i < 4; i++) {
    const jarCol = [0xfef3c7, 0xd97706, 0x991b1b, 0xf8fafc][i];
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: jarCol, roughness: 0.38 })
    );
    jar.position.set(-0.24 + i * 0.145, upS3 + 0.08, shelfMidZ + 0.04);
    contentsGroup.add(jar);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.018, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
    );
    lid.position.set(-0.24 + i * 0.145, upS3 + 0.169, shelfMidZ + 0.04);
    contentsGroup.add(lid);
  }

  return {
    carcassGroup,
    contentsGroup,
    carcassClickMeshes,
    highlightMat,
    highlightBox,
  };
}

// ============================================================================
// 2. OVEN COLUMN: Upper Cupboard above Microwave + Lower Baking-Dish Drawer
// ============================================================================

export function buildOvenUpperPantryContents(params: {
  bayW: number;
  upperDoorBottomY: number;
  upperDoorH: number;
  D: number;
  baseOffY: number;
  maxAnisotropy: number;
}): THREE.Group {
  const { bayW, upperDoorBottomY, upperDoorH, D, baseOffY, maxAnisotropy } = params;
  const g = new THREE.Group();

  const frontZ = D / 2 - 0.022;
  const backZ = -D / 2 + 0.04;
  const midZ = (backZ + frontZ) / 2;
  const shelfY = upperDoorBottomY + upperDoorH * 0.5 - baseOffY;
  const shelfBaseY = upperDoorBottomY + 0.018 - baseOffY;

  const whiteShelfMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.04,
  });

  // Real deep shelf inside cupboard above microwave
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(bayW - 0.04, 0.016, frontZ - backZ - 0.02),
    whiteShelfMat
  );
  shelf.position.set(0, shelfY, midZ);
  g.add(shelf);

  // Lower level: Coffee capsule box, tea boxes, stack of mugs
  const capsTex = makeFoodBoxTex('#18181b', '#ca8a04', 'CAPSULE', 'CAFFÈ', '#fef08a', maxAnisotropy);
  const capsBox = makeLabeledBox(0.16, 0.13, 0.12, 0x18181b, capsTex);
  capsBox.position.set(-0.15, shelfBaseY + 0.065, frontZ - 0.12);
  g.add(capsBox);

  for (const [tx, col] of [
    [-0.01, 0x15803d],
    [0.08, 0xb91c1c],
  ] as const) {
    const tea = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.12, 0.09),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.48 })
    );
    tea.position.set(tx, shelfBaseY + 0.06, frontZ - 0.11);
    g.add(tea);
  }

  for (const [mx, col] of [
    [0.18, 0xf8fafc],
    [0.24, 0x0ea5e9],
  ] as const) {
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.085, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 })
    );
    mug.position.set(mx, shelfBaseY + 0.0425, frontZ - 0.11);
    g.add(mug);
  }

  // Upper level: Spice jars, sugar/cocoa canisters, biscuit pack
  const upY = shelfY + 0.008;
  for (let i = 0; i < 4; i++) {
    const col = [0xef4444, 0xeab308, 0x16a34a, 0x78350f][i];
    const spice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.38 })
    );
    spice.position.set(-0.2 + i * 0.075, upY + 0.05, frontZ - 0.11);
    g.add(spice);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.015, 10),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.72 })
    );
    cap.position.set(-0.2 + i * 0.075, upY + 0.107, frontZ - 0.11);
    g.add(cap);
  }

  const sugarJar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 })
  );
  sugarJar.position.set(0.14, upY + 0.07, frontZ - 0.12);
  g.add(sugarJar);

  const paperRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.15, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
  );
  paperRoll.position.set(0.24, upY + 0.075, frontZ - 0.15);
  g.add(paperRoll);

  return g;
}

export function buildOvenDrawerBakingContents(params: {
  bayW: number;
  drawerBottomY: number;
  D: number;
}): THREE.Group {
  const { bayW, drawerBottomY, D } = params;
  const g = new THREE.Group();
  const baseY = drawerBottomY + 0.008;
  const cz = D / 2 - 0.022 - 0.19;

  // 1. Large Pyrex glass rectangular baking dish (pirofila in vetro)
  const pyrexMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.68,
  });
  const pyrexOuter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.17), pyrexMat);
  pyrexOuter.position.set(-bayW * 0.22, baseY + 0.034, cz + 0.04);
  g.add(pyrexOuter);
  const pyrexEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.24, 0.068, 0.17)),
    new THREE.LineBasicMaterial({ color: 0x7dd3fc })
  );
  pyrexEdge.position.copy(pyrexOuter.position);
  g.add(pyrexEdge);

  // 2. Ceramic cream/terracotta lasagna dish stacked gently inside/behind
  const ceramicDish = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.062, 0.155),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.28 })
  );
  ceramicDish.position.set(-bayW * 0.22, baseY + 0.098, cz + 0.04);
  g.add(ceramicDish);
  const ceramicRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.236, 0.012, 0.168),
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.34 })
  );
  ceramicRim.position.set(-bayW * 0.22, baseY + 0.13, cz + 0.04);
  g.add(ceramicRim);

  // 3. Round springform cake tin (tortiera) + loaf pan
  const cakeTin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.102, 0.072, 18),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.38, metalness: 0.72 })
  );
  cakeTin.position.set(bayW * 0.22, baseY + 0.036, cz + 0.05);
  g.add(cakeTin);

  // 4. Stacked plastic food storage containers (contenitori con coperchi colorati)
  for (const [idx, lidCol] of [
    [0, 0x10b981],
    [1, 0x0284c7],
    [2, 0xef4444],
  ] as const) {
    const sy = baseY + idx * 0.056;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.16 - idx * 0.016, 0.048, 0.12 - idx * 0.01),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        transparent: true,
        opacity: 0.75,
      })
    );
    box.position.set(bayW * 0.21, sy + 0.024, cz - 0.11);
    g.add(box);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.166 - idx * 0.016, 0.01, 0.126 - idx * 0.01),
      new THREE.MeshStandardMaterial({ color: lidCol, roughness: 0.35 })
    );
    lid.position.set(bayW * 0.21, sy + 0.052, cz - 0.11);
    g.add(lid);
  }

  // 5. Oven baking paper & aluminum foil boxes tucked at back
  const foilTex = makeFoodBoxTex('#f1f5f9', '#475569', 'ALLUMINIO', 'FORNO', '#0f172a', 4);
  const foilBox = makeLabeledBox(0.24, 0.046, 0.046, 0xe2e8f0, foilTex);
  foilBox.position.set(-bayW * 0.18, baseY + 0.023, cz - 0.12);
  g.add(foilBox);

  const paperBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.046, 0.046),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
  );
  paperBox.position.set(-bayW * 0.18, baseY + 0.071, cz - 0.12);
  g.add(paperBox);

  return g;
}

// ============================================================================
// 3. INDUCTION DRAWERS (Cassettone sopra: posate + tovaglie | sotto: pentole)
// ============================================================================

export interface InductionDrawersBuildParams {
  mx: number;
  mw: number;
  floorY: number;
  plinthH: number;
  doorH: number;
  D: number;
  topDrawerH: number;
  botDrawerH: number;
  midGolaH: number;
  topY: number;
  botY: number;
  kWhiteMat: THREE.Material;
  kGolaMat: THREE.Material;
  isDark: boolean;
  isSoftwareGl: boolean;
}

export interface InductionDrawersBuildResult {
  carcassGroup: THREE.Group;
  topDrawerSlide: THREE.Group;
  botDrawerSlide: THREE.Group;
  cutleryTraySlide: THREE.Group;
  topDrawerFront: THREE.Mesh;
  botDrawerFront: THREE.Mesh;
  cutleryClickMesh: THREE.Mesh;
}

export function applyInductionDrawerAnimations(
  topDrawerSlide: THREE.Group | null,
  botDrawerSlide: THREE.Group | null,
  cutleryTraySlide: THREE.Group | null,
  topRatio: number,
  botRatio: number,
  cutleryRatio: number
): void {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const ease = (v: number) => v * v * (3 - 2 * v);
  const tr = ease(clamp(topRatio));
  const br = ease(clamp(botRatio));
  // Slide cutlery tray inward/backward cleanly when toggled so tablecloths below are fully exposed
  const cr = ease(clamp(cutleryRatio));

  if (topDrawerSlide) topDrawerSlide.position.z = tr * 0.39;
  if (botDrawerSlide) botDrawerSlide.position.z = br * 0.41;
  if (cutleryTraySlide) {
    // At cr = 0 (default): tray sits slightly back exposing folded tablecloths at front;
    // at cr = 1 (toggled): tray slides forward to full front access for cutlery!
    cutleryTraySlide.position.z = -0.18 + cr * 0.18;
  }
}

export function buildInductionDrawers3D(
  params: InductionDrawersBuildParams
): InductionDrawersBuildResult {
  const {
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
    isDark,
    isSoftwareGl,
  } = params;

  const carcassGroup = new THREE.Group();
  const topDrawerSlide = new THREE.Group();
  const botDrawerSlide = new THREE.Group();
  const cutleryTraySlide = new THREE.Group();

  const innerW = mw - 0.036;
  const frontZ = D / 2 - 0.02;
  const backZ = -D / 2 + 0.02;
  const cavDepth = frontZ - backZ;
  const drawerDepth = Math.min(0.46, cavDepth - 0.05);
  const drawerCz = frontZ - drawerDepth / 2 - 0.008;

  const whiteSideMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe5e7eb : 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.06,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0xc99c66,
    roughness: 0.56,
    metalness: 0.03,
  });
  const bambooDarkMat = new THREE.MeshStandardMaterial({
    color: 0xa67c4c,
    roughness: 0.62,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.22,
    metalness: 0.86,
  });
  const panDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.4,
    metalness: 0.55,
  });
  const handleBlackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
  });
  const glassLidMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    transparent: true,
    opacity: 0.55,
  });

  // Hollow interior carcass panels around induction bay (keeps base hollow without solid box blocking drawers)
  const cavWallT = 0.018;
  const cavBack = new THREE.Mesh(
    new THREE.BoxGeometry(mw, doorH, cavWallT),
    whiteSideMat
  );
  cavBack.position.set(mx, floorY + plinthH + doorH / 2, backZ + cavWallT / 2);
  carcassGroup.add(cavBack);

  for (const sx of [-1, 1] as const) {
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(cavWallT, doorH, cavDepth),
      kWhiteMat
    );
    side.position.set(
      mx + sx * (mw / 2 - cavWallT / 2),
      floorY + plinthH + doorH / 2,
      (backZ + frontZ) / 2
    );
    carcassGroup.add(side);
  }
  const cavBottom = new THREE.Mesh(
    new THREE.BoxGeometry(mw, cavWallT, cavDepth),
    whiteSideMat
  );
  cavBottom.position.set(mx, floorY + plinthH + cavWallT / 2, (backZ + frontZ) / 2);
  carcassGroup.add(cavBottom);

  const midGola = new THREE.Mesh(
    new THREE.BoxGeometry(mw, midGolaH, 0.012),
    kGolaMat
  );
  midGola.position.set(mx, floorY + plinthH + botDrawerH + midGolaH / 2, D / 2 - 0.014);
  carcassGroup.add(midGola);

  // ---- HELPER: Build drawer box (bottom, sides, back) ----
  const buildDrawerTub = (
    target: THREE.Group,
    boxBottomY: number,
    boxWallH: number
  ) => {
    const dWallT = 0.012;
    const bottom = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, dWallT, drawerDepth),
      whiteSideMat
    );
    bottom.position.set(mx, boxBottomY + dWallT / 2, drawerCz);
    target.add(bottom);

    const back = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, boxWallH, dWallT),
      whiteSideMat
    );
    back.position.set(mx, boxBottomY + boxWallH / 2, drawerCz - drawerDepth / 2 + dWallT / 2);
    target.add(back);

    for (const sx of [-1, 1] as const) {
      const side = new THREE.Mesh(
        new THREE.BoxGeometry(dWallT, boxWallH, drawerDepth),
        whiteSideMat
      );
      side.position.set(
        mx + sx * (innerW / 2 - dWallT / 2),
        boxBottomY + boxWallH / 2,
        drawerCz
      );
      target.add(side);
    }
    return boxBottomY + dWallT;
  };

  // =========================================================================
  // UPPER DRAWER: Space for tablecloths (bottom) + sliding inner cutlery tray
  // =========================================================================
  const topDrawerFront = new THREE.Mesh(
    new THREE.BoxGeometry(mw, topDrawerH, 0.02),
    kWhiteMat
  );
  topDrawerFront.position.set(mx, topY, D / 2 - 0.01);
  topDrawerFront.castShadow = !isSoftwareGl;
  topDrawerFront.receiveShadow = true;
  topDrawerSlide.add(topDrawerFront);

  const topBoxBotY = topY - topDrawerH / 2 + 0.016;
  const topBoxWallH = topDrawerH - 0.04;
  const tableclothFloorY = buildDrawerTub(topDrawerSlide, topBoxBotY, topBoxWallH);

  // Folded tablecloths, runner & cloth napkins filling the lower compartment!
  const linenColors = [
    { x: -innerW * 0.31, w: 0.24, d: 0.32, h: 0.036, col: 0xe7e0d4 }, // Tovaglia lino beige
    { x: -innerW * 0.31, w: 0.22, d: 0.3, h: 0.032, col: 0x84a59d, stackY: 0.036 }, // Tovaglia verde salvia
    { x: 0.02, w: 0.26, d: 0.32, h: 0.034, col: 0xf8fafc }, // Tovaglia bianca elegante
    { x: 0.02, w: 0.22, d: 0.24, h: 0.028, col: 0xc2705a, stackY: 0.034 }, // Runner terracotta
    { x: innerW * 0.33, w: 0.2, d: 0.22, h: 0.032, col: 0x94a3b8 }, // Tovaglioli stoffa grigi
    { x: innerW * 0.33, w: 0.18, d: 0.18, h: 0.028, col: 0xfef3c7, stackY: 0.032 }, // Tovaglioli crema
  ];
  for (const tc of linenColors) {
    const fold = new THREE.Mesh(
      new THREE.BoxGeometry(tc.w, tc.h, tc.d),
      new THREE.MeshStandardMaterial({ color: tc.col, roughness: 0.88 })
    );
    fold.position.set(
      mx + tc.x,
      tableclothFloorY + (tc.stackY ?? 0) + tc.h / 2,
      drawerCz + 0.03
    );
    topDrawerSlide.add(fold);
  }

  // Sliding inner bamboo cutlery tray (`cassettino posate`) floating on side rails above tablecloths
  const trayW = innerW - 0.03;
  const trayD = drawerDepth * 0.56; // Compact so user clearly sees tablecloths below!
  const trayH = 0.044;
  const trayBaseY = tableclothFloorY + 0.135;
  cutleryTraySlide.position.set(0, 0, -0.18); // Default tucked back slightly -> shows tablecloths + cutlery together!
  topDrawerSlide.add(cutleryTraySlide);

  const trayFloor = new THREE.Mesh(
    new THREE.BoxGeometry(trayW, 0.008, trayD),
    bambooMat
  );
  trayFloor.position.set(mx, trayBaseY, drawerCz + drawerDepth / 2 - trayD / 2 - 0.015);
  cutleryTraySlide.add(trayFloor);

  const trayCz = drawerCz + drawerDepth / 2 - trayD / 2 - 0.015;
  // Outer rim + inner divider ribs for cutlery compartments
  for (const [rw, rd, rx, rz] of [
    [trayW, 0.01, 0, -trayD / 2 + 0.005],
    [trayW, 0.01, 0, trayD / 2 - 0.005],
    [0.01, trayD, -trayW / 2 + 0.005, 0],
    [0.01, trayD, trayW / 2 - 0.005, 0],
    // Vertical dividers creating 5 compartments
    [0.008, trayD - 0.02, -trayW * 0.3, 0],
    [0.008, trayD - 0.02, -trayW * 0.1, 0],
    [0.008, trayD - 0.02, trayW * 0.1, 0],
    [0.008, trayD - 0.02, trayW * 0.3, 0],
  ] as const) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(rw, trayH, rd),
      bambooDarkMat
    );
    rib.position.set(mx + rx, trayBaseY + trayH / 2, trayCz + rz);
    cutleryTraySlide.add(rib);
  }

  // Stylized stainless forks, knives, spoons, teaspoons & wooden spoon in tray compartments!
  const addUtensilRow = (offsetX: number, count: number, len: number, width: number, mat: THREE.Material) => {
    for (let u = 0; u < count; u++) {
      const ux = mx + offsetX + ((u - (count - 1) / 2) * 0.022);
      const item = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.006, len),
        mat
      );
      item.position.set(ux, trayBaseY + 0.011 + (u % 2) * 0.004, trayCz);
      cutleryTraySlide.add(item);
    }
  };
  addUtensilRow(-trayW * 0.4, 5, 0.18, 0.01, steelMat); // Forchette
  addUtensilRow(-trayW * 0.2, 5, 0.19, 0.008, steelMat); // Coltelli
  addUtensilRow(0, 5, 0.18, 0.012, steelMat); // Cucchiai
  addUtensilRow(trayW * 0.2, 5, 0.13, 0.009, steelMat); // Cucchiaini
  addUtensilRow(trayW * 0.4, 3, 0.2, 0.014, bambooDarkMat); // Cucchiai/spatole legno

  const cutleryClickMesh = new THREE.Mesh(
    new THREE.BoxGeometry(trayW, trayH + 0.02, trayD),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  cutleryClickMesh.position.set(mx, trayBaseY + trayH / 2, trayCz);
  cutleryTraySlide.add(cutleryClickMesh);

  // =========================================================================
  // LOWER DRAWER: Pots, Saucepans, Skillets & Lid Organizer (pentole e padelle)
  // =========================================================================
  const botDrawerFront = new THREE.Mesh(
    new THREE.BoxGeometry(mw, botDrawerH, 0.02),
    kWhiteMat
  );
  botDrawerFront.position.set(mx, botY, D / 2 - 0.01);
  botDrawerFront.castShadow = !isSoftwareGl;
  botDrawerFront.receiveShadow = true;
  botDrawerSlide.add(botDrawerFront);

  const botBoxBotY = botY - botDrawerH / 2 + 0.016;
  const botBoxWallH = Math.min(0.24, botDrawerH - 0.08);
  const potFloorY = buildDrawerTub(botDrawerSlide, botBoxBotY, botBoxWallH);

  // 1. Large stainless pasta pot (pentolone) with twin loop handles & glass lid
  const pastaPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.108, 0.165, 20),
    steelMat
  );
  pastaPot.position.set(mx - innerW * 0.3, potFloorY + 0.0825, drawerCz + 0.05);
  botDrawerSlide.add(pastaPot);
  const pastaLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.116, 0.116, 0.01, 20),
    glassLidMat
  );
  pastaLid.position.set(mx - innerW * 0.3, potFloorY + 0.17, drawerCz + 0.05);
  botDrawerSlide.add(pastaLid);
  const lidKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.012, 0.018, 10),
    handleBlackMat
  );
  lidKnob.position.set(mx - innerW * 0.3, potFloorY + 0.184, drawerCz + 0.05);
  botDrawerSlide.add(lidKnob);
  for (const hx of [-0.125, 0.125]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.044), steelMat);
    h.position.set(mx - innerW * 0.3 + hx, potFloorY + 0.125, drawerCz + 0.05);
    botDrawerSlide.add(h);
  }

  // 2. Medium stainless saucepan (casseruola) + small milk pot (pentolino)
  const saucePot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.082, 0.115, 18),
    steelMat
  );
  saucePot.position.set(mx - 0.01, potFloorY + 0.0575, drawerCz + 0.06);
  botDrawerSlide.add(saucePot);
  const sauceHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.016, 0.13),
    handleBlackMat
  );
  sauceHandle.position.set(mx - 0.01, potFloorY + 0.098, drawerCz - 0.055);
  botDrawerSlide.add(sauceHandle);

  const milkPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.056, 0.1, 16),
    steelMat
  );
  milkPot.position.set(mx - 0.01, potFloorY + 0.05, drawerCz - 0.12);
  botDrawerSlide.add(milkPot);

  // 3. Two stacked non-stick frying pans (padelle) with long handles
  const pan1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.105, 0.052, 20),
    panDarkMat
  );
  pan1.position.set(mx + innerW * 0.27, potFloorY + 0.026, drawerCz + 0.05);
  botDrawerSlide.add(pan1);
  const pan1Handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.016, 0.14),
    handleBlackMat
  );
  pan1Handle.position.set(mx + innerW * 0.27, potFloorY + 0.048, drawerCz - 0.11);
  botDrawerSlide.add(pan1Handle);

  const pan2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.098, 0.082, 0.045, 18),
    panDarkMat
  );
  pan2.position.set(mx + innerW * 0.27, potFloorY + 0.072, drawerCz + 0.05);
  botDrawerSlide.add(pan2);
  const pan2Handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.014, 0.12),
    handleBlackMat
  );
  pan2Handle.position.set(mx + innerW * 0.22, potFloorY + 0.092, drawerCz - 0.09);
  pan2Handle.rotation.y = 0.28;
  botDrawerSlide.add(pan2Handle);

  // 4. Vertical steel lid organizer rack at back-left with 3 upright lids
  for (let l = 0; l < 3; l++) {
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085 - l * 0.01, 0.085 - l * 0.01, 0.012, 16),
      glassLidMat
    );
    lid.rotation.z = Math.PI / 2;
    lid.position.set(mx - innerW * 0.34 + l * 0.045, potFloorY + 0.09, drawerCz - 0.12);
    botDrawerSlide.add(lid);
  }

  return {
    carcassGroup,
    topDrawerSlide,
    botDrawerSlide,
    cutleryTraySlide,
    topDrawerFront,
    botDrawerFront,
    cutleryClickMesh,
  };
}
